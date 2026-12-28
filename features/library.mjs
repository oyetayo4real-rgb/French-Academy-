// French Academy Library: videos and podcasts that play inside the app.
// Videos use the official YouTube player (embedded). Podcasts play the publisher's own audio file in the app's player.
// Nothing is copied or stored by us: we only link to and embed what publishers make available.
const CHANNELS = [
  { id: "UCK6TzBHhEUCKa6dgjlsVHEw", n: "Learn French with Alexa", lv: "A1-B1", d: "Friendly classroom-style lessons and interviews." },
  { id: "UCVgW9ZQaGBk6fsiPgE2mYDg", n: "Français avec Pierre", lv: "A1-C1", d: "Lessons spoken fully in French, all levels." },
  { id: "UCoUWq2QawqdC3-nRXKk-JUw", n: "Easy French", lv: "B1-B2", d: "Street interviews with subtitles. Real spoken French." },
  { id: "UC-ZFVrf5NVlmgZ0hItLT0pg", n: "Comme une Française", lv: "B1-C1", d: "Sound natural: culture, expressions, pronunciation." },
  { id: "UCQpM25U6iqaRSO-SZxd5oDw", n: "Français Authentique", lv: "B1-C1", d: "Listening practice with clear, natural French." },
  { id: "UCI4xp8qHD1MDErkqxb1dPbA", n: "innerFrench", lv: "B1-B2", d: "Intermediate topics, explained in French." }
];
const SHOWS = [
  { id: "coffeebreak", n: "Coffee Break French", lv: "A1-B1", d: "Short lessons for beginners, taught in English and French." },
  { id: "slowfrench", n: "Slow French Podcast", lv: "A1-B1", d: "Simple stories told slowly in French." },
  { id: "simplyfrench", n: "Simply French", lv: "A1-B1", d: "Everyday topics like routines, with clear speech." },
  { id: "duolingo", n: "Duolingo French Podcast", lv: "A2-B2", d: "True stories told in French, with English help." },
  { id: "sidestories", n: "French Side Stories", lv: "B1-B2", d: "Intermediate French and tips from a native teacher." },
  { id: "innerfrench", n: "InnerFrench", lv: "B1-B2", d: "Culture and society, spoken in French. Transcripts on innerfrench.com." }
];
const LINKS = [{ n: "Journal en français facile (RFI)", lv: "A2-B2", d: "10-minute daily news in easy French, with transcript and exercises.", u: "https://francaisfacile.rfi.fr/fr/" }];
const FEED = () => (typeof SBURL !== "undefined" ? SBURL : "") + "/functions/v1/library-feed?feed=";
const A = () => document.getElementById("app");
const E = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const LS = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (_) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} } };
let TAB = "videos", LV = "all", SHOW = null, EPS = {}, VID = null, CHAN = null, VIDS = {};
const levels = ["all", "A", "B", "C"];
const lvMatch = (lv) => LV === "all" || lv.split("-").some((x) => x[0] === LV) || (LV === "B" && /A\d-C/.test(lv)) || (lv.includes("-") && lv.split("-")[0][0] <= LV && lv.split("-")[1][0] >= LV);
// Turn a pasted YouTube link into an embed address (video, playlist, short or youtu.be link)
export function embedFromLink(u) {
  try {
    const x = new URL(String(u).trim()); const h = x.hostname.replace(/^www\.|^m\./, "");
    let v = null, l = x.searchParams.get("list");
    if (h === "youtu.be") v = x.pathname.slice(1);
    else if (h === "youtube.com" || h === "youtube-nocookie.com") { v = x.searchParams.get("v"); const m = x.pathname.match(/^\/(shorts|embed|live)\/([\w-]{6,})/); if (m) v = m[2]; }
    else return null;
    if (v && /^[\w-]{6,20}$/.test(v)) return "https://www.youtube-nocookie.com/embed/" + v + "?rel=0&playsinline=1" + (l && /^[\w-]+$/.test(l) ? "&list=" + l : "");
    if (l && /^[\w-]+$/.test(l)) return "https://www.youtube-nocookie.com/embed/videoseries?list=" + l + "&rel=0&playsinline=1";
  } catch (_) {}
  return null;
}
const fmtT = (s) => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(r).padStart(2, "0"); };
const dur = (d) => { if (!d) return ""; if (/^\d+$/.test(d)) return Math.round(+d / 60) + " min"; const p = d.split(":").map(Number); if (p.some(isNaN)) return ""; const s = p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + (p[1] || 0); return Math.max(1, Math.round(s / 60)) + " min"; };
const top = (t, s) => '<div class="lb-top"><button class="g lb-back" data-lb="back" aria-label="Back">&#8249;</button><div><b>' + E(t) + '</b><div class="mu">' + E(s || "") + "</div></div></div>";

export function hub() {
  const a = A(); if (!a) return;
  const last = LS.get("fa_lib_last", null);
  let h = top("Library", "Videos and podcasts, played right here");
  h += '<div class="lb-tabs"><button class="' + (TAB === "videos" ? "on" : "") + '" data-lb="tab" data-t="videos">🎬 Videos</button><button class="' + (TAB === "pods" ? "on" : "") + '" data-lb="tab" data-t="pods">🎧 Podcasts</button></div>';
  h += '<div class="lb-chips">' + levels.map((l) => '<button class="' + (LV === l ? "on" : "") + '" data-lb="lv" data-l="' + l + '">' + (l === "all" ? "All levels" : l === "A" ? "Beginner (A)" : l === "B" ? "Intermediate (B)" : "Advanced (C)") + "</button>").join("") + "</div>";
  if (last && last.audio && TAB === "pods") h += '<button class="lb-card" data-lb="resume"><span class="lb-ic">▶</span><span class="lb-tx"><b>Continue listening</b><small>' + E(last.title) + " · " + fmtT(LS.get("fa_lib_pos", {})[last.audio] || 0) + "</small></span></button>";
  if (TAB === "videos") {
    h += VID ? '<div class="lb-player"><iframe src="' + E(VID.src) + '" title="' + E(VID.n) + '" allow="accelerometer;autoplay;encrypted-media;picture-in-picture;fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div><div class="lb-row"><b>' + E(VID.n) + '</b>' + (VID.out ? ' <a class="lb-open" target="_blank" rel="noopener" href="' + E(VID.out) + '">Open on YouTube</a>' : "") + '</div><div class="mu" style="margin:2px 0 10px">If a video says it is unavailable here, its owner has blocked playing inside other apps. Tap "Open on YouTube".</div>' : "";
    if (CHAN) {
      const c = CHANNELS.find((x) => x.id === CHAN), v = VIDS[CHAN];
      h += '<div class="lb-row"><button class="g" data-lb="chans">‹ All channels</button> <b>' + E(c.n) + "</b></div>";
      h += !v ? '<div class="mu">Loading videos…</div>' : v.error ? '<div class="mu">Could not load videos right now. Check your internet and try again.</div>' : !v.videos.length ? '<div class="mu">No videos that can play inside the app right now. <a class="lb-open" target="_blank" rel="noopener" href="https://www.youtube.com/channel/' + c.id + '">Open the channel on YouTube</a></div>' :
        v.videos.map((x) => '<button class="lb-vid" data-lb="vid" data-v="' + E(x.id) + '"><img loading="lazy" alt="" src="https://i.ytimg.com/vi/' + E(x.id) + '/mqdefault.jpg"><span>' + E(x.title) + "</span></button>").join("");
    } else {
    h += '<div class="lb-paste"><input id="lbLink" placeholder="Paste a YouTube link to watch it here" inputmode="url"><button data-lb="link">Watch</button></div><div class="mu" id="lbNote"></div>';
    h += CHANNELS.filter((c) => lvMatch(c.lv)).map((c) => '<button class="lb-card" data-lb="chan" data-id="' + c.id + '"><span class="lb-ic">🎬</span><span class="lb-tx"><b>' + E(c.n) + '</b><small>' + E(c.d) + '</small></span><span class="lb-lv">' + c.lv + "</span></button>").join("") || '<div class="mu">No channels at this level yet.</div>';
    }
  } else if (SHOW) {
    const s = SHOWS.find((x) => x.id === SHOW), eps = EPS[SHOW];
    h += '<div class="lb-row"><button class="g" data-lb="shows">‹ All podcasts</button> <b>' + E(s.n) + "</b></div>";
    h += !eps ? '<div class="mu" id="lbLoad">Loading episodes…</div>' : eps.error ? '<div class="mu">Could not load episodes right now. Check your internet and try again.</div>' :
      eps.items.map((e, i) => '<button class="lb-card" data-lb="play" data-i="' + i + '"><span class="lb-ic">▶</span><span class="lb-tx"><b>' + E(e.title) + "</b><small>" + E([dur(e.duration), (e.date || "").slice(5, 16)].filter(Boolean).join(" · ")) + (LS.get("fa_lib_pos", {})[e.audio] ? " · resume " + fmtT(LS.get("fa_lib_pos", {})[e.audio]) : "") + "</small></span></button>").join("");
  } else {
    h += SHOWS.filter((c) => lvMatch(c.lv)).map((c) => '<button class="lb-card" data-lb="show" data-id="' + c.id + '"><span class="lb-ic">🎧</span><span class="lb-tx"><b>' + E(c.n) + '</b><small>' + E(c.d) + '</small></span><span class="lb-lv">' + c.lv + "</span></button>").join("");
    h += LINKS.filter((c) => lvMatch(c.lv)).map((c) => '<a class="lb-card" target="_blank" rel="noopener" href="' + c.u + '"><span class="lb-ic">📰</span><span class="lb-tx"><b>' + E(c.n) + '</b><small>' + E(c.d) + ' Opens its own website.</small></span><span class="lb-lv">' + c.lv + "</span></a>").join("");
  }
  a.innerHTML = '<div class="lb">' + h + "</div>";
}
async function loadChan(id) {
  CHAN = id; hub(); if (VIDS[id] && !VIDS[id].error) return;
  try { const r = await fetch(FEED().replace("feed=", "channel=") + id); const j = await r.json(); if (r.ok && j.videos) j.videos = j.videos.filter((v) => !/#shorts/i.test(v.title)); VIDS[id] = r.ok && j.videos ? j : { error: true }; } catch (_) { VIDS[id] = { error: true }; }
  if (CHAN === id) hub();
}
async function loadShow(id) {
  SHOW = id; hub(); if (EPS[id] && !EPS[id].error) return;
  try { const r = await fetch(FEED() + id); const j = await r.json(); EPS[id] = r.ok && j.items ? j : { error: true }; } catch (_) { EPS[id] = { error: true }; }
  if (SHOW === id) hub();
}

/* ---------- audio player (lives outside #app so it keeps playing while you browse) ---------- */
let AU = null, CUR = null; const SPEEDS = [0.75, 1, 1.25, 1.5];
function mini() {
  let m = document.getElementById("faMini"); if (m) return m;
  m = document.createElement("div"); m.id = "faMini";
  m.innerHTML = '<audio id="faAu" preload="metadata" playsinline></audio><div class="mn-t"><b id="mnT"></b><button data-mn="x" aria-label="Close player">✕</button></div><input id="mnS" type="range" min="0" max="1000" value="0" aria-label="Position"><div class="mn-c"><span id="mnP">0:00</span><button data-mn="b">⟲ 10</button><button class="mn-play" data-mn="pp" id="mnPP">▶</button><button data-mn="f">10 ⟳</button><button data-mn="sp" id="mnSp">1×</button><span id="mnD">0:00</span></div>';
  document.body.appendChild(m); AU = m.querySelector("audio");
  const save = () => { if (CUR && AU.currentTime > 2) { const p = LS.get("fa_lib_pos", {}); p[CUR.audio] = Math.floor(AU.currentTime); const ks = Object.keys(p); if (ks.length > 60) delete p[ks[0]]; LS.set("fa_lib_pos", p); } };
  let t0 = 0;
  AU.ontimeupdate = () => { const d = AU.duration || 0; document.getElementById("mnP").textContent = fmtT(AU.currentTime); document.getElementById("mnD").textContent = d && isFinite(d) ? fmtT(d) : ""; if (d && isFinite(d)) document.getElementById("mnS").value = Math.round(1000 * AU.currentTime / d); if (Date.now() - t0 > 4000) { t0 = Date.now(); save(); } };
  AU.onpause = () => { document.getElementById("mnPP").textContent = "▶"; save(); }; AU.onplay = () => { document.getElementById("mnPP").textContent = "⏸"; };
  AU.onended = () => { const p = LS.get("fa_lib_pos", {}); if (CUR) delete p[CUR.audio]; LS.set("fa_lib_pos", p); };
  AU.onerror = () => { const t = document.getElementById("mnT"); if (t) t.textContent = "Could not play this episode. Check your internet."; };
  m.querySelector("#mnS").oninput = (e) => { if (AU.duration) AU.currentTime = AU.duration * e.target.value / 1000; };
  m.onclick = (e) => { const b = e.target.closest("[data-mn]"); if (!b) return; const k = b.dataset.mn;
    if (k === "pp") AU.paused ? AU.play().catch(() => {}) : AU.pause(); else if (k === "b") AU.currentTime = Math.max(0, AU.currentTime - 10); else if (k === "f") AU.currentTime = Math.min(AU.duration || 1e9, AU.currentTime + 10);
    else if (k === "sp") { const i = (SPEEDS.indexOf(AU.playbackRate) + 1) % SPEEDS.length; AU.playbackRate = SPEEDS[i]; LS.set("fa_lib_rate", SPEEDS[i]); b.textContent = SPEEDS[i] + "×"; }
    else if (k === "x") { save(); AU.pause(); AU.removeAttribute("src"); AU.load(); CUR = null; m.remove(); document.body.classList.remove("lb-mini"); } };
  window.addEventListener("pagehide", save);
  return m;
}
export function playEpisode(ep) {
  const m = mini(); CUR = ep; LS.set("fa_lib_last", { title: ep.title, audio: ep.audio, show: SHOW });
  document.body.classList.add("lb-mini"); document.getElementById("mnT").textContent = ep.title;
  AU.src = ep.audio; const r = LS.get("fa_lib_rate", 1); AU.playbackRate = r; document.getElementById("mnSp").textContent = r + "×";
  const pos = LS.get("fa_lib_pos", {})[ep.audio] || 0; AU.addEventListener("loadedmetadata", () => { if (pos > 2 && pos < (AU.duration || 1e9) - 5) AU.currentTime = pos; }, { once: true });
  AU.play().catch(() => {});
}

document.addEventListener("click", (e) => {
  if (typeof view === "undefined" || view !== "library") return;
  const b = e.target.closest("[data-lb]"); if (!b) return; const k = b.dataset.lb;
  if (k === "back") { view = "home"; render(); }
  else if (k === "tab") { TAB = b.dataset.t; SHOW = null; hub(); }
  else if (k === "lv") { LV = b.dataset.l; hub(); }
  else if (k === "chan") loadChan(b.dataset.id);
  else if (k === "chans") { CHAN = null; hub(); }
  else if (k === "vid") { const x = VIDS[CHAN].videos.find((y) => y.id === b.dataset.v); VID = { n: x.title, src: "https://www.youtube-nocookie.com/embed/" + x.id + "?rel=0&playsinline=1&autoplay=1", out: "https://www.youtube.com/watch?v=" + x.id }; hub(); window.scrollTo(0, 0); }
  else if (k === "link") { const v = document.getElementById("lbLink").value, src = embedFromLink(v); if (!src) { document.getElementById("lbNote").textContent = "That is not a YouTube link. Paste a youtube.com or youtu.be link."; return; } VID = { n: "Your video", src, out: v.trim() }; hub(); window.scrollTo(0, 0); }
  else if (k === "show") loadShow(b.dataset.id);
  else if (k === "shows") { SHOW = null; hub(); }
  else if (k === "play") playEpisode(EPS[SHOW].items[+b.dataset.i]);
  else if (k === "resume") { const l = LS.get("fa_lib_last", null); if (l) playEpisode({ title: l.title, audio: l.audio }); }
});
window.FALibraryView = () => hub();
window.FAOpenLibrary = () => { view = "library"; render(); };
const css = document.createElement("style"); css.id = "faLibCss";
css.textContent = '.lb{max-width:640px;margin:0 auto;padding:12px 12px 40px}body.lb-mini .lb{padding-bottom:150px}.lb-top{display:flex;align-items:center;gap:10px;margin-bottom:10px}.lb-back{width:40px;height:40px;font-size:24px;padding:0}' +
  '.lb-tabs{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px}.lb-tabs button,.lb-chips button{padding:10px;border-radius:12px;background:rgba(127,127,127,.12)!important;color:inherit!important;border:1px solid rgba(127,127,127,.3)!important}.lb-tabs button.on,.lb-chips button.on{background:#2457e6!important;color:#fff!important;border-color:#2457e6!important}' +
  '.lb-chips{display:flex;gap:6px;overflow-x:auto;margin-bottom:10px}.lb-chips button{white-space:nowrap;padding:6px 12px;font-size:13px}' +
  '.lb-card{display:flex;align-items:center;gap:12px;width:100%;text-align:left;margin:8px 0;padding:12px;border-radius:14px;background:rgba(127,127,127,.1)!important;color:inherit!important;border:1px solid rgba(127,127,127,.25)!important;text-decoration:none;box-sizing:border-box}.lb-ic{font-size:26px}.lb-tx{flex:1;min-width:0}.lb-tx b{display:block;font-size:15.5px;overflow-wrap:anywhere}.lb-tx small{opacity:.75;font-size:12.5px}.lb-lv{font-size:11px;padding:2px 8px;border-radius:10px;background:rgba(36,87,230,.18);white-space:nowrap}' +
  '.lb-player{position:relative;width:100%;aspect-ratio:16/9;background:#000;border-radius:12px;overflow:hidden;margin:6px 0}.lb-player iframe{position:absolute;inset:0;width:100%;height:100%;border:0}.lb-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:6px 0}.lb-open{font-size:13px;color:#8fb0ff}' +
  '.lb-vid{display:flex;gap:10px;align-items:center;width:100%;text-align:left;margin:6px 0;padding:6px;border-radius:12px;background:rgba(127,127,127,.1)!important;color:inherit!important;border:1px solid rgba(127,127,127,.25)!important;box-sizing:border-box}.lb-vid img{width:112px;aspect-ratio:16/9;object-fit:cover;border-radius:8px;flex:none;background:#000}.lb-vid span{font-size:13.5px;overflow-wrap:anywhere}.lb-paste{display:flex;gap:8px;margin:8px 0}.lb-paste input{flex:1;min-width:0}' +
  '#faMini{position:fixed;left:0;right:0;bottom:0;z-index:9999;background:#12203f;color:#fff;padding:8px 12px calc(10px + env(safe-area-inset-bottom));box-shadow:0 -4px 18px rgba(0,0,0,.35)}#faMini .mn-t{display:flex;justify-content:space-between;gap:8px;align-items:center;font-size:13.5px}#faMini .mn-t b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#faMini button{background:rgba(255,255,255,.14)!important;color:#fff!important;border:0!important;border-radius:10px;padding:6px 10px;min-height:38px}#faMini input[type=range]{width:100%;margin:6px 0}#faMini .mn-c{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:12px}#faMini .mn-play{width:52px;height:44px;font-size:20px}';
document.head.appendChild(css);
