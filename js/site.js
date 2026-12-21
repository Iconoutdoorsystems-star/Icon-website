/* Icon Irrigation & Lighting — shared header + footer for every page.
   Each page has <div id="site-header"></div> and <div id="site-footer"></div>
   and sets data-page (and optionally data-service) on <body>.
   Change the phone number or footer links here once and every page updates. */
(function () {
  const PHONE_DISPLAY = '480-263-1930';
  const PHONE_TEL = '4802631930';
  // Arizona Registrar of Contractors license. State law says it must show on our ads and website.
  const ROC = '353641';
  // Social media links. Paste the full link to each page between the quotes.
  // Leave one empty and its button shows "Coming soon" and its footer icon hides.
  const SOCIAL = {
    instagram: 'https://www.instagram.com/icon.irrigation.and.lighting/',
    facebook: 'https://www.facebook.com/lucas.splittorff',
    youtube: 'https://www.youtube.com/@merakilandscapes',
  };
  window.ICON = { PHONE_DISPLAY, PHONE_TEL, SOCIAL };
  const SOCIAL_OK = {
    instagram: /^https:\/\/(www\.)?instagram\.com\//,
    facebook: /^https:\/\/(www\.|m\.)?facebook\.com\//,
    youtube: /^https:\/\/(www\.)?youtube\.com\//,
  };
  const socialUrl = (k) => (SOCIAL_OK[k] && SOCIAL_OK[k].test(SOCIAL[k] || '') && !/["'<>\s]/.test(SOCIAL[k]) ? SOCIAL[k] : '');
  const ICONS = {
    instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 21v-7.6h2.6l.4-3h-3V8.5c0-.9.3-1.5 1.6-1.5h1.6V4.3c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.9v3h2.6V21z"/></svg>',
    youtube: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="1.5" y="5" width="21" height="14" rx="4" fill="currentColor"/><path d="M10 9.2v5.6l5-2.8z" fill="#07090c"/></svg>',
  };
  const NAMES = { instagram: 'Instagram', facebook: 'Facebook', youtube: 'YouTube' };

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
    const socialIcons = Object.keys(ICONS).filter(socialUrl).map((k) =>
      `<a href="${socialUrl(k)}" target="_blank" rel="noopener" aria-label="Icon on ${NAMES[k]}">${ICONS[k]}</a>`).join('');
    footer.outerHTML = `
<footer class="site-footer">
  <div class="foot-social">${socialIcons}<a class="foot-social-all" href="social.html">Follow us</a></div>
  <div class="foot-links">
    <a href="privacy.html">Privacy</a>
    <a href="terms.html">Terms</a>
    <a href="#" data-consent-open>Cookie settings</a>
  </div>
  <p class="foot-legal">AZ ROC #${ROC} · Licensed, bonded &amp; insured</p>
</footer>`;
  }

  // Social page buttons: point each one at its link, or mark it "Coming soon".
  document.querySelectorAll('[data-social]').forEach((a) => {
    const url = socialUrl(a.dataset.social);
    if (url) { a.href = url; return; }
    a.removeAttribute('href'); a.removeAttribute('target');
    a.classList.add('soon');
    a.setAttribute('aria-disabled', 'true');
    const go = a.querySelector('.social-go');
    if (go) go.textContent = 'Coming soon';
  });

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
