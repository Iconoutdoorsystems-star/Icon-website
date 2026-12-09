// The "Leads" Google Sheet: one row per booking or estimate request, which
// admin.html reads and updates. Row 1 is the header row below; the sheet's
// first tab must keep its default name "Sheet1".
//
// Also holds the small input checks shared by both forms.
const COLUMNS = [
  'Created', 'Type', 'Status', 'Name', 'Phone', 'Email', 'Address',
  'Service', 'Job type', 'Package', 'Date', 'Arrival window', 'Customer notes',
  'Marketing OK', 'Calendar event ID', 'Admin notes',
];
const COL = Object.fromEntries(COLUMNS.map((c, i) => [c, i]));
const STATUSES = ['New', 'Contacted', 'Scheduled', 'Quoted', 'Won', 'Lost', 'Cancelled'];

function colLetter(i) { return String.fromCharCode(65 + i); }

function buildRow(fields) {
  const row = new Array(COLUMNS.length).fill('');
  Object.entries(fields).forEach(([k, v]) => { if (k in COL) row[COL[k]] = v == null ? '' : String(v); });
  row[COL.Created] = new Date().toISOString();
  row[COL.Status] = row[COL.Status] || 'New';
  return row;
}

// Adds the row to the Leads sheet, writing the header row first if the
// sheet is still empty. No-op until GOOGLE_LEADS_SHEET_ID is set.
async function saveLead(fields) {
  const sheetId = process.env.GOOGLE_LEADS_SHEET_ID;
  if (!sheetId) return null;
  const { getSheetValues, appendSheetRow } = require('./google');
  const head = await getSheetValues(sheetId, 'Sheet1!A1:A1');
  if (!head.length) await appendSheetRow(sheetId, COLUMNS);
  return appendSheetRow(sheetId, buildRow(fields));
}

// --- input checks -------------------------------------------------------
const clean = (v, max = 500) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function readContact(body) {
  const c = {
    name: clean(body.name, 120),
    phone: clean(body.phone, 40),
    email: clean(body.email, 200),
    address: clean(body.address, 300),
    notes: clean(body.notes, 2000),
    marketingConsent: body.marketingConsent === true,
  };
  if (!c.name || !c.phone || !c.email || !c.address) return { error: 'Please fill in your name, phone, email and address.' };
  if (!EMAIL_RE.test(c.email)) return { error: 'That email address doesn\'t look right. Please check it.' };
  if ((c.phone.match(/\d/g) || []).length < 10) return { error: 'Please enter a phone number with area code.' };
  return { contact: c };
}

// Hidden "company" field: people never see it, spam bots fill it in.
const isBot = (body) => !!(body && body.company);

module.exports = { COLUMNS, COL, STATUSES, colLetter, buildRow, saveLead, readContact, isBot, clean };
