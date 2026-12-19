/* Scratch-to-reveal welcome offer. Opens about 11 seconds after a visitor
   lands, once per visit, on any page (not the admin page).
   1. They scratch the silver card (finger or mouse). Once about half is
      scratched, the rest clears and "10% OFF your first service" shows.
   2. To redeem, they enter first name and email (sent to /api/promo-signup,
      which saves it and emails them the code).
   3. Code LUCKYICON is shown.
   They can close it any time with the X, "No thanks", Esc, or by tapping
   outside. Once they get the code, or close it twice, it stops showing in
   that browser. */
(function () {
  if (document.body.dataset.page === 'admin') return;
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
      <h2 id="promoTitle">Scratch to reveal</h2>
      <div class="scratch" id="scratch">
        <div class="scratch-prize" aria-live="polite">
          <span class="scratch-big">10% OFF</span>
          <span class="scratch-small">your first service</span>
        </div>
        <canvas id="scratchCanvas" aria-label="Scratch here to reveal your deal"></canvas>
      </div>
      <p class="scratch-hint" id="scratchHint">Use your finger or mouse</p>
      <form id="promoForm" novalidate hidden>
        <input id="pFirst" class="promo-in" placeholder="First name" aria-label="First name" autocomplete="given-name" required>
        <input id="pEmail" class="promo-in" type="email" placeholder="Email" aria-label="Email" autocomplete="email" required>
        <div class="hp" aria-hidden="true"><label>Company<input name="company" tabindex="-1" autocomplete="off"></label></div>
        <label class="check promo-check"><input type="checkbox" id="pConsent"> Email me future deals (optional)</label>
        <p class="err" id="promoErr" hidden></p>
        <button class="btn btn-solid btn-block" type="submit" id="promoGo">Get my code</button>
        <p class="promo-fine">First service only. One per household. Good for 60 days. <a href="terms.html#offers" target="_blank" rel="noopener">Terms</a> · <a href="privacy.html" target="_blank" rel="noopener">Privacy</a></p>
      </form>
      <div id="promoDone" hidden>
        <p class="promo-code">LUCKYICON</p>
        <p class="promo-note">We emailed it to you too. Enter it at checkout.</p>
        <button class="btn btn-solid btn-block" type="button" id="promoOk">Got it</button>
      </div>
      <button class="promo-skip" type="button" id="promoSkip">No thanks</button>
    </div>`;
  const $ = (s) => overlay.querySelector(s);

  // ---------- scratch card ----------
  const canvas = $('#scratchCanvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  let revealed = false;
  let drawing = false;
  let last = null;
  let moves = 0;

  function paintCover() {
    const box = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(box.width * dpr);
    canvas.height = Math.round(box.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const g = ctx.createLinearGradient(0, 0, box.width, box.height);
    g.addColorStop(0, '#b9bcc2'); g.addColorStop(0.5, '#e4e6ea'); g.addColorStop(1, '#9fa3aa');
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, box.width, box.height);
    // a little sparkle so it reads as a scratch-off
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    for (let i = 0; i < 60; i++) ctx.fillRect(Math.random() * box.width, Math.random() * box.height, 2, 2);
    ctx.fillStyle = '#3b3f46';
    ctx.font = '600 15px Montserrat, system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('SCRATCH HERE', box.width / 2, box.height / 2);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  }

  function pos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function scratchTo(p) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.moveTo(last ? last.x : p.x, last ? last.y : p.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last = p;
    if (++moves % 6 === 0) checkDone();
  }
  // Share of the silver cover that's been scratched off (sampled for speed).
  function clearedShare() {
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let clear = 0, total = 0;
    for (let i = 3; i < data.length; i += 4 * 16) { total++; if (data[i] < 40) clear++; }
    return total ? clear / total : 0;
  }
  function checkDone() {
    if (!revealed && clearedShare() >= 0.5) reveal();
  }
  function reveal() {
    if (revealed) return;
    revealed = true;
    canvas.classList.add('gone');
    $('#scratchHint').hidden = true;
    $('#promoTitle').textContent = 'You won!';
    overlay.querySelector('.promo').classList.add('won');
    setTimeout(() => {
      $('#promoForm').hidden = false;
      $('#pFirst').focus({ preventScroll: true });
    }, 450);
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (revealed) return;
    drawing = true; last = null;
    canvas.setPointerCapture(e.pointerId);
    scratchTo(pos(e));
    e.preventDefault();
  });
  canvas.addEventListener('pointermove', (e) => { if (drawing && !revealed) { scratchTo(pos(e)); e.preventDefault(); } });
  const stop = () => { if (drawing) { drawing = false; last = null; checkDone(); } };
  canvas.addEventListener('pointerup', stop);
  canvas.addEventListener('pointercancel', stop);
  // Keyboard users can't scratch, so Enter or Space reveals it.
  canvas.tabIndex = 0;
  canvas.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); reveal(); } });

  // ---------- open / close ----------
  let lastFocus = null;
  function show() {
    if (document.querySelector('.modal-overlay.open')) { setTimeout(show, 5000); return; }
    document.body.appendChild(overlay);
    lastFocus = document.activeElement;
    overlay.classList.add('open');
    paintCover();
    try { sessionStorage.setItem(KEY, '1'); } catch (e) {}
    $('.promo').setAttribute('tabindex', '-1');
    $('.promo').focus({ preventScroll: true });
  }
  function close() {
    overlay.classList.remove('open');
    if (!st.claimed) st.closed = (st.closed || 0) + 1;
    store();
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay || e.target.closest('.modal-close') || e.target.closest('#promoSkip') || e.target.closest('#promoOk')) close();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && overlay.classList.contains('open')) close(); });

  // ---------- redeem ----------
  const form = $('#promoForm');
  const err = $('#promoErr');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.hidden = true;
    const first = $('#pFirst').value.trim();
    const email = $('#pEmail').value.trim();
    if (!first || !email) { err.textContent = 'Please enter your first name and email.'; err.hidden = false; return; }
    if (!$('#pEmail').checkValidity()) { err.textContent = 'That email address doesn\'t look right. Please check it.'; err.hidden = false; return; }
    const btn = $('#promoGo');
    btn.disabled = true; btn.textContent = 'Sending…';
    try {
      const r = await fetch('/api/promo-signup', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName: first, email, marketingConsent: $('#pConsent').checked, company: form.company.value }),
      });
      const out = await r.json().catch(() => ({}));
      if (!r.ok || out.error) throw new Error(out.error || 'Something went wrong. Please try again.');
      st.claimed = true; store();
      form.hidden = true;
      $('#promoSkip').hidden = true;
      $('#promoDone').hidden = false;
      $('#promoTitle').textContent = 'Your code';
    } catch (ex) {
      err.textContent = ex.message; err.hidden = false;
    } finally {
      btn.disabled = false; btn.textContent = 'Get my code';
    }
  });

  setTimeout(show, 11000);
})();
