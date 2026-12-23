/* Icon Irrigation & Lighting — shared header + footer for every page.
   Each page has <div id="site-header"></div> and <div id="site-footer"></div>
   and sets data-page (and optionally data-service) on <body>.
   Change the phone number or footer links here once and every page updates. */
(function () {
  const PHONE_DISPLAY = '480-228-9163';
  const PHONE_TEL = '4802289163';
  // Arizona Registrar of Contractors license. State law says it must show on our ads and website.
  const ROC = '353641';
  // Social media links. Paste the full link to each page between the quotes.
  // Leave one empty and its button shows "Coming soon" and its footer icon hides.
  const SOCIAL = {
    instagram: 'https://www.instagram.com/icon.irrigation.and.lighting/',
    facebook: 'https://www.facebook.com/lucas.splittorff',
    youtube: 'https://www.youtube.com/@merakilandscapes',
    google: '', // Google review link, once the Google Business Profile is verified
  };
  // Financing partner link (the "Check your rate" button). Paste Icon's own HFS
  // link between the quotes. Empty means the button says "Coming soon".
  const FINANCE = '';
  // Parent company banner on the Social page.
  const PARENT = { name: 'Meraki Landscape and Design', url: 'https://www.youtube.com/@merakilandscapes' };
  window.ICON = { PHONE_DISPLAY, PHONE_TEL, SOCIAL };
  const SOCIAL_OK = {
    instagram: /^https:\/\/(www\.)?instagram\.com\//,
    facebook: /^https:\/\/(www\.|m\.)?facebook\.com\//,
    youtube: /^https:\/\/(www\.)?youtube\.com\//,
    google: /^https:\/\/((www\.|maps\.|search\.)?google\.com\/|g\.page\/|maps\.app\.goo\.gl\/)/,
  };
  const socialUrl = (k) => (SOCIAL_OK[k] && SOCIAL_OK[k].test(SOCIAL[k] || '') && !/["'<>\s]/.test(SOCIAL[k]) ? SOCIAL[k] : '');
  const ICONS = {
    instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 21v-7.6h2.6l.4-3h-3V8.5c0-.9.3-1.5 1.6-1.5h1.6V4.3c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.9v3h2.6V21z"/></svg>',
    youtube: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="1.5" y="5" width="21" height="14" rx="4" fill="currentColor"/><path d="M10 9.2v5.6l5-2.8z" fill="#07090c"/></svg>',
    google: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z"/><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z"/><path fill="#FBBC05" d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1A10 10 0 0 0 2 12c0 1.6.4 3.1 1.1 4.6z"/><path fill="#EA4335" d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10c.8-2.4 3-4.1 5.6-4.1z"/></svg>',
  };
  const NAMES = { instagram: 'Instagram', facebook: 'Facebook', youtube: 'YouTube', google: 'Google' };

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
    <a href="service-areas.html">Service areas</a>
    <a href="financing.html">Financing</a>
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

  // "Check your rate" buttons: <a data-finance> gets the FINANCE link, or "Coming soon".
  document.querySelectorAll('[data-finance]').forEach((a) => {
    if (/^https:\/\/[\w.-]+\/[\w\/.-]*$/.test(FINANCE)) {
      a.href = FINANCE; a.target = '_blank'; a.rel = 'noopener'; return;
    }
    a.removeAttribute('href'); a.classList.add('soon'); a.setAttribute('aria-disabled', 'true');
    a.textContent = 'Rates coming soon';
  });

  // Parent company banner: <a data-parent> gets its name and link.
  document.querySelectorAll('[data-parent]').forEach((a) => {
    if (!/^https:\/\/[\w.-]+\//.test(PARENT.url)) { a.remove(); return; }
    a.href = PARENT.url;
    const n = a.querySelector('[data-parent-name]');
    if (n) n.textContent = PARENT.name;
  });

  // "Follow us on social" button: drop <div data-social-pill></div> on any page.
  document.querySelectorAll('[data-social-pill]').forEach((slot) => {
    slot.classList.add('social-slot');
    slot.innerHTML = `<a class="home-social" href="social.html">
      <span class="hs-icons" aria-hidden="true">
        <span class="social-icon ig">${ICONS.instagram}</span>
        <span class="social-icon fb">${ICONS.facebook}</span>
        <span class="social-icon yt">${ICONS.youtube.replace('#07090c', '#fff')}</span>
        <span class="social-icon gg">${ICONS.google}</span>
      </span>
      <span class="hs-text">Follow us on social</span>
    </a>`;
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
