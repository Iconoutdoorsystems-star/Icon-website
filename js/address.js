/* Address suggestions for any <input data-address-suggest>.
   As the customer types, real addresses near the Valley show in a list
   under the field; picking one fills it in.
   Uses Google Places (same as the Kiwi site) once GOOGLE_MAPS_KEY below is
   set. That key is public by design: restrict it in Google Cloud to Icon's
   website addresses and to the Maps JavaScript API + Places API (New).
   Until then, or if Google can't be reached, it uses Photon (free, no key,
   OpenStreetMap). If neither answers, the field is a normal text box. */
(function () {
  const GOOGLE_MAPS_KEY = 'AIzaSyAfCs2eb7HZI66Li-Ho9EiSA7JYiUvfbPs'; // Icon's own key (Icon Website project), website-restricted
  const CENTER = { lat: 33.45, lng: -112.07 }; // Phoenix

  let googlePlaces = null; // Promise of the Places library, or null
  if (GOOGLE_MAPS_KEY) {
    googlePlaces = new Promise((resolve, reject) => {
      window.__iconMapsReady = () => google.maps.importLibrary('places').then(resolve, reject);
      const sc = document.createElement('script');
      sc.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(GOOGLE_MAPS_KEY) + '&loading=async&callback=__iconMapsReady';
      sc.async = true; sc.onerror = reject;
      document.head.appendChild(sc);
    }).catch(() => null);
  }
  let token = null;
  const fromGoogle = async (q) => {
    const lib = googlePlaces && await googlePlaces;
    if (!lib) return null;
    token = token || new lib.AutocompleteSessionToken();
    const { suggestions } = await lib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
      input: q, sessionToken: token, includedRegionCodes: ['us'], locationBias: { center: CENTER, radius: 50000 },
    });
    return suggestions.map((x) => x.placePrediction && x.placePrediction.text.toString())
      .filter(Boolean).map((t) => t.replace(/, USA$/, ''));
  };
  const fromPhoton = async (q) => {
    const r = await fetch('https://photon.komoot.io/api/?limit=6&lang=en&lat=' + CENTER.lat + '&lon=' + CENTER.lng + '&q=' + encodeURIComponent(q), { signal: AbortSignal.timeout(4000) });
    const data = await r.json();
    return (data.features || []).map((f) => f.properties || {})
      .filter((p) => p.countrycode === 'US' && (p.street || p.housenumber)).map(fmt);
  };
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
    const pick = (i) => { if (items[i]) { input.value = items[i]; token = null; } close(); };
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
          let found = null;
          try { found = await fromGoogle(q); } catch (e) { found = null; }
          if (!found) found = await fromPhoton(q);
          if (my !== seq) return;
          const seen = new Set();
          items = found.filter((t) => t && !seen.has(t) && seen.add(t)).slice(0, 5);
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
