/* 10%-off pop-up. Opens about 12 seconds after a visitor lands, once per
   visit. They can close it with the X, the "No thanks" link, Esc, or by
   tapping outside. To get code LUCKYICON they enter first name, last name
   and email (sent to /api/promo-signup, which also emails them the code).
   Once they get the code, or close it twice, it stops showing in that
   browser. Not shown on the admin, privacy, terms or booking pages. */
(function () {
  const page = document.body.dataset.page || '';
  if (['admin', 'privacy', 'terms', 'schedule'].includes(page)) return;
  const KEY = 'iconPromo';
  let st = {};
  try { st = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  if (st.claimed || (st.closed || 0) >= 2) return;
  try { if (sessionStorage.getItem(KEY)) return; } catch (e) {}

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay promo-overlay';
  overlay.innerHTML = `
    <div class="modal promo" role="dialog" aria-modal="true" aria-labelledby="promoTitle">
      <button class="modal-close" type="button" aria-label="Close">✕</button>
      <p class="promo-kicker">Welcome offer</p>
      <h2 id="promoTitle">Get 10% off your first service</h2>
      <form id="promoForm" novalidate>
        <div class="promo-row">
          <div class="field"><label for="pFirst">First name</label><input id="pFirst" autocomplete="given-name" required></div>
          <div class="field"><label for="pLast">Last name</label><input id="pLast" autocomplete="family-name" required></div>
        </div>
        <div class="field"><label for="pEmail">Email</label><input id="pEmail" type="email" autocomplete="email" required></div>
        <div class="hp" aria-hidden="true"><label>Company<input name="company" tabindex="-1" autocomplete="off"></label></div>
        <label class="check"><input type="checkbox" id="pConsent"> Send me offers and updates by email. (Optional. Unsubscribe any time.)</label>
        <p class="err" id="promoErr" hidden></p>
        <button class="btn btn-solid btn-block" type="submit" id="promoGo">Get my code</button>
        <p class="promo-fine">One per household. First service only. Can't be combined with other offers. Good for 60 days. See <a href="terms.html#offers" target="_blank" rel="noopener">offer terms</a> and <a href="privacy.html" target="_blank" rel="noopener">privacy policy</a>.</p>
        <button class="promo-skip" type="button">No thanks</button>
      </form>
      <div id="promoDone" hidden>
        <p>Your code:</p>
        <p class="promo-code">LUCKYICON</p>
        <p class="muted">We also emailed it to you. Enter it in the promo code box when you book or request an estimate.</p>
        <button class="btn btn-solid btn-block" type="button" id="promoOk">Got it</button>
      </div>
    </div>`;

  let lastFocus = null;
  function show() {
    if (document.querySelector('.modal-overlay.open')) { setTimeout(show, 5000); return; }
    document.body.appendChild(overlay);
    lastFocus = document.activeElement;
    overlay.classList.add('open');
    try { sessionStorage.setItem(KEY, '1'); } catch (e) {}
    overlay.querySelector('#pFirst').focus({ preventScroll: true });
  }
  function close(claimed) {
    overlay.classList.remove('open');
    if (claimed) st.claimed = true; else st.closed = (st.closed || 0) + 1;
    store();
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay || e.target.closest('.modal-close') || e.target.closest('.promo-skip')) close(!!st.claimed);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && overlay.classList.contains('open')) close(!!st.claimed); });
  overlay.querySelector('#promoOk').addEventListener('click', () => close(true));

  const form = overlay.querySelector('#promoForm');
  const err = overlay.querySelector('#promoErr');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.hidden = true;
    const v = (id) => overlay.querySelector(id).value.trim();
    if (!v('#pFirst') || !v('#pLast') || !v('#pEmail')) { err.textContent = 'Please enter your first name, last name and email.'; err.hidden = false; return; }
    if (!overlay.querySelector('#pEmail').checkValidity()) { err.textContent = 'That email address doesn\'t look right. Please check it.'; err.hidden = false; return; }
    const btn = overlay.querySelector('#promoGo');
    btn.disabled = true; btn.textContent = 'Sending…';
    try {
      const r = await fetch('/api/promo-signup', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName: v('#pFirst'), lastName: v('#pLast'), email: v('#pEmail'), marketingConsent: overlay.querySelector('#pConsent').checked, company: form.company.value }),
      });
      const out = await r.json().catch(() => ({}));
      if (!r.ok || out.error) throw new Error(out.error || 'Something went wrong. Please try again.');
      st.claimed = true; store();
      form.hidden = true;
      overlay.querySelector('#promoDone').hidden = false;
    } catch (ex) {
      err.textContent = ex.message; err.hidden = false;
    } finally {
      btn.disabled = false; btn.textContent = 'Get my code';
    }
  });

  setTimeout(show, 12000);
})();
