/* Social page: the scrolling banner and the "Latest videos" row.
   The Instagram / Facebook / YouTube links live in js/site.js (SOCIAL).

   VIDEOS: put the newest first. Each one plays muted, on a loop.
     { youtube: 'VIDEO_ID' }              a YouTube video or Short (the ID is the
                                           part after youtube.com/shorts/ or ?v=)
     { youtube: 'VIDEO_ID', start: 11 }   same, starting 11 seconds in
     { instagram: 'REEL_CODE' }           an Instagram reel (the code after /reel/)
     { facebook: 'VIDEO_URL' }            a public Facebook video link
     { file: 'assets/video/social/1.mp4' } a video file uploaded to the site
   YouTube and uploaded files play muted on a loop. Instagram and Facebook
   show their own player (tap to play); those sites don't allow auto-looping.
   The newest YouTube video (and Instagram reel, once connected) is added
   automatically in front of these, from /api/latest-videos.
   With nothing to show, the page shows "Videos coming soon". */
(function () {
  const VIDEOS = [
    { youtube: 'V_1jay2OA60', start: 11 }, // starts at the fire water feature
    { youtube: 'oxFviPHb0P4' },
    { youtube: '8R6JjmiXfl8' }, // newest upload on the channel (Dec 2026)
  ];

  // ---- scrolling banner ----
  const A = ['Landscape Lighting', 'Irrigation', 'Drainage', 'Arizona Built', 'Follow ICON'];
  const B = ['Before & after', 'Night shots', 'Job site reels', 'Tips & fixes', 'New work weekly'];
  function fill(id, words) {
    const el = document.getElementById(id);
    if (!el) return;
    const one = document.createElement('div');
    one.className = 'marquee-set';
    words.forEach((w) => {
      const s = document.createElement('span');
      s.textContent = w;
      one.appendChild(s);
    });
    el.appendChild(one);
    el.appendChild(one.cloneNode(true)); // second copy makes the loop seamless
  }
  fill('marqueeA', A);
  fill('marqueeB', B);

  // ---- latest videos ----
  const row = document.getElementById('reelRow');
  if (!row) return;

  function placeholders() {
    row.textContent = '';
    for (let i = 0; i < 3; i++) {
      const card = document.createElement('div');
      card.className = 'video reel social-reel empty';
      const p = document.createElement('p');
      p.className = 'reel-empty';
      p.textContent = 'Videos coming soon';
      card.appendChild(p);
      row.appendChild(card);
    }
  }

  function card(v, i) {
    const c = document.createElement('div');
    c.className = 'video reel social-reel';
    let f;
    if (v.youtube && /^[\w-]{6,20}$/.test(v.youtube)) {
      f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + v.youtube +
        '?autoplay=1&mute=1&loop=1&playlist=' + v.youtube + '&playsinline=1&controls=0&rel=0&modestbranding=1' +
        (Number.isInteger(v.start) && v.start > 0 ? '&start=' + v.start : '');
      f.allow = 'autoplay; encrypted-media; picture-in-picture';
    } else if (v.instagram && /^[\w-]{5,20}$/.test(v.instagram)) {
      f = document.createElement('iframe');
      f.src = 'https://www.instagram.com/p/' + v.instagram + '/embed/';
      f.setAttribute('scrolling', 'no');
      c.classList.add('embed');
    } else if (v.facebook && /^https:\/\/www\.facebook\.com\/[\w.\/-]+$/.test(v.facebook)) {
      f = document.createElement('iframe');
      f.src = 'https://www.facebook.com/plugins/video.php?href=' + encodeURIComponent(v.facebook) + '&show_text=false&autoplay=true&mute=1';
      f.allow = 'autoplay; encrypted-media; picture-in-picture';
      c.classList.add('embed');
    } else if (v.file && /^assets\/video\/[\w\/.-]+\.mp4$/.test(v.file)) {
      f = document.createElement('video');
      f.src = v.file;
      f.muted = true; f.loop = true; f.autoplay = true; f.playsInline = true;
      f.setAttribute('muted', ''); f.setAttribute('playsinline', '');
      f.preload = 'metadata';
    } else {
      return null;
    }
    if (f.tagName === 'IFRAME') { f.title = 'Icon video ' + (i + 1); f.loading = 'lazy'; }
    c.appendChild(f);
    return c;
  }

  function render(list) {
    const seen = new Set();
    const items = list.filter((v) => {
      const k = JSON.stringify(v);
      if (seen.has(k)) return false;
      seen.add(k); return true;
    }).slice(0, 6);
    row.textContent = '';
    items.forEach((v, i) => { const c = card(v, i); if (c) row.appendChild(c); });
    if (!row.children.length) placeholders();
  }

  render(VIDEOS);
  fetch('/api/latest-videos')
    .then((r) => (r.ok ? r.json() : {}))
    .then((auto) => {
      const fresh = [];
      if (auto && auto.instagram) fresh.push({ instagram: auto.instagram });
      if (auto && auto.youtube) fresh.push({ youtube: auto.youtube });
      if (fresh.length) render(fresh.concat(VIDEOS));
    })
    .catch(() => {});
})();
