// Promo codes the site hands out or accepts. Keep codes upper case.
// LUCKYICON comes from the 10%-off pop-up (js/promo.js).
const PROMOS = {
  LUCKYICON: { percent: 10, label: '10% off your first service' },
};

// Returns the promo for a code the customer typed, or null.
function findPromo(code) {
  const key = String(code || '').trim().toUpperCase().replace(/\s+/g, '');
  return PROMOS[key] ? { code: key, ...PROMOS[key] } : null;
}

module.exports = { PROMOS, findPromo };
