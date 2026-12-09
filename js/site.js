/* Icon Outdoor Systems — shared header + footer for every page.
   Each page has <div id="site-header"></div> and <div id="site-footer"></div>
   and sets data-page (and optionally data-service) on <body>.
   Change the phone number or nav links here once and every page updates. */
(function () {
  const PHONE_DISPLAY = '480-283-1930';
  const PHONE_TEL = '4802831930';
  window.ICON = { PHONE_DISPLAY, PHONE_TEL };

  const page = document.body.getAttribute('data-page') || '';
  const nav = [
    { href: 'index.html', page: 'home', label: 'Home' },
    { href: 'lighting.html', page: 'lighting', label: 'Lighting', tick: 'lighting' },
    { href: 'irrigation.html', page: 'irrigation', label: 'Irrigation', tick: 'irrigation' },
    { href: 'drainage.html', page: 'drainage', label: 'Drainage', tick: 'drainage' },
    { href: 'credentials.html', page: 'credentials', label: 'Credentials' },
  ];

  const phoneIcon = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1L6.6 10.8z"/></svg>';

  const header = document.getElementById('site-header');
  if (header) {
    header.outerHTML = `
<header class="site-header">
  <div class="wrap">
    <a href="index.html" class="brand" aria-label="Icon Outdoor Systems home"><img src="assets/img/icon-logo.png" alt="Icon Outdoor Systems" width="924" height="208"></a>
    <nav class="main-nav" id="mainNav" aria-label="Main">
      ${nav.map((n) => `<a href="${n.href}"${n.tick ? ` data-tick="${n.tick}"` : ''}${n.page === page ? ' class="active" aria-current="page"' : ''}>${n.label}</a>`).join('')}
    </nav>
    <div class="header-actions">
      <a class="call-link" href="tel:${PHONE_TEL}">${phoneIcon}<span>${PHONE_DISPLAY}</span></a>
      <a class="btn btn-quiet estimate-btn" href="estimate.html">Request estimate</a>
      <button class="nav-toggle" id="navToggle" aria-label="Open menu" aria-expanded="false" aria-controls="mainNav">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><line x1="3" y1="7" x2="21" y2="7"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="17" x2="21" y2="17"/></svg>
      </button>
    </div>
  </div>
</header>`;
  }

  const footer = document.getElementById('site-footer');
  if (footer) {
    const year = new Date().getFullYear();
    footer.outerHTML = `
<footer class="site-footer">
  <img class="mark" src="assets/img/icon-mark.png" alt="" width="384" height="644">
  <p class="tagline">Illuminate. Irrigate. Protect.</p>
  <div class="foot-links">
    <a href="lighting.html">Lighting</a>
    <a href="irrigation.html">Irrigation</a>
    <a href="drainage.html">Drainage</a>
    <a href="credentials.html">Credentials</a>
    <a href="estimate.html">Request an estimate</a>
    <a href="tel:${PHONE_TEL}">${PHONE_DISPLAY}</a>
    <a href="privacy.html">Privacy</a>
    <a href="terms.html">Terms</a>
  </div>
  <p class="fine">© ${year} Icon Outdoor Systems. Licensed, bonded and insured in Arizona.</p>
</footer>`;
  }

  // mobile menu
  const menu = document.getElementById('mainNav');
  const toggle = document.getElementById('navToggle');
  if (menu && toggle) {
    toggle.addEventListener('click', () => {
      const open = !menu.classList.contains('open');
      menu.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => menu.classList.remove('open')));
  }

  // hairline under the header once the page scrolls
  const onScroll = () => document.body.classList.toggle('scrolled', window.scrollY > 10);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // fill any tel/phone placeholders on the page
  document.querySelectorAll('[data-phone]').forEach((el) => {
    el.textContent = PHONE_DISPLAY;
    if (el.tagName === 'A') el.href = 'tel:' + PHONE_TEL;
  });
})();
