// GET /api/square-config → the public Square IDs the card form needs.
// { enabled:false } until the Square settings are added in Vercel.
const { squareConfig } = require('./_lib/square');

module.exports = (req, res) => {
  const c = squareConfig();
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(c.enabled ? { enabled: true, env: c.env, appId: c.appId, locationId: c.locationId } : { enabled: false });
};
