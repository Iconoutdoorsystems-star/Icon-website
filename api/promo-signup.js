// POST /api/promo-signup
// Body: { firstName, email, marketingConsent, company (spam trap) }  (lastName optional)
//
// The scratch-to-reveal 10%-off pop-up. Saves the signup to a "Promo Signups" tab in the
// Leads sheet, emails the code to the visitor, and returns the code so the
// pop-up can show it right away. Marketing emails go out only to people who
// ticked the optional box.
const { appendSheetRow, ensureSheetTab } = require('./_lib/google');
const { sendEmail, wrapEmail, escapeHtml } = require('./_lib/email');
const { clean, isBot } = require('./_lib/leads');
const { ipOf, allow } = require('./_lib/ratelimit');

const CODE = 'LUCKYICON';
const TAB = 'Promo Signups';
const HEADER = ['Signed up (UTC)', 'First name', 'Last name', 'Email', 'Marketing OK', 'Code'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return; }
  if (!allow('promo:' + ipOf(req), 5, 10 * 60 * 1000)) { res.setHeader('Retry-After', '600'); res.status(429).json({ error: 'Too many tries. Please wait a few minutes.' }); return; }
  const body = req.body || {};
  if (isBot(body)) { res.status(200).json({ code: CODE }); return; }

  const first = clean(body.firstName, 60);
  const last = clean(body.lastName, 60);
  const email = clean(body.email, 200);
  const ok = body.marketingConsent === true;
  if (!first || !email) { res.status(400).json({ error: 'Please enter your first name and email.' }); return; }
  if (!EMAIL_RE.test(email)) { res.status(400).json({ error: 'That email address doesn\'t look right. Please check it.' }); return; }

  const sheetId = process.env.GOOGLE_LEADS_SHEET_ID;
  const tasks = [
    sheetId && process.env.GOOGLE_SERVICE_ACCOUNT_JSON
      ? ensureSheetTab(sheetId, TAB, HEADER).then(() => appendSheetRow(sheetId,
        [new Date().toISOString(), first, last, email, ok ? 'Yes' : 'No', CODE], encodeURIComponent(`'${TAB}'!A:F`)))
      : Promise.resolve(null),
    sendEmail({
      to: email,
      subject: `Your 10% off code: ${CODE} — Icon Irrigation & Lighting`,
      html: wrapEmail(`
        <p style="margin:0 0 8px;font-size:18px;">Thanks, ${escapeHtml(first)}. Here's your code.</p>
        <p style="font-size:28px;letter-spacing:.12em;font-weight:700;margin:16px 0;">${CODE}</p>
        <p style="color:#a29d94;font-size:14px;">10% off your first service with Icon Irrigation &amp; Lighting. Enter the code in the promo code box when you book or request an estimate, or tell us when we call. One per household. Can't be combined with other offers. Good for 60 days.</p>
      `),
    }),
  ];
  const results = await Promise.allSettled(tasks);
  results.forEach((r, i) => { if (r.status === 'rejected') console.error(`[promo-signup ${i ? 'email' : 'sheet'}]`, r.reason && r.reason.message); });
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ code: CODE });
};
