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
   Video files are used instead of YouTube players because players load slowly.
   To add a new video: compress it to assets/video/social/N.mp4 (plus N.jpg as the
   first frame) and list it below, newest first.
   With nothing to show, the page shows "Videos coming soon". */
(function () {
  // Videos play from files on this site so the page loads fast. Tapping one opens
  // the YouTube channel.
  const CHANNEL = 'https://www.youtube.com/@merakilandscapes';
  const VIDEOS = [
    { file: 'assets/video/social/1.mp4', poster: 'assets/video/social/1.jpg' }, // lit stone water feature
    { file: 'assets/video/social/2.mp4', poster: 'assets/video/social/2.jpg' }, // who you hire
    { file: 'assets/video/social/3.mp4', poster: 'assets/video/social/3.jpg' }, // landscape design vision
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
      if (v.poster && /^assets\/video\/[\w\/.-]+\.jpg$/.test(v.poster)) f.poster = v.poster;
      f.muted = true; f.loop = true; f.autoplay = true; f.playsInline = true;
      f.setAttribute('muted', ''); f.setAttribute('playsinline', '');
      f.preload = 'metadata';
    } else {
      return null;
    }
    if (f.tagName === 'IFRAME') { f.title = 'Icon video ' + (i + 1); f.loading = 'lazy'; }
    c.appendChild(f);
    if (f.tagName === 'VIDEO') {
      const a = document.createElement('a');
      a.className = 'reel-link'; a.href = CHANNEL; a.target = '_blank'; a.rel = 'noopener';
      a.setAttribute('aria-label', 'Watch more on our YouTube channel');
      const tag = document.createElement('span'); tag.className = 'reel-tag'; tag.textContent = 'Watch on YouTube';
      a.appendChild(tag); c.appendChild(a);
    }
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
})();
