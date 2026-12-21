/* Social page: the scrolling banner and the "Latest videos" row.
   The Instagram / Facebook / YouTube links live in js/site.js (SOCIAL).

   VIDEOS: put the newest first. Each one plays muted, on a loop.
     { youtube: 'VIDEO_ID' }              a YouTube video or Short (the ID is the
                                           part after youtube.com/shorts/ or ?v=)
     { instagram: 'REEL_CODE' }           an Instagram reel (the code after /reel/)
     { facebook: 'VIDEO_URL' }            a public Facebook video link
     { file: 'assets/video/social/1.mp4' } a video file uploaded to the site
   YouTube and uploaded files play muted on a loop. Instagram and Facebook
   show their own player (tap to play); those sites don't allow auto-looping.
   Leave the list empty and the page shows "Videos coming soon". */
(function () {
  const VIDEOS = [
    { instagram: 'DgtTfZnBFhj' },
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
  const list = VIDEOS.slice(0, 6);
  if (!list.length) {
    for (let i = 0; i < 3; i++) {
      const card = document.createElement('div');
      card.className = 'video reel social-reel empty';
      const p = document.createElement('p');
      p.className = 'reel-empty';
      p.textContent = 'Videos coming soon';
      card.appendChild(p);
      row.appendChild(card);
    }
    return;
  }
  list.forEach((v, i) => {
    const card = document.createElement('div');
    card.className = 'video reel social-reel';
    if (v.youtube && /^[\w-]{6,20}$/.test(v.youtube)) {
      const id = v.youtube;
      const f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + id +
        '?autoplay=1&mute=1&loop=1&playlist=' + id + '&playsinline=1&controls=0&rel=0&modestbranding=1';
      f.title = 'Icon video ' + (i + 1);
      f.allow = 'autoplay; encrypted-media; picture-in-picture';
      f.loading = 'lazy';
      card.appendChild(f);
    } else if (v.instagram && /^[\w-]{5,20}$/.test(v.instagram)) {
      const f = document.createElement('iframe');
      f.src = 'https://www.instagram.com/reel/' + v.instagram + '/embed/';
      f.title = 'Icon on Instagram';
      f.loading = 'lazy';
      f.setAttribute('scrolling', 'no');
      card.classList.add('embed');
      card.appendChild(f);
    } else if (v.facebook && /^https:\/\/www\.facebook\.com\/[\w.\/-]+$/.test(v.facebook)) {
      const f = document.createElement('iframe');
      f.src = 'https://www.facebook.com/plugins/video.php?href=' + encodeURIComponent(v.facebook) + '&show_text=false&autoplay=true&mute=1';
      f.title = 'Icon on Facebook';
      f.loading = 'lazy';
      f.allow = 'autoplay; encrypted-media; picture-in-picture';
      card.classList.add('embed');
      card.appendChild(f);
    } else if (v.file && /^assets\/video\/[\w\/.-]+\.mp4$/.test(v.file)) {
      const vid = document.createElement('video');
      vid.src = v.file;
      vid.muted = true; vid.loop = true; vid.autoplay = true; vid.playsInline = true;
      vid.setAttribute('muted', ''); vid.setAttribute('playsinline', '');
      vid.preload = 'metadata';
      card.appendChild(vid);
    } else {
      return;
    }
    row.appendChild(card);
  });
})();
