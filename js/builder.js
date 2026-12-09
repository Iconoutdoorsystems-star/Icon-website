/* Lighting build-your-estimate page. Reads data/lighting-catalog.json,
   lets the visitor pick how many of each light, wire spool and transformer,
   and keeps a running total. The build is saved in sessionStorage
   ("iconBuild") so the booking page can show it and send it with the booking. */
(async function () {
  const root = document.getElementById('builder');
  const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let cat;
  try { cat = await fetch('data/lighting-catalog.json').then((r) => r.json()); } catch (e) {
    root.innerHTML = '<p class="center muted">The lighting catalog could not load. Call us at <a data-phone href="#"></a>.</p>';
    return;
  }
  document.getElementById('builderNote').textContent = cat.note || '';

  // Simple line drawings for each kind of item (original artwork).
  const ICONS = {
    spot: '<path d="M22 44h20M32 44V30"/><path d="M20 30l-6-14h36l-6 14z"/><path d="M16 12l-6-6M32 10V2M48 12l6-6" class="ray"/>',
    path: '<path d="M32 58V24"/><path d="M18 24h28l-6-10H24z"/><path d="M24 28l-6 10M40 28l6 10" class="ray"/><path d="M24 58h16"/>',
    flood: '<rect x="14" y="20" width="36" height="20" rx="3"/><path d="M32 40v14M22 54h20"/><path d="M8 16l-4-4M32 14V6M56 16l4-4" class="ray"/>',
    well: '<path d="M6 46h52"/><rect x="18" y="38" width="28" height="16" rx="3"/><path d="M24 32l-4-14M32 30V12M40 32l4-14" class="ray"/>',
    wall: '<rect x="10" y="30" width="44" height="26" rx="2"/><rect x="22" y="18" width="20" height="10" rx="2"/><path d="M24 32l-4 8M32 32v10M40 32l4 8" class="ray"/>',
    down: '<path d="M32 4v18"/><path d="M20 30l4-8h16l4 8z"/><path d="M24 36l-6 14M32 36v18M40 36l6 14" class="ray"/>',
    wire: '<circle cx="32" cy="32" r="22"/><circle cx="32" cy="32" r="8"/><path d="M32 10c10 4 16 12 18 22M32 54c-10-4-16-12-18-22"/>',
    kit: '<path d="M20 22h14l4 8v14a4 4 0 0 1-4 4H20a4 4 0 0 1-4-4V30z"/><path d="M22 22v-8h10v8"/><circle cx="48" cy="40" r="10"/><circle cx="48" cy="40" r="4"/>',
    upgrade: '<path d="M32 6l7 15 16 2-12 11 3 16-14-8-14 8 3-16L9 23l16-2z" class="ray"/>',
    transformer: '<rect x="14" y="10" width="36" height="44" rx="4"/><path d="M34 18l-8 14h10l-8 14" class="ray"/>',
  };
  const icon = (type) => `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[type] || ''}</svg>`;

  const all = {}; // id -> { name, price, group }
  const qty = JSON.parse(sessionStorage.getItem('iconBuildQty') || '{}');

  const card = (it, group) => {
    all[it.id] = { name: it.name, price: it.price, group };
    const n = qty[it.id] || 0;
    return `<article class="bld-item${n ? ' on' : ''}" data-id="${it.id}">
      <div class="bld-art${it.photo ? ' has-photo' : ''}">${it.photo ? `<img src="${esc(it.photo)}" alt="${esc(it.name)}" loading="lazy">` : `${icon(it.type)}<span class="bld-soon">Photo coming soon</span>`}</div>
      <p class="bld-name">${esc(it.name)}</p>
      <p class="bld-blurb">${esc(it.blurb || '')}</p>
      <p class="bld-price">${money(it.price)} <span>each</span></p>
      <div class="stepper" role="group" aria-label="How many ${esc(it.name)}">
        <button type="button" data-step="-1" aria-label="One less">−</button>
        <output data-qty>${n}</output>
        <button type="button" data-step="1" aria-label="One more">+</button>
      </div>
    </article>`;
  };

  let html = '';
  cat.tiers.forEach((t, i) => {
    html += `<section class="bld-tier tier-${i + 1}">
      <header class="bld-head">
        <p class="bld-kicker">${esc(t.collection)}</p>
        <h2>${esc(t.brand)}</h2>
        <p class="bld-tag">${esc(t.tagline)}</p>
      </header>
      <div class="bld-grid">${t.fixtures.map((f) => card(f, t.brand)).join('')}</div>
    </section>`;
  });
  (cat.extras || []).forEach((g) => {
    html += `<section class="bld-tier bld-extra bld-n${g.items.length}">
      <header class="bld-head"><h2>${esc(g.title)}</h2><p class="bld-tag">${esc(g.tagline)}</p></header>
      <div class="bld-grid">${g.items.map((it) => card(it, g.title)).join('')}</div>
    </section>`;
  });
  root.innerHTML = html;

  const $ = (id) => document.getElementById(id);
  const bar = { total: $('buildTotal'), was: $('buildWas'), count: $('buildCount'), see: $('buildSee') };
  const pk = cat.package || { includes: [], markup: 1.4 };
  $('myPkgTitle').textContent = pk.title || 'Your custom lighting package';
  $('myPkgIncludes').innerHTML = (pk.includes || []).map((x) => `<li>${esc(x)}</li>`).join('');
  // Crossed-out "original" price: about 40% higher, rounded to the nearest $10.
  const wasOf = (t) => Math.round((t * (pk.markup || 1.4)) / 10) * 10;
  function update() {
    let total = 0; let items = 0; const lines = [];
    Object.keys(qty).forEach((id) => {
      const n = qty[id]; const it = all[id];
      if (!n || !it) return;
      total += n * it.price; items += n;
      lines.push({ id, group: it.group, name: it.name, qty: n, price: it.price });
    });
    const was = wasOf(total);
    bar.total.textContent = money(total);
    bar.was.textContent = items ? money(was) : '';
    $('myPkg').hidden = !items;
    $('myPkgItems').innerHTML = lines.map((l) => `<li><span>${l.qty} × ${esc(l.name)} <small>${esc(l.group)}</small></span><span>${money(l.qty * l.price)}</span></li>`).join('');
    $('myPkgWas').textContent = money(was);
    $('myPkgNow').textContent = money(total);
    $('myPkgSave').textContent = items ? `You save ${money(was - total)}` : '';
    $('buildBook').textContent = `Select package · ${money(total)}`;
    bar.count.textContent = items ? `${items} item${items === 1 ? '' : 's'} picked` : 'Nothing picked yet';
    bar.see.setAttribute('aria-disabled', items ? 'false' : 'true');
    bar.see.classList.toggle('is-off', !items);
    sessionStorage.setItem('iconBuildQty', JSON.stringify(qty));
    sessionStorage.setItem('iconBuild', JSON.stringify({ lines, total, was }));
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-step]');
    if (!b) return;
    const cardEl = b.closest('.bld-item');
    const id = cardEl.dataset.id;
    const n = Math.max(0, Math.min(99, (qty[id] || 0) + Number(b.dataset.step)));
    if (n) qty[id] = n; else delete qty[id];
    cardEl.querySelector('[data-qty]').textContent = n;
    cardEl.classList.toggle('on', n > 0);
    update();
  });
  document.getElementById('buildClear').addEventListener('click', () => {
    Object.keys(qty).forEach((k) => delete qty[k]);
    root.querySelectorAll('.bld-item').forEach((c) => { c.classList.remove('on'); c.querySelector('[data-qty]').textContent = 0; });
    update();
  });
  bar.see.addEventListener('click', () => {
    if (bar.see.getAttribute('aria-disabled') === 'true') return;
    $('myPkg').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  update();
})();
