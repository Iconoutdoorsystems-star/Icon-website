/* Address suggestions for any <input data-address-suggest>.
   As the customer types, real addresses near the Valley show in a list
   under the field; picking one fills it in. Uses Photon (free, no key,
   built on OpenStreetMap). If it can't be reached, the field still works
   as a normal text box. */
(function () {
  const STATES = { Arizona: 'AZ', California: 'CA', Nevada: 'NV', 'New Mexico': 'NM', Utah: 'UT', Texas: 'TX', Colorado: 'CO' };
  const fmt = (p) => {
    const street = [p.housenumber, p.street || (p.housenumber ? '' : p.name)].filter(Boolean).join(' ');
    const stateZip = [STATES[p.state] || p.state, p.postcode].filter(Boolean).join(' ');
    return [street, p.city || p.town || p.village || p.district, stateZip].filter(Boolean).join(', ');
  };
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  document.querySelectorAll('input[data-address-suggest]').forEach((input) => {
    input.setAttribute('autocomplete', 'off');
    const wrap = input.parentElement; wrap.classList.add('addr-wrap');
    const list = document.createElement('ul');
    list.className = 'addr-list'; list.setAttribute('role', 'listbox'); list.hidden = true;
    list.id = input.id + 'List';
    input.setAttribute('aria-controls', list.id); input.setAttribute('aria-autocomplete', 'list');
    wrap.appendChild(list);

    let timer, items = [], active = -1, seq = 0;
    const close = () => { list.hidden = true; active = -1; input.setAttribute('aria-expanded', 'false'); };
    const pick = (i) => { if (items[i]) { input.value = items[i]; } close(); };
    const paint = () => {
      list.innerHTML = items.map((t, i) => `<li role="option" data-i="${i}"${i === active ? ' class="on" aria-selected="true"' : ''}>${esc(t)}</li>`).join('');
      list.hidden = !items.length; input.setAttribute('aria-expanded', String(!!items.length));
    };

    input.addEventListener('input', () => {
      clearTimeout(timer);
      const q = input.value.trim();
      if (q.length < 4) { items = []; close(); return; }
      timer = setTimeout(async () => {
        const my = ++seq;
        try {
          const r = await fetch('https://photon.komoot.io/api/?limit=6&lang=en&lat=33.45&lon=-112.07&q=' + encodeURIComponent(q));
          const data = await r.json();
          if (my !== seq) return;
          const seen = new Set();
          items = (data.features || [])
            .map((f) => f.properties || {})
            .filter((p) => p.countrycode === 'US' && (p.street || p.housenumber))
            .map(fmt).filter((t) => t && !seen.has(t) && seen.add(t)).slice(0, 5);
          active = -1; paint();
        } catch (e) { items = []; close(); }
      }, 250);
    });
    input.addEventListener('keydown', (e) => {
      if (list.hidden) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); active = (active + 1) % items.length; paint(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); active = (active - 1 + items.length) % items.length; paint(); }
      else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); pick(active); }
      else if (e.key === 'Escape') close();
    });
    list.addEventListener('mousedown', (e) => { const li = e.target.closest('li'); if (li) { e.preventDefault(); pick(+li.dataset.i); } });
    input.addEventListener('blur', () => setTimeout(close, 120));
  });
})();
