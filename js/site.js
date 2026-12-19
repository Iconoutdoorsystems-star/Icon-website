/* Icon Irrigation & Lighting — shared header + footer for every page.
   Each page has <div id="site-header"></div> and <div id="site-footer"></div>
   and sets data-page (and optionally data-service) on <body>.
   Change the phone number or footer links here once and every page updates. */
(function () {
  const PHONE_DISPLAY = '480-263-1930';
  const PHONE_TEL = '4802631930';
  // Arizona Registrar of Contractors license. State law says it must show on our ads and website.
  const ROC = '353641';
  window.ICON = { PHONE_DISPLAY, PHONE_TEL };

  // No top bar: the site opens clean, with nothing across the top.
  const header = document.getElementById('site-header');
  if (header) header.remove();

  // A single "Home" button, top right, on every page except the home page.
  const path = location.pathname.replace(/\/+$/, '');
  const onHome = path === '' || /\/index(\.html)?$/.test(path);
  if (!onHome) {
    const home = document.createElement('a');
    home.href = 'index.html';
    home.className = 'home-btn';
    home.textContent = 'Home';
    document.body.appendChild(home);
  }

  // Footer: Privacy, Terms, Cookie settings, and the ROC license number.
  const footer = document.getElementById('site-footer');
  if (footer) {
    footer.outerHTML = `
<footer class="site-footer">
  <div class="foot-links">
    <a href="privacy.html">Privacy</a>
    <a href="terms.html">Terms</a>
    <a href="#" data-consent-open>Cookie settings</a>
  </div>
  <p class="foot-legal">AZ ROC #${ROC} · Licensed, bonded &amp; insured</p>
</footer>`;
  }

  // Cookie choices banner and the 10%-off pop-up (not on the admin page).
  if (document.body.dataset.page !== 'admin') {
    ['js/consent.js', 'js/promo.js'].forEach((src) => {
      const sc = document.createElement('script'); sc.src = src + '?v=20261219d'; sc.defer = true; document.body.appendChild(sc);
    });
  }

  // With no top bar, the big Icon logo at the top of an inner page takes you home.
  document.querySelectorAll('.hero-logo').forEach((img) => {
    if (img.closest('a')) return;
    const a = document.createElement('a');
    a.href = 'index.html'; a.setAttribute('aria-label', 'Icon Irrigation & Lighting home');
    img.replaceWith(a); a.appendChild(img);
  });

  // fill any tel/phone placeholders on the page
  document.querySelectorAll('[data-phone]').forEach((el) => {
    el.textContent = PHONE_DISPLAY;
    if (el.tagName === 'A') el.href = 'tel:' + PHONE_TEL;
  });
})();
