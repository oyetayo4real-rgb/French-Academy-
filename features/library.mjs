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
  { id: "rfi", n: "Journal en français facile (RFI)", lv: "A2-B2", d: "Daily 10-minute world news in easy French. Play it here.", },
  { id: "coffeebreak", n: "Coffee Break French", lv: "A1-B1", d: "Short lessons for beginners, taught in English and French." },
  { id: "slowfrench", n: "Slow French Podcast", lv: "A1-B1", d: "Simple stories told slowly in French." },
  { id: "simplyfrench", n: "Simply French", lv: "A1-B1", d: "Everyday topics like routines, with clear speech." },
  { id: "duolingo", n: "Duolingo French Podcast", lv: "A2-B2", d: "True stories told in French, with English help." },
  { id: "sidestories", n: "French Side Stories", lv: "B1-B2", d: "Intermediate French and tips from a native teacher." },
  { id: "innerfrench", n: "InnerFrench", lv: "B1-B2", d: "Culture and society, spoken in French. Transcripts on innerfrench.com." }
];
const LINKS = [];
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
    h += VID ? '<div class="lb-player"><iframe src="' + E(VID.src) + '" title="' + E(VID.n) + '" allow="accelerometer;autoplay;encrypted-media;picture-in-picture;fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div><div class="lb-row"><b>' + E(VID.n) + '</b>' + (VID.id ? ' <button class="g" data-lb="vtx">📝 Transcript</button>' : "") + (VID.out ? ' <a class="lb-open" target="_blank" rel="noopener" href="' + E(VID.out) + '">Open on YouTube</a>' : "") + '</div><div class="mu" style="margin:2px 0 10px">If a video says it is unavailable here, its owner has blocked playing inside other apps. Tap "Open on YouTube".</div>' : "";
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
  m.innerHTML = '<audio id="faAu" preload="metadata" playsinline></audio><div class="mn-t"><b id="mnT"></b><button data-mn="tx" aria-label="Transcript">📝 Text</button><button data-mn="x" aria-label="Close player">✕</button></div><input id="mnS" type="range" min="0" max="1000" value="0" aria-label="Position"><div class="mn-c"><span id="mnP">0:00</span><button data-mn="b">⟲ 10</button><button class="mn-play" data-mn="pp" id="mnPP">▶</button><button data-mn="f">10 ⟳</button><button data-mn="sp" id="mnSp">1×</button><span id="mnD">0:00</span></div>';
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
    else if (k === "tx") { if (CUR) openTx({ type: "pod", feed: CUR.feed, audio: CUR.audio, title: CUR.title }); }
    else if (k === "x") { save(); AU.pause(); AU.removeAttribute("src"); AU.load(); CUR = null; m.remove(); document.body.classList.remove("lb-mini"); } };
  window.addEventListener("pagehide", save);
  return m;
}
export function playEpisode(ep) {
  const m = mini(); CUR = ep; LS.set("fa_lib_last", { title: ep.title, audio: ep.audio, show: ep.feed || SHOW });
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
  else if (k === "vid") { const x = VIDS[CHAN].videos.find((y) => y.id === b.dataset.v); VID = { n: x.title, id: x.id, src: "https://www.youtube-nocookie.com/embed/" + x.id + "?rel=0&playsinline=1&autoplay=1&enablejsapi=1&origin=" + encodeURIComponent(location.origin), out: "https://www.youtube.com/watch?v=" + x.id }; hub(); window.scrollTo(0, 0); }
  else if (k === "link") { const v = document.getElementById("lbLink").value, src = embedFromLink(v); if (!src) { document.getElementById("lbNote").textContent = "That is not a YouTube link. Paste a youtube.com or youtu.be link."; return; } VID = { n: "Your video", id: ((src.match(/embed\/([\w-]{11})/) || [])[1] || ""), src: src + (src.includes("videoseries") ? "" : "&enablejsapi=1&origin=" + encodeURIComponent(location.origin)), out: v.trim() }; hub(); window.scrollTo(0, 0); }
  else if (k === "vtx") { if (VID && VID.id) openTx({ type: "vid", video: VID.id, title: VID.n }); }
  else if (k === "show") loadShow(b.dataset.id);
  else if (k === "shows") { SHOW = null; hub(); }
  else if (k === "play") playEpisode({ ...EPS[SHOW].items[+b.dataset.i], feed: SHOW });
  else if (k === "resume") { const l = LS.get("fa_lib_last", null); if (l) playEpisode({ title: l.title, audio: l.audio, feed: l.show }); }
});

/* ---------- transcript panel: French text, English translation, tap a word, quiz ---------- */
const TXF = () => (typeof SBURL !== "undefined" ? SBURL : "") + "/functions/v1/library-transcript";
let TX = null, TXCUR = -1, TXVT = 0;
const MSG = { signin: "Sign in to see transcripts.", too_long: "This episode is too long to transcribe for free. Try a shorter one.", busy: "Many people are transcribing right now. Wait a minute and try again.", no_captions: "This video has no French captions, so there is no transcript for it.", not_configured: "Transcripts are not switched on yet.", failed: "Could not make the transcript. Try again in a minute." };
const wrapWords = (t) => String(t).split(/([\p{L}][\p{L}'\u2019-]*)/u).map((x, i) => i % 2 ? '<span class="tx-w" data-w="' + E(x) + '">' + E(x) + "</span>" : E(x)).join("");
function txEl() {
  let p = document.getElementById("faTx"); if (p) return p;
  p = document.createElement("div"); p.id = "faTx"; document.body.appendChild(p);
  p.addEventListener("click", txClick); return p;
}
async function txFetch(ctx) {
  const signed = typeof AUTH !== "undefined" && AUTH && AUTH.access_token;
  if (!signed) { TX.st = "error"; TX.err = MSG.signin; return paintTx(); }
  try { if (typeof refreshTok === "function") await refreshTok(); } catch (_) {}
  const u = ctx.type === "vid" ? "?video=" + encodeURIComponent(ctx.video) : "?feed=" + encodeURIComponent(ctx.feed || "") + "&audio=" + encodeURIComponent(ctx.audio);
  try {
    const r = await fetch(TXF() + u, { headers: { apikey: SBKEY, Authorization: "Bearer " + AUTH.access_token } });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.segments && j.segments.length) { TX.segs = j.segments; TX.quiz = j.quiz || []; TX.st = "ready"; TX.missing = j.segments.filter((x) => !x.en).length; }
    else if (TX.segs.length) { /* keep the text we already have */ }
    else { TX.st = "error"; TX.err = MSG[j.error] || MSG.failed; }
  } catch (_) { if (!TX.segs.length) { TX.st = "error"; TX.err = "Could not reach the server. Check your internet and try again."; } }
  if (TX && TX.key === (ctx.audio || "yt:" + ctx.video)) paintTx();
}
export function openTx(ctx) {
  const key = ctx.audio || "yt:" + ctx.video;
  if (!TX || TX.key !== key || TX.st === "error") { TX = { key, ctx, st: "loading", segs: [], quiz: [], en: LS.get("fa_lib_en", true), qz: null, look: null }; txFetch(ctx); }
  TXCUR = -1; paintTx(); document.body.classList.add("tx-open");
}
function closeTx() { const p = document.getElementById("faTx"); if (p) p.remove(); document.body.classList.remove("tx-open"); }
function paintTx() {
  if (!TX) return; const p = txEl();
  let h = '<div class="tx-top"><b>' + E(TX.ctx.title || "Transcript") + '</b><button data-tx="en" class="' + (TX.en ? "on" : "") + '">English ' + (TX.en ? "on" : "off") + '</button>' + (TX.quiz.length ? '<button data-tx="quiz">Quiz</button>' : "") + '<button data-tx="x" aria-label="Close">✕</button></div><div class="tx-body" id="txBody">';
  if (TX.st === "loading") h += '<div class="mu" style="padding:14px">Making the transcript and translation. The first time can take about a minute. After that it opens straight away.</div>';
  else if (TX.st === "error") h += '<div class="mu" style="padding:14px">' + E(TX.err) + '</div><div style="padding:0 14px"><button class="g" data-tx="retry">Try again</button></div>';
  else if (TX.qz) h += quizHtml();
  else h += (TX.missing ? '<div class="tx-miss">' + TX.missing + ' lines are not translated yet. <button data-tx="fill"' + (TX.busy ? " disabled" : "") + ">" + (TX.busy ? "Translating…" : "Finish translating") + "</button></div>" : "") + '<div class="mu" style="padding:6px 14px">Tap a line to jump there. Tap a word to look it up.</div>' + TX.segs.map((x, i) => '<div class="tx-l" data-tx="line" data-i="' + i + '"><div class="tx-fr">' + wrapWords(x.fr) + "</div>" + (TX.en && x.en ? '<div class="tx-en">' + E(x.en) + "</div>" : "") + "</div>").join("");
  h += '</div><div class="tx-look" id="txLook" hidden></div>';
  const top = p.querySelector("#txBody") ? p.querySelector("#txBody").scrollTop : 0;
  p.innerHTML = h; if (TX.qz) p.querySelector("#txBody").scrollTop = 0; else p.querySelector("#txBody").scrollTop = top;
  if (TX.look) showLook(TX.look);
}
function quizHtml() {
  const z = TX.qz, q = TX.quiz;
  if (z.i >= q.length) return '<div class="tx-qz"><h3>Quiz finished</h3><p>You got <b>' + z.score + " / " + q.length + "</b> right.</p>" + (z.pts ? "<p>+" + z.pts + " points. " + E(z.note || "") + "</p>" : "") + '<button class="g" data-tx="qdone">Back to the text</button></div>';
  const x = q[z.i];
  return '<div class="tx-qz"><div class="mu">Question ' + (z.i + 1) + " of " + q.length + "</div><h3>" + E(x.q) + "</h3>" + x.o.map((o, k) => '<button class="tx-o' + (z.pick != null ? (k === x.a ? " ok" : k === z.pick ? " bad" : "") : "") + '" data-tx="opt" data-k="' + k + '"' + (z.pick != null ? " disabled" : "") + ">" + E(o) + "</button>").join("") + (z.pick != null ? '<p class="mu">' + (z.pick === x.a ? "Correct. " : "Not quite. ") + E(x.e || "") + '</p><button class="g" data-tx="qnext">' + (z.i + 1 >= q.length ? "See my score" : "Next") + "</button>" : "") + "</div>";
}
async function finishQuiz() {
  const z = TX.qz; z.pts = z.score * 10; z.note = "";
  if (z.pts > 0) {
    const st = (() => { try { return JSON.parse(localStorage.getItem("fa_games") || "{}"); } catch (_) { return {}; } })();
    st.best = st.best || {}; st.best.podcast = Math.max(st.best.podcast || 0, z.pts);
    try { localStorage.setItem("fa_games", JSON.stringify(st)); } catch (_) {}
    try { await api("/rest/v1/rpc/submit_game_score", { m: "POST", body: { p_game: "podcast", p_score: z.pts } }); z.note = "Saved to your course leaderboard."; } catch (_) { z.note = "Saved on this phone."; }
  }
}
async function lookup(w) {
  const sh = document.getElementById("txLook"); if (!sh) return;
  TX.look = { w, html: "Looking up…" }; showLook(TX.look);
  let html = "";
  try {
    const m = await import("./dictionary-rich-view.mjs"); const lw = w.toLocaleLowerCase("fr").replace(/[\u2019]/g, "'");
    const lem = await m.loadLayerEntry("forms", lw).catch(() => null);
    const tries = [lw, typeof lem === "string" ? lem.toLocaleLowerCase("fr") : "", lw.replace(/^(l|d|j|n|m|t|s|c|qu)'/, ""), lw.replace(/(s|x)$/, ""), lw.replace(/(es|e)$/, ""), lw.replace(/ement$/, "e"), lw.replace(/ée?s?$/, "er")].filter((v, i, a) => v && a.indexOf(v) === i);
    for (const t of tries) { const [fr, en] = await Promise.all([m.loadLayerEntry("fr", t).catch(() => null), m.loadLayerEntry("rich", t).catch(() => null)]); if (fr || en) { html = m.renderDetailHtml(t, { fr, en }, { mode: "both" }); break; } }
  } catch (_) {}
  TX.look = { w, html: html || '<div class="mu">This word is not in the dictionary yet. The English line under the sentence can help.</div>' }; showLook(TX.look);
}
function showLook(l) { const sh = document.getElementById("txLook"); if (!sh) return; sh.hidden = false; sh.innerHTML = '<div class="tx-lh"><b>' + E(l.w) + '</b><button data-tx="lx" aria-label="Close">✕</button></div><div class="tx-lb">' + l.html + "</div>"; }
function txClick(e) {
  const w = e.target.closest(".tx-w"), b = e.target.closest("[data-tx]");
  if (w) { lookup(w.dataset.w); return; }
  if (!b) return; const k = b.dataset.tx;
  if (k === "x") closeTx();
  else if (k === "en") { TX.en = !TX.en; LS.set("fa_lib_en", TX.en); paintTx(); }
  else if (k === "fill") { TX.busy = true; paintTx(); const c = TX.ctx; txFetch(c).then(() => { if (TX) { TX.busy = false; paintTx(); } }); }
  else if (k === "retry") { TX.st = "loading"; paintTx(); txFetch(TX.ctx); }
  else if (k === "lx") { TX.look = null; const sh = document.getElementById("txLook"); if (sh) sh.hidden = true; }
  else if (k === "line") txSeek(TX.segs[+b.dataset.i].s);
  else if (k === "quiz") { TX.qz = { i: 0, score: 0, pick: null }; paintTx(); }
  else if (k === "opt") { const z = TX.qz, x = TX.quiz[z.i]; z.pick = +b.dataset.k; if (z.pick === x.a) z.score++; paintTx(); }
  else if (k === "qnext") { const z = TX.qz; z.i++; z.pick = null; if (z.i >= TX.quiz.length) { finishQuiz().then(paintTx); } paintTx(); }
  else if (k === "qdone") { TX.qz = null; paintTx(); }
}
function txSeek(t) {
  if (TX.ctx.type === "pod") { if (AU && CUR && CUR.audio === TX.ctx.audio) { AU.currentTime = t; AU.play().catch(() => {}); } else playEpisode({ title: TX.ctx.title, audio: TX.ctx.audio, feed: TX.ctx.feed }); }
  else { const f = document.querySelector(".lb-player iframe"); if (f && f.contentWindow) f.contentWindow.postMessage(JSON.stringify({ event: "command", func: "seekTo", args: [t, true] }), "*"); }
}
function txSync(t) {
  if (!TX || TX.st !== "ready" || TX.qz) return; const body = document.getElementById("txBody"); if (!body) return;
  let idx = -1; for (let i = 0; i < TX.segs.length; i++) { if (TX.segs[i].s <= t + 0.2) idx = i; else break; }
  if (idx === TXCUR) return; TXCUR = idx;
  body.querySelectorAll(".tx-l.cur").forEach((n) => n.classList.remove("cur"));
  const n = body.querySelector('.tx-l[data-i="' + idx + '"]'); if (n) { n.classList.add("cur"); if (Date.now() - TXVT > 2500) n.scrollIntoView({ block: "center", behavior: "smooth" }); }
}
document.addEventListener("timeupdate", (e) => { if (TX && TX.ctx.type === "pod" && e.target && e.target.id === "faAu") txSync(e.target.currentTime); }, true);
window.addEventListener("message", (e) => { if (!TX || TX.ctx.type !== "vid") return; try { if (!/youtube(-nocookie)?\.com$/.test(new URL(e.origin).hostname)) return; const d = typeof e.data === "string" ? JSON.parse(e.data) : e.data; if (d && d.event === "infoDelivery" && d.info && typeof d.info.currentTime === "number") txSync(d.info.currentTime); } catch (_) {} });
document.addEventListener("load", (e) => { if (e.target && e.target.tagName === "IFRAME" && e.target.closest(".lb-player")) { try { e.target.contentWindow.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), "*"); } catch (_) {} } }, true);
document.addEventListener("touchmove", () => { TXVT = Date.now(); }, { passive: true, capture: true });
document.addEventListener("wheel", () => { TXVT = Date.now(); }, { passive: true, capture: true });
window.FALibraryView = () => hub();
window.FAOpenLibrary = () => { view = "library"; render(); };
const css = document.createElement("style"); css.id = "faLibCss";
css.textContent = '.lb{max-width:640px;margin:0 auto;padding:12px 12px 40px}body.lb-mini .lb{padding-bottom:150px}.lb-top{display:flex;align-items:center;gap:10px;margin-bottom:10px}.lb-back{width:40px;height:40px;font-size:24px;padding:0}' +
  '.lb-tabs{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px}.lb-tabs button,.lb-chips button{padding:10px;border-radius:12px;background:rgba(127,127,127,.12)!important;color:inherit!important;border:1px solid rgba(127,127,127,.3)!important}.lb-tabs button.on,.lb-chips button.on{background:#2457e6!important;color:#fff!important;border-color:#2457e6!important}' +
  '.lb-chips{display:flex;gap:6px;overflow-x:auto;margin-bottom:10px}.lb-chips button{white-space:nowrap;padding:6px 12px;font-size:13px}' +
  '.lb-card{display:flex;align-items:center;gap:12px;width:100%;text-align:left;margin:8px 0;padding:12px;border-radius:14px;background:rgba(127,127,127,.1)!important;color:inherit!important;border:1px solid rgba(127,127,127,.25)!important;text-decoration:none;box-sizing:border-box}.lb-ic{font-size:26px}.lb-tx{flex:1;min-width:0}.lb-tx b{display:block;font-size:15.5px;overflow-wrap:anywhere}.lb-tx small{opacity:.75;font-size:12.5px}.lb-lv{font-size:11px;padding:2px 8px;border-radius:10px;background:rgba(36,87,230,.18);white-space:nowrap}' +
  '.lb-player{position:relative;width:100%;aspect-ratio:16/9;background:#000;border-radius:12px;overflow:hidden;margin:6px 0}.lb-player iframe{position:absolute;inset:0;width:100%;height:100%;border:0}.lb-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:6px 0}.lb-open{font-size:13px;color:#8fb0ff}' +
  '.lb-vid{display:flex;gap:10px;align-items:center;width:100%;text-align:left;margin:6px 0;padding:6px;border-radius:12px;background:rgba(127,127,127,.1)!important;color:inherit!important;border:1px solid rgba(127,127,127,.25)!important;box-sizing:border-box}.lb-vid img{width:112px;aspect-ratio:16/9;object-fit:cover;border-radius:8px;flex:none;background:#000}.lb-vid span{font-size:13.5px;overflow-wrap:anywhere}.lb-paste{display:flex;gap:8px;margin:8px 0}.lb-paste input{flex:1;min-width:0}' +
  '#faMini{position:fixed;left:0;right:0;bottom:0;z-index:9999;background:#12203f;color:#fff;padding:8px 12px calc(10px + env(safe-area-inset-bottom));box-shadow:0 -4px 18px rgba(0,0,0,.35)}#faMini .mn-t{display:flex;justify-content:space-between;gap:8px;align-items:center;font-size:13.5px}#faMini .mn-t b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#faMini button{background:rgba(255,255,255,.14)!important;color:#fff!important;border:0!important;border-radius:10px;padding:6px 10px;min-height:38px}#faMini input[type=range]{width:100%;margin:6px 0}#faMini .mn-c{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:12px}#faMini .mn-play{width:52px;height:44px;font-size:20px}' +
  '#faTx{position:fixed;left:0;right:0;top:0;bottom:0;z-index:9998;background:var(--bg,#0f1530);color:inherit;display:flex;flex-direction:column}body.lb-mini #faTx{bottom:118px}#faTx .tx-top{display:flex;gap:6px;align-items:center;padding:10px 10px 8px;border-bottom:1px solid rgba(127,127,127,.3)}#faTx .tx-top b{flex:1;min-width:0;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#faTx .tx-top button{padding:6px 10px;border-radius:10px;font-size:12.5px;background:rgba(127,127,127,.18)!important;color:inherit!important;border:1px solid rgba(127,127,127,.35)!important;min-height:36px}#faTx .tx-top button.on{background:#2457e6!important;color:#fff!important}#faTx .tx-body{flex:1;overflow-y:auto;padding:6px 0 30px}' +
  '.tx-l{padding:9px 14px;border-left:4px solid transparent}.tx-l.cur{background:rgba(36,87,230,.2);border-left-color:#2457e6}.tx-fr{font-size:17px;line-height:1.45}.tx-en{font-size:14px;opacity:.75;margin-top:3px;line-height:1.35}.tx-w{border-radius:4px;padding:0 1px}.tx-w:active{background:rgba(255,200,0,.35)}' +
  '.tx-look{position:absolute;left:0;right:0;bottom:0;max-height:55%;overflow-y:auto;background:#1a2547;color:#fff;border-top:2px solid #2457e6;padding:8px 12px 16px;box-shadow:0 -6px 20px rgba(0,0,0,.4)}.tx-look[hidden]{display:none}.tx-lh{display:flex;justify-content:space-between;align-items:center;font-size:17px}.tx-lh button{background:rgba(255,255,255,.15)!important;color:#fff!important;border:0!important;border-radius:8px;padding:4px 10px}' +
  '.tx-miss{margin:8px 14px;padding:8px 10px;border-radius:10px;background:rgba(255,180,0,.16);font-size:13px}.tx-miss button{margin-left:6px;padding:4px 10px;border-radius:8px}.tx-qz{padding:14px}.tx-qz h3{margin:6px 0 12px;font-size:18px}.tx-o{display:block;width:100%;text-align:left;margin:8px 0;padding:12px;border-radius:12px;background:rgba(127,127,127,.12)!important;color:inherit!important;border:1px solid rgba(127,127,127,.35)!important;font-size:15.5px}.tx-o.ok{background:#1f8f4a!important;color:#fff!important}.tx-o.bad{background:#b3342f!important;color:#fff!important}';
document.head.appendChild(css);
