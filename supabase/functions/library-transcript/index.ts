// library-transcript: French transcript + English translation + quiz for a podcast episode or a YouTube video.
// Needs a signed-in user. Results are cached in public.library_transcripts (service role only), so each item is processed once.
const FEED_FN = (Deno.env.get("SUPABASE_URL") || "") + "/functions/v1/library-feed?feed=";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Content-Type": "application/json" };
const out = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: CORS });
const GROQ = "https://api.groq.com/openai/v1";
const SB = () => Deno.env.get("SUPABASE_URL")!, SRK = () => Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");

async function dbGet(id: string) {
  const r = await fetch(SB() + "/rest/v1/library_transcripts?id=eq." + id + "&select=segments,quiz", { headers: { apikey: SRK(), Authorization: "Bearer " + SRK() } });
  const j = r.ok ? await r.json() : []; return j[0] || null;
}
async function dbPut(id: string, kind: string, segments: unknown, quiz: unknown) {
  await fetch(SB() + "/rest/v1/library_transcripts", { method: "POST", headers: { apikey: SRK(), Authorization: "Bearer " + SRK(), "Content-Type": "application/json", Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ id, kind, segments, quiz }) });
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function chat(key: string, system: string, user: string) {
  let err = "";
  for (const model of [(Deno.env.get("GROQ_MODEL") || "").trim() || "openai/gpt-oss-120b", "llama-3.3-70b-versatile", "llama-3.1-8b-instant"]) {
    for (let n = 0; n < 3; n++) {
      try {
        const r = await fetch(GROQ + "/chat/completions", { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" }, body: JSON.stringify({ model, temperature: 0.1, response_format: { type: "json_object" }, messages: [{ role: "system", content: system }, { role: "user", content: user }] }) });
        if (r.status === 429) { err = model + " 429"; await sleep(Math.min(Number(r.headers.get("retry-after")) || 7, 20) * 1000); continue; }
        if (!r.ok) { err = model + " " + r.status; break; }
        return JSON.parse((await r.json()).choices[0].message.content);
      } catch (e) { err = model + " " + String((e as Error).message || e); break; }
    }
  }
  throw new Error("llm " + err);
}
async function translate(key: string, fr: string[], have: string[], t0: number) {
  const en = fr.map((_, i) => have[i] || "");
  const miss = en.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  for (let c = 0; c < miss.length; c += 25) {
    if (Date.now() - t0 > 95000) break;
    const idx = miss.slice(c, c + 25);
    try {
      const j = await chat(key, 'Translate each French line to natural English. Reply only JSON: {"t":[...]} with exactly as many strings as lines, same order.', JSON.stringify(idx.map((i) => fr[i])));
      const t = Array.isArray(j.t) ? j.t : [];
      idx.forEach((i, k) => { if (typeof t[k] === "string" && t[k].trim()) en[i] = t[k]; });
    } catch (_) { /* left empty; a later open finishes it */ }
    await sleep(1500);
  }
  return en;
}
async function makeQuiz(key: string, text: string) {
  try {
    const j = await chat(key, 'You write a listening-comprehension quiz for French learners from a French transcript. Make 4 multiple-choice questions in simple French about facts actually stated. Reply only JSON: {"q":[{"q":"question","o":["a","b","c"],"a":0,"e":"short explanation in English"}]} with exactly 3 options each and a = index of the correct option. Vary the position of the correct answer.', text.slice(0, 7000));
    return (Array.isArray(j.q) ? j.q : []).filter((x: any) => x && typeof x.q === "string" && Array.isArray(x.o) && x.o.length === 3 && Number.isInteger(x.a) && x.a >= 0 && x.a < 3).slice(0, 4);
  } catch (_) { return []; }
}
async function whisper(key: string, audioUrl: string) {
  const a = await fetch(audioUrl, { headers: { "User-Agent": "FrenchAcademyLibrary/1.0" } });
  if (!a.ok) throw new Error("audio " + a.status);
  const buf = await a.arrayBuffer();
  if (buf.byteLength > 24 * 1024 * 1024) throw new Error("too_long");
  const f = new FormData();
  f.append("file", new File([buf], "episode.mp3", { type: a.headers.get("content-type") || "audio/mpeg" }));
  f.append("model", "whisper-large-v3-turbo"); f.append("language", "fr"); f.append("response_format", "verbose_json"); f.append("temperature", "0");
  const r = await fetch(GROQ + "/audio/transcriptions", { method: "POST", headers: { Authorization: "Bearer " + key }, body: f });
  if (r.status === 429) throw new Error("busy");
  if (!r.ok) throw new Error("stt " + r.status);
  const j = await r.json();
  return (j.segments || []).map((s: any) => ({ s: Math.round(s.start * 10) / 10, e: Math.round(s.end * 10) / 10, fr: String(s.text || "").trim() })).filter((s: any) => s.fr);
}
function ytCaptions(html: string) {
  const i = html.indexOf('"captionTracks":'); if (i < 0) return null;
  let j = html.indexOf("[", i), d = 0, k = j;
  for (; k < html.length; k++) { const c = html[k]; if (c === "[") d++; else if (c === "]") { d--; if (!d) break; } }
  try { return JSON.parse(html.slice(j, k + 1)); } catch (_) { return null; }
}
async function youtube(v: string) {
  const p = await fetch("https://www.youtube.com/watch?v=" + v + "&hl=fr", { headers: { "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36", "Accept-Language": "fr-FR,fr;q=0.9" } });
  const tr = ytCaptions(await p.text()) as any[] | null;
  const t = tr && (tr.find((x) => /^fr/.test(x.languageCode) && x.kind !== "asr") || tr.find((x) => /^fr/.test(x.languageCode)));
  if (!t) throw new Error("no_captions");
  const r = await fetch(String(t.baseUrl).replace(/\\u0026/g, "&") + "&fmt=json3", { headers: { "User-Agent": "Mozilla/5.0 Chrome/120" } });
  const txt = await r.text(); if (!txt) throw new Error("no_captions");
  const ev = (JSON.parse(txt).events || []).filter((x: any) => x.segs);
  const lines: { s: number; e: number; fr: string }[] = [];
  for (const x of ev) {
    const fr = x.segs.map((g: any) => g.utf8 || "").join("").replace(/\s+/g, " ").trim(); if (!fr) continue;
    const s = x.tStartMs / 1000, e = s + (x.dDurationMs || 2000) / 1000, last = lines[lines.length - 1];
    if (last && last.fr.length < 40 && s - last.e < 1) { last.fr += " " + fr; last.e = e; } else lines.push({ s: Math.round(s * 10) / 10, e: Math.round(e * 10) / 10, fr });
  }
  if (!lines.length) throw new Error("no_captions");
  return lines.slice(0, 400);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  try {
    const au = req.headers.get("Authorization") || "";
    const u = await fetch(SB() + "/auth/v1/user", { headers: { Authorization: au, apikey: Deno.env.get("SUPABASE_ANON_KEY") || "" } });
    if (!u.ok) return out({ error: "signin" }, 401);
    const key = Deno.env.get("GROQ_API_KEY"); if (!key) return out({ error: "not_configured" }, 503);
    const q = new URL(req.url).searchParams, feed = q.get("feed") || "", audio = q.get("audio") || "", vid = q.get("video") || "";
    let id: string, kind: string;
    if (vid) { if (!/^[\w-]{11}$/.test(vid)) return out({ error: "bad" }, 400); id = "yt:" + vid; kind = "video"; }
    else {
      const f = await fetch(FEED_FN + encodeURIComponent(feed)); const j = f.ok ? await f.json() : null;
      if (!j || !(j.items || []).some((x: any) => x.audio === audio)) return out({ error: "unknown_episode" }, 404);
      id = await sha(audio); kind = "podcast";
    }
    const t0 = Date.now();
    const hit = await dbGet(id);
    let segs: any[] = hit ? hit.segments : [], quiz: any[] = hit ? (hit.quiz || []) : [];
    if (!hit) {
      const fr = vid ? await youtube(vid) : await whisper(key, audio);
      if (!fr.length) return out({ error: "empty" }, 422);
      segs = fr.map((x: any) => ({ ...x, en: "" }));
    }
    const lacking = segs.some((x: any) => !x.en), needQuiz = !quiz.length;
    if (!hit || lacking || needQuiz) {
      if (lacking) { const en = await translate(key, segs.map((x: any) => x.fr), segs.map((x: any) => x.en || ""), t0); segs = segs.map((x: any, i: number) => ({ ...x, en: en[i] })); }
      if (needQuiz && Date.now() - t0 < 110000) quiz = await makeQuiz(key, segs.map((x: any) => x.fr).join(" "));
      await dbPut(id, vid ? "video" : "podcast", segs, quiz);
    }
    return out({ id, segments: segs, quiz, missing: segs.filter((x: any) => !x.en).length });
  } catch (e) {
    const m = String((e as Error).message || e);
    return out({ error: /^(too_long|busy|no_captions)$/.test(m) ? m : "failed", detail: m.slice(0, 80) }, /^(too_long|no_captions)$/.test(m) ? 422 : m === "busy" ? 429 : 502);
  }
});
