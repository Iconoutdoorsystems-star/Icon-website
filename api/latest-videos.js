// GET /api/latest-videos
//
// Finds the newest video on Icon's YouTube channel (and Instagram, once it's
// connected) so the Social page always shows the latest one without anyone
// editing the site.
//
// YouTube: read from the channel's public feed. No key needed.
// Instagram: needs INSTAGRAM_ACCESS_TOKEN set in Vercel (an Instagram API
// token for a Business or Creator account). The token stays on the server
// and is never sent to the browser. Without it, Instagram is skipped.
// Facebook: personal profiles have no way to list videos, so it's not here.
//
// The answer is cached for 30 minutes so we don't hit YouTube/Instagram on
// every visit.

const YOUTUBE_CHANNEL_ID = 'UCwz0BIoutMwFe1de7ryrFig';

async function get(url, ms) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'icon-site/1.0' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r;
  } finally {
    clearTimeout(t);
  }
}

async function latestYouTube() {
  const r = await get('https://www.youtube.com/feeds/videos.xml?channel_id=' + YOUTUBE_CHANNEL_ID, 4000);
  const xml = await r.text();
  const m = xml.match(/<yt:videoId>([\w-]{6,20})<\/yt:videoId>/);
  return m ? m[1] : '';
}

async function latestInstagram() {
  const token = process.env.INSTAGRAM_ACCESS_TOKEN;
  if (!token) return '';
  const r = await get('https://graph.instagram.com/me/media?fields=media_type,permalink&limit=12&access_token=' +
    encodeURIComponent(token), 4000);
  const j = await r.json();
  const item = (j.data || []).find((d) => d.media_type === 'VIDEO' || d.media_type === 'REELS');
  const m = item && String(item.permalink || '').match(/instagram\.com\/(?:[\w.]+\/)?(?:p|reel|reels)\/([\w-]{5,20})/);
  return m ? m[1] : '';
}

module.exports = async (req, res) => {
  const [yt, ig] = await Promise.all([
    latestYouTube().catch((e) => { console.error('youtube latest failed', e.message); return ''; }),
    latestInstagram().catch((e) => { console.error('instagram latest failed', e.message); return ''; }),
  ]);
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=86400');
  res.end(JSON.stringify({ youtube: yt, instagram: ig }));
};
