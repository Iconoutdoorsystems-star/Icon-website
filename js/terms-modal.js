/* "Before you continue" popup, carried over from Kiwi's pricing-terms
   popup: clicking any "Select package" button opens it, and the visitor
   must tick the box before moving on to the calendar. The booking form
   asks again and the server refuses bookings without it. */
(function () {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.id = 'termsOverlay';
  overlay.innerHTML = `
    <div class="modal" role="dialog" aria-modal="true" aria-labelledby="termsTitle">
      <button class="modal-close" type="button" aria-label="Close">✕</button>
      <h2 id="termsTitle">Before you continue</h2>
      <p class="modal-pkg" id="termsPkg"></p>
      <ul id="termsList">
        <li id="termsFine" hidden></li>
        <li class="std">Package prices are starting prices. The final price depends on what we find on site, like yard size, hidden damage, and parts or materials needed.</li>
        <li>We'll always explain and get your OK before doing any work beyond your package.</li>
        <li>The time you pick is an arrival window in Arizona time. We'll call to confirm before heading out.</li>
        <li>Need to reschedule or cancel? Let us know at least 24 hours before your window.</li>
      </ul>
      <label class="check"><input type="checkbox" id="termsAgree"> I understand and agree to these pricing terms and the <a href="terms.html" target="_blank" rel="noopener">terms of service</a>.</label>
      <p class="err" id="termsErr" hidden>Please tick the box to confirm before continuing.</p>
      <button class="btn btn-solid btn-block" type="button" id="termsGo" style="margin-top:14px;">Continue to scheduling</button>
    </div>`;
  document.body.appendChild(overlay);

  let nextHref = null;
  let lastFocus = null;
  const agree = overlay.querySelector('#termsAgree');
  const err = overlay.querySelector('#termsErr');

  function open(href, label, fine) {
    nextHref = href;
    lastFocus = document.activeElement;
    overlay.querySelector('#termsPkg').textContent = label || '';
    // Fixed-price items (the repair call-out) show their own terms instead
    // of the "starting prices" line.
    const fineEl = overlay.querySelector('#termsFine');
    fineEl.textContent = fine || '';
    fineEl.hidden = !fine;
    overlay.querySelectorAll('#termsList .std').forEach((li) => { li.hidden = !!fine; });
    agree.checked = false;
    err.hidden = true;
    overlay.classList.add('open');
    agree.focus();
  }
  function close() {
    overlay.classList.remove('open');
    if (lastFocus) lastFocus.focus();
  }

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="schedule.html"][data-terms]');
    if (!a) return;
    e.preventDefault();
    open(a.getAttribute('href'), a.dataset.terms, a.dataset.fine);
  });
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  overlay.querySelector('.modal-close').addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && overlay.classList.contains('open')) close(); });
  agree.addEventListener('change', () => { err.hidden = true; });
  overlay.querySelector('#termsGo').addEventListener('click', () => {
    if (!agree.checked) { err.hidden = false; return; }
    window.location.href = nextHref + '&agreed=1';
  });
})();
