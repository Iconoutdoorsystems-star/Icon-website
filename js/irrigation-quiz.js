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
   - "New or existing" and "Where" are asked but don't change the package. */
(function () {
  const box = document.getElementById('irrQuiz');
  if (!box) return;
  const KEY = 'iconIrrQuiz';
  const A = Object.assign({ types: [], counts: {}, grass: '', age: '', areas: [], high: '', done: false }, JSON.parse(sessionStorage.getItem(KEY) || '{}'));
  const save = () => sessionStorage.setItem(KEY, JSON.stringify(A));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const TYPES = [['plants', 'Plants'], ['trees', 'Trees'], ['cactus', 'Cactus'], ['pots', 'Potted plants'], ['grass', 'Grass']];
  const DRIP = ['plants', 'trees', 'cactus', 'pots'];
  const COUNTS = [['10', '1 to 10'], ['20', '11 to 20'], ['30', '21 to 30'], ['40', '31 to 40'], ['50', '41 to 50'], ['60', '50+']];
  const GRASS = [['200', 'Up to 200'], ['400', '200 to 400'], ['600', '400 to 600'], ['800', '600 to 800'], ['1000', '800 to 1,000'], ['1001', 'Over 1,000']];
  const AGES = [['new', 'New'], ['existing', 'Existing'], ['both', 'Both']];
  const AREAS = [['front', 'Front yard'], ['side', 'Side yards'], ['back', 'Backyard'], ['walls', 'Retaining or planter walls']];
  const NAME = { plants: 'plants', trees: 'trees', cactus: 'cactus', pots: 'potted plants' };

  const chips = (q, list, picked, multi) => `<div class="iq-chips" role="${multi ? 'group' : 'radiogroup'}">${list.map(([v, t]) => {
    const on = multi ? picked.includes(v) : picked === v;
    return `<button type="button" class="iq-chip${on ? ' is-on' : ''}" data-q="${q}" data-v="${v}" role="${multi ? 'checkbox' : 'radio'}" aria-checked="${on}">${esc(t)}</button>`;
  }).join('')}</div>`;

  const drips = () => A.types.filter((t) => DRIP.includes(t));
  const hasGrass = () => A.types.includes('grass');
  const countsDone = () => drips().every((t) => A.counts[t]) && (!hasGrass() || A.grass);
  const ready = () => A.types.length && countsDone() && A.age && A.areas.length && (!A.areas.includes('walls') || A.high);

  function draw() {
    let h = `<div class="iq-step"><h2 class="iq-q"><span>1</span> What needs water?</h2><p class="iq-help">Pick all that apply.</p>${chips('types', TYPES, A.types, true)}</div>`;
    if (A.types.length) {
      h += `<div class="iq-step"><h2 class="iq-q"><span>2</span> About how many?</h2><p class="iq-help">A close guess is fine. No need to count.</p>`;
      drips().forEach((t) => { h += `<p class="iq-sub">How many ${NAME[t]}?</p>${chips('count-' + t, COUNTS, A.counts[t] || '', false)}`; });
      if (hasGrass()) h += `<p class="iq-sub">About how many square feet of grass?</p>${chips('grass', GRASS, A.grass, false)}`;
      h += '</div>';
    }
    if (A.types.length && countsDone()) {
      h += `<div class="iq-step"><h2 class="iq-q"><span>3</span> Are they new, existing, or both?</h2>${chips('age', AGES, A.age, false)}</div>`;
    }
    if (A.age) {
      h += `<div class="iq-step"><h2 class="iq-q"><span>4</span> What areas are getting water?</h2><p class="iq-help">Pick all that apply.</p>${chips('areas', AREAS, A.areas, true)}`;
      if (A.areas.includes('walls')) h += `<p class="iq-sub">Are any planter walls higher than the house?</p>${chips('high', [['yes', 'Yes'], ['no', 'No']], A.high, false)}`;
      h += '</div>';
    }
    h += `<div class="iq-go"><button type="button" class="btn btn-solid" id="iqGo"${ready() ? '' : ' disabled'}>Show my system</button></div>`;
    box.innerHTML = `<div class="iq-card">${h}</div>`;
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
      'Hunter Wi-Fi timer, mounted on the wall and set up on your phone',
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
    if (dv || gv) {
      const kind = dv && gv ? 'PVC drip & sprinkler system' : dv ? 'PVC drip system' : 'PVC sprinkler system';
      const pvcDrip = dv ? [`Up to ${ft(dv * 150)} ft of PVC pipe for the drip`, `${plural(risers, 'riser')} with 6-port outlet heads`, `${plural(risers, 'in-ground riser cover')}`, ...emitters, 'Up to 200 ft of 1/8" emitter tubing'] : [];
      out['irr-pvc'] = { name: zones(dv + gv, kind), parts: [...dripValves, ...pvcDrip, ...grassParts, ...common(dv + gv)], custom: big };
    }
    if (dv && gv) {
      out['irr-mix'] = { name: zones(dv + gv, 'mixed irrigation system'), parts: [...dripValves, `Up to ${ft(dv * 150)} ft of poly pipe for the drip`, ...emitters, 'Up to 100 ft of 1/8" emitter tubing', ...grassParts, ...common(dv + gv)], custom: big };
    }
    const best = dv && gv ? 'irr-mix' : dv ? 'irr-poly' : 'irr-pvc';
    return { out, best, big };
  }

  // ---------- Show the result on the system cards ----------
  function apply(pick) {
    const B = window.iconBuilder; if (!B) return;
    const root = document.getElementById('builder');
    const { out, best, big } = plan();
    window.irrPlan = A.done ? out : {};
    document.body.classList.toggle('irr-locked', !A.done);
    ['irr-poly', 'irr-pvc', 'irr-mix'].forEach((id) => {
      const card = root.querySelector(`.bld-item[data-id="${id}"]`); if (!card) return;
      const sec = card.closest('.bld-tier');
      const p = A.done && out[id];
      sec.classList.toggle('irr-nomatch', A.done && !p);
      sec.classList.toggle('irr-best', A.done && id === best);
      card.querySelectorAll('.bld-details, .iq-best, .iq-nomatch').forEach((e) => e.remove());
      const nm = card.querySelector('.bld-name');
      nm.textContent = p ? p.name : B.all[id].name;
      if (p) {
        nm.insertAdjacentHTML('beforebegin', id === best ? '<p class="iq-best">Best fit for you</p>' : '');
        card.querySelector('.bld-art').insertAdjacentHTML('afterend', `<ul class="bld-details">${p.parts.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`);
        const tag = card.querySelector('.bld-ptag'); if (tag) tag.textContent = p.custom ? 'Call for custom pricing' : 'Call for pricing';
      } else if (A.done) {
        card.querySelector('.bld-art').insertAdjacentHTML('afterend', '<p class="iq-nomatch">Not a match for what you picked</p>');
      }
      if (!p && B.qty[id]) B.setQty(id, 0);
    });
    if (pick && out[best]) {
      ['irr-poly', 'irr-pvc', 'irr-mix'].forEach((id) => B.setQty(id, id === best ? 1 : 0));
    }
    const note = document.getElementById('iqBig');
    if (note) note.hidden = !(A.done && big);
    B.update();
  }

  box.addEventListener('click', (e) => {
    const c = e.target.closest('.iq-chip');
    if (c) {
      const q = c.dataset.q; const v = c.dataset.v;
      if (q === 'types' || q === 'areas') { const l = A[q]; const i = l.indexOf(v); if (i >= 0) l.splice(i, 1); else l.push(v); }
      else if (q.startsWith('count-')) A.counts[q.slice(6)] = v;
      else A[q] = v;
      if (A.done) { A.done = false; apply(false); }
      save(); draw(); return;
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
