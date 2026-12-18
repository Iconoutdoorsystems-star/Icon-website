/* Lighting build-your-estimate page. Reads data/lighting-catalog.json,
   lets the visitor pick how many of each light, wire spool and transformer,
   and keeps a running total. The build is saved in sessionStorage
   ("iconBuild") so the booking page can show it and send it with the booking. */
(async function () {
  const root = document.getElementById('builder');
  const money = (n) => '$' + (Math.round(n * 100) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let cat;
  const service = document.body.getAttribute('data-service') || 'lighting';
  try { cat = await fetch(root.dataset.catalog || 'data/lighting-catalog.json', { cache: 'no-cache' }).then((r) => r.json()); } catch (e) {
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
    drip: '<path d="M10 20h44"/><path d="M18 20v10M32 20v14M46 20v10"/><path d="M18 36c-2 3-2 5 0 6 2-1 2-3 0-6zM32 40c-2 3-2 5 0 6 2-1 2-3 0-6zM46 36c-2 3-2 5 0 6 2-1 2-3 0-6z" class="ray"/>',
    sprinkler: '<path d="M32 58V34M24 58h16"/><rect x="26" y="26" width="12" height="8" rx="2"/><path d="M28 24c-6-8-14-10-22-10M36 24c6-8 14-10 22-10M32 24V8" class="ray"/>',
    timer: '<rect x="12" y="12" width="40" height="40" rx="6"/><circle cx="32" cy="32" r="11"/><path d="M32 25v7l5 4" class="ray"/>',
    backflow: '<path d="M6 40h14M44 40h14"/><path d="M20 30h24v20H20z"/><path d="M26 30v-12h12v12M28 14h8" /><path d="M24 40h16" class="ray"/>',
    plug: '<rect x="18" y="8" width="28" height="48" rx="4"/><path d="M28 22v6M36 22v6M28 38v6M36 38v6" class="ray"/>',
    box: '<path d="M8 26h48l-6 26H14z"/><path d="M14 26l4-10h28l4 10"/><path d="M26 38h12" class="ray"/>',
    meter: '<circle cx="32" cy="34" r="20"/><path d="M32 34l10-10" class="ray"/><path d="M6 34h6M52 34h6"/>',
    strip: '<rect x="6" y="24" width="52" height="14" rx="2"/><path d="M14 28v6M22 28v6M30 28v6M38 28v6M46 28v6" class="ray"/><path d="M32 40v14"/>',
    pipe: '<path d="M6 26h40a8 8 0 0 1 8 8v20"/><path d="M6 38h34a2 2 0 0 1 2 2v14"/><path d="M50 46l4 6 4-6" class="ray"/>',
    pump: '<rect x="18" y="20" width="28" height="34" rx="4"/><path d="M32 20V8h16"/><path d="M26 34h12M26 42h12" class="ray"/>',
    popup: '<path d="M6 46h52"/><rect x="24" y="34" width="16" height="12" rx="2"/><path d="M26 28l-6-8M32 26V14M38 28l6-8" class="ray"/>',
    cap: '<circle cx="32" cy="32" r="20"/><path d="M22 32h20M32 22v20M25 25l14 14M39 25L25 39" class="ray"/>',
    remove: '<path d="M14 18h36M26 18v-6h12v6"/><path d="M18 18l3 36h22l3-36"/><path d="M27 28l10 16M37 28L27 44" class="ray"/>',
    transformer: '<rect x="14" y="10" width="36" height="44" rx="4"/><path d="M34 18l-8 14h10l-8 14" class="ray"/>',
  };
  const icon = (type) => `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[type] || ''}</svg>`;

  // Light cards show just the photo, name, colors and price (no watts or description).
  const LIGHT = new Set(['spot', 'path', 'well', 'down', 'wall', 'flood', 'wire']);
  const all = {}; // id -> { name, price, group }
  const qtyKey = 'iconBuildQty-' + service;
  const qty = JSON.parse(sessionStorage.getItem(qtyKey) || '{}');

  const stepper = (label, n) => `<div class="stepper" role="group" aria-label="How many ${esc(label)}">
        <button type="button" data-step="-1" aria-label="One less">−</button>
        <output data-qty>${n}</output>
        <button type="button" data-step="1" aria-label="One more">+</button>
      </div>`;
  // One card, several sizes: each option row has its own price and how-many picker.
  // Watts one light draws: the number right before "W" ("4–7 W" -> 7, "PAR36 ... 7–15 W" -> 15), else 3.
  const wattsOf = (it) => { const m = String(it.watts || '').match(/(\d+(?:\.\d+)?)\s*W\b/); return m ? Number(m[1]) : 3; };
  // Finish circles: when every option is a finish (Black, Bronze, Brass...), show tap-able circles instead of rows.
  const FINISHES = ['black', 'bronze', 'brass', 'copper', 'stainless', 'nickel', 'gray', 'white'];
  const finishOf = (label) => { const f = String(label).toLowerCase().split(/[ ,]/)[0]; return FINISHES.includes(f) ? f : ''; };
  // Photo gallery: hover (or swipe / tap on a phone) to see more photos of one product.
  const hasGal = (it) => Array.isArray(it.gallery) && it.gallery.length > 0; // gallery = extra photos after the main one
  const galAttr = (it) => (hasGal(it) ? ` has-gal" data-gal="${esc(it.gallery.join('|'))}` : '');
  // Every color and size photo of one product, so the photo viewer can click through all colors.
  // Photo viewer order: each color left to right, its product photo(s) first, then that color's yard photos
  // (gallery files named like the product photo plus "-something"), then any other gallery photos.
  const colorPics = (it) => {
    const gal = it.gallery || [];
    const out = [];
    const add = (p) => { if (!p) return; out.push(p); const stem = p.replace(/\.[a-z]+$/i, '') + '-'; gal.forEach((g) => { if (g.startsWith(stem)) out.push(g); }); };
    (it.options || []).forEach((o) => { add(o.photo); (Array.isArray(o.sizes) ? o.sizes : []).forEach((z) => add(z.photo)); });
    add(it.photo);
    return [...new Set([...out, ...gal])];
  };
  // Price for each viewer photo: the color it belongs to ('' = use the card's price).
  const picPrices = (it) => {
    const gal = it.gallery || []; const map = {};
    const put = (ph, x) => { if (!ph) return; const t = priceTxt(x); const stem = ph.replace(/\.[a-z]+$/i, '') + '-'; [ph, ...gal.filter((g) => g.startsWith(stem))].forEach((u) => { if (!(u in map)) map[u] = t; }); };
    (it.options || []).forEach((o) => { if (Array.isArray(o.sizes)) o.sizes.forEach((z) => put(z.photo || o.photo, z)); else put(o.photo, o); });
    return colorPics(it).map((u) => map[u] || '');
  };
  const picsAttr = (it) => { const l = colorPics(it); return l.length > 0 ? ` data-pics="${esc(l.join('|'))}" data-pp="${esc(picPrices(it).join('|'))}"` : ''; };
  const photoCount = (it) => colorPics(it).length;
  const galDots = (it) => (hasGal(it) ? `<img class="gal-hover" src="${esc(it.gallery[0])}" alt="" loading="lazy" aria-hidden="true"><span class="gal-hint">${photoCount(it)} photos</span>` : '');
  const priceTxt = (x) => (x && x.special ? (x.callText || 'Special order · Call for pricing') : money(x.price));
  const SW = {}; // item id -> [{ label, finish, photo, choices: [{ id, label, price, photo }] }]
  const sizesHtml = (o, cur) => (o.choices.length > 1 ? `<span class="bld-sizes" role="group" aria-label="Pick a size">${o.choices.map((z) => `<button type="button" class="bld-size${z === cur ? ' is-on' : ''}${qty[z.id] ? ' has-qty' : ''}" data-size="${z.id}" data-price="${z.price}"${z.photo ? ` data-photo="${esc(z.photo)}"` : ''}>${esc(z.label)}</button>`).join('')}</span>` : '');
  const swatchCard = (it, group) => {
    const list = it.options.map((o) => {
      const choices = Array.isArray(o.sizes) ? o.sizes.map((z) => ({ ...z, photo: z.photo || o.photo })) : [{ id: o.id, label: '', price: o.price, photo: o.photo, special: !!o.special, callText: o.callText }];
      choices.forEach((z) => { all[z.id] = { name: `${it.name} · ${o.label}${z.label ? ', ' + z.label : ''}`, price: z.price, special: !!(z.special || o.special), group, type: it.type, w: wattsOf(it) }; });
      return { label: o.label, finish: finishOf(o.label), photo: o.photo, choices };
    });
    SW[it.id] = list;
    const has = (o) => o.choices.reduce((n, z) => n + (qty[z.id] || 0), 0);
    const oi = list.findIndex((o) => has(o)); // -1: nothing picked yet, so no price shows until a finish is tapped
    const o = list[Math.max(0, oi)];
    const cur = o.choices.find((z) => qty[z.id]) || o.choices[0];
    const any = list.some(has);
    const pic = it.keepCover && oi < 0 ? it.photo : (cur.photo || it.photo);
    const n = qty[cur.id] || 0;
    return `<article class="bld-item bld-item-opts bld-item-sw${any ? ' on' : ''}" data-item="${esc(it.id)}">
      <p class="bld-name">${esc(it.name)}</p>
      <div class="bld-art${pic ? ' has-photo' : ''}${galAttr(it)}"${picsAttr(it)}>${pic ? `<img src="${esc(pic)}" alt="${esc(it.name)}" loading="lazy">` : icon(it.type)}${galDots(it)}<span class="bld-ptag">${priceTxt(cur)}</span></div>
      <div class="bld-sws" role="radiogroup" aria-label="Pick a finish">${list.map((x, i) => { const q = has(x); return `<button type="button" class="sw ${x.finish ? 'sw-' + x.finish : 'sw-txt'}${i === oi ? ' is-on' : ''}" role="radio" aria-checked="${i === oi}" data-sw="${i}" data-ids="${x.choices.map((z) => z.id).join(' ')}" title="${esc(x.label)}" aria-label="${esc(x.label)}">${x.finish ? '' : esc(x.label)}<b class="sw-q"${q ? '' : ' hidden'}>${q}</b></button>`; }).join('')}</div>
      <div class="bld-opt bld-pick${n ? ' on' : ''}${oi < 0 ? ' is-off' : ''}" data-id="${cur.id}"${cur.photo ? ` data-photo="${esc(cur.photo)}"` : ''}>${oi < 0 ? '' : sizesHtml(o, cur)}<span class="bld-opt-p">${priceTxt(cur)}</span>${stepper(it.name, n)}${it.note ? `<span class="bld-note">${esc(it.note)}</span>` : ''}${(it.included ?? cat.included) ? `<span class="bld-incl">${esc(it.included ?? cat.included)}</span>` : ''}</div>
    </article>`;
  };
  const pickFinish = (btn) => {
    const art = btn.closest('.bld-item-sw'); const o = SW[art.dataset.item][Number(btn.dataset.sw)];
    const cur = o.choices.find((z) => qty[z.id]) || o.choices[0];
    const row = art.querySelector('.bld-pick');
    row.dataset.id = cur.id; if (cur.photo) row.dataset.photo = cur.photo;
    row.querySelectorAll('.bld-sizes').forEach((e) => e.remove());
    row.insertAdjacentHTML('afterbegin', sizesHtml(o, cur));
    row.querySelector('.bld-opt-p').textContent = priceTxt(cur);
    const tag = art.querySelector('.bld-ptag'); if (tag) tag.textContent = priceTxt(cur);
    row.querySelector('[data-qty]').textContent = qty[cur.id] || 0;
    row.classList.toggle('on', !!qty[cur.id]);
    row.classList.remove('is-off');
    art.querySelectorAll('.sw').forEach((b) => { b.classList.toggle('is-on', b === btn); b.setAttribute('aria-checked', b === btn); });
    const img = art.querySelector('.bld-art img'); if (img && cur.photo) img.src = cur.photo;
  };
  const unpickFinish = (btn) => {
    const art = btn.closest('.bld-item-sw');
    const ids = btn.dataset.ids.split(' ');
    const rule = rules.find((r) => ids.some((i) => r.packs[i]));
    if (rule) { // wire, wire nuts, transformers: never drop below what the lights need
      const keep = sizeOf(rule, minMix(rule));
      if (haveOf(rule) - ids.reduce((t, i) => t + (qty[i] || 0) * rule.packs[i], 0) < keep) {
        const lights = lightCount(rule);
        toast(fill(rule.message, { lights, s: lights === 1 ? '' : 's', need: keep, watts: Math.round(totalWatts(rule)), min: rule.kind === 'watts' ? wattsNeed(rule) : keep }));
        return;
      }
    }
    const touched = ids.some((i) => qty[i]);
    ids.forEach((i) => { if (qty[i]) setQty(i, 0); });
    btn.classList.remove('is-on'); btn.setAttribute('aria-checked', 'false');
    const row = art.querySelector('.bld-pick'); row.classList.add('is-off'); row.classList.remove('on');
    row.querySelectorAll('.bld-sizes').forEach((e) => e.remove());
    if (touched) { if (ids.some((i) => all[i] && rules.some((r) => r.countTypes.includes(all[i].type)))) applyRules(); update(); }
  };
  const optionCard = (it, group) => {
    return swatchCard(it, group); // finishes show as circles, sizes (100 ft, 10 count...) as buttons
    let any = false;
    const rows = it.options.map((o0) => {
      // A color row can offer sizes (Small / Large). The row shows one size at a time.
      let o = o0, sz = '';
      if (Array.isArray(o0.sizes)) {
        o0.sizes.forEach((z) => { all[z.id] = { name: `${it.name} · ${o0.label}, ${z.label}`, price: z.price, group, type: it.type, w: wattsOf(it) }; if (qty[z.id]) any = true; });
        const cur = o0.sizes.find((z) => qty[z.id]) || o0.sizes[0];
        o = { id: cur.id, label: o0.label, price: cur.price, photo: cur.photo || o0.photo };
        sz = `<span class="bld-sizes" role="group" aria-label="Pick a size">${o0.sizes.map((z) => `<button type="button" class="bld-size${z === cur ? ' is-on' : ''}${qty[z.id] ? ' has-qty' : ''}" data-size="${z.id}" data-price="${z.price}"${z.photo ? ` data-photo="${esc(z.photo)}"` : ''}>${esc(z.label)}</button>`).join('')}</span>`;
      } else all[o.id] = { name: `${it.name} · ${o.label}`, price: o.price, special: !!o.special, group, type: it.type, w: wattsOf(it) };
      const n = qty[o.id] || 0; if (n) any = true;
      return `<div class="bld-opt${n ? ' on' : ''}${o.photo ? ' has-pic' : ''}" data-id="${o.id}"${o.photo ? ` data-photo="${esc(o.photo)}" role="button" tabindex="0" aria-label="See ${esc(o.label)}"` : ''}><span class="bld-opt-l">${esc(o.label)}</span><span class="bld-opt-p">${priceTxt(o)}</span>${stepper(`${it.name} ${o.label}`, n)}${sz}</div>`;
    }).join('');
    const shown = it.options.map((o) => (Array.isArray(o.sizes) ? (() => { const c = o.sizes.find((z) => qty[z.id]) || o.sizes[0]; return { id: c.id, photo: c.photo || o.photo, q: o.sizes.some((z) => qty[z.id]) }; })() : { id: o.id, photo: o.photo, q: qty[o.id] }))
      .reduce((a, o) => a || (o.photo && o.q ? o : null), null) || (() => { const o = it.options.find((x) => x.photo || x.sizes); return o && (o.sizes ? { id: o.sizes[0].id, photo: o.sizes[0].photo || o.photo } : o); })();
    const pic = it.keepCover && !(shown && shown.q) ? it.photo : shown ? shown.photo : it.photo;
    const tagOpt = (shown && all[shown.id]) || all[(it.options[0].sizes ? it.options[0].sizes[0] : it.options[0]).id];
    const out = `<article class="bld-item bld-item-opts${any ? ' on' : ''}">
      <p class="bld-name">${esc(it.name)}</p>
      <div class="bld-art${pic ? ' has-photo' : ''}${galAttr(it)}"${picsAttr(it)}>${pic ? `<img src="${esc(pic)}" alt="${esc(it.name)}" loading="lazy">` : icon(it.type)}${galDots(it)}${tagOpt ? `<span class="bld-ptag">${priceTxt(tagOpt)}</span>` : ''}</div>
      ${it.watts && !LIGHT.has(it.type) ? `<p class="bld-watts">${esc(it.watts)}</p>` : ''}
      ${it.blurb && !it.hideDetails && !LIGHT.has(it.type) ? `<p class="bld-blurb">${esc(it.blurb)}</p>` : ''}
      <div class="bld-opts">${rows}</div>
      ${it.note ? `<p class="bld-note">${esc(it.note)}</p>` : ''}
      ${(it.included ?? cat.included) ? `<p class="bld-incl">${esc(it.included ?? cat.included)}</p>` : ''}
    </article>`;
    return shown ? out.replace(`data-id="${shown.id}" data-photo`, `data-id="${shown.id}" data-seen data-photo`) : out;
  };
  // Tap a color row to see that color in the photo.
  const showPic = (row) => {
    const art = row.closest('.bld-item').querySelector('.bld-art img');
    if (!art || !row.dataset.photo) return;
    art.src = row.dataset.photo;
    const tg = row.closest('.bld-item').querySelector('.bld-ptag'); const rp = row.querySelector('.bld-opt-p'); if (tg && rp) tg.textContent = rp.textContent;
    row.parentElement.querySelectorAll('[data-seen]').forEach((r) => r.removeAttribute('data-seen'));
    row.setAttribute('data-seen', '');
  };
  const card = (it, group) => {
    if (Array.isArray(it.options)) return optionCard(it, group);
    all[it.id] = { name: it.name, price: it.price, special: !!it.special, group, type: it.type, w: wattsOf(it), one: it.oneOf || '' };
    const n = qty[it.id] || 0;
    return `<article class="bld-item${n ? ' on' : ''}" data-id="${it.id}">
      <p class="bld-name">${esc(it.name)}</p>
      <div class="bld-art${it.photo ? ' has-photo' : ''}${it.bleed ? ' is-bleed' : ''}${it.photo ? galAttr(it) : ''}"${it.photo ? picsAttr(it) : ''}>${it.photo ? `<img src="${esc(it.photo)}" alt="${esc(it.name)}" loading="lazy">${galDots(it)}` : `${icon(it.type)}${it.iconOnly ? '' : '<span class="bld-soon">Photo coming soon</span>'}`}<span class="bld-ptag">${priceTxt(it)}</span></div>
      ${it.watts && !LIGHT.has(it.type) ? `<p class="bld-watts">${esc(it.watts)}</p>` : ''}
      ${it.blurb && !it.hideDetails && !LIGHT.has(it.type) ? `<p class="bld-blurb">${esc(it.blurb)}</p>` : ''}
      ${Array.isArray(it.details) && !it.hideDetails ? `<ul class="bld-details">${it.details.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <p class="bld-price">${priceTxt(it)}${it.unit ? ` <span>${esc(it.unit)}</span>` : ''}</p>
      ${(it.included ?? cat.included) ? `<p class="bld-incl">${esc(it.included ?? cat.included)}</p>` : ''}
      ${service === 'irrigation' ? `<button type="button" class="bld-select" aria-label="Select ${esc(it.name)}"><span class="sel-off">Select</span><span class="sel-on">✓ Selected</span></button>` : ''}
      <div class="stepper" role="group" aria-label="How many ${esc(it.name)}">
        <button type="button" data-step="-1" aria-label="One less">−</button>
        <output data-qty>${n}</output>
        <button type="button" data-step="1" aria-label="One more">+</button>
      </div>
    </article>`;
  };

  // Left to right in every brand: path, spot, down, flood/wash, well, transformer, upgrades.
  const ORDER = ['path', 'spot', 'down', 'flood', 'wall', 'well', 'transformer', 'upgrade'];
  const sid = (s) => 'sec-' + String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  let html = '';
  cat.tiers.forEach((t, i) => {
    // A brand can list its items in named lines (Spotlights, Path lights...)
    // or as one flat list of fixtures.
    let lines = Array.isArray(t.lines) ? t.lines : [{ title: '', items: t.fixtures || [] }];
    // Lighting: one continuous grid per brand (5 per row on big screens).
    if (service === 'lighting' || service === 'irrigation') lines = [{ title: '', items: lines.flatMap((l) => l.items).filter((it, k, a) => a.findIndex((x) => x.id === it.id) === k)
      .map((it, k) => [it, k]).sort((a, b) => (ORDER.indexOf(a[0].type) + 1 || 99) - (ORDER.indexOf(b[0].type) + 1 || 99) || a[1] - b[1]).map((x) => x[0]) }];
    html += `<section class="bld-tier tier-${i + 1}" id="${sid(t.brand)}">
      <header class="bld-head">
        <p class="bld-kicker">${esc(t.collection)}</p>
        <h2>${esc(t.brand)}</h2>
        <p class="bld-tag">${esc(t.tagline)}</p>
      </header>
      ${lines.map((l) => `<div class="bld-line bld-n${Math.min(l.items.length, 5)}">
        ${l.title ? `<h3 class="bld-line-title">${esc(l.title)}</h3>` : ''}
        <div class="bld-grid">${l.items.map((f) => card(f, t.brand)).join('')}</div>
      </div>`).join('')}
    </section>`;
  });
  // Full-width extras (Misc) get their own row; the rest sit side by side.
  const extras = cat.extras || [];
  const extraHtml = (g) => `<section class="bld-tier bld-extra bld-n${(g.items || []).length}${g.full ? ' bld-full' : ''}" id="${sid(g.title)}">
      <header class="bld-head"><h2>${esc(g.title)}</h2>${g.tagline ? `<p class="bld-tag">${esc(g.tagline)}</p>` : ''}</header>
      ${(g.lines || [{ title: '', items: g.items }]).map((l) => `<div class="bld-line bld-n${l.items.length}">${l.title ? `<h3 class="bld-line-title">${esc(l.title)}</h3>` : ''}<div class="bld-grid">${l.items.map((it) => card(it, g.title)).join('')}</div></div>`).join('')}
    </section>`;
  if (service !== 'drainage') extras.filter((g) => g.full).forEach((g) => { html += extraHtml(g); });
  const side = service !== 'drainage' ? extras.filter((g) => !g.full) : extras;
  if (service !== 'drainage' && side.length) html += '<div class="bld-extras">';
  side.forEach((g) => { html += extraHtml(g); });
  if (service !== 'drainage' && side.length) html += '</div>';
  root.innerHTML = html;
  // Line up cards that sit side by side: same blurb height, and every option row the same height.
  const evenRows = () => {
    root.querySelectorAll('.bld-line').forEach((line) => {
      const blurbs = [...line.querySelectorAll('.bld-item-opts .bld-blurb')];
      const rows = [...line.querySelectorAll('.bld-opt')];
      const names = [...line.querySelectorAll('.bld-name')];
      blurbs.concat(rows, names).forEach((el) => { el.style.minHeight = ''; });
      const byTop = {};
      line.querySelectorAll('.bld-item').forEach((c) => { (byTop[c.offsetTop] = byTop[c.offsetTop] || []).push(c); });
      Object.values(byTop).forEach((cards) => {
        const bl = cards.map((c) => c.querySelector('.bld-blurb')).filter(Boolean);
        const bh = Math.max(0, ...bl.map((b) => b.offsetHeight)); bl.forEach((b) => { b.style.minHeight = bh + 'px'; });
        const nm = cards.map((c) => c.querySelector('.bld-name')).filter(Boolean);
        const nh = Math.max(0, ...nm.map((b) => b.offsetHeight)); nm.forEach((b) => { b.style.minHeight = nh + 'px'; });
        const rs = cards.flatMap((c) => [...c.querySelectorAll('.bld-opt')]);
        const rh = Math.max(0, ...rs.map((r) => r.offsetHeight)); rs.forEach((r) => { r.style.minHeight = rh + 'px'; });
      });
    });
  };
  evenRows();
  window.addEventListener('resize', () => { clearTimeout(evenRows.t); evenRows.t = setTimeout(evenRows, 150); });
  root.querySelectorAll('img').forEach((im) => im.addEventListener('load', evenRows, { once: true }));

  const $ = (id) => document.getElementById(id);
  const bar = { total: $('buildTotal'), was: $('buildWas'), count: $('buildCount'), see: $('buildSee') };
  const pk = cat.package || { includes: [], markup: 1.4 };
  $('myPkgTitle').textContent = pk.title || 'Your custom package';
  if ($('myPkgIncludes')) $('myPkgIncludes').innerHTML = (pk.includes || []).map((x) => `<li>${esc(x)}</li>`).join('');
  // Crossed-out "original" price: about 40% higher, rounded to the nearest $10.
  const wasOf = (t) => Math.round((t * (pk.markup || 1.4)) / 10) * 10;
  // Minimum rules (wire nuts, wire): counted lights set a minimum mix of items.
  // kind "units": every light needs perItem units; cheapest mix of packs that covers it.
  // kind "tiers": light count picks a fixed mix; past the last tier it repeats.
  // kind "watts": one rule per brand. All picked lights' watts are added up and
  // the brand with the most watts supplies the transformer(s); load stays under r.load (80%).
  const rules = (cat.minRules || (cat.minPacks ? [{ kind: 'units', ...cat.minPacks }] : []))
    .flatMap((r) => (r.kind === 'watts' ? Object.keys(r.brands).map((b) => ({ ...r, brand: b, packs: r.brands[b] })) : [r]));
  const setQty = (id, n) => {
    if (n) qty[id] = n; else delete qty[id];
    // A light can show up in more than one design package, so update every copy.
    root.querySelectorAll(`[data-id="${id}"]`).forEach((el) => {
      el.querySelector('[data-qty]').textContent = n;
      el.classList.toggle('on', n > 0 || [...el.querySelectorAll('[data-size]')].some((x) => qty[x.dataset.size]));
      const c = el.closest('.bld-item-opts');
      if (c) c.classList.toggle('on', [...c.querySelectorAll('[data-id],[data-size]')].some((r) => qty[r.dataset.id || r.dataset.size]));
    });
    root.querySelectorAll(`[data-size="${id}"]`).forEach((x) => x.classList.toggle('has-qty', n > 0));
    root.querySelectorAll('.sw[data-ids]').forEach((b) => {
      const ids = b.dataset.ids.split(' '); if (!ids.includes(id)) return;
      const q = ids.reduce((t, i) => t + (qty[i] || 0), 0); const el = b.querySelector('.sw-q'); el.textContent = q; el.hidden = !q;
      const c = b.closest('.bld-item-sw'); if (q && c.querySelector('.bld-pick.is-off')) pickFinish(b);
      c.classList.toggle('on', [...c.querySelectorAll('.sw[data-ids]')].some((x) => x.dataset.ids.split(' ').some((i) => qty[i])));
    });
  };
  const lightCount = (r) => Object.keys(qty).reduce((s, id) => s + ((all[id] && r.countTypes.includes(all[id].type)) ? qty[id] : 0), 0);
  const sizeOf = (r, mix) => Object.keys(mix).reduce((s, id) => s + mix[id] * r.packs[id], 0);
  function cheapest(r, need) {
    const ids = Object.keys(r.packs).filter((id) => all[id]);
    const best = [{ cost: 0, mix: {} }];
    for (let u = 1; u <= need; u++) {
      let b = null;
      ids.forEach((id) => {
        const prev = best[Math.max(0, u - r.packs[id])];
        const cost = prev.cost + all[id].price;
        if (!b || cost < b.cost) b = { cost, mix: { ...prev.mix, [id]: (prev.mix[id] || 0) + 1 } };
      });
      best[u] = b;
    }
    return best[need].mix;
  }
  function tierMix(r, n) {
    const mix = {};
    const last = r.tiers[r.tiers.length - 1];
    while (n > last.max) { Object.keys(last.mix).forEach((id) => { mix[id] = (mix[id] || 0) + last.mix[id]; }); n -= last.max; }
    if (n > 0) { const t = r.tiers.find((x) => n <= x.max); Object.keys(t.mix).forEach((id) => { mix[id] = (mix[id] || 0) + t.mix[id]; }); }
    return mix;
  }
  // r.flat: lights whose id starts with r.flat.prefix already come with their own
  // units, so they don't count per light; any of them adds one flat r.flat.units.
  const isFlat = (r, id) => r.flat && id.startsWith(r.flat.prefix);
  const unitsNeed = (r) => {
    let perLights = 0; let flat = false;
    Object.keys(qty).forEach((id) => {
      if (!all[id] || !r.countTypes.includes(all[id].type)) return;
      if (isFlat(r, id)) flat = true; else perLights += qty[id];
    });
    return perLights * r.perItem + (flat ? r.flat.units : 0);
  };
  const wattsBy = (r) => {
    const by = {};
    Object.keys(qty).forEach((id) => { const it = all[id]; if (it && r.countTypes.includes(it.type)) by[it.group] = (by[it.group] || 0) + qty[id] * it.w; });
    return by;
  };
  const totalWatts = (r) => Object.values(wattsBy(r)).reduce((a, b) => a + b, 0);
  const leadBrand = (r) => {
    const by = wattsBy(r); const have = rules.filter((x) => x.kind === 'watts').map((x) => x.brand);
    return have.filter((b) => by[b]).sort((a, b) => by[b] - by[a])[0] || have.find(() => Object.keys(by).length);
  };
  const wattsNeed = (r) => (leadBrand(r) === r.brand ? Math.ceil(totalWatts(r) / (r.load || 0.8)) : 0);
  const minMix = (r) => (r.kind === 'tiers' ? tierMix(r, lightCount(r)) : cheapest(r, r.kind === 'watts' ? wattsNeed(r) : unitsNeed(r)));
  const applyRules = () => rules.forEach((r) => { const m = minMix(r); Object.keys(r.packs).forEach((id) => setQty(id, m[id] || 0)); });
  const haveOf = (r) => Object.keys(r.packs).reduce((s, id) => s + (qty[id] || 0) * r.packs[id], 0);
  const fill = (msg, vars) => msg.replace(/\{(\w+)\}/g, (_, k) => vars[k]);

  function toast(msg) {
    let t = document.getElementById('bldToast');
    if (!t) {
      t = document.createElement('div'); t.id = 'bldToast'; t.className = 'bld-toast'; t.setAttribute('role', 'alertdialog');
      t.innerHTML = '<p></p><button type="button" class="bld-toast-ok">Got it</button><button type="button" class="bld-toast-x" aria-label="Close">×</button>';
      t.addEventListener('click', (e) => { if (e.target.closest('button')) t.classList.remove('show'); });
      document.body.appendChild(t);
    }
    t.querySelector('p').textContent = msg; t.classList.add('show');
    t.querySelector('.bld-toast-ok').focus({ preventScroll: true });
  }

  // "Use my current transformer": the client keeps the one they have, so every
  // transformer line comes off the price. The crossed-out price stays the same.
  const ownKey = 'iconOwnTr-' + service;
  let ownTr = !!$('ownTr') && sessionStorage.getItem(ownKey) === '1';
  function update() {
    let custom = false; let special = false; let total = 0; let items = 0; let trOff = 0; const lines = [];
    Object.keys(qty).forEach((id) => {
      const n = qty[id]; const it = all[id];
      if (!n || !it) return;
      total += n * it.price; if (it.special) special = true;
      if (it.type === 'transformer') trOff += n * it.price;
      if (ownTr && it.type === 'transformer') return;
      items += n;
      lines.push({ id, group: it.group, name: it.name, qty: n, price: it.price });
      // Irrigation: the questions (js/irrigation-quiz.js) fill in each system's name and parts.
      const plan = window.irrPlan && window.irrPlan[id];
      if (plan) {
        lines[lines.length - 1].name = plan.name; lines[lines.length - 1].group = '';
        if (plan.custom) custom = true;
        plan.parts.forEach((x) => lines.push({ id: id + '-' + x, group: '', name: x, qty: 0, price: 0, incl: true }));
      }
    });
    // Wire + wire nuts: one job allowance picked by the total light count, already
    // taxed and marked up. It is spread over the lights (floor(A/N) each, +$1 to the
    // first A mod N lights in list order), so each light line shows its installed cost.
    const ai = cat.autoIncluded;
    if (ai) {
      const isLight = (id) => all[id] && ai.countTypes.includes(all[id].type);
      const lightsN = lines.reduce((s, l) => s + (isLight(l.id) ? l.qty : 0), 0);
      const tier = lightsN && lightsN <= (ai.customOver || Infinity) ? (ai.wireTiers || []).find((t) => lightsN <= t.upTo) : null;
      if (tier) {
        const q = Math.floor(tier.allowance / lightsN); const r = tier.allowance % lightsN; let i = 0;
        lines.forEach((l) => {
          if (!isLight(l.id)) return;
          const extra = Math.max(0, Math.min(l.qty, r - i));
          l.lineTotal = l.qty * (l.price + q) + extra; l.price = l.lineTotal / l.qty; i += l.qty;
        });
        total += tier.allowance;
      }
      const inc = [];
      if (tier) tier.parts.forEach(([name, n]) => inc.push({ name, qty: n }));
      else if (lightsN) custom = true;
      if (lightsN) (ai.items || []).forEach((x) => inc.push({ name: x.name, qty: x.perLight ? lightsN * x.perLight : (x.qty || 0) }));
      inc.forEach((x) => lines.push({ id: 'incl-' + x.name, group: '', name: x.name, qty: x.qty, price: 0, incl: true, tag: x.tag }));
    }
    if (special) custom = true;
    total = Math.round(total * 100) / 100;
    const was = custom || pk.noWas ? 0 : wasOf(total); // irrigation: no crossed-out price
    if (ownTr && items) {
      total = Math.round((total - trOff) * 100) / 100;
      lines.push({ id: 'own-tr', group: '', name: 'Your current transformer', qty: 0, price: 0, incl: true, tag: 'You keep it' });
    }
    // Lighting: delivery, install, clean-up, tax and warranty sit at the end of the parts list.
    if (pk.includesInList && items) (pk.includes || []).forEach((x) => lines.push({ id: 'pkg-' + x, group: '', name: x, qty: 0, price: 0, incl: true }));
    const ownBtn = $('ownTr');
    if (ownBtn) { ownBtn.classList.toggle('is-on', ownTr); ownBtn.setAttribute('aria-pressed', String(ownTr)); ownBtn.textContent = ownTr ? '✓ Using my current transformer' : 'Use my current transformer'; }
    sessionStorage.setItem(ownKey, ownTr ? '1' : '0');
    const callMsg = (ai && ai.customText) || 'Call to confirm custom pricing';
    if (custom) lines.forEach((l) => { l.noPrice = true; });
    bar.total.textContent = custom ? callMsg : money(total); bar.total.classList.toggle('is-call', custom);
    bar.was.textContent = items && was ? money(was) : '';
    if ($('buildOffer')) $('buildOffer').hidden = !(items && was);
    $('myPkg').hidden = !items;
    const lineHtml = (l) => `<li${l.incl ? ' class="is-incl"' : ''}><span>${l.qty ? `${l.qty} × ` : ''}${esc(l.name)}${l.group ? ` <small>${esc(l.group)}</small>` : ''}</span><span>${l.noPrice ? '' : l.incl && !l.price ? (l.tag || 'Included') : money(l.lineTotal ?? l.qty * l.price)}</span></li>`;
    const inclLines = lines.filter((l) => l.incl);
    $('myPkgItems').innerHTML = lines.filter((l) => !l.incl).map(lineHtml).join('') +
      (inclLines.length ? `<li class="my-pkg-sub">${esc(pk.inclTitle || 'Included with your lights')}</li>${inclLines.map(lineHtml).join('')}` : '');
    $('myPkgWas').textContent = was ? money(was) : '';
    $('myPkgNow').textContent = custom ? callMsg : money(total); $('myPkgNow').classList.toggle('is-call', custom);
    // Irrigation: no "call to confirm" lines on the package card, just the deposit button.
    const quiet = custom && pk.hideCustomNote;
    $('myPkgNow').closest('.my-pkg-price').hidden = quiet;
    if ($('myPkgNote')) $('myPkgNote').hidden = quiet;
    const pkgNote = $('myPkgNote'); if (pkgNote) pkgNote.textContent = custom ? (special ? (pk.specialNote || 'Copper and Tiki lights are call for pricing. We build a custom project estimate for you.') : 'Over 30 lights: we build a custom project estimate for you.') : '';
    $('buildBook').textContent = pk.button || (custom ? 'Request my estimate' : `Select package · ${money(total)}`);
    bar.count.textContent = items ? `${items} item${items === 1 ? '' : 's'} picked` : 'Nothing picked yet';
    bar.see.setAttribute('aria-disabled', items ? 'false' : 'true');
    bar.see.classList.toggle('is-off', !items);
    sessionStorage.setItem(qtyKey, JSON.stringify(qty));
    sessionStorage.setItem('iconBuild', JSON.stringify({ service, lines, total: custom ? null : total, was, custom, ownTransformer: ownTr, message: custom ? callMsg : '' }));
  }

  root.addEventListener('click', (e) => {
    const swb = e.target.closest('.sw[data-sw]');
    if (swb) {
      // Tap a picked finish (or double tap) to clear it.
      if (swb.classList.contains('is-on')) unpickFinish(swb); else pickFinish(swb);
      return;
    }
    const sb = e.target.closest('[data-size]');
    if (sb) {
      const row = sb.closest('.bld-opt');
      row.dataset.id = sb.dataset.size;
      if (sb.dataset.photo) row.dataset.photo = sb.dataset.photo;
      row.querySelector('.bld-opt-p').textContent = money(Number(sb.dataset.price));
      const tg = row.closest('.bld-item').querySelector('.bld-ptag'); if (tg) tg.textContent = money(Number(sb.dataset.price));
      row.querySelector('[data-qty]').textContent = qty[sb.dataset.size] || 0;
      row.querySelectorAll('[data-size]').forEach((x) => x.classList.toggle('is-on', x === sb));
      row.classList.toggle('on', !!qty[sb.dataset.size] || [...row.querySelectorAll('[data-size]')].some((x) => qty[x.dataset.size]));
      showPic(row);
      return;
    }
    const pr = e.target.closest('.bld-opt[data-photo]');
    if (pr) showPic(pr);
    // Irrigation: tap a package card to pick it, tap again to take it off.
    const pc = service === 'irrigation' && !e.target.closest('[data-step]') && !e.target.closest('.bld-art.has-photo') && e.target.closest('.bld-item[data-id]');
    if (pc) {
      const on = !qty[pc.dataset.id]; const one = all[pc.dataset.id] && all[pc.dataset.id].one;
      // A system is one pick: picking one takes the others off.
      if (on && one) Object.keys(qty).forEach((k) => { if (all[k] && all[k].one === one) setQty(k, 0); });
      setQty(pc.dataset.id, on ? 1 : 0); update(); return;
    }
    const b = e.target.closest('[data-step]');
    if (!b) return;
    const id = b.closest('[data-id]').dataset.id;
    const n = Math.max(0, Math.min(99, (qty[id] || 0) + Number(b.dataset.step)));
    const rule = rules.find((r) => r.packs[id]);
    if (rule && n < (qty[id] || 0)) {
      const need = sizeOf(rule, minMix(rule));
      if (haveOf(rule) - rule.packs[id] < need) {
        const lights = lightCount(rule);
        toast(fill(rule.message, { lights, s: lights === 1 ? '' : 's', need, watts: Math.round(totalWatts(rule)), min: rule.kind === 'watts' ? wattsNeed(rule) : need }));
        return;
      }
    }
    setQty(id, n);
    if (all[id] && rules.some((r) => r.countTypes.includes(all[id].type))) applyRules();
    update();
  });
  root.addEventListener('keydown', (e) => {
    const pr = e.target.closest && e.target.closest('.bld-opt[data-photo]');
    if (pr && e.target === pr && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); showPic(pr); }
  });
  document.getElementById('buildClear').addEventListener('click', () => {
    Object.keys(qty).forEach((k) => delete qty[k]);
    root.querySelectorAll('.bld-item, .bld-opt').forEach((c) => c.classList.remove('on'));
    root.querySelectorAll('[data-qty]').forEach((o) => { o.textContent = 0; });
    root.querySelectorAll('.sw-q').forEach((b) => { b.hidden = true; });
    root.querySelectorAll('.bld-size.has-qty').forEach((b) => b.classList.remove('has-qty'));
    update();
  });
  if ($('ownTr')) $('ownTr').addEventListener('click', () => { ownTr = !ownTr; update(); });
  bar.see.addEventListener('click', () => {
    if (bar.see.getAttribute('aria-disabled') === 'true') return;
    $('myPkg').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  update();
  window.iconBuilder = { setQty, update, qty, all };
  document.dispatchEvent(new CustomEvent('builder:ready'));
})();

// "Sort product": tap to slide out jump buttons; each one scrolls to its section.
(() => {
  const btn = document.getElementById('sortBtn');
  if (!btn) return;
  const head = btn.closest('.sort-head');
  const gos = head.querySelectorAll('.sort-go');
  btn.addEventListener('click', () => {
    const open = !head.classList.contains('is-open');
    head.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
    gos.forEach((g) => { g.tabIndex = open ? 0 : -1; });
  });
  head.addEventListener('click', (e) => {
    const go = e.target.closest('.sort-go');
    if (!go) return;
    const target = document.getElementById(go.dataset.go);
    if (!target) return;
    const y = target.getBoundingClientRect().top + window.scrollY - 24;
    window.scrollTo({ top: y, behavior: 'smooth' });
  });
})();

// Photos: hover a card photo to see it in a yard; click (or tap) any photo to open it big and flip through them all.
(() => {
  let box = null, list = [], at = 0, sx = null, prices = {}, fallbackPrice = "";
  const build = () => {
    box = document.createElement('div');
    box.className = 'lb'; box.hidden = true;
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Photos');
    box.innerHTML = '<button type="button" class="lb-x" aria-label="Close">&times;</button><button type="button" class="lb-nav lb-prev" aria-label="Previous photo">&#8249;</button><figure class="lb-fig"><span class="lb-wrap"><img class="lb-img" alt=""><span class="bld-ptag lb-ptag"></span></span><figcaption class="lb-cap"></figcaption></figure><button type="button" class="lb-nav lb-next" aria-label="Next photo">&#8250;</button><div class="lb-thumbs"></div>';
    document.body.appendChild(box);
    box.addEventListener('click', (e) => {
      if (e.target.closest('.lb-x') || e.target === box) return close();
      if (e.target.closest('.lb-prev')) return go(at - 1);
      if (e.target.closest('.lb-next')) return go(at + 1);
      const t = e.target.closest('.lb-thumbs button'); if (t) go(Number(t.dataset.i));
    });
    box.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
    box.addEventListener('touchend', (e) => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 40) go(at + (dx < 0 ? 1 : -1)); });
  };
  const go = (i) => {
    at = (i + list.length) % list.length;
    const img = box.querySelector('.lb-img'); img.src = list[at];
    const pt = box.querySelector('.lb-ptag'); const tx = prices[list[at]] || fallbackPrice; pt.textContent = tx; pt.hidden = !tx;
    box.querySelector('.lb-cap').textContent = list.length > 1 ? `${at + 1} / ${list.length}` : '';
    box.querySelectorAll('.lb-thumbs button').forEach((t, k) => t.classList.toggle('on', k === at));
  };
  const open = (art) => {
    if (!box) build();
    const main = art.querySelector('img:not(.gal-hover)'); if (!main) return;
    const gal = art.dataset.gal ? art.dataset.gal.split('|') : [];
    const cur = main.getAttribute('src');
    list = [...new Set([...(art.dataset.pics ? art.dataset.pics.split('|') : []), cur, ...gal])];
    prices = {}; const pl = art.dataset.pics ? art.dataset.pics.split('|') : []; const pp = art.dataset.pp ? art.dataset.pp.split('|') : [];
    pl.forEach((u, i) => { if (pp[i]) prices[u] = pp[i]; });
    const ct = art.querySelector('.bld-ptag'); fallbackPrice = ct ? ct.textContent : '';
    box.querySelector('.lb-img').alt = main.alt || '';
    box.querySelector('.lb-thumbs').innerHTML = list.length > 1 ? list.map((u, i) => `<button type="button" data-i="${i}" aria-label="Photo ${i + 1}"><img src="${u}" alt=""></button>`).join('') : '';
    box.classList.toggle('lb-one', list.length < 2);
    box.hidden = false; document.documentElement.classList.add('lb-open');
    go(Math.max(0, list.indexOf(cur))); // start on the color the user picked
    box.querySelector('.lb-x').focus();
  };
  const close = () => { box.hidden = true; document.documentElement.classList.remove('lb-open'); };
  document.addEventListener('click', (e) => {
    const art = e.target.closest && e.target.closest('.bld-art.has-photo'); if (art) open(art);
  });
  document.addEventListener('keydown', (e) => {
    if (!box || box.hidden) return;
    if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') go(at + 1); else if (e.key === 'ArrowLeft') go(at - 1);
  });
})();
