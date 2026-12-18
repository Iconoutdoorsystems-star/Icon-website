/* Service pages (lighting / irrigation / drainage): renders the
   "Select what you need" cards from data/packages.json. Each card opens
   that type's packages on their own page (packages.html). */
(async function () {
  const service = document.body.getAttribute('data-service');
  const needGrid = document.getElementById('needGrid');
  let data;
  try {
    data = await fetch('data/packages.json').then((r) => r.json());
  } catch (e) { return; }
  const svc = data.services[service];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  needGrid.innerHTML = Object.keys(svc.types).map((t) => `
    <div class="need-card">
      <h3>${esc(svc.types[t].name)}</h3>
      ${svc.types[t].builder
        ? `<a class="btn btn-quiet" href="${esc(svc.types[t].builder)}">Build your estimate</a>`
        : `<a class="btn btn-quiet" href="packages.html?service=${service}&type=${t}">View packages</a>`}
    </div>`).join('');
})();
