// Simple per-visitor limits, kept in the server's memory.
// Vercel can run more than one copy of a function, so this is a speed bump,
// not a wall: it stops one person from hammering a form or guessing the
// admin password fast. A long admin password is still the real lock.
const buckets = new Map();

function ipOf(req) {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || String(req.headers['x-real-ip'] || '') || 'unknown';
}

// Returns true while this visitor is under `max` hits in the last `windowMs`.
// Pass count:false to only check without adding a hit.
function allow(key, max, windowMs, count = true) {
  const now = Date.now();
  const list = (buckets.get(key) || []).filter((t) => now - t < windowMs);
  const ok = list.length < max;
  if (ok && count) list.push(now);
  buckets.set(key, list);
  if (buckets.size > 5000) { for (const [k, l] of buckets) if (!l.length || now - l[l.length - 1] > windowMs) buckets.delete(k); }
  return ok;
}

function hit(key, windowMs) {
  const now = Date.now();
  const list = (buckets.get(key) || []).filter((t) => now - t < windowMs);
  list.push(now); buckets.set(key, list);
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = { ipOf, allow, hit, wait };
