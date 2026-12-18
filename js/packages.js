/* Packages page: packages.html?service=lighting&type=install shows just
   that one set of packages, from data/packages.json. */
(async function () {
  const q = new URLSearchParams(location.search);
  const grid = document.getElementById('pkgGrid');
  const titleEl = document.getElementById('pkgTitle');
  const back = document.getElementById('backLink');
  const TITLES = { install: 'installation packages', repair: 'repair packages', maintenance: 'maintenance packages' };

  let data;
  try {
    data = await fetch('data/packages.json').then((r) => r.json());
  } catch (e) {
    grid.innerHTML = '<p class="center muted">Packages could not load. Call us at <a data-phone href="#"></a> and we\'ll walk you through them.</p>';
    return;
  }
  const service = data.services[q.get('service')] && !data.services[q.get('service')].hidden ? q.get('service') : 'lighting';
  const svc = data.services[service];
  const typeIds = Object.keys(svc.types);
  const type = typeIds.includes(q.get('type')) ? q.get('type') : typeIds[0];
  const t = svc.types[type];
  if (t.builder) { location.replace(t.builder); return; }

  document.body.setAttribute('data-service', service);
  back.href = service + '.html';
  titleEl.textContent = `${svc.name} ${TITLES[type] || t.name.toLowerCase()}`;
  document.title = `${svc.name} ${t.name} — Icon Irrigation & Lighting`;

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const money = (n) => '$' + (Number.isInteger(n) ? n.toLocaleString('en-US') : n.toFixed(2));
  const price = (p) => {
    if (typeof p.deposit === 'number' && typeof p.price !== 'number') return `${money(p.deposit)} <span class="pkg-dep">deposit</span>`;
    if (typeof p.price === 'number') return `${typeof p.listPrice === 'number' ? `<s class="pkg-was">${money(p.listPrice)}</s> ` : ''}${money(p.price)}${p.priceNote ? `<span class="pkg-dep-line">${esc(p.priceNote)}</span>` : typeof p.deposit === 'number' ? `<span class="pkg-dep-line">${money(p.deposit)} to book</span>` : ''}`;
    return typeof p.startingAt === 'number' ? `Starting at ${money(p.startingAt)}` : 'Custom quote';
  };

  grid.classList.toggle('single', t.packages.length === 1);
  grid.innerHTML = t.packages.map((p) => {
    const href = `schedule.html?service=${service}&type=${type}&package=${encodeURIComponent(p.id)}`;
    const terms = esc(`${svc.name} · ${t.name} · ${p.name}`);
    const fineAttr = p.fine ? ` data-fine="${esc(p.fine)}"` : '';
    const fine = p.fine ? `<p class="pkg-fine">${esc(p.fine)}</p>` : '';
    const list = `<ul>${p.includes.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;
    if (t.packages.length === 1) {
      return `<article class="pkg"><div class="pkg-meta"><p class="pkg-name">${esc(p.name)}</p><p class="pkg-price">${price(p)}</p><a class="btn btn-solid" href="${href}" data-terms="${terms}"${fineAttr}>Select package</a></div><div><p class="inc-label">Includes</p>${list}${fine}</div></article>`;
    }
    return `<article class="pkg"><p class="pkg-name">${esc(p.name)}</p><p class="pkg-price">${price(p)}</p><p class="inc-label">Includes</p>${list}${fine}<a class="btn btn-solid" href="${href}" data-terms="${terms}"${fineAttr}>Select package</a></article>`;
  }).join('');
})();
