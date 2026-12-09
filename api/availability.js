// GET /api/availability?month=YYYY-MM
// Open arrival windows for every day in that month, read from the Icon
// Google Calendar in one request (see _lib/availability.js for the rules).
// Response: { month, days: { 'YYYY-MM-DD': ['am1', 'pm1'], ... } }
const { openWindowsForRange } = require('./_lib/availability');

module.exports = async (req, res) => {
  const { month } = req.query || {};
  if (!month || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    res.status(400).json({ error: 'Missing or invalid "month" (expected YYYY-MM).' });
    return;
  }
  if (!process.env.GOOGLE_SERVICE_ACCOUNT_JSON || !process.env.GOOGLE_CALENDAR_ID) {
    // Not set up yet: the page falls back to the standard work-week windows.
    res.status(503).json({ error: 'Calendar not connected yet.' });
    return;
  }

  const [y, m] = month.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  try {
    const days = await openWindowsForRange(`${month}-01`, `${month}-${String(lastDay).padStart(2, '0')}`);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ month, days });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
