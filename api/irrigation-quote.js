// POST /api/irrigation-quote
// Body: the irrigation question answers { types, counts, grass, power }.
// Response: { systems: { 'irr-poly': 1234.56, ... }, plumbing: { 'sp-bf-full': 1535.04, ... } }
// Only final prices go back. Part costs and markups stay in _lib/irr-pricing.js.
const { quote } = require('./_lib/irr-pricing');
const { ipOf, allow } = require('./_lib/ratelimit');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.status(405).json({ error: 'Use POST.' }); return; }
  if (!allow('irrq:' + ipOf(req), 60, 60 * 1000)) { res.status(429).json({ error: 'Too many requests. Try again in a minute.' }); return; }
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = null; } }
  if (!body || typeof body !== 'object' || JSON.stringify(body).length > 2000) { res.status(400).json({ error: 'Bad request.' }); return; }
  res.status(200).json(quote(body));
};
