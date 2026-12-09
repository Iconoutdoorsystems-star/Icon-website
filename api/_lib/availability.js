// Which arrival windows are still open, read straight from the Icon Google
// Calendar. Checked when the calendar loads (api/availability.js) AND again
// right before a booking is saved (api/create-booking.js), so two people
// can't grab the same window and a direct request can't skip the check.
// Same idea as Kiwi's route-capacity check, reworked for arrival windows.
//
// Rules (all set in data/packages.json → schedule):
//   - only workDays, from leadDays after today up to maxDaysAhead
//   - a window is full once jobsPerWindow events overlap it. ANY timed event
//     counts, so appointments you add to the calendar yourself block it too
//   - an all-day event on a date blocks that whole day (days off, holidays)
const { listCalendarEvents } = require('./google');
const { schedule } = require('./catalog');

const TZ = schedule.timezoneOffset || '-07:00'; // Arizona has no daylight saving

function pad(n) { return String(n).padStart(2, '0'); }
function isoDate(d) { return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; }

function todayAz() {
  // shift "now" into Arizona time, then read the UTC parts
  const sign = TZ[0] === '-' ? -1 : 1;
  const offsetMin = sign * (parseInt(TZ.slice(1, 3), 10) * 60 + parseInt(TZ.slice(4, 6), 10));
  const az = new Date(Date.now() + offsetMin * 60000);
  return isoDate(az);
}
function addDays(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  return isoDate(new Date(Date.UTC(y, m - 1, d + n)));
}
function dayOfWeek(iso) { // 1 = Monday ... 7 = Sunday
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() || 7;
}

function bookableRange() {
  const today = todayAz();
  return { first: addDays(today, schedule.leadDays), last: addDays(today, schedule.maxDaysAhead) };
}

function windowTimes(date, w) {
  return { start: `${date}T${w.start}:00${TZ}`, end: `${date}T${w.end}:00${TZ}` };
}

// events -> { 'YYYY-MM-DD': ['am1', 'pm1'] } for every date in [fromIso, toIso]
function computeOpenWindows(events, fromIso, toIso) {
  const { first, last } = bookableRange();
  const blockedDays = new Set();
  const timed = [];
  for (const e of events) {
    if (e.status === 'cancelled' || e.transparency === 'transparent') continue;
    if (e.start && e.start.date) {
      // all-day event: end.date is exclusive
      for (let d = e.start.date; d < (e.end && e.end.date ? e.end.date : addDays(e.start.date, 1)); d = addDays(d, 1)) blockedDays.add(d);
    } else if (e.start && e.start.dateTime) {
      timed.push({ start: Date.parse(e.start.dateTime), end: Date.parse(e.end.dateTime) });
    }
  }

  const out = {};
  for (let d = fromIso; d <= toIso; d = addDays(d, 1)) {
    if (d < first || d > last || blockedDays.has(d) || !schedule.workDays.includes(dayOfWeek(d))) continue;
    const open = schedule.windows.filter((w) => {
      const { start, end } = windowTimes(d, w);
      const s = Date.parse(start); const en = Date.parse(end);
      const overlapping = timed.filter((t) => t.start < en && t.end > s).length;
      return overlapping < schedule.jobsPerWindow;
    }).map((w) => w.id);
    if (open.length) out[d] = open;
  }
  return out;
}

async function openWindowsForRange(fromIso, toIso) {
  const events = await listCalendarEvents(`${fromIso}T00:00:00${TZ}`, `${addDays(toIso, 1)}T00:00:00${TZ}`);
  return computeOpenWindows(events, fromIso, toIso);
}

async function isWindowOpen(date, windowId) {
  const days = await openWindowsForRange(date, date);
  return !!(days[date] && days[date].includes(windowId));
}

module.exports = { openWindowsForRange, isWindowOpen, windowTimes, computeOpenWindows, todayAz, addDays, TZ };
