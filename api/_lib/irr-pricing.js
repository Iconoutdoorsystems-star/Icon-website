// Irrigation prices, worked out on the server only.
// Part costs and markups live here and never go to the browser: the page
// only ever gets back the final price for each system and plumbing set.
//
// Customer price for a part = cost + 9% tax, then + 30% markup.
// Labor = $250 x 3 guys a day, + 30% markup.
// Every job adds a flat $250 delivery/admin fee and $150 delivery labor.

const TAX = 0.09;
const PART_MARKUP = 0.30;
const DAY = 250 * 3 * 1.30; // $975 a day to the customer
const DELIVERY = 250 + 150;

// Cost before tax, per piece (pack prices are split per piece).
const C = {
  pczValve: 48.79,            // Hunter PCZ-101-25 drip control zone valve
  valve: 25.13,               // Hunter standard valve (sprinkler zones)
  emit25: 9.43,               // 1 GPH emitters, 25 pack
  emit100: 37.70,             // 1 GPH emitters, 100 pack
  spaghettiFt: 73.51 / 1000,  // 1/4" emitter tubing, 1,000 ft roll
  polyFt: 19.36 / 100,        // black poly tubing, 100 ft roll
  compTee: 12.98 / 10,
  compCoupling: 10.88 / 20,
  comp90: 9.95 / 10,
  polyCap: 10.14 / 10,
  polyAdapter: 11.13 / 25,
  pvcStick: 6.08,             // 3/4" schedule 40, 20 ft
  pvcMale: 0.62,
  pvcTee: 0.88,
  pvc90: 0.69,
  pvcCoupling: 0.56,
  pvcCap: 0.68,
  pvcTeeHalf: 1.35,           // 3/4 x 3/4 x 1/2 tee (riser / head outlet)
  pvcRedHalf: 1.14,           // 3/4 slip x 1/2 male red coupling
  ballValve: 7.13,
  primer: 13.02,
  cement: 18.26,
  riserBox: 6.77,
  valveBox: 38.29,            // 12" x 6" standard
  wifi4: 112.79,
  wifi6: 123.74,
  // Battery timers by station count. Node-BT (phone) tops out at 4 stations.
  nodeBT: { 1: 148.91, 2: 213.28, 4: 260.75 },
  node: { 1: 148.91, 2: 213.28, 4: 260.75, 6: 207.41 },
  // Plumbing
  backflow: 147.99,
  regulator: 257.99,
  hoseBib: 13.80,
  shutoff: 35.95,             // ProPress shut-off valve
  cu90: 62.67 / 10,
  cuTee: 52.53 / 5,
  cuCoupling: 53.64 / 10,
  cuFemale: 9.83,
  cuMale: 7.40,
  cuStick: 51.00,             // 3/4" copper, 10 ft
};
// Final customer prices, no tax or markup added.
const FLAT = { fabricPerBox: 10, wirePerFt: 10, head: 10, timerInstall: 350 }; // head = sprinkler head with swing riser + extension
const WIRE_FT = 10; // included per job; more is measured and charged on site at $10 a foot

const sell = (cost) => cost * (1 + TAX) * (1 + PART_MARKUP);
const r2 = (n) => Math.round(n * 100) / 100;

// Poly drip days by valve count; past 5 valves add 1 day per valve.
const POLY_DAYS = [0, 1, 1, 2, 3.5, 4];
const polyDays = (v) => (v <= 5 ? POLY_DAYS[v] : 4 + (v - 5));
const pvcDays = (v) => polyDays(v) * 1.5;
const mixDays = (v) => pvcDays(v) * 1.15;

const DRIP = ['plants', 'trees', 'cactus', 'pots'];
const COUNT_OK = ['10', '20', '30', '40', '50', '60'];
const GRASS_OK = ['200', '400', '600', '800', '1000', '1001'];

// Same counting the page uses (js/irrigation-quiz.js), from the answers.
function counts(a) {
  const types = Array.isArray(a.types) ? a.types.filter((t) => DRIP.includes(t) || t === 'grass') : [];
  const drips = [...new Set(types.filter((t) => DRIP.includes(t)))];
  const c = a.counts && typeof a.counts === 'object' ? a.counts : {};
  const plants = drips.reduce((s, t) => s + (COUNT_OK.includes(String(c[t])) ? Number(c[t]) : 0), 0);
  const grass = types.includes('grass') && GRASS_OK.includes(String(a.grass)) ? Number(a.grass) : 0;
  const area = Math.min(grass, 1000);
  return {
    dv: drips.length, plants, big: grass > 1000,
    gv: grass ? Math.max(1, Math.ceil(area / 200)) : 0,
    heads: grass ? Math.ceil(area / 100) * 3 : 0,
    power: a.power === 'no' ? 'no' : 'yes',
  };
}

function emitterCost(n) {
  if (!n) return 0;
  return n <= 75 ? Math.ceil(n / 25) * C.emit25 : Math.ceil(n / 100) * C.emit100;
}

// Cost of parts (before tax) for one system, plus its flat charges.
function systemCost(k, drip, withGrass) {
  const dv = drip ? k.dv : 0; const gv = withGrass ? k.gv : 0; const v = dv + gv;
  let cost = 0;
  if (drip === 'poly') {
    cost += dv * C.pczValve + Math.ceil(dv * 100 / 100) * 100 * C.polyFt;
    cost += dv * (C.polyAdapter + 4 * C.compTee + 2 * C.compCoupling + 2 * C.comp90 + 2 * C.polyCap);
    cost += emitterCost(k.plants) + 100 * C.spaghettiFt;
  } else if (drip === 'pvc') {
    const risers = Math.ceil(k.plants / 6);
    cost += dv * C.pczValve + Math.ceil(dv * 100 / 20) * C.pvcStick;
    cost += dv * (4 * C.pvcTee + 4 * C.pvc90 + 3 * C.pvcCoupling + 2 * C.pvcCap);
    cost += risers * (C.pvcTeeHalf + C.pvcRedHalf + C.riserBox);
    cost += emitterCost(k.plants) + 200 * C.spaghettiFt;
  }
  if (gv) {
    cost += gv * C.valve + Math.ceil(gv * 150 / 20) * C.pvcStick;
    cost += gv * (4 * C.pvc90 + 3 * C.pvcCoupling + 2 * C.pvcCap);
    cost += k.heads * C.pvcTeeHalf;
  }
  // Valve manifold, glue and shut-off for every job.
  cost += v * (C.pvcTee + C.pvcCoupling + 2 * C.pvcMale) + 2 * C.pvc90 + C.pvcCap + C.pvcStick + C.ballValve + C.primer + C.cement;
  const boxes = Math.max(1, Math.ceil(v / 3));
  cost += boxes * C.valveBox;
  let timers = 0;
  if (k.power !== 'no') {
    let left = v;
    while (left > 0) { cost += left <= 4 ? C.wifi4 : C.wifi6; left -= 6; timers += 1; }
  }
  const flat = timers * FLAT.timerInstall + boxes * FLAT.fabricPerBox + WIRE_FT * FLAT.wirePerFt + (gv ? k.heads * FLAT.head : 0);
  return { cost, flat, v };
}

function systemPrice(k, drip, withGrass, daysFn) {
  const { cost, flat, v } = systemCost(k, drip, withGrass);
  // Plus 1 more labor day ($975) for every valve past the first.
  const days = daysFn(v) + Math.max(0, v - 1);
  return r2(sell(cost) + flat + days * DAY + DELIVERY);
}

// Battery timers (no outlet): fill the zones with the fewest timers, biggest first.
function timerPrice(table, zones) {
  if (!zones) return 0;
  const sizes = Object.keys(table).map(Number).sort((a, b) => a - b);
  const max = sizes[sizes.length - 1];
  let left = zones; let total = 0;
  while (left > 0) {
    const size = left >= max ? max : sizes.find((z) => z >= left);
    total += sell(table[size]) + FLAT.timerInstall; left -= size;
  }
  return r2(total);
}

const PLUMB = {
  'sp-bf-full': { backflow: 1, regulator: 1, hoseBib: 1, shutoff: 1, cu90: 3, cuTee: 2, cuCoupling: 2, cuFemale: 1, cuMale: 3, ft: 7, labor: 700 },
  'sp-bf-reg': { backflow: 1, regulator: 1, hoseBib: 1, cu90: 3, cuTee: 2, cuCoupling: 2, cuFemale: 1, cuMale: 3, ft: 7, labor: 500 },
  'sp-bf-bib': { backflow: 1, hoseBib: 1, cu90: 2, cuTee: 3, cuCoupling: 2, cuMale: 3, ft: 5, labor: 500 },
  'sp-bf-only': { backflow: 1, cu90: 2, cuTee: 2, cuCoupling: 2, cuMale: 2, ft: 3, labor: 250 },
};
function plumbPrice(p) {
  let cost = Math.ceil(p.ft / 10) * C.cuStick;
  Object.keys(p).forEach((key) => { if (C[key]) cost += p[key] * C[key]; });
  return r2(sell(cost) + p.labor);
}

// Flat installed price per valve (Lucas, Dec 18): the first valve costs more, each
// valve after it costs less. Covers parts, labor, Wi-Fi timer, delivery and setup.
const RATE = {
  poly: { first: 2250, more: 1750 },
  pvc: { first: 2950, more: 2100 },
  grass: { first: 3100, more: 2500 },
};
// Mixed jobs: every valve at its own "each more" price, and the first-valve price
// once, from whichever kind has the biggest first-valve step up.
function flatPrice(dv, drip, gv) {
  const kinds = [];
  if (dv) kinds.push([RATE[drip], dv]);
  if (gv) kinds.push([RATE.grass, gv]);
  let total = kinds.reduce((sum, [r, n]) => sum + n * r.more, 0);
  total += Math.max(...kinds.map(([r]) => r.first - r.more));
  return total;
}

// Answers in, final prices out. Over 1,000 sq ft of grass stays "call for pricing".
function quote(a) {
  const k = counts(a || {});
  const systems = {};
  if (!k.big) {
    if (k.dv && !k.gv) {
      systems['irr-poly'] = flatPrice(k.dv, 'poly', 0);
      systems['irr-pvc'] = flatPrice(k.dv, 'pvc', 0);
    } else if (k.gv && !k.dv) {
      systems['irr-spr'] = flatPrice(0, '', k.gv);
    } else if (k.dv && k.gv) {
      systems['irr-mix-poly'] = flatPrice(k.dv, 'poly', k.gv);
      systems['irr-mix-pvc'] = flatPrice(k.dv, 'pvc', k.gv);
    }
  }
  const plumbing = {};
  Object.keys(PLUMB).forEach((id) => { plumbing[id] = plumbPrice(PLUMB[id]); });
  const zones = k.dv + k.gv;
  const timers = k.power === 'no' && !k.big ? { 'sp-node-bt': timerPrice(C.nodeBT, zones), 'sp-node': timerPrice(C.node, zones) } : {};
  return { systems, plumbing, timers };
}

module.exports = { quote };
