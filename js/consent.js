/* Cookie choices banner. Shows once, at the bottom of the page, until the
   visitor picks Accept all, Deny, or saves their own settings. The choice
   is kept in this browser (localStorage "iconConsent") for 12 months.

   Today the site only uses essential storage (things like remembering a
   build or this choice), so nothing is blocked. If analytics or ad tags are
   added later, load them only after checking:
     ICON.consent.analytics === true   or   ICON.consent.marketing === true
   and listen for the "icon:consent" event to start them after a yes.
   The footer's "Cookie settings" link reopens the banner. */
(function () {
  const KEY = 'iconConsent';
  const YEAR = 365 * 24 * 60 * 60 * 1000;
  const read = () => {
    try {
      const c = JSON.parse(localStorage.getItem(KEY) || 'null');
      return c && Date.now() - c.at < YEAR ? c : null;
    } catch (e) { return null; }
  };
  window.ICON = window.ICON || {};
  const saved = read();
  window.ICON.consent = saved || { analytics: false, marketing: false };

  const bar = document.createElement('div');
  bar.className = 'consent';
  bar.setAttribute('role', 'dialog');
  bar.setAttribute('aria-label', 'Cookie choices');
  bar.innerHTML = `
    <p class="consent-text">We use essential cookies and storage to run this site. With your OK we may also use analytics and marketing cookies to improve it. See our <a href="privacy.html#cookies">privacy policy</a>.</p>
    <div class="consent-opts" hidden>
      <label class="check"><input type="checkbox" checked disabled> Essential (always on)</label>
      <label class="check"><input type="checkbox" data-k="analytics"> Analytics</label>
      <label class="check"><input type="checkbox" data-k="marketing"> Marketing</label>
    </div>
    <div class="consent-btns">
      <button type="button" class="btn btn-white" data-a="deny">Deny</button>
      <button type="button" class="btn btn-white" data-a="settings">Settings</button>
      <button type="button" class="btn btn-solid" data-a="accept">Accept all</button>
    </div>`;
  const opts = bar.querySelector('.consent-opts');
  const box = (k) => bar.querySelector(`[data-k="${k}"]`);

  function save(analytics, marketing) {
    const c = { analytics, marketing, at: Date.now() };
    try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {}
    window.ICON.consent = c;
    window.dispatchEvent(new CustomEvent('icon:consent', { detail: c }));
    bar.remove();
  }
  bar.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]');
    if (!a) return;
    if (a.dataset.a === 'accept') save(true, true);
    else if (a.dataset.a === 'deny') save(false, false);
    else if (opts.hidden) {
      opts.hidden = false;
      box('analytics').checked = !!window.ICON.consent.analytics;
      box('marketing').checked = !!window.ICON.consent.marketing;
      a.textContent = 'Save choices';
    } else save(box('analytics').checked, box('marketing').checked);
  });

  function open() { if (!bar.isConnected) document.body.appendChild(bar); }
  window.ICON.openConsent = open;
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-consent-open]')) { e.preventDefault(); open(); }
  });
  if (!saved) open();
})();
