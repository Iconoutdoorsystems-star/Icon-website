/* Service pages (lighting / irrigation / drainage): renders the
   "What do you need?" cards and the package tabs from data/packages.json,
   so prices and inclusions only ever live in that one file. */
(async function () {
  const service = document.body.getAttribute('data-service');
  const needGrid = document.getElementById('needGrid');
  const tabsEl = document.getElementById('pkgTabs');
  const grid = document.getElementById('pkgGrid');
  const titleEl = document.getElementById('pkgTitle');

  const TITLES = { install: 'Installation packages', repair: 'Repair packages', maintenance: 'Maintenance' };

  let data;
  try {
    data = await fetch('data/packages.json').then((r) => r.json());
  } catch (e) {
    grid.innerHTML = '<p class="center muted">Packages could not load. Call us at <a data-phone href="#"></a> and we\'ll walk you through them.</p>';
    return;
  }
  const svc = data.services[service];
  const typeIds = Object.keys(svc.types);

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const price = (p) => (typeof p.startingAt === 'number' ? `Starting at $${p.startingAt.toLocaleString('en-US')}` : 'Custom quote');

  needGrid.innerHTML = typeIds.map((t) => `
    <div class="need-card">
      <h3>${esc(svc.types[t].name)}</h3>
      <a class="btn btn-quiet" href="#packages" data-type="${t}">View packages</a>
    </div>`).join('');

  tabsEl.innerHTML = typeIds.map((t) => `<button class="tab" role="tab" id="tab-${t}" data-type="${t}" aria-selected="false">${esc(svc.types[t].name)}</button>`).join('');

  function show(type) {
    const t = svc.types[type];
    titleEl.textContent = TITLES[type] || t.name;
    tabsEl.querySelectorAll('.tab').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.type === type)));
    grid.setAttribute('aria-labelledby', 'tab-' + type);
    grid.classList.toggle('single', t.packages.length === 1);
    grid.innerHTML = t.packages.map((p) => {
      const href = `schedule.html?service=${service}&type=${type}&package=${encodeURIComponent(p.id)}`;
      const list = `<ul>${p.includes.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;
      if (t.packages.length === 1) {
        return `<article class="pkg"><div class="pkg-meta"><p class="pkg-name">${esc(p.name)}</p><p class="pkg-price">${price(p)}</p><a class="btn btn-solid" href="${href}" data-terms="${esc(`${svc.name} · ${t.name} · ${p.name}`)}">Select package</a></div><div><p class="inc-label">Includes</p>${list}</div></article>`;
      }
      return `<article class="pkg"><p class="pkg-name">${esc(p.name)}</p><p class="pkg-price">${price(p)}</p><p class="inc-label">Includes</p>${list}<a class="btn btn-solid" href="${href}" data-terms="${esc(`${svc.name} · ${t.name} · ${p.name}`)}">Select package</a></article>`;
    }).join('');
    try { history.replaceState(null, '', '#' + type); } catch (e) {}
  }

  tabsEl.addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (b) show(b.dataset.type); });
  needGrid.addEventListener('click', (e) => { const a = e.target.closest('[data-type]'); if (a) show(a.dataset.type); });

  const fromHash = location.hash.replace('#', '');
  show(typeIds.includes(fromHash) ? fromHash : typeIds[0]);
})();
