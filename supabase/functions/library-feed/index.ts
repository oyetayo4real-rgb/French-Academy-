// library-feed: returns the latest episodes of an allowlisted podcast feed as small JSON.
// Public data only (no secrets, no user data). Browsers cannot read podcast feeds directly (CORS), so this reads them server-side.
const FEEDS: Record<string, string> = {
  innerfrench: "https://podcast.innerfrench.com/feed.xml",
  coffeebreak: "https://feeds.acast.com/public/shows/47990e88-454b-4e3b-bf78-75a172c33184",
};
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Content-Type": "application/json", "Cache-Control": "public, max-age=1800" };
const cache = new Map<string, { t: number; body: string }>();
const clean = (s: string) => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/\s+/g, " ").trim();
const tag = (x: string, t: string) => { const m = x.match(new RegExp("<" + t + "[^>]*>([\\s\\S]*?)</" + t + ">", "i")); return m ? clean(m[1]) : ""; };
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  const id = new URL(req.url).searchParams.get("feed") || "";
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
