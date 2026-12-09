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
  };

  // ---------- helpers ----------
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
  const azToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Phoenix' }); // YYYY-MM-DD
  const addDays = (isoDate, n) => { const [y, m, d] = isoDate.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d + n)); return iso(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()); };
  const dateLabel = (isoDate) => { const [y, m, d] = isoDate.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }); };
  const pkg = () => {
    const s = data.services[state.service]; if (!s) return null;
    const t = s.types[state.type]; if (!t) return null;
    const p = t.packages.find((x) => x.id === state.packageId); if (!p) return null;
    return { s, t, p };
  };
  const winLabel = (id) => (cfg.windows.find((w) => w.id === id) || {}).label || '';

  function setStep(step) {
    ['Package', 'Date', 'Details', 'Done'].forEach((s) => { const el = $('step' + s); if (el) el.hidden = s.toLowerCase() !== step; });
    const order = ['package', 'date', 'details'];
    order.forEach((s, i) => {
      const el = $('st-' + s);
      el.className = s === step ? 'on' : order.indexOf(step) > i || step === 'done' ? 'done' : '';
    });
    $('stepTitle').textContent = step === 'package' ? 'Choose your package.' : step === 'details' ? 'Almost done.' : step === 'done' ? 'See you soon.' : 'Find a time that works.';
    if (state.service) document.body.setAttribute('data-service', state.service);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ---------- step 1: package picker ----------
  function fillSelect(sel, entries, value) {
    sel.innerHTML = entries.map(([v, label]) => `<option value="${esc(v)}"${v === value ? ' selected' : ''}>${esc(label)}</option>`).join('');
  }
  function refreshPicker() {
    const sKeys = Object.keys(data.services);
    if (!data.services[state.service]) state.service = sKeys[0];
    fillSelect($('pService'), sKeys.map((k) => [k, data.services[k].name]), state.service);
    const types = data.services[state.service].types;
    if (!types[state.type]) state.type = Object.keys(types)[0];
    fillSelect($('pType'), Object.keys(types).map((k) => [k, types[k].name]), state.type);
    const pk = types[state.type].packages;
    if (!pk.find((p) => p.id === state.packageId)) state.packageId = pk[0].id;
    fillSelect($('pPackage'), pk.map((p) => [p.id, p.name + (typeof p.startingAt === 'number' ? ` — from $${p.startingAt}` : '')]), state.packageId);
    document.body.setAttribute('data-service', state.service);
  }
  $('pService').addEventListener('change', (e) => { state.service = e.target.value; refreshPicker(); });
  $('pType').addEventListener('change', (e) => { state.type = e.target.value; refreshPicker(); });
  $('pPackage').addEventListener('change', (e) => { state.packageId = e.target.value; });
  $('pkgContinue').addEventListener('click', () => { startDateStep(); });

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
    setStep('details');
    $('fName').focus({ preventScroll: true });
  });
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
      const resp = await fetch('/api/create-booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service: state.service, type: state.type, packageId: state.packageId,
          date: state.date, windowId: state.windowId,
          name: $('fName').value.trim(), phone: $('fPhone').value.trim(), email: $('fEmail').value.trim(),
          address: $('fAddress').value.trim(), notes: $('fNotes').value.trim(),
          marketingConsent: $('fConsent').checked, termsAccepted: $('fTerms').checked, company: form.company.value,
        }),
      });
      const out = await resp.json().catch(() => ({}));
      if (!resp.ok || out.error) {
        if (out.code === 'slot_taken') { state.windowId = null; await loadMonth(); renderWindows(); setStep('date'); }
        throw new Error(out.error || 'We couldn\'t save your booking. Please try again, or call us.');
      }
      $('doneText').textContent = `${dateLabel(state.date)}, arriving ${winLabel(state.windowId)}.`;
      setStep('done');
    } catch (ex) {
      err.textContent = ex.message;
      err.hidden = false;
      if (!$('stepDetails').hidden) err.scrollIntoView({ block: 'center', behavior: 'smooth' });
      else alert(ex.message);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Book my visit';
    }
  });

  // ---------- start ----------
  // Visitors who already agreed in the "Before you continue" popup arrive
  // with ?agreed=1, so the box starts ticked (they can still untick it).
  if (params.get('agreed') === '1') $('fTerms').checked = true;
  if (pkg()) startDateStep(); else { refreshPicker(); setStep('package'); }
})();
