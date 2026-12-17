/* Irrigation questions. The visitor says what needs water, about how many,
   and where. From that we work out the zones and parts for the poly, PVC and
   mixed systems, fill in those cards and unlock them. The answers are saved in
   sessionStorage ("iconIrrQuiz") so they stay when the page reloads.
   Rules (from Icon):
   - Drip: 1 zone valve (with filter and pressure regulator) per plant type picked.
     Each drip valve gets up to 150 ft of pipe (poly or PVC).
   - Emitters by total plants: up to 20 -> 25 pack, up to 50 -> 50 pack, over 50 -> 100 pack.
   - PVC drip: 1 riser per 6 plants (6 ports each), each with a port head and an in-ground cover.
   - Grass: 1 valve per 200 sq ft, 3 sprinkler heads (swing riser + extension) per 100 sq ft,
     up to 300 ft of PVC per grass valve. Over 1,000 sq ft: call for custom pricing.
   - "New or existing" and "Where" are asked but don't change the package.
   - Only the system(s) that fit stay clear: drip only -> poly or PVC; grass only -> PVC; both -> mixed.
   - Plumbing shows only if they need plumbing work. Timers show only if the timer
     can't plug in: phone -> Hunter Node-BT, no phone -> Hunter Node digital, sized
     to the zones (1, 2, 4 or 6 station). Leak detection meter shows once the system is picked. */
(function () {
  const box = document.getElementById('irrQuiz');
  if (!box) return;
  const KEY = 'iconIrrQuiz';
  const A = Object.assign({ types: [], counts: {}, grass: '', age: '', areas: [], high: '', power: '', phone: '', plumb: '', ok1: false, ok4: false, done: false }, JSON.parse(sessionStorage.getItem(KEY) || '{}'));
  const save = () => sessionStorage.setItem(KEY, JSON.stringify(A));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const TYPES = [['plants', 'Plants'], ['trees', 'Trees'], ['cactus', 'Cactus'], ['pots', 'Potted plants'], ['grass', 'Grass']];
  const DRIP = ['plants', 'trees', 'cactus', 'pots'];
  const COUNTS = [['10', '1 to 10'], ['20', '11 to 20'], ['30', '21 to 30'], ['40', '31 to 40'], ['50', '41 to 50'], ['60', '50+']];
  const GRASS = [['200', 'Up to 200'], ['400', '200 to 400'], ['600', '400 to 600'], ['800', '600 to 800'], ['1000', '800 to 1,000'], ['1001', 'Over 1,000']];
  const AGES = [['new', 'New plants'], ['existing', 'Existing plants'], ['both', 'A mix of new and existing']];
  const AREAS = [['front', 'Front yard'], ['side', 'Side yards'], ['back', 'Backyard'], ['walls', 'Retaining or planter walls']];
  const NAME = { plants: 'plants', trees: 'trees', cactus: 'cactus', pots: 'potted plants' };

  const YN = [['yes', 'Yes'], ['no', 'No']];
  const open = {}; // multi-pick questions: true while "+ Add more" is showing every option
  // Once something is picked, the other options go away. Tap the pick again to undo it
  // and bring them all back. Multi-pick questions also get "+ Add more".
  const chips = (q, list, picked, multi) => {
    const isOn = (v) => (multi ? picked.includes(v) : picked === v);
    const any = list.some(([v]) => isOn(v));
    const show = list.filter(([v]) => !any || isOn(v) || (multi && open[q]));
    const more = multi && any && !open[q] && list.some(([v]) => !isOn(v));
    return `<div class="iq-chips" role="${multi ? 'group' : 'radiogroup'}">${show.map(([v, t]) => `<button type="button" class="iq-chip${isOn(v) ? ' is-on' : ''}" data-q="${q}" data-v="${v}" role="${multi ? 'checkbox' : 'radio'}" aria-checked="${isOn(v)}">${esc(t)}</button>`).join('')}${more ? `<button type="button" class="iq-chip iq-more" data-more="${q}">+ Add more</button>` : ''}</div>`;
  };

  const drips = () => A.types.filter((t) => DRIP.includes(t));
  const hasGrass = () => A.types.includes('grass');
  const countsDone = () => drips().every((t) => A.counts[t]) && (!hasGrass() || A.grass);
  const areasDone = () => A.areas.length && (!A.areas.includes('walls') || A.high);
  const powerDone = () => A.power === 'yes' || A.power === 'unsure' || (A.power === 'no' && A.phone);
  const ready = () => A.types.length && A.ok1 && countsDone() && A.age && areasDone() && A.ok4 && powerDone() && A.plumb;

  // One step at a time. Answered steps become short summary rows (with Edit) above it.
  let editing = 0; // step number being changed, 0 = none
  const label = (list, v) => (list.find((x) => x[0] === v) || [, ''])[1];
  const COUNT_LABEL = { plants: 'Plant count', trees: 'Tree count', cactus: 'Cactus count', pots: 'Potted plant count' };
  const sub = (lbl, html) => `<div class="iq-subq"><p class="iq-sub">${lbl}</p>${html}</div>`;
  const STEPS = [
    { n: 1, q: 'What needs water?', row: 'What needs water?', edit: 'Edit type', done: () => A.types.length && A.ok1,
      say: () => A.types.map((t) => label(TYPES, t)).join(', '),
      body: () => chips('types', TYPES, A.types, true) + (A.types.length ? '<div class="iq-next"><button type="button" class="btn btn-solid" data-next="1">Next</button></div>' : '') },
    { n: 2, q: 'About how many?', row: 'How many?', edit: 'Edit count', done: () => A.types.length && countsDone(),
      say: () => [...drips().map((t) => `${COUNT_LABEL[t]}: ${label(COUNTS, A.counts[t])}`), ...(hasGrass() ? [`Grass: ${label(GRASS, A.grass)} sq ft`] : [])].join('  ·  '),
      body: () => `<div class="iq-subs">${drips().map((t) => sub(COUNT_LABEL[t], chips('count-' + t, COUNTS, A.counts[t] || '', false))).join('')}${hasGrass() ? sub('Grass size (sq ft)', chips('grass', GRASS, A.grass, false)) : ''}</div>` },
    { n: 3, q: 'Are your plants new, existing, or a mix?', row: 'New or existing?', edit: 'Edit type', done: () => !!A.age,
      say: () => label(AGES, A.age), body: () => chips('age', AGES, A.age, false) },
    { n: 4, q: 'What areas are getting water?', row: 'Areas', done: () => areasDone() && A.ok4,
      say: () => A.areas.map((a) => label(AREAS, a)).join(', ') + (A.areas.includes('walls') ? `  ·  Walls higher than the house: ${label(YN, A.high)}` : ''),
      body: () => chips('areas', AREAS, A.areas, true) + (A.areas.includes('walls') ? sub('Are any walls higher than the house?', chips('high', YN, A.high, false)) : '') + (areasDone() ? '<div class="iq-next"><button type="button" class="btn btn-solid" data-next="4">Next</button></div>' : '') },
    { n: 5, q: 'Can the irrigation timer plug into electricity?', row: 'Timer power', done: powerDone,
      say: () => (A.power === 'yes' ? 'Yes, it can plug in' : A.power === 'unsure' ? 'Unsure' : `No outlet  ·  Phone timer: ${label(YN, A.phone)}`),
      body: () => chips('power', [...YN, ['unsure', 'Unsure']], A.power, false) + (A.power === 'no' ? sub('Do you want the timer to connect to your phone?', chips('phone', YN, A.phone, false)) : '') },
    { n: 6, q: 'Do you need plumbing work?', row: 'Plumbing work', done: () => !!A.plumb,
      say: () => label(YN, A.plumb), body: () => chips('plumb', YN, A.plumb, false) },
  ];
  const curStep = () => editing || (STEPS.find((x) => !x.done()) || { n: 7 }).n;
  function draw() {
    const cur = curStep();
    let rows = ''; let now = '';
    STEPS.forEach((x) => {
      if (x.n === cur) {
        now = `<div class="iq-step iq-now"><p class="iq-kick">Step ${x.n} of 6</p><h2 class="iq-q">${x.q}</h2><div class="iq-body">${x.body()}</div>${editing === 2 || editing === 5 ? '<div class="iq-next"><button type="button" class="btn btn-solid" data-done="1">Done</button></div>' : ''}</div>`;
        rows += now; now = '';
      } else if (x.done() && (x.n < cur || editing)) {
        rows += `<div class="iq-row"><span class="iq-row-q">${x.row}</span><span class="iq-row-a">${esc(x.say())}</span><button type="button" class="iq-edit" data-edit="${x.n}">${x.edit || 'Edit'}</button></div>`;
      }
    });
    const go = cur === 7 ? `<div class="iq-go"><button type="button" class="btn btn-solid" id="iqGo">Show my system</button></div>` : '';
    box.innerHTML = `<div class="iq-card${cur === 7 ? ' is-all' : ''}">${rows}${go}</div>`;
  }

  // ---------- Package math ----------
  const plural = (n, one, many) => `${n} ${n === 1 ? one : (many || one + 's')}`;
  const ft = (n) => n.toLocaleString('en-US');
  function plan() {
    const d = drips(); const dv = d.length;
    const plantsN = d.reduce((s, t) => s + Number(A.counts[t] || 0), 0);
    const emit = plantsN <= 20 ? 25 : plantsN <= 50 ? 50 : 100;
    const risers = Math.ceil(plantsN / 6);
    const sq = Number(A.grass || 0); const big = sq > 1000;
    const gArea = Math.min(sq, 1000);
    const gv = hasGrass() ? Math.max(1, Math.ceil(gArea / 200)) : 0;
    const heads = hasGrass() ? Math.ceil(gArea / 100) * 3 : 0;
    const common = (valves) => [
      plural(Math.max(1, Math.ceil(valves / 3)), 'new valve box', 'new valve boxes'),
      'Valve wire to connect your valves to the timer',
      'All fittings and parts to connect it: glue, Teflon tape, PVC fittings, couplers and end caps',
      A.power === 'no' ? 'Battery timer for a spot with no power (in Timers below)' : 'Hunter Wi-Fi timer, mounted on the wall and set up on your phone',
    ];
    const dripValves = dv ? [`${plural(dv, 'drip zone valve')} with a filter and pressure regulator`] : [];
    const grassParts = gv ? [
      `${plural(gv, 'grass zone valve')}`,
      `Up to ${ft(gv * 300)} ft of PVC pipe for the grass`,
      `${heads} sprinkler heads with swing risers and extensions`,
    ] : [];
    const emitters = dv ? [`${emit}-pack of drip emitters`] : [];
    const zones = (n, kind) => `${n}-zone ${kind}`;
    const out = {};
    if (dv && !hasGrass()) {
      out['irr-poly'] = { name: zones(dv, 'poly drip system'), parts: [...dripValves, `Up to ${ft(dv * 150)} ft of poly pipe`, ...emitters, 'Up to 100 ft of 1/8" emitter tubing', ...common(dv)] };
    }
    if ((dv || gv) && !(dv && gv)) {
      const kind = dv && gv ? 'PVC drip & sprinkler system' : dv ? 'PVC drip system' : 'PVC sprinkler system';
      const pvcDrip = dv ? [`Up to ${ft(dv * 150)} ft of PVC pipe for the drip`, `${plural(risers, 'riser')} with 6-port outlet heads`, `${plural(risers, 'in-ground riser cover')}`, ...emitters, 'Up to 200 ft of 1/8" emitter tubing'] : [];
      out['irr-pvc'] = { name: zones(dv + gv, kind), parts: [...dripValves, ...pvcDrip, ...grassParts, ...common(dv + gv)], custom: big };
    }
    if (dv && gv) {
      out['irr-mix'] = { name: zones(dv + gv, 'mixed irrigation system'), parts: [...dripValves, `Up to ${ft(dv * 150)} ft of poly pipe for the drip`, ...emitters, 'Up to 100 ft of 1/8" emitter tubing', ...grassParts, ...common(dv + gv)], custom: big };
    }
    const best = dv && gv ? 'irr-mix' : dv ? 'irr-poly' : 'irr-pvc';
    return { out, best, big, zones: dv + gv };
  }

  // ---------- Show the result on the system cards ----------
  function apply(pick) {
    const B = window.iconBuilder; if (!B) return;
    const root = document.getElementById('builder');
    // Poly, PVC and mixed sit side by side so prices are easy to compare.
    if (!root.querySelector('.irr-systems')) {
      const secs = ['sec-poly-drip-irrigation', 'sec-pvc-irrigation', 'sec-mixed-irrigation'].map((x) => document.getElementById(x)).filter(Boolean);
      if (secs.length) { const w = document.createElement('div'); w.className = 'irr-systems'; secs[0].before(w); secs.forEach((x) => w.appendChild(x)); }
    }
    const { out, best, big, zones } = plan();
    window.irrPlan = A.done ? out : {};
    const off = (sid, isOff, msg) => {
      const sec = document.getElementById(sid); if (!sec) return;
      sec.classList.toggle('irr-off', isOff); sec.dataset.off = msg;
      if (isOff) sec.querySelectorAll('.bld-item[data-id]').forEach((c) => { if (B.qty[c.dataset.id]) B.setQty(c.dataset.id, 0); });
    };
    off('sec-plumbing', !(A.done && A.plumb === 'yes'), A.done ? 'Not needed for what you picked' : 'Answer the questions above to see these');
    off('sec-timers', !(A.done && A.power === 'no'), !A.done ? 'Answer the questions above to see these' : A.power === 'unsure' ? 'Your tech will check your power on site' : 'Not needed. Your timer can plug in');
    off('sec-leak-detection-meter', !A.done, 'Answer the questions above to see this');
    // Timers: show the one that fits (phone or not), sized to the zones.
    const st = zones <= 1 ? 1 : zones <= 2 ? 2 : zones <= 4 ? 4 : zones <= 6 ? 6 : 0;
    [['sp-node-bt', 'yes', 'Hunter Node-BT'], ['sp-node', 'no', 'Hunter Node digital']].forEach(([id, ph, nm]) => {
      const c = root.querySelector(`.bld-item[data-id="${id}"]`); if (!c) return;
      const show = !A.done || A.power !== 'no' || A.phone === ph;
      c.style.display = show ? '' : 'none'; if (!show && B.qty[id]) B.setQty(id, 0);
      const name = A.done && A.power === 'no' && show ? (st ? `${nm} ${st}-station timer` : `${nm} timers for ${zones} zones`) : B.all[id].name;
      c.querySelector('.bld-name').textContent = name;
      if (A.done && A.power === 'no' && show) window.irrPlan[id] = { name, parts: [] };
    });
    document.body.classList.toggle('irr-locked', !A.done);
    ['irr-poly', 'irr-pvc', 'irr-mix'].forEach((id) => {
      const card = root.querySelector(`.bld-item[data-id="${id}"]`); if (!card) return;
      const sec = card.closest('.bld-tier');
      const p = A.done && out[id];
      sec.classList.toggle('irr-off', !p); sec.dataset.off = A.done ? 'Not a match for what you picked' : 'Answer the questions above to see this system';
      sec.classList.toggle('irr-best', A.done && id === best);
      card.querySelectorAll('.bld-details, .iq-best, .iq-nomatch').forEach((e) => e.remove());
      const nm = card.querySelector('.bld-name');
      nm.textContent = p ? p.name : B.all[id].name;
      if (p) {
        const tag = card.querySelector('.bld-ptag'); if (tag) tag.textContent = p.custom ? 'Call for custom pricing' : 'Call for pricing';
      }
      if (!p && B.qty[id]) B.setQty(id, 0);
    });
    if (pick && out[best]) {
      ['irr-poly', 'irr-pvc', 'irr-mix'].forEach((id) => B.setQty(id, id === best ? 1 : 0));
    }
    B.update();
  }

  const unlock = () => { if (A.done) { A.done = false; apply(false); } };
  box.addEventListener('click', (e) => {
    const m = e.target.closest('[data-more]');
    if (m) { open[m.dataset.more] = true; draw(); return; }
    const ed = e.target.closest('[data-edit]');
    if (ed) { editing = Number(ed.dataset.edit); unlock(); save(); draw(); return; }
    if (e.target.closest('[data-done]')) { const x = STEPS[editing - 1]; if (!x || x.done()) editing = 0; save(); draw(); return; }
    const nx = e.target.closest('[data-next]');
    if (nx) { A['ok' + nx.dataset.next] = true; if (editing == nx.dataset.next) editing = 0; save(); draw(); return; }
    const c = e.target.closest('.iq-chip');
    if (c) {
      const q = c.dataset.q; const v = c.dataset.v;
      if (q === 'types' || q === 'areas') { const l = A[q]; const i = l.indexOf(v); if (i >= 0) l.splice(i, 1); else l.push(v); open[q] = false; A[q === 'types' ? 'ok1' : 'ok4'] = false; }
      else if (q.startsWith('count-')) A.counts[q.slice(6)] = A.counts[q.slice(6)] === v ? '' : v;
      else A[q] = A[q] === v ? '' : v;
      // A single-answer step closes as soon as it's answered.
      if (editing && (editing === 3 || editing === 6) && STEPS[editing - 1].done()) editing = 0;
      unlock(); save(); draw(); return;
    }
    if (e.target.closest('#iqGo') && ready()) {
      A.done = true; save(); apply(true);
      const sec = document.querySelector('.bld-tier.irr-best');
      if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
  const edit = document.getElementById('iqEdit');
  if (edit) edit.addEventListener('click', () => box.scrollIntoView({ behavior: 'smooth', block: 'start' }));

  draw();
  if (window.iconBuilder) apply(false); else document.addEventListener('builder:ready', () => apply(false), { once: true });
})();
