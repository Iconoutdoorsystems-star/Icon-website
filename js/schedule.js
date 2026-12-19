/* Booking flow: Package / Date & time / Your details.
   Availability comes from /api/availability (reads the Icon Google
   Calendar). If that isn't set up yet, the calendar falls back to the
   normal work-week windows from data/packages.json so the page still works;
   /api/create-booking re-checks the real calendar before anything is saved. */
(async function () {
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const data = await fetch('data/packages.json').then((r) => r.json());
  const cfg = data.schedule;

  const state = {
    service: params.get('service'),
    type: params.get('type'),
    packageId: params.get('package'),
    date: null,
    windowId: null,
    month: null, // { y, m } (m 0-based)
    days: {}, // iso -> [windowIds]
    sample: false,
    addons: null, // null = not asked yet, otherwise the list of add-on ids picked
  };

  // ---------- Square card form (fixed-price packages only) ----------
  // Shown only when /api/square-config says Square is set up. Until then
  // bookings go through unpaid, exactly as before.
  const pay = { cfg: null, card: null, loading: null };
  const loadScript = (src) => new Promise((ok, fail) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = fail; document.head.appendChild(s); });
  async function setupPayment() {
    const c = cart();
    const needs = !!(c && c.fixed);
    if (!needs) { $('payBox').hidden = true; return; }
    if (!pay.cfg) pay.cfg = await fetch('/api/square-config').then((r) => (r.ok ? r.json() : { enabled: false })).catch(() => ({ enabled: false }));
    if (!pay.cfg.enabled) { $('payBox').hidden = true; return; }
    $('payBox').hidden = false;
    if (pay.card) return;
    if (!pay.loading) {
      pay.loading = (async () => {
        await loadScript(pay.cfg.env === 'production' ? 'https://web.squarecdn.com/v1/square.js' : 'https://sandbox.web.squarecdn.com/v1/square.js');
        const payments = window.Square.payments(pay.cfg.appId, pay.cfg.locationId);
        const card = await payments.card({ style: { input: { color: '#f2ede4' }, 'input::placeholder': { color: '#8d877d' }, '.input-container': { borderColor: '#3a3f46', borderRadius: '8px' }, '.input-container.is-focus': { borderColor: '#f2ede4' } } });
        await card.attach('#cardBox');
        pay.card = card;
      })().catch((e) => { pay.loading = null; console.error(e); $('payNote').textContent = 'The card form didn\'t load. Please refresh the page, or call us to book.'; });
    }
    await pay.loading;
  }
  const paying = () => !$('payBox').hidden;
  function bookLabel() { const c = cart(); return paying() && c ? `Pay ${money(c.total)} & book` : 'Book my visit'; }

  // ---------- helpers ----------
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
  const azToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Phoenix' }); // YYYY-MM-DD
  const addDays = (isoDate, n) => { const [y, m, d] = isoDate.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d + n)); return iso(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()); };
  const dateLabel = (isoDate) => { const [y, m, d] = isoDate.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }); };
  const pkg = () => {
    const s = data.services[state.service]; if (!s || s.hidden) return null;
    const t = s.types[state.type]; if (!t) return null;
    const p = t.packages.find((x) => x.id === state.packageId); if (!p) return null;
    return { s, t, p };
  };
  const money = (n) => '$' + (Math.round(n * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const addonsOf = () => { const i = pkg(); const l = i && Array.isArray(i.t.addons) ? i.t.addons.filter((x) => !x.hidden) : []; return l.length ? l : null; };
  const pickedAddons = () => (addonsOf() || []).filter((a) => (state.addons || []).includes(a.id));
  // Cart: the package plus the add-on (if they took it). Fixed-price
  // packages (repair call-outs) have a real total; others are a starting price.
  const cart = () => {
    const i = pkg(); if (!i) return null;
    const lines = [];
    // Fixed price (repair call-out) or a deposit (maintenance) is paid online.
    const dep = typeof i.p.deposit === 'number';
    const fixed = typeof i.p.price === 'number' || dep;
    lines.push([dep ? `${i.p.name} ${i.p.depositLabel || 'deposit'}` : i.p.name, dep ? i.p.deposit : fixed ? i.p.price : i.p.startingAt]);
    pickedAddons().forEach((a) => lines.push([a.name, a.price]));
    let total = lines.reduce((n, l) => n + (typeof l[1] === 'number' ? l[1] : 0), 0);
    // Promo code: a fixed price comes down right away. A deposit stays the
    // same and the savings come off the final bill (shown in the cart).
    let savings = 0;
    if (state.promo && fixed && !dep) {
      savings = r2(total * state.promo.percent / 100);
      lines.push([`Promo ${state.promo.code} (${state.promo.percent}% off)`, -savings]);
      total = r2(total - savings);
    }
    return { lines, total, fixed, dep, savings };
  };
  const r2 = (x) => Math.round(x * 100) / 100;
  // Known promo codes. The server checks the code again before charging.
  const PROMOS = { LUCKYICON: 10 };
  const findPromo = (code) => { const k = String(code || '').trim().toUpperCase().replace(/\s+/g, ''); return PROMOS[k] ? { code: k, percent: PROMOS[k] } : null; };
  const winLabel = (id) => (cfg.windows.find((w) => w.id === id) || {}).label || '';

  function setStep(step) {
    ['Package', 'Addon', 'Date', 'Details', 'Done'].forEach((s) => { const el = $('step' + s); if (el) el.hidden = s.toLowerCase() !== step; });
    const hasAddon = !!addonsOf();
    $('st-addon').hidden = !hasAddon;
    $('sep-addon').hidden = !hasAddon;
    const order = ['package', 'addon', 'date', 'details'];
    order.forEach((s, i) => {
      const el = $('st-' + s);
      el.className = s === step ? 'on' : order.indexOf(step) > i || step === 'done' ? 'done' : '';
    });
    $('stepTitle').textContent = step === 'package' ? 'Choose your package.' : step === 'addon' ? 'Want to add a check?' : step === 'details' ? 'Almost done.' : step === 'done' ? 'See you soon.' : 'Find a time that works.';
    if (state.service) document.body.setAttribute('data-service', state.service);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ---------- step 1: package picker ----------
  function fillSelect(sel, entries, value) {
    sel.innerHTML = entries.map(([v, label]) => `<option value="${esc(v)}"${v === value ? ' selected' : ''}>${esc(label)}</option>`).join('');
  }
  function refreshPicker() {
    const sKeys = Object.keys(data.services).filter((k) => !data.services[k].hidden);
    if (!data.services[state.service]) state.service = sKeys[0];
    fillSelect($('pService'), sKeys.map((k) => [k, data.services[k].name]), state.service);
    const types = data.services[state.service].types;
    if (!types[state.type]) state.type = Object.keys(types)[0];
    fillSelect($('pType'), Object.keys(types).map((k) => [k, types[k].name]), state.type);
    const pk = types[state.type].packages;
    if (!pk.find((p) => p.id === state.packageId)) state.packageId = pk[0].id;
    fillSelect($('pPackage'), pk.map((p) => [p.id, p.name + (typeof p.price === 'number' ? ` — ${money(p.price)}` : typeof p.deposit === 'number' ? ` — ${money(p.deposit)} deposit` : typeof p.startingAt === 'number' ? ` — from ${money(p.startingAt)}` : '')]), state.packageId);
    document.body.setAttribute('data-service', state.service);
  }
  $('pService').addEventListener('change', (e) => { state.service = e.target.value; refreshPicker(); });
  $('pType').addEventListener('change', (e) => { state.type = e.target.value; refreshPicker(); });
  $('pPackage').addEventListener('change', (e) => { state.packageId = e.target.value; });
  $('pkgContinue').addEventListener('click', () => { state.addons = null; state.editAddonsFrom = null; nextAfterPackage(); });

  // ---------- add-on (repair call-outs offer an inspection) ----------
  function nextAfterPackage() {
    if (addonsOf() && state.addons === null) startAddonStep(); else startDateStep();
  }
  function startAddonStep() {
    const i = pkg();
    if (state.addons === null) state.addons = [];
    $('addonFor').textContent = `You picked: ${i.s.name} ${i.p.name.toLowerCase()} (${money(i.p.price)}).`;
    renderAddons();
    setStep('addon');
  }
  function renderAddons() {
    $('addonList').innerHTML = addonsOf().map((a) => {
      const on = state.addons.includes(a.id);
      return `<div class="addon-card${on ? ' on' : ''}">
        <div>
          <h3>${esc(a.name)}</h3>
          <p class="muted">${esc(a.blurb || '')}</p>
        </div>
        <div class="addon-side">
          <p class="addon-price">${typeof a.listPrice === 'number' ? `<s class="pkg-was">${money(a.listPrice)}</s> ` : ''}${money(a.price)}</p>
          <button type="button" class="btn btn-solid btn-pay addon-toggle${on ? ' is-on' : ''}" data-addon="${esc(a.id)}" aria-pressed="${on}">${on ? 'Added ✓' : 'Add'}</button>
        </div>
      </div>`;
    }).join('');
    $('addonYes').textContent = state.editAddonsFrom ? 'Confirm' : state.addons.length ? 'Continue' : 'Skip';
  }
  $('addonList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-addon]'); if (!b) return;
    const id = b.dataset.addon;
    state.addons = state.addons.includes(id) ? state.addons.filter((x) => x !== id) : state.addons.concat(id);
    renderAddons();
  });
  $('addonYes').addEventListener('click', () => {
    const from = state.editAddonsFrom; state.editAddonsFrom = null;
    startDateStep();
    // Came here from "Change add-ons": go back to where they were, with the new total.
    if (from === 'details' && state.date && state.windowId) $('dateContinue').click();
  });
  // Lighting build from lighting-builder.html (an estimate, not paid online).
  const buildOf = () => {
    if (state.packageId !== 'build') return null;
    try { const b = JSON.parse(sessionStorage.getItem('iconBuild') || 'null'); return b && b.lines && b.lines.length && (b.service || 'lighting') === state.service ? b : null; } catch (e) { return null; }
  };
  const buildText = () => {
    const b = buildOf(); if (!b) return undefined;
    if (b.custom) return b.lines.map((l) => `${l.qty ? l.qty + ' x ' : ''}${l.group ? l.group + ' ' : ''}${l.name}`).join('\n') + `\n${b.message || 'Call to confirm custom pricing'}`;
    return b.lines.map((l) => (l.incl && !l.price ? `${l.qty ? l.qty + ' x ' : ''}${l.name} (${(l.tag || 'included').toLowerCase()})` : `${l.qty} x ${l.group} ${l.name} = ${money(l.lineTotal ?? l.qty * l.price)}`)).join('\n') + `\nEstimated total: ${money(b.total)}`;
  };
  // Irrigation: the leak detection meter is offered here, as an add-on to the cart.
  const LEAK = { id: 'sp-flume', name: 'Leak detection meter, installed and set up', qty: 1, price: 676.92, photo: 'assets/img/irrigation/flume-kit.webp' };
  const cartExtra = (b) => {
    if (state.service !== 'irrigation') return '';
    const on = b.lines.some((l) => l.id === LEAK.id);
    return `<div class="cart-addon${on ? ' is-on' : ''}"><img src="${LEAK.photo}" alt="" width="64" height="64" loading="lazy"><div><p class="cart-addon-t">Add a leak detection meter</p><p class="cart-addon-s">Watch your water use and get leak alerts on your phone. $676.92 installed and set up.</p></div><button type="button" class="cart-addon-btn" id="cartLeak" aria-pressed="${on}">${on ? '✓ Added' : 'Add'}</button></div>`;
  };
  function renderCart() {
    const c = cart(); const el = $('sideCart');
    const b = buildOf();
    if (b) {
      el.innerHTML = b.lines.map((l) => `<div><span>${l.qty ? `${l.qty} × ` : ''}${esc(l.name)}${l.group ? `<small>${esc(l.group)}</small>` : ''}</span><span>${b.custom ? '' : l.incl && !l.price ? (l.tag || 'Included') : money(l.lineTotal ?? l.qty * l.price)}</span></div>`).join('') +
        (b.custom ? `<div class="cart-total"><span>${esc(b.message || 'Call to confirm custom pricing')}</span><span></span></div>` + (c && c.fixed ? `<div class="cart-total cart-due"><span>Deposit due today</span><span>${money(c.total)}</span></div>` : '') + `<a class="cart-edit" href="${state.service}-builder.html">Change my picks</a>` : '') +
        (b.custom ? '' : (b.was > b.total ? `<div class="cart-was"><span>Limited time offer</span><s>${money(b.was)}</s></div>` : '') +
        (state.promo ? `<div class="cart-promo"><span>Promo ${esc(state.promo.code)} (${state.promo.percent}% off)</span><span>−${money(r2(b.total * state.promo.percent / 100))}</span></div>` : '') +
        `<div class="cart-total"><span>Your price</span><span>${money(state.promo ? r2(b.total - r2(b.total * state.promo.percent / 100)) : b.total)}</span></div>` +
        (state.promo ? `<p class="cart-save">You save ${money(r2(b.total * state.promo.percent / 100))}. It comes off your final bill.</p>` : '') +
        (c && typeof c.total === 'number' && c.fixed ? `<div class="cart-total cart-due"><span>Deposit due today</span><span>${money(c.total)}</span></div>` : '') +
        `<a class="cart-edit" href="${state.service}-builder.html">Change my picks</a>`) +
        cartExtra(b);
      el.hidden = false; return;
    }
    if (!c || !c.fixed) { el.hidden = true; el.innerHTML = ''; return; }
    el.innerHTML = c.lines.map(([n, v]) => `<div${v < 0 ? ' class="cart-promo"' : ''}><span>${esc(n)}</span><span>${v < 0 ? '−' + money(-v) : money(v)}</span></div>`).join('') +
      `<div class="cart-total"><span>Total</span><span>${money(c.total)}</span></div>` +
      (c.savings ? `<p class="cart-save">You save ${money(c.savings)} with ${esc(state.promo.code)}.</p>` : '') +
      (state.promo && c.dep ? `<p class="cart-save">Promo ${esc(state.promo.code)}: ${state.promo.percent}% off comes off your final bill.</p>` : '') +
      (addonsOf() ? `<button type="button" class="cart-edit" id="cartEdit">Change add-ons</button>` : '');
    el.hidden = false;
  }
  $('sideCart').addEventListener('click', (e) => {
    if (e.target.closest('#cartLeak')) {
      const b = buildOf(); if (!b) return;
      const i = b.lines.findIndex((l) => l.id === LEAK.id);
      // The meter's price goes on (or comes off) the total and the crossed-out price.
      const add = (n) => { const r = (x) => Math.round(x * 100) / 100; if (typeof b.total === 'number') b.total = r(b.total + n); if (typeof b.was === 'number' && b.was) b.was = r(b.was + n); };
      if (i >= 0) { b.lines.splice(i, 1); add(-LEAK.price); } else { const k = b.lines.findIndex((l) => String(l.id).startsWith('pkg-') || l.incl); b.lines.splice(k < 0 ? b.lines.length : k, 0, { id: LEAK.id, group: '', name: LEAK.name, qty: 1, price: LEAK.price }); add(LEAK.price); }
      sessionStorage.setItem('iconBuild', JSON.stringify(b));
      renderCart(); return;
    }
    if (!e.target.closest('#cartEdit')) return;
    state.editAddonsFrom = $('stepDetails').hidden ? 'date' : 'details';
    startAddonStep();
  });

  // ---------- step 2: calendar ----------
  function localAvailability(y, m) {
    const today = azToday();
    const first = addDays(today, cfg.leadDays);
    const last = addDays(today, cfg.maxDaysAhead);
    const days = {};
    const n = new Date(y, m + 1, 0).getDate();
    for (let d = 1; d <= n; d++) {
      const key = iso(y, m, d);
      const dow = new Date(y, m, d).getDay() || 7; // 1..7, Mon..Sun
      if (key >= first && key <= last && cfg.workDays.includes(dow)) days[key] = cfg.windows.map((w) => w.id);
    }
    return days;
  }

  async function loadMonth() {
    const { y, m } = state.month;
    $('calTitle').textContent = `${MONTHS[m]} ${y}`;
    renderGrid(true);
    try {
      const r = await fetch(`/api/availability?month=${y}-${pad(m + 1)}`);
      if (!r.ok) throw new Error('unavailable');
      const json = await r.json();
      state.days = json.days || {};
      state.sample = false;
    } catch (e) {
      state.days = localAvailability(y, m);
      state.sample = true;
    }
    $('sampleNote').hidden = !state.sample;
    renderGrid(false);
    const today = azToday();
    $('prevMonth').disabled = iso(y, m, 1) <= today.slice(0, 8) + '01';
    $('nextMonth').disabled = iso(y, m, 1) > addDays(today, cfg.maxDaysAhead);
  }

  function renderGrid(loading) {
    const { y, m } = state.month;
    const grid = $('calGrid');
    const dows = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
    let html = dows.map((d) => `<div class="cal-dow" aria-hidden="true">${d}</div>`).join('');
    const lead = (new Date(y, m, 1).getDay() + 6) % 7;
    for (let i = 0; i < lead; i++) html += '<div class="cal-day empty"></div>';
    const n = new Date(y, m + 1, 0).getDate();
    for (let d = 1; d <= n; d++) {
      const key = iso(y, m, d);
      const open = !loading && state.days[key] && state.days[key].length > 0;
      const cls = ['cal-day', loading ? 'loading' : '', open ? 'open' : '', state.date === key ? 'sel' : ''].join(' ');
      html += open
        ? `<button type="button" class="${cls}" data-date="${key}" aria-label="${dateLabel(key)}, available"${state.date === key ? ' aria-pressed="true"' : ''}>${d}</button>`
        : `<div class="${cls}" aria-hidden="true">${d}</div>`;
    }
    grid.innerHTML = html;
  }

  $('calGrid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-date]');
    if (!b) return;
    state.date = b.dataset.date;
    state.windowId = null;
    renderGrid(false);
    renderWindows();
  });

  function renderWindows() {
    $('sideDay').textContent = state.date ? dateLabel(state.date) : 'Pick a highlighted date';
    $('windowsLabel').hidden = !state.date;
    const open = state.days[state.date] || [];
    $('windows').innerHTML = state.date
      ? cfg.windows.map((w) => {
        const ok = open.includes(w.id);
        return `<button type="button" class="window${state.windowId === w.id ? ' sel' : ''}" data-win="${w.id}"${ok ? '' : ' disabled aria-disabled="true"'}>${esc(w.label)}</button>`;
      }).join('')
      : '';
    $('dateContinue').disabled = !(state.date && state.windowId);
  }
  $('windows').addEventListener('click', (e) => {
    const b = e.target.closest('[data-win]');
    if (!b || b.disabled) return;
    state.windowId = b.dataset.win;
    renderWindows();
  });

  $('prevMonth').addEventListener('click', () => { let { y, m } = state.month; m--; if (m < 0) { m = 11; y--; } state.month = { y, m }; loadMonth(); });
  $('nextMonth').addEventListener('click', () => { let { y, m } = state.month; m++; if (m > 11) { m = 0; y++; } state.month = { y, m }; loadMonth(); });

  function startDateStep() {
    const info = pkg();
    if (!info) { refreshPicker(); setStep('package'); return; }
    $('sideService').textContent = info.s.name;
    $('sidePackage').textContent = `${info.t.name} · ${info.p.name}`;
    renderCart();
    if (!state.month) {
      const first = addDays(azToday(), cfg.leadDays).split('-').map(Number);
      state.month = { y: first[0], m: first[1] - 1 };
    }
    setStep('date');
    loadMonth();
    renderWindows();
  }
  $('dateContinue').addEventListener('click', () => {
    const info = pkg();
    $('detailsSummary').textContent = `${info.s.name} ${info.t.name.toLowerCase()}, ${info.p.name} — ${dateLabel(state.date)}, ${winLabel(state.windowId)} (Arizona time)`;
    const c = cart();
    $('detailsTotal').hidden = !(c && c.fixed);
    showDetailsTotal();
    setStep('details');
    setupPayment().then(() => { $('bookBtn').textContent = bookLabel(); });
    $('fName').focus({ preventScroll: true });
  });
  function showDetailsTotal() {
    const c = cart();
    $('detailsTotal').hidden = !(c && c.fixed);
    if (c && c.fixed) $('detailsTotal').textContent = `${c.lines.map(([n, v]) => (v < 0 ? `${n} −${money(-v)}` : `${n} ${money(v)}`)).join(' + ')} · Total due: ${money(c.total)}`;
  }
  // Promo code box: applies the discount right away and shows the savings.
  function applyPromo(code, quiet) {
    const msg = $('promoMsg');
    const p = findPromo(code);
    if (!code.trim()) { state.promo = null; msg.hidden = true; }
    else if (!p) { state.promo = null; if (!quiet) { msg.textContent = 'That code isn\'t valid.'; msg.className = 'promo-msg bad'; msg.hidden = false; } }
    else {
      state.promo = p;
      const c = cart(); const b = buildOf();
      const save = c && c.savings ? c.savings : b && !b.custom && typeof b.total === 'number' ? r2(b.total * p.percent / 100) : 0;
      msg.textContent = save ? `${p.code} applied: ${p.percent}% off. You save ${money(save)}.` : `${p.code} applied: ${p.percent}% off your first service comes off your final bill.`;
      msg.className = 'promo-msg good'; msg.hidden = false;
    }
    renderCart(); showDetailsTotal();
    $('bookBtn').textContent = bookLabel();
  }
  $('promoApply').addEventListener('click', () => applyPromo($('fPromo').value, false));
  $('fPromo').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); applyPromo($('fPromo').value, false); } });
  // Someone who got the code from the pop-up has it filled in for them.
  try { if (JSON.parse(localStorage.getItem('iconPromo') || '{}').claimed) { $('fPromo').value = 'LUCKYICON'; applyPromo('LUCKYICON', true); } } catch (e) {}
  $('backToDate').addEventListener('click', () => setStep('date'));

  // ---------- step 3: details + submit ----------
  $('stepDetails').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const err = $('bookErr');
    err.hidden = true;
    for (const id of ['fName', 'fPhone', 'fEmail', 'fAddress', 'fTerms']) {
      const el = $(id);
      if (!el.checkValidity()) { el.reportValidity(); return; }
    }
    const btn = $('bookBtn');
    btn.disabled = true;
    btn.textContent = 'Booking…';
    try {
      let token = null;
      if (paying()) {
        if (!pay.card) throw new Error('The card form is still loading. Please wait a moment and try again.');
        const c = cart();
        const [first, ...rest] = $('fName').value.trim().split(/\s+/);
        const result = await pay.card.tokenize({
          amount: c.total.toFixed(2), currencyCode: 'USD', intent: 'CHARGE', customerInitiated: true, sellerKeyedIn: false,
          billingContact: { givenName: first, familyName: rest.join(' '), email: $('fEmail').value.trim(), phone: $('fPhone').value.trim() },
        });
        if (result.status !== 'OK') throw new Error((result.errors && result.errors[0] && result.errors[0].message) || 'Please check your card details.');
        token = result;
      }
      const resp = await fetch('/api/create-booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service: state.service, type: state.type, packageId: state.packageId, addons: (state.addons || []).slice(), build: buildText(),
          sourceId: token ? token.token : undefined, verificationToken: token && token.verificationToken ? token.verificationToken : undefined,
          date: state.date, windowId: state.windowId,
          name: $('fName').value.trim(), phone: $('fPhone').value.trim(), email: $('fEmail').value.trim(),
          address: $('fAddress').value.trim(), notes: $('fNotes').value.trim(), promoCode: state.promo ? state.promo.code : undefined,
          marketingConsent: $('fConsent').checked, termsAccepted: $('fTerms').checked, company: form.company.value,
        }),
      });
      const out = await resp.json().catch(() => ({}));
      if (!resp.ok || out.error) {
        if (out.code === 'slot_taken') { state.windowId = null; await loadMonth(); renderWindows(); setStep('date'); }
        throw new Error(out.error || 'We couldn\'t save your booking. Please try again, or call us.');
      }
      $('doneText').textContent = `${dateLabel(state.date)}, arriving ${winLabel(state.windowId)}.${out.paid ? ` Paid ${money(cart().total)}.` : ''}`;
      setStep('done');
    } catch (ex) {
      err.textContent = ex.message;
      err.hidden = false;
      if (!$('stepDetails').hidden) err.scrollIntoView({ block: 'center', behavior: 'smooth' });
      else alert(ex.message);
    } finally {
      btn.disabled = false;
      btn.textContent = bookLabel();
    }
  });

  // ---------- start ----------
  // Visitors who already agreed in the "Before you continue" popup arrive
  // with ?agreed=1, so the box starts ticked (they can still untick it).
  if (params.get('agreed') === '1') $('fTerms').checked = true;
  if (pkg()) nextAfterPackage(); else { refreshPicker(); setStep('package'); }
})();
