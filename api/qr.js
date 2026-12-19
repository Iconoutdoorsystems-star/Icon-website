// GET /api/qr?c=<code>  (reached through the /truck, /card, /web ... links)
//
// The QR codes on Icon's business cards, truck magnets and round magnets point at short
// links on this site. Each scan lands here: we log one row (time, which
// code, rough city from Vercel) to a "QR Scans" tab in the Leads sheet,
// then send the visitor on. Only the codes listed below work; anything else
// goes to the home page. No IP addresses or personal data are stored.
// Logging never blocks the visitor: if the sheet is slow or not set up,
// they are still redirected.
const { appendSheetRow, ensureSheetTab } = require('./_lib/google');

const DESTINATIONS = {
  card: '/?utm_source=business-card&utm_medium=qr',
  web: '/?utm_source=business-card&utm_medium=qr&utm_content=website',
  video: '/?utm_source=business-card&utm_medium=qr&utm_content=video',
  reviews: '/?utm_source=business-card&utm_medium=qr&utm_content=reviews',
  truck: '/?utm_source=truck-magnet&utm_medium=qr',
  'truck-video': '/?utm_source=truck-magnet&utm_medium=qr&utm_content=video',
  'truck-reviews': '/?utm_source=truck-magnet&utm_medium=qr&utm_content=reviews',
  magnet: '/?utm_source=round-magnet&utm_medium=qr',
};

const TAB = 'QR Scans';
const HEADER = ['Scanned at (UTC)', 'Code', 'City', 'Region', 'Device'];
const BOT_RE = /bot|crawl|spider|preview|facebookexternalhit|slurp|curl|wget|python|headless/i;

function device(ua) {
  if (/iphone|ipad/i.test(ua)) return 'iPhone/iPad';
  if (/android/i.test(ua)) return 'Android';
  return 'Other';
}

async function logScan(code, req) {
  const sheetId = process.env.GOOGLE_LEADS_SHEET_ID;
  if (!sheetId || !process.env.GOOGLE_SERVICE_ACCOUNT_JSON) return;
  const h = req.headers;
  const dec = (v) => { try { return decodeURIComponent(String(v || '')).slice(0, 60); } catch { return ''; } };
  await ensureSheetTab(sheetId, TAB, HEADER);
  await appendSheetRow(sheetId, [
    new Date().toISOString(), code, dec(h['x-vercel-ip-city']),
    dec(h['x-vercel-ip-country-region']), device(String(h['user-agent'] || '')),
  ], encodeURIComponent(`'${TAB}'!A:E`));
}

module.exports = async (req, res) => {
  const code = String((req.query && req.query.c) || '').toLowerCase();
  const dest = DESTINATIONS[code] || '/';
  const ua = String(req.headers['user-agent'] || '');

  if (DESTINATIONS[code] && req.method === 'GET' && !BOT_RE.test(ua)) {
    const timeout = new Promise((r) => setTimeout(r, 2500));
    await Promise.race([logScan(code, req).catch((e) => console.error('qr log failed', e.message)), timeout]);
  }

  res.setHeader('Cache-Control', 'no-store');
  res.statusCode = 302;
  res.setHeader('Location', dest);
  res.end();
};
