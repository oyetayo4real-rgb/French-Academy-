// library-feed: returns the latest episodes of an allowlisted podcast feed as small JSON.
// Public data only (no secrets, no user data). Browsers cannot read podcast feeds directly (CORS), so this reads them server-side.
const FEEDS: Record<string, string> = {
  innerfrench: "https://podcast.innerfrench.com/feed.xml",
  coffeebreak: "https://feeds.acast.com/public/shows/47990e88-454b-4e3b-bf78-75a172c33184",
  slownews: "https://feeds.acast.com/public/shows/6a29a7413f4eb34728c4200e",
  duolingo: "https://anchor.fm/s/fb438900/podcast/rss",
  slowfrench: "https://anchor.fm/s/10fe7b0c0/podcast/rss",
  gilles: "https://anchor.fm/s/ff03a354/podcast/rss",
  sidestories: "https://anchor.fm/s/10ed62a18/podcast/rss",
  rfi: "https://apis.fle.rfi.fr/products/get_product/fle_getpodcast_by_nid_author_rfi?token_application=applepodcast_fle&program.entrepriseId=WBMZ39-FLE-FR-20220627",
  simplyfrench: "https://www.spreaker.com/show/7696301/episodes/feed",
};
const CHANNELS = new Set(["UCK6TzBHhEUCKa6dgjlsVHEw", "UCEf0-WZoqYFzLZtx43KPvag", "UCVgW9ZQaGBk6fsiPgE2mYDg", "UCoUWq2QawqdC3-nRXKk-JUw", "UC-ZFVrf5NVlmgZ0hItLT0pg", "UCQpM25U6iqaRSO-SZxd5oDw", "UCI4xp8qHD1MDErkqxb1dPbA"]);
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Content-Type": "application/json", "Cache-Control": "public, max-age=1800" };
const cache = new Map<string, { t: number; body: string }>();
const clean = (s: string) => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/\s+/g, " ").trim();
const tag = (x: string, t: string) => { const m = x.match(new RegExp("<" + t + "[^>]*>([\\s\\S]*?)</" + t + ">", "i")); return m ? clean(m[1]) : ""; };
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  const qs = new URL(req.url).searchParams, ch = qs.get("channel") || "";
  if (ch) return videos(ch);
  const id = qs.get("feed") || "";
  const url = FEEDS[id];
  if (!url) return new Response(JSON.stringify({ error: "unknown feed" }), { status: 404, headers: CORS });
  const hit = cache.get(id);
  if (hit && Date.now() - hit.t < 30 * 60 * 1000) return new Response(hit.body, { headers: CORS });
  try {
    const r = await fetch(url, { headers: { "User-Agent": "FrenchAcademyLibrary/1.0" } });
    if (!r.ok) throw new Error("feed " + r.status);
    const xml = await r.text();
    const items = [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)].slice(0, 25).map((m) => {
      const x = m[0];
      const enc = (x.match(/<enclosure[^>]*url="([^"]+)"/i) || [])[1] || "";
      return { title: tag(x, "title"), date: tag(x, "pubDate"), audio: enc.replace(/^http:\/\//i, "https://").replace(/&amp;/g, "&"), duration: tag(x, "itunes:duration"), summary: tag(x, "description").slice(0, 280), link: tag(x, "link") };
    }).filter((i) => i.audio && i.title);
    const body = JSON.stringify({ feed: id, items });
    cache.set(id, { t: Date.now(), body });
    return new Response(body, { headers: CORS });
  } catch (e) {
    return new Response(JSON.stringify({ error: String((e as Error).message || e) }), { status: 502, headers: CORS });
  }
});

// Latest videos of an allowlisted YouTube channel, keeping only videos whose owners allow playing inside other apps.
async function videos(ch: string) {
  if (!CHANNELS.has(ch)) return new Response(JSON.stringify({ error: "unknown channel" }), { status: 404, headers: CORS });
  const key = "v:" + ch, hit = cache.get(key);
  if (hit && Date.now() - hit.t < 30 * 60 * 1000) return new Response(hit.body, { headers: CORS });
  try {
    const r = await fetch("https://www.youtube.com/feeds/videos.xml?channel_id=" + ch, { headers: { "User-Agent": "FrenchAcademyLibrary/1.0" } });
    if (!r.ok) throw new Error("channel " + r.status);
    const xml = await r.text();
    const all = [...xml.matchAll(/<entry>[\s\S]*?<\/entry>/gi)].slice(0, 15).map((m) => ({ id: (m[0].match(/<yt:videoId>([\w-]+)<\/yt:videoId>/) || [])[1] || "", title: tag(m[0], "title"), date: tag(m[0], "published") })).filter((v) => v.id && v.title);
    const checked = await Promise.all(all.map(async (v) => {
      try { const o = await fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + v.id)); return o.ok ? v : null; } catch (_) { return null; }
    }));
    const body = JSON.stringify({ channel: ch, videos: checked.filter(Boolean), checked: all.length });
    cache.set(key, { t: Date.now(), body });
    return new Response(body, { headers: CORS });
  } catch (e) {
    return new Response(JSON.stringify({ error: String((e as Error).message || e) }), { status: 502, headers: CORS });
  }
}
