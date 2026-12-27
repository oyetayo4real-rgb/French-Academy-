// French Academy games hub. Solo games use data/dictionary/practice-fr.json (word, English hint, example sentence).
// Points are saved on the device. Signed-in students also send them to the server, which feeds the course leaderboard.
const DATA = "/data/dictionary/practice-fr.json";
const GAMES = [
  { id: "match", i: "🧩", n: "Word Match", d: "Pair French words with their English meaning. 3 rounds." },
  { id: "speed", i: "⚡", n: "Speed Quiz", d: "60 seconds. Build a streak for bonus points. 3 lives." },
  { id: "scramble", i: "🔀", n: "Word Scramble", d: "Put the letters in the right order. 5 words." },
  { id: "hangman", i: "🪢", n: "Hangman", d: "Guess the French word letter by letter." },
  { id: "sentence", i: "🧱", n: "Sentence Builder", d: "Tap the words in the right order. 5 sentences." },
  { id: "verbs", i: "🔤", n: "Verb Sprint", d: "Pick the right present-tense form. 12 questions." },
  { id: "listen", i: "🎧", n: "Listening Challenge", d: "Listen to the word, then choose what you heard. 10 rounds." }
];
let LIST = null, G = null, TIMER = null, BOARD = null;
const A = () => document.getElementById("app");
const E = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const rnd = (n) => Math.floor(Math.random() * n);
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a, n) => shuffle(a).slice(0, n);
const norm = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const clean = (s) => String(s || "").split(/[;,(]/)[0].trim();
const store = () => { try { return JSON.parse(localStorage.getItem("fa_games") || "{}"); } catch (_) { return {}; } };
const save = (o) => { try { localStorage.setItem("fa_games", JSON.stringify(o)); } catch (_) {} };
const signedIn = () => { try { return !!(AUTH && AUTH.access_token); } catch (_) { return false; } };
function speak(t) { try { const u = new SpeechSynthesisUtterance(t); u.lang = "fr-FR"; u.rate = .9; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (_) {} }
const stopTimer = () => { if (TIMER) { clearInterval(TIMER); TIMER = null; } };
const draw = (h) => { const a = A(); a.innerHTML = '<div class="gm">' + h + "</div>"; };
const top = (title, sub) => '<div class="gm-top"><button class="g gm-back" data-g="back" aria-label="Back">&#8249;</button><div><b>' + E(title) + '</b><div class="mu">' + E(sub || "") + "</div></div></div>";

async function words() {
  if (LIST) return LIST;
  const r = await fetch(DATA); const l = await r.json();
  LIST = l.filter((x) => x && x.w && x.en).map((x) => ({ w: x.w.trim(), en: clean(x.en), pos: x.pos || "", x: x.x || "", ipa: x.ipa || "" })).filter((x) => x.en && x.en.length < 28);
  return LIST;
}

/* ---------- hub ---------- */
export async function hub() {
  stopTimer(); G = null; document.body.classList.remove("gm-play");
  const st = store(), best = st.best || {};
  let h = top("Games", "Play, earn points, climb your course board") + '<div class="gm-week" id="gmWeek"></div>';
  h += GAMES.map((g) => '<button class="gm-card" data-g="play" data-id="' + g.id + '"><span class="gm-ic">' + g.i + '</span><span class="gm-tx"><b>' + E(g.n) + "</b><small>" + E(g.d) + '</small></span><span class="gm-bs">' + (best[g.id] ? "Best " + best[g.id] : "New") + "</span></button>").join("");
  h += '<h2 class="gm-h">Course leaderboard (this week)</h2><div id="gmBoard" class="gm-board"><span class="mu">Loading…</span></div>';
  draw(h);
  const tot = st.week && st.week.k === weekKey() ? st.week.pts : 0;
  const w = document.getElementById("gmWeek"); if (w) w.innerHTML = "<b>" + tot + "</b> points this week on this phone" + (signedIn() ? "" : "<small>Sign in to join your course leaderboard.</small>");
  loadBoard();
}
const weekKey = () => { const d = new Date(), j = new Date(d.getFullYear(), 0, 1); return d.getFullYear() + "-" + Math.floor(((d - j) / 864e5 + j.getDay()) / 7); };
async function loadBoard() {
  const box = document.getElementById("gmBoard"); if (!box) return;
  if (!signedIn()) { box.innerHTML = '<span class="mu">Sign in and join a course to see the leaderboard.</span>'; return; }
  try {
    const cs = await api("/rest/v1/course_enrollments?select=courses(id,code,title)");
    const list = cs.filter((x) => x.courses).map((x) => x.courses);
    if (!list.length) { box.innerHTML = '<span class="mu">Join a course with its code to see its leaderboard.</span>'; return; }
    BOARD = BOARD && list.some((c) => c.id === BOARD) ? BOARD : list[0].id;
    const rows = await api("/rest/v1/rpc/game_leaderboard", { m: "POST", body: { p_course: BOARD } });
    box.innerHTML = (list.length > 1 ? '<select class="gm-sel" id="gmCourse">' + list.map((c) => '<option value="' + E(c.id) + '"' + (c.id === BOARD ? " selected" : "") + ">" + E(c.code) + "</option>").join("") + "</select>" : "") +
      (rows.length ? rows.map((r) => '<div class="gm-row' + (r.is_me ? " me" : "") + '"><i>' + r.rank + "</i><span>" + E(r.name) + "</span><b>" + r.points + "</b></div>").join("") : '<span class="mu">No scores yet this week. Be the first!</span>');
    const sel = document.getElementById("gmCourse"); if (sel) sel.onchange = () => { BOARD = sel.value; loadBoard(); };
  } catch (_) { box.innerHTML = '<span class="mu">The leaderboard is not available right now.</span>'; }
}

/* ---------- results and scoring ---------- */
async function finish(game, score, extra) {
  if (G && G.over) return; if (G) G.over = true;
  stopTimer(); document.body.classList.remove("gm-play");
  score = Math.max(0, Math.min({ match: 270, speed: 600, scramble: 100, hangman: 120, sentence: 100, verbs: 200, listen: 200 }[game] || 100, Math.round(score)));
  const st = store(); st.best = st.best || {}; const prev = st.best[game] || 0; const isBest = score > prev; if (isBest) st.best[game] = score;
  const k = weekKey(); st.week = st.week && st.week.k === k ? st.week : { k, pts: 0 }; st.week.pts += score; save(st);
  const g = GAMES.find((x) => x.id === game);
  draw(top(g.n, "Finished") + '<div class="gm-end"><div class="gm-big">' + score + '</div><div>points' + (isBest && score > 0 ? " · new best!" : "") + "</div>" + (extra ? '<div class="mu" style="margin-top:6px">' + extra + "</div>" : "") + '<div id="gmSent" class="mu" style="margin-top:8px"></div><div class="gm-row2"><button data-g="play" data-id="' + game + '">Play again</button><button class="g" data-g="back">All games</button></div></div>');
  if (signedIn() && score > 0) {
    const s = document.getElementById("gmSent");
    try { await api("/rest/v1/rpc/submit_game_score", { m: "POST", body: { p_game: game, p_score: score } }); if (s) s.textContent = "Saved to your course leaderboard."; }
    catch (_) { if (s) s.textContent = "Saved on this phone. The leaderboard could not be reached."; }
  }
}

/* ---------- Word Match ---------- */
async function match() {
  const L = await words(); G = { game: "match", round: 0, score: 0, t0: Date.now() };
  const next = () => {
    if (G.round >= 3) return finish("match", G.score, "All pairs matched.");
    const set = pick(L.filter((x) => x.w.length <= 14), 6);
    G.set = set; G.sel = null; G.done = 0; G.left = shuffle(set.map((x, i) => i)); G.right = shuffle(set.map((x, i) => i)); G.t = Date.now(); paint();
  };
  const paint = () => {
    draw(top("Word Match", "Round " + (G.round + 1) + " of 3 · " + G.score + " points") + '<div class="gm-cols"><div>' + G.left.map((i) => '<button class="gm-t" data-g="m" data-side="l" data-i="' + i + '"' + (G.set[i].ok ? " disabled" : "") + ">" + E(G.set[i].w) + "</button>").join("") + "</div><div>" + G.right.map((i) => '<button class="gm-t" data-g="m" data-side="r" data-i="' + i + '"' + (G.set[i].ok ? " disabled" : "") + ">" + E(G.set[i].en) + "</button>").join("") + "</div></div>");
    if (G.sel) { const b = document.querySelector('[data-g=m][data-side="' + G.sel.side + '"][data-i="' + G.sel.i + '"]'); if (b) b.classList.add("on"); }
  };
  G.onTap = (side, i) => {
    if (!G.sel || G.sel.side === side) { G.sel = { side, i }; return paint(); }
    const ok = G.sel.i === i;
    if (ok) { G.set[i].ok = true; G.done++; G.score += 10 + Math.max(0, 5 - Math.floor((Date.now() - G.t) / 4000)); G.t = Date.now(); G.sel = null; paint(); if (G.done === 6) { G.round++; setTimeout(next, 500); } }
    else { G.score = Math.max(0, G.score - 3); const a = document.querySelector('[data-g=m][data-side="' + side + '"][data-i="' + i + '"]'); G.sel = null; paint(); document.querySelectorAll(".gm-t").forEach((b) => b.classList.add("shake")); setTimeout(() => document.querySelectorAll(".gm-t").forEach((b) => b.classList.remove("shake")), 350); }
  };
  next();
}

/* ---------- Speed Quiz ---------- */
async function speed() {
  const L = await words(); G = { game: "speed", score: 0, streak: 0, lives: 3, time: 60, n: 0 };
  document.body.classList.add("gm-play");
  const ask = () => {
    const it = L[rnd(L.length)], toFr = G.n % 2 === 0; G.n++;
    const opts = shuffle([it].concat(pick(L.filter((x) => x.w !== it.w && x.en !== it.en), 3)));
    G.q = { it, toFr, opts }; paint();
  };
  const paint = () => {
    const q = G.q;
    draw(top("Speed Quiz", "") + '<div class="gm-hud"><span>⏱ <b id="gmT">' + G.time + '</b>s</span><span>' + "❤".repeat(G.lives) + '</span><span>🔥 ' + G.streak + '</span><span><b>' + G.score + "</b> pts</span></div>" +
      '<div class="gm-q">' + (q.toFr ? "How do you say <b>" + E(q.it.en) + "</b> in French?" : "What does <b>" + E(q.it.w) + "</b> mean?") + "</div>" +
      '<div class="gm-opts">' + q.opts.map((o, i) => '<button class="gm-o" data-g="s" data-i="' + i + '">' + E(q.toFr ? o.w : o.en) + "</button>").join("") + "</div>");
  };
  G.onTap = (i) => {
    const q = G.q, ok = q.opts[i].w === q.it.w; document.querySelectorAll(".gm-o").forEach((b, k) => { b.disabled = true; if (q.opts[k].w === q.it.w) b.classList.add("good"); else if (k === i) b.classList.add("bad"); });
    if (ok) { G.streak++; G.score += 10 * Math.min(3, 1 + Math.floor(G.streak / 4)); } else { G.streak = 0; G.lives--; }
    if (G.lives <= 0) return setTimeout(() => finish("speed", G.score, "Out of lives."), 500);
    setTimeout(ask, ok ? 250 : 700);
  };
  ask();
  TIMER = setInterval(() => { G.time--; const t = document.getElementById("gmT"); if (t) t.textContent = G.time; if (G.time <= 0) finish("speed", G.score, "Time is up."); }, 1000);
}

/* ---------- Word Scramble ---------- */
async function scramble() {
  const L = (await words()).filter((x) => /^[a-zàâçéèêëîïôûùüÿœ-]{4,9}$/i.test(x.w) && !/-/.test(x.w));
  G = { game: "scramble", score: 0, n: 0, deck: pick(L, 5) };
  const next = () => {
    if (G.n >= 5) return finish("scramble", G.score, "");
    const it = G.deck[G.n]; let t = shuffle(it.w.split("")); if (t.join("") === it.w) t = shuffle(t);
    G.it = it; G.tiles = t.map((c, i) => ({ c, i, used: false })); G.ans = []; G.hint = false; G.wrong = 0; paint();
  };
  const paint = () => {
    const it = G.it;
    draw(top("Word Scramble", "Word " + (G.n + 1) + " of 5 · " + G.score + " points") + '<div class="gm-q">Meaning: <b>' + E(it.en) + "</b>" + (G.hint ? '<div class="mu">Starts with <b>' + E(it.w[0]) + "</b></div>" : "") + "</div>" +
      '<div class="gm-slots">' + it.w.split("").map((_, k) => "<span>" + E(G.ans[k] ? G.ans[k].c : "") + "</span>").join("") + "</div>" +
      '<div class="gm-tiles">' + G.tiles.map((t) => '<button class="gm-l" data-g="sc" data-i="' + t.i + '"' + (t.used ? " disabled" : "") + ">" + E(t.c) + "</button>").join("") + "</div>" +
      '<div class="gm-row2"><button class="g" data-g="sc-undo">Undo</button><button class="g" data-g="sc-hint">Hint</button><button class="g" data-g="sc-skip">Skip</button></div>');
  };
  G.onTap = (a, i) => {
    if (a === "sc") { const t = G.tiles.find((x) => x.i === i); if (!t || t.used) return; t.used = true; G.ans.push(t);
      if (G.ans.length === G.it.w.length) { const ok = G.ans.map((x) => x.c).join("") === G.it.w;
        if (ok) { G.score += Math.max(5, 20 - G.wrong * 5 - (G.hint ? 5 : 0)); G.n++; speak(G.it.w); draw(top("Word Scramble", "Correct") + '<div class="gm-end"><div class="gm-big" style="font-size:36px">' + E(G.it.w) + '</div><div class="mu">' + E(G.it.en) + '</div><button data-g="sc-next" style="margin-top:12px">Next</button></div>'); return; }
        G.wrong++; G.tiles.forEach((x) => (x.used = false)); G.ans = []; }
      paint(); }
    else if (a === "sc-undo") { const t = G.ans.pop(); if (t) t.used = false; paint(); }
    else if (a === "sc-hint") { G.hint = true; paint(); }
    else if (a === "sc-skip") { G.n++; next(); }
    else if (a === "sc-next") next();
  };
  next();
}

/* ---------- Hangman ---------- */
async function hangman() {
  const L = (await words()).filter((x) => /^[a-zàâçéèêëîïôûùüÿœ]{4,10}$/i.test(x.w));
  G = { game: "hangman", score: 0, n: 0, deck: pick(L, 3) };
  const next = () => {
    if (G.n >= 3) return finish("hangman", G.score, "");
    G.it = G.deck[G.n]; G.guess = new Set(); G.miss = 0; paint();
  };
  const done = () => G.it.w.split("").every((c) => G.guess.has(norm(c)));
  const paint = () => {
    const it = G.it, shown = it.w.split("").map((c) => (G.guess.has(norm(c)) ? c : "_")).join(" ");
    draw(top("Hangman", "Word " + (G.n + 1) + " of 3 · " + G.score + " points") + '<div class="gm-hang">' + ["", "😟", "😟😟", "😰", "😰😰", "😱", "💀"][G.miss] + '<div class="mu">' + (6 - G.miss) + " mistakes left</div></div><div class=\"gm-q\">Meaning: <b>" + E(it.en) + "</b>" + (it.pos ? ' <span class="mu">(' + E(it.pos) + ")</span>" : "") + '</div><div class="gm-word">' + E(shown) + '</div><div class="gm-kb">' +
      "abcdefghijklmnopqrstuvwxyz".split("").map((c) => '<button class="gm-k' + (G.guess.has(c) ? (norm(it.w).includes(c) ? " good" : " bad") : "") + '" data-g="h" data-c="' + c + '"' + (G.guess.has(c) ? " disabled" : "") + ">" + c + "</button>").join("") + "</div>");
  };
  G.onTap = (c) => {
    G.guess.add(c); if (!norm(G.it.w).includes(c)) G.miss++;
    if (done()) { G.score += 10 + (6 - G.miss) * 5; G.n++; speak(G.it.w); draw(top("Hangman", "You got it") + '<div class="gm-end"><div class="gm-big" style="font-size:36px">' + E(G.it.w) + '</div><div class="mu">' + E(G.it.en) + '</div><button data-g="h-next" style="margin-top:12px">Next</button></div>'); return; }
    if (G.miss >= 6) { G.n++; draw(top("Hangman", "Not this time") + '<div class="gm-end"><div class="mu">The word was</div><div class="gm-big" style="font-size:36px">' + E(G.it.w) + '</div><div class="mu">' + E(G.it.en) + '</div><button data-g="h-next" style="margin-top:12px">Next</button></div>'); return; }
    paint();
  };
  G.next = next; next();
}

/* ---------- Sentence Builder ---------- */
async function sentence() {
  const L = (await words()).filter((x) => { const t = x.x.split(/\s+/).filter(Boolean); return t.length >= 4 && t.length <= 9; });
  G = { game: "sentence", score: 0, n: 0, deck: pick(L, 5) };
  const next = () => {
    if (G.n >= 5) return finish("sentence", G.score, "");
    const it = G.deck[G.n], tok = it.x.split(/\s+/).filter(Boolean);
    let sh = shuffle(tok.map((w, i) => ({ w, i }))); if (sh.every((t, k) => t.i === k)) sh = shuffle(sh);
    G.it = it; G.tok = tok; G.pool = sh.map((t, k) => ({ w: t.w, k, used: false })); G.ans = []; G.wrong = 0; paint();
  };
  const paint = () => {
    draw(top("Sentence Builder", "Sentence " + (G.n + 1) + " of 5 · " + G.score + " points") + '<div class="gm-q">Build the sentence. It uses <b>' + E(G.it.w) + "</b> (" + E(G.it.en) + ').</div><div class="gm-sent">' + (G.ans.length ? G.ans.map((t) => "<span>" + E(t.w) + "</span>").join(" ") : '<span class="mu">Tap the words below in order</span>') + '</div><div class="gm-tiles">' +
      G.pool.map((t) => '<button class="gm-w" data-g="sb" data-k="' + t.k + '"' + (t.used ? " disabled" : "") + ">" + E(t.w) + "</button>").join("") + '</div><div class="gm-row2"><button class="g" data-g="sb-undo">Undo</button><button class="g" data-g="sb-skip">Skip</button></div>');
  };
  G.onTap = (a, k) => {
    if (a === "sb") { const t = G.pool.find((x) => x.k === k); if (!t || t.used) return; t.used = true; G.ans.push(t);
      if (G.ans.length === G.tok.length) { const ok = G.ans.map((x) => x.w).join(" ") === G.tok.join(" ");
        if (ok) { G.score += Math.max(5, 20 - G.wrong * 5); G.n++; speak(G.it.x); draw(top("Sentence Builder", "Correct") + '<div class="gm-end"><div class="gm-sent" style="font-size:20px">' + E(G.it.x) + '</div><button data-g="sb-next" style="margin-top:12px">Next</button></div>'); return; }
        G.wrong++; G.pool.forEach((x) => (x.used = false)); G.ans = []; }
      paint(); }
    else if (a === "sb-undo") { const t = G.ans.pop(); if (t) t.used = false; paint(); }
    else if (a === "sb-skip") { G.n++; next(); }
    else if (a === "sb-next") next();
  };
  next();
}

/* ---------- Verb Sprint ---------- */
async function verbs() {
  const M = await import("./french-conjugation-paradigms.mjs");
  const names = Object.keys(M.VERB_PARADIGMS).filter((v) => M.VERIFIED_PARADIGMS.has(v));
  const PS = ["je / j'", "tu", "il / elle / on", "nous", "vous", "ils / elles"];
  G = { game: "verbs", score: 0, streak: 0, n: 0, right: 0 }; const N = 12;
  const ask = () => {
    if (G.n >= N) return finish("verbs", G.score, G.right + " of " + N + " correct.");
    const v = names[rnd(names.length)], p = rnd(6), ans = M.VERB_PARADIGMS[v][p];
    const pool = [...new Set(M.VERB_PARADIGMS[v].filter((f) => f !== ans).concat(names.filter((x) => x !== v).map((x) => M.VERB_PARADIGMS[x][p]).filter((f) => f !== ans)))];
    const opts = shuffle([ans].concat(pick(M.VERB_PARADIGMS[v].filter((f) => f !== ans), 2), pick(pool, 3)).filter((f, i, a) => a.indexOf(f) === i)).slice(0, 4);
    if (!opts.includes(ans)) opts[0] = ans;
    G.q = { ans, opts: shuffle(opts) };
    draw(top("Verb Sprint", "Question " + (G.n + 1) + " of " + N) + '<div class="gm-hud"><span>🔥 ' + G.streak + '</span><span><b>' + G.score + '</b> pts</span></div><div class="gm-q"><b>' + E(PS[p]) + ' ___</b> <span class="mu">(' + E(v) + ", present)</span></div>" +
      '<div class="gm-opts">' + G.q.opts.map((o, i) => '<button class="gm-o" data-g="s" data-i="' + i + '">' + E(o) + "</button>").join("") + "</div>");
  };
  G.onTap = (i) => {
    const q = G.q, ok = q.opts[i] === q.ans; G.n++;
    document.querySelectorAll(".gm-o").forEach((b, k) => { b.disabled = true; if (q.opts[k] === q.ans) b.classList.add("good"); else if (k === i) b.classList.add("bad"); });
    if (ok) { G.right++; G.streak++; G.score += 10 + (G.streak >= 3 ? 5 : 0); } else G.streak = 0;
    setTimeout(ask, ok ? 350 : 900);
  };
  ask();
}

/* ---------- Listening Challenge ---------- */
async function listen() {
  const L = await words(); G = { game: "listen", score: 0, n: 0, right: 0 }; const N = 10;
  const hasTts = (() => { try { return typeof speechSynthesis !== "undefined" && typeof SpeechSynthesisUtterance !== "undefined"; } catch (_) { return false; } })();
  const ask = () => {
    if (G.n >= N) return finish("listen", G.score, G.right + " of " + N + " correct.");
    const it = L[rnd(L.length)], toEn = G.n % 2 === 0;
    const opts = shuffle([it].concat(pick(L.filter((x) => x.w !== it.w && x.en !== it.en && x.w !== it.w), 3)));
    G.q = { it, toEn, opts };
    draw(top("Listening Challenge", "Round " + (G.n + 1) + " of " + N) + '<div class="gm-hud"><span><b>' + G.score + '</b> pts</span></div><div class="gm-q">' + (hasTts ? "Listen, then " : "") + (toEn ? "choose the meaning." : "choose the word you heard.") + '</div>' +
      (hasTts ? '<div style="text-align:center;margin:8px 0 14px"><button class="gm-say" data-g="l-say" style="font-size:22px;padding:12px 22px">🔊 Play</button></div>' : '<div class="gm-q"><b>' + E(it.w) + '</b> <span class="mu">(sound is not available on this phone)</span></div>') +
      '<div class="gm-opts">' + opts.map((o, i) => '<button class="gm-o" data-g="s" data-i="' + i + '">' + E(toEn ? o.en : o.w) + "</button>").join("") + "</div>");
    if (hasTts) setTimeout(() => speak(it.w), 250);
  };
  G.onTap = (i) => {
    if (i === "l-say") return speak(G.q.it.w);
    const q = G.q, ok = q.opts[i].w === q.it.w; G.n++;
    document.querySelectorAll(".gm-o").forEach((b, k) => { b.disabled = true; if (q.opts[k].w === q.it.w) b.classList.add("good"); else if (k === i) b.classList.add("bad"); });
    if (ok) { G.right++; G.score += 15; }
    setTimeout(ask, ok ? 500 : 1100);
  };
  ask();
}

const START = { match, speed, scramble, hangman, sentence, verbs, listen };
async function play(id) {
  stopTimer(); draw(top("Loading…", "") + '<div class="mu" style="padding:16px">Getting the words ready…</div>');
  try { await START[id](); } catch (e) { draw(top("Games", "") + '<div class="card err">Could not load the words. Check your connection and try again.</div>'); }
}

document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest("[data-g]"); if (!b || typeof view === "undefined" || view !== "games" || !A().contains(b)) return;
  const a = b.dataset.g;
  if (a === "back") { stopTimer(); document.body.classList.remove("gm-play"); if (G) return hub(); view = "home"; return render(); }
  if (a === "play") return play(b.dataset.id);
  if (!G || !G.onTap) return;
  if (a === "m") G.onTap(b.dataset.side, Number(b.dataset.i));
  else if (a === "s") G.onTap(Number(b.dataset.i));
  else if (a === "h") G.onTap(b.dataset.c);
  else if (a === "h-next") G.next();
  else if (a === "sc" || a === "sb") G.onTap(a, Number(b.dataset.i != null ? b.dataset.i : b.dataset.k));
  else G.onTap(a);
});

window.FAGamesView = () => { hub(); };
window.FAOpenGames = () => { view = "games"; render(); };

const css = document.createElement("style"); css.id = "faGameCss";
css.textContent = '.gm{max-width:640px;margin:0 auto;padding:12px 12px 40px}.gm-top{display:flex;align-items:center;gap:10px;margin-bottom:10px}.gm-back{width:40px;height:40px;font-size:24px;padding:0}.gm-week{padding:10px 12px;border-radius:12px;background:rgba(36,87,230,.1);margin-bottom:10px}.gm-week b{font-size:22px}.gm-week small{display:block;opacity:.7}' +
  '.gm-card{display:flex;align-items:center;gap:12px;width:100%;text-align:left;margin:8px 0;padding:12px;border-radius:14px;background:rgba(127,127,127,.1)!important;color:inherit!important;border:1px solid rgba(127,127,127,.25)!important}.gm-ic{font-size:30px}.gm-tx{flex:1;min-width:0}.gm-tx b{display:block;font-size:16px}.gm-tx small{opacity:.75;font-size:12.5px}.gm-bs{font-size:12px;opacity:.8;white-space:nowrap}' +
  '.gm-h{font-size:16px;margin:18px 0 6px}.gm-board{padding:8px 10px;border-radius:12px;background:rgba(127,127,127,.08)}.gm-row{display:flex;align-items:center;gap:10px;padding:6px 0;border-bottom:1px solid rgba(127,127,127,.15)}.gm-row i{width:24px;font-style:normal;opacity:.7}.gm-row span{flex:1}.gm-row.me{font-weight:700;color:#2457e6}.gm-sel{margin-bottom:6px}' +
  '.gm-cols{display:grid;grid-template-columns:1fr 1fr;gap:10px}.gm-t,.gm-o{display:block;width:100%;min-height:48px;margin:0 0 8px;padding:8px;border-radius:12px;font-size:15px;background:rgba(127,127,127,.12)!important;color:inherit!important;border:1px solid rgba(127,127,127,.3)!important;overflow-wrap:anywhere}.gm-t.on{outline:3px solid #f5c542}.gm-t:disabled{opacity:.35}.gm-t.shake{animation:gms .3s}@keyframes gms{25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}' +
  '.gm-o.good,.gm-k.good{background:#1c7c3f!important;color:#fff!important}.gm-o.bad,.gm-k.bad{background:#b3261e!important;color:#fff!important}.gm-hud{display:flex;justify-content:space-between;gap:6px;margin:6px 0 12px;font-size:15px}.gm-q{font-size:17px;margin:10px 0 14px;line-height:1.4}.gm-opts{display:grid;gap:8px}' +
  '.gm-slots{display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin:10px 0}.gm-slots span{width:34px;height:42px;border-bottom:3px solid #2457e6;text-align:center;font-size:24px;font-weight:700;line-height:42px}.gm-tiles{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:10px 0}.gm-l{width:46px;height:50px;font-size:22px;font-weight:700;border-radius:12px;padding:0}.gm-w{padding:10px 12px;border-radius:12px;font-size:16px}.gm-tiles button:disabled{opacity:.25}' +
  '.gm-sent{min-height:60px;padding:10px;border-radius:12px;background:rgba(127,127,127,.1);line-height:1.8;font-size:18px}.gm-sent span{display:inline-block;padding:2px 8px;margin:2px;border-radius:8px;background:rgba(36,87,230,.18)}.gm-row2{display:flex;gap:8px;justify-content:center;margin-top:10px;flex-wrap:wrap}' +
  '.gm-hang{text-align:center;font-size:34px;min-height:70px}.gm-word{text-align:center;font-size:32px;letter-spacing:4px;font-weight:700;margin:8px 0 14px;overflow-wrap:anywhere}.gm-kb{display:grid;grid-template-columns:repeat(7,1fr);gap:6px}.gm-k{height:44px;padding:0;border-radius:10px;font-size:17px;text-transform:uppercase}.gm-k:disabled{opacity:.6}' +
  '.gm-end{text-align:center;padding:24px 8px}.gm-big{font-size:64px;font-weight:800;line-height:1.1}';
document.head.appendChild(css);
