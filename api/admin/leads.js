// GET  /api/admin/leads — every booking + estimate request, newest first
// POST /api/admin/leads — Body: { row, status, adminNotes }
//
// Backs admin.html. Protected by the ADMIN_SECRET env var, sent in the
// X-Admin-Secret header (same approach as Kiwi's admin). Marking a booking
// "Cancelled" also removes its calendar event so the arrival window opens up.
const crypto = require('crypto');
const { ipOf, allow, hit, wait } = require('../_lib/ratelimit');

// 5 wrong passwords in 15 minutes locks that visitor out for the rest of the 15 minutes.
const FAIL_MAX = 5;
const FAIL_WINDOW = 15 * 60 * 1000;
const { getSheetValues, updateSheetValues, deleteCalendarEvent } = require('../_lib/google');
const { COLUMNS, COL, STATUSES, colLetter, clean } = require('../_lib/leads');

function authorized(req) {
  const expected = process.env.ADMIN_SECRET || '';
  const given = String(req.headers['x-admin-secret'] || '');
  if (!expected || given.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected));
}

module.exports = async (req, res) => {
  const failKey = 'admin-fail:' + ipOf(req);
  if (!allow(failKey, FAIL_MAX, FAIL_WINDOW, false)) { res.setHeader('Retry-After', '900'); res.status(429).json({ error: 'Too many tries. Wait 15 minutes.' }); return; }
  if (!authorized(req)) { hit(failKey, FAIL_WINDOW); await wait(800); res.status(401).json({ error: 'Unauthorized' }); return; }
  res.setHeader('Cache-Control', 'no-store');

  const sheetId = process.env.GOOGLE_LEADS_SHEET_ID;
  if (!sheetId) { res.status(200).json({ leads: [], statuses: STATUSES, notConfigured: true }); return; }

  try {
    if (req.method === 'GET') {
      const rows = await getSheetValues(sheetId);
      const leads = [];
      for (let i = 1; i < rows.length; i++) {
        const r = rows[i];
        if (!r || !r[COL.Name]) continue;
        const lead = { row: i + 1 };
        COLUMNS.forEach((c, j) => { lead[c] = r[j] || ''; });
        leads.push(lead);
      }
      leads.reverse();
      res.status(200).json({ leads, statuses: STATUSES });
      return;
    }

    if (req.method === 'POST') {
      const { row, status } = req.body || {};
      const adminNotes = clean((req.body || {}).adminNotes, 2000);
      const rowNum = parseInt(row, 10);
      if (!rowNum || rowNum < 2 || !STATUSES.includes(status)) {
        res.status(400).json({ error: 'Pick a valid lead and status.' });
        return;
      }
      const range = `Sheet1!A${rowNum}:${colLetter(COLUMNS.length - 1)}${rowNum}`;
      const [current] = await getSheetValues(sheetId, range);
      if (!current || !current[COL.Name]) { res.status(404).json({ error: 'Lead not found.' }); return; }

      const eventId = current[COL['Calendar event ID']];
      if (status === 'Cancelled' && eventId) {
        await deleteCalendarEvent(eventId);
      }

      const statusCell = colLetter(COL.Status);
      await updateSheetValues(sheetId, `Sheet1!${statusCell}${rowNum}:${statusCell}${rowNum}`, [status]);
      const notesCell = colLetter(COL['Admin notes']);
      await updateSheetValues(sheetId, `Sheet1!${notesCell}${rowNum}:${notesCell}${rowNum}`, [adminNotes]);
      res.status(200).json({ success: true });
      return;
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
