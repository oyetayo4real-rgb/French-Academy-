// Speaking practice: say-it-back, sound drills, minimal pairs, liaison and tongue twisters.
// The phone speaks the model (speechSynthesis, fr-FR); the student answers by voice and the phone's own speech recognition
// turns the answer into text, which we compare word by word with the target. Scores are a practice guide, not an exam mark.
export const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’'‿]/g, " ").replace(/œ/g, "oe").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
const same = (a, b) => a === b || (a.length >= 5 && b.length >= 5 && lev(a, b) <= 1);
// Compare what was heard with the target, word by word (order-aware, using longest common subsequence)
export function compare(target, heard) {
  const T = norm(target).split(" ").filter(Boolean), H = norm(heard).split(" ").filter(Boolean);
  const L = Array.from({ length: T.length + 1 }, () => new Array(H.length + 1).fill(0));
  for (let i = T.length - 1; i >= 0; i--) for (let j = H.length - 1; j >= 0; j--) L[i][j] = same(T[i], H[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const ok = new Array(T.length).fill(false); let i = 0, j = 0;
  while (i < T.length && j < H.length) { if (same(T[i], H[j])) { ok[i] = true; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
  const hit = ok.filter(Boolean).length;
  return { ok, words: T, pct: T.length ? Math.round(100 * hit / T.length) : 0 };
}
const pts = (p) => p >= 90 ? 20 : p >= 70 ? 14 : p >= 50 ? 8 : 3;

const SENT = {
  A: ["Bonjour, je m'appelle Marie.", "Comment allez-vous aujourd'hui ?", "Je voudrais un café, s'il vous plaît.", "Où est la gare ?", "Il fait beau aujourd'hui.", "Nous allons au marché ce matin.", "Pouvez-vous répéter, s'il vous plaît ?", "Je ne comprends pas très bien.", "Quelle heure est-il ?", "J'habite à Lagos depuis deux ans.", "Mon frère travaille dans une banque.", "Nous mangeons du poisson avec du riz."],
  B: ["Je pense que c'est une très bonne idée.", "Si j'avais le temps, je voyagerais plus souvent.", "Il faut que nous parlions de ce projet.", "Elle m'a dit qu'elle arriverait vers huit heures.", "Malgré la pluie, nous avons décidé de sortir.", "Je suis étudiant à l'université et j'apprends le français.", "Les étudiants doivent rendre leur travail avant vendredi.", "Pourriez-vous m'indiquer le chemin de la bibliothèque ?", "Je n'ai pas encore décidé ce que je ferai l'année prochaine.", "Plus on pratique, plus on progresse."]
};
const TWISTERS = ["Les chaussettes de l'archiduchesse sont-elles sèches, archi-sèches ?", "Un chasseur sachant chasser doit savoir chasser sans son chien.", "Si six scies scient six cyprès, six cent six scies scient six cent six cyprès.", "Tonton, ton thé t'a-t-il ôté ta toux ?", "Le ver vert va vers le verre vert.", "Cinq chiens chassent six chats.", "Didon dîna, dit-on, du dos d'un dodu dindon.", "Je veux et j'exige d'exquises excuses.", "Les poules du couvent couvent.", "Papa peut-il peler une pomme pour Paul ?"];
const SOUNDS = [
  { id: "ou", n: "u and ou", tip: "For «u» round your lips tight, like whistling, and say «ee». For «ou» keep the lips round and say «oo».", pairs: [["rue", "roue"], ["tu", "tout"], ["dessus", "dessous"], ["vu", "vous"], ["su", "sous"], ["pu", "pou"]] },
  { id: "e", n: "é and è", tip: "«é» is tight and smiling (like «ay»). «è» is more open (like «e» in «bed»).", pairs: [["pré", "près"], ["thé", "tête"], ["fée", "fait"], ["gré", "grève"], ["mes", "mer"]] },
  { id: "nas", n: "Nasal vowels (on, an, in)", tip: "Do not pronounce the «n». The air goes through your nose: «on» (round lips), «an» (open mouth), «in» (smile).", pairs: [["bon", "banc"], ["vont", "vent"], ["vin", "vent"], ["son", "sans"], ["pain", "pont"], ["main", "mon"]] },
  { id: "eu", n: "eu and oeu", tip: "Say «é» but round your lips. Before an «r» it is more open: «peur», «fleur».", pairs: [["peu", "peur"], ["feu", "fleur"], ["deux", "dur"], ["jeu", "joue"]] },
  { id: "ch", n: "ch and j", tip: "«ch» is the quiet «sh». «j» is the same sound with your voice on, like «s» in «measure».", pairs: [["chou", "joue"], ["chant", "gens"], ["achat", "agent"], ["cher", "gère"]] },
  { id: "sz", n: "s and z", tip: "Between two vowels one «s» sounds like «z», and a double «ss» stays «s».", pairs: [["poisson", "poison"], ["dessert", "désert"], ["cousin", "coussin"], ["russe", "ruse"]] }
];
const RWORDS = ["rue", "rouge", "rire", "merci", "très", "parler", "regarder", "mercredi", "grand", "français"];
const ENT = ["ils parlent", "ils mangent", "elles chantent", "ils portent", "ils habitent", "elles dansent", "ils arrivent", "ils regardent"];
const LIAI = [["les‿amis", "les amis", "Link: lez-ami"], ["vous‿avez", "vous avez", "Link: vou-zavé"], ["un‿homme", "un homme", "Link: un-nomme"], ["ils‿ont", "ils ont", "Link: il-zon"], ["deux‿heures", "deux heures", "Link: deu-zeur"], ["trois‿enfants", "trois enfants", "Link: troi-zenfan"], ["petit‿ami", "petit ami", "Link: peti-tami"], ["grand‿arbre", "grand arbre", "Link: gran-tarbre (d sounds like t)"], ["les haricots", "les haricots", "NO link: «h» is aspirated, say le / aricot"], ["les héros", "les héros", "NO link: say le / éro"]];

const A = () => document.getElementById("app");
const E = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const rnd = (n) => Math.floor(Math.random() * n);
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const signedIn = () => { try { return !!(AUTH && AUTH.access_token); } catch (_) { return false; } };
const SR = () => window.SpeechRecognition || window.webkitSpeechRecognition;
const hasTts = () => { try { return typeof speechSynthesis !== "undefined" && typeof SpeechSynthesisUtterance !== "undefined"; } catch (_) { return false; } };
function say(t, rate) { try { const u = new SpeechSynthesisUtterance(t); u.lang = "fr-FR"; u.rate = rate || .9; const v = speechSynthesis.getVoices().find((x) => /^fr/i.test(x.lang)); if (v) u.voice = v; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (_) {} }
const store = () => { try { return JSON.parse(localStorage.getItem("fa_games") || "{}"); } catch (_) { return {}; } };
const weekKey = () => { const d = new Date(), t = new Date(d.getFullYear(), 0, 1); return d.getFullYear() + "-" + Math.floor(((d - t) / 864e5 + t.getDay()) / 7); };
let S = null, LEVEL = "A", REC = null;
const top = (t, s) => '<div class="sp-top"><button class="g sp-back" data-sp="back" aria-label="Back">&#8249;</button><div><b>' + E(t) + '</b><div class="mu">' + E(s || "") + "</div></div></div>";
const draw = (h) => { const a = A(); if (a) a.innerHTML = '<div class="sp">' + h + "</div>"; };

export function hub() {
  S = null;
  const sr = !!SR();
  draw(top("Speaking", "Say it out loud. Practice makes it natural.") +
    (sr ? "" : '<div class="sp-note">Voice recognition is not available in this browser. Use Chrome on Android for scoring. You can still listen and rate yourself.</div>') +
    '<div class="sp-chips"><button class="' + (LEVEL === "A" ? "on" : "") + '" data-sp="lv" data-l="A">Beginner</button><button class="' + (LEVEL === "B" ? "on" : "") + '" data-sp="lv" data-l="B">Intermediate</button></div>' +
    [["say", "🗣️", "Say it back", "Listen to a sentence, then say it. See which words were clear."], ["sound", "👄", "Sound drills", "u/ou, é/è, nasal vowels, eu, ch/j, s/z, the French r."], ["pairs", "👂", "Which word did you hear?", "Minimal pairs: train your ear for sounds that are close."], ["ent", "🔇", "Silent endings", "Why «ils parlent» does not sound the «-ent»."], ["liaison", "🔗", "Liaison", "Link words smoothly: «les‿amis», «vous‿avez»."], ["twist", "🌀", "Tongue twisters", "Virelangues, slow then fast."]]
      .map((g) => '<button class="sp-card" data-sp="start" data-m="' + g[0] + '"><span class="sp-ic">' + g[1] + '</span><span class="sp-tx"><b>' + g[2] + "</b><small>" + g[3] + "</small></span></button>").join(""));
}
const items = (m) => {
  if (m === "say") return shuffle(SENT[LEVEL]).slice(0, 5).map((t) => ({ t, say: t }));
  if (m === "twist") return shuffle(TWISTERS).slice(0, 4).map((t) => ({ t, say: t, twist: 1 }));
  if (m === "ent") return shuffle(ENT).slice(0, 5).map((t) => ({ t, say: t, tip: "Say the verb only. The «-ent» at the end stays silent." }));
  if (m === "liaison") return shuffle(LIAI).slice(0, 5).map((x) => ({ t: x[1], show: x[0], say: x[1], tip: x[2] }));
  return [];
};
function start(m) {
  if (m === "sound") return soundMenu();
  if (m === "pairs") return pairs();
  S = { m, list: items(m), i: 0, pts: 0, tries: 0 }; item();
}
function soundMenu() {
  draw(top("Sound drills", "Pick a sound") + SOUNDS.map((s) => '<button class="sp-card" data-sp="sound" data-id="' + s.id + '"><span class="sp-ic">👄</span><span class="sp-tx"><b>' + E(s.n) + "</b><small>" + s.pairs.length + " word pairs</small></span></button>").join("") + '<button class="sp-card" data-sp="sound" data-id="r"><span class="sp-ic">🇫🇷</span><span class="sp-tx"><b>The French r</b><small>10 words. Say it from the back of the throat.</small></span></button>');
}
function sound(id) {
  if (id === "r") { S = { m: "sound", list: shuffle(RWORDS).slice(0, 5).map((t) => ({ t, say: t, tip: "The French «r» comes from the back of the throat, like a soft gargle. It is not the English «r»." })), i: 0, pts: 0, tries: 0 }; return item(); }
  const s = SOUNDS.find((x) => x.id === id), l = [];
  shuffle(s.pairs).slice(0, 3).forEach((p) => p.forEach((w) => l.push({ t: w, say: w, tip: s.tip, pair: p })));
  S = { m: "sound", list: l, i: 0, pts: 0, tries: 0 }; item();
}
function item() {
  const x = S.list[S.i]; if (!x) return end();
  S.heard = null; S.cur = x;
  const sr = !!SR();
  draw(top(S.m === "twist" ? "Tongue twisters" : "Speak", "Item " + (S.i + 1) + " of " + S.list.length) +
    '<div class="sp-big">' + E(x.show || x.t) + "</div>" + (x.tip ? '<div class="sp-tip">' + E(x.tip) + "</div>" : "") +
    (hasTts() ? '<div class="sp-row"><button data-sp="hear" data-r="0.9">🔊 Listen</button><button data-sp="hear" data-r="0.55">🐢 Slow</button></div>' : '<div class="sp-note">This phone cannot play the model voice.</div>') +
    (sr ? '<button class="sp-mic" data-sp="mic" id="spMic">🎤 Tap and speak</button>' : '<div class="sp-row"><button data-sp="self" data-v="1">✅ I said it well</button><button data-sp="self" data-v="0">🔁 Needs practice</button></div>') +
    '<div id="spRes"></div>');
  if (hasTts()) setTimeout(() => say(x.say, 0.9), 300);
}
function listen() {
  const Rec = SR(); if (!Rec) return; const btn = document.getElementById("spMic"), res = document.getElementById("spRes");
  try { if (REC) REC.abort(); } catch (_) {}
  const r = new Rec(); REC = r; r.lang = "fr-FR"; r.interimResults = false; r.maxAlternatives = 3; r.continuous = false;
  btn.textContent = "🎙️ Listening…"; btn.disabled = true; res.innerHTML = "";
  let got = false;
  r.onresult = (e) => { got = true; const alts = [...e.results[0]].map((a) => a.transcript); let best = null; alts.forEach((a) => { const c = compare(S.cur.t, a); if (!best || c.pct > best.c.pct) best = { a, c }; }); judge(best.a, best.c); };
  r.onerror = (e) => { got = true; btn.disabled = false; btn.textContent = "🎤 Tap and speak"; res.innerHTML = '<div class="sp-note">' + (e.error === "not-allowed" || e.error === "service-not-allowed" ? "Allow the microphone for this site, then try again." : e.error === "no-speech" ? "I did not hear anything. Try again, a little louder." : e.error === "network" ? "Speech recognition needs an internet connection." : "Could not listen. Try again.") + "</div>"; };
  r.onend = () => { if (!got) { btn.disabled = false; btn.textContent = "🎤 Tap and speak"; res.innerHTML = '<div class="sp-note">I did not hear anything. Try again.</div>'; } };
  try { r.start(); } catch (_) { btn.disabled = false; btn.textContent = "🎤 Tap and speak"; }
}
function judge(heard, c) {
  S.tries++; const p = c.pct, res = document.getElementById("spRes"), btn = document.getElementById("spMic");
  const earned = S.tries === 1 ? pts(p) : Math.max(1, Math.round(pts(p) / 2)); S.last = { p, earned };
  if (btn) { btn.disabled = false; btn.textContent = "🎤 Try again"; }
  res.innerHTML = '<div class="sp-words">' + c.words.map((w, i) => '<span class="' + (c.ok[i] ? "ok" : "bad") + '">' + E(w) + "</span>").join(" ") + '</div><div class="sp-heard">I heard: «' + E(heard) + '»</div><div class="sp-score">' + p + '% · ' + (p >= 90 ? "Excellent!" : p >= 70 ? "Good, nearly there." : p >= 50 ? "Getting there. Listen again." : "Listen slowly, then try again.") + '</div><button class="sp-next" data-sp="next">' + (S.i + 1 >= S.list.length ? "Finish" : "Next ›") + "</button>";
}
function next() { if (S.last) S.pts += S.last.earned; else S.pts += 0; S.last = null; S.tries = 0; S.i++; item(); }
async function end() {
  const m = S.m, score = Math.min(100, S.pts); S.over = true;
  const k = weekKey(), st = store(); st.best = st.best || {}; st.best.speak = Math.max(st.best.speak || 0, score); st.week = st.week && st.week.k === k ? st.week : { k, pts: 0 }; st.week.pts += score; try { localStorage.setItem("fa_games", JSON.stringify(st)); } catch (_) {}
  draw(top("Well done", "Session finished") + '<div class="sp-end"><div class="sp-bigp">' + score + '</div><div>points</div><div id="spSent" class="mu" style="margin-top:8px"></div><div class="sp-row"><button data-sp="again" data-m="' + m + '">Play again</button><button data-sp="home">Speaking menu</button></div></div>');
  if (signedIn() && score > 0) { const el = document.getElementById("spSent"); try { await api("/rest/v1/rpc/submit_game_score", { m: "POST", body: { p_game: "speak", p_score: score } }); if (el) el.textContent = "Saved to your course leaderboard."; } catch (_) { if (el) el.textContent = "Saved on this phone."; } }
}
function pairs() {
  const all = SOUNDS.flatMap((s) => s.pairs); S = { m: "pairs", n: 0, ok: 0, pts: 0 }; const N = 10;
  const ask = () => {
    if (S.n >= N) { S.m = "pairs"; return end(); }
    const p = shuffle(all)[0], k = rnd(2); S.q = { p, k };
    draw(top("Which word did you hear?", "Round " + (S.n + 1) + " of " + N) + '<div class="sp-row"><button data-sp="pplay">🔊 Play</button></div><div class="sp-opts">' + shuffle([0, 1]).map((i) => '<button class="sp-opt" data-sp="pick" data-i="' + i + '">' + E(p[i]) + "</button>").join("") + "</div>");
    if (hasTts()) setTimeout(() => say(p[k], 0.8), 300);
  };
  S.ask = ask; ask();
}
function pick(i) {
  const q = S.q; document.querySelectorAll(".sp-opt").forEach((b) => { b.disabled = true; if (+b.dataset.i === q.k) b.classList.add("good"); else if (+b.dataset.i === i) b.classList.add("bad"); });
  S.n++; if (i === q.k) { S.ok++; S.pts += 10; } setTimeout(S.ask, i === q.k ? 500 : 1200);
}

document.addEventListener("click", (e) => {
  if (typeof view === "undefined" || view !== "speaking") return;
  const b = e.target.closest("[data-sp]"); if (!b) return; const k = b.dataset.sp;
  if (k === "back") { if (S && !S.over && S.m) { try { speechSynthesis.cancel(); REC && REC.abort(); } catch (_) {} hub(); } else if (document.querySelector(".sp-card[data-sp=sound]")) hub(); else if (S) hub(); else { view = "home"; render(); } }
  else if (k === "lv") { LEVEL = b.dataset.l; hub(); }
  else if (k === "start") start(b.dataset.m);
  else if (k === "sound") sound(b.dataset.id);
  else if (k === "hear") say(S.cur.say, +b.dataset.r);
  else if (k === "mic") listen();
  else if (k === "self") { const ok = b.dataset.v === "1"; S.last = { p: ok ? 80 : 40, earned: ok ? 8 : 2 }; next(); }
  else if (k === "next") next();
  else if (k === "again") start(b.dataset.m);
  else if (k === "home") hub();
  else if (k === "pplay") say(S.q.p[S.q.k], 0.8);
  else if (k === "pick") pick(+b.dataset.i);
});
window.FASpeakingView = () => hub();
window.FAOpenSpeaking = () => { view = "speaking"; render(); };
const css = document.createElement("style"); css.id = "faSpeakCss";
css.textContent = '.sp{max-width:640px;margin:0 auto;padding:12px 12px 40px}.sp-top{display:flex;align-items:center;gap:10px;margin-bottom:10px}.sp-back{width:40px;height:40px;font-size:24px;padding:0}.sp-note{padding:10px;border-radius:12px;background:rgba(255,170,0,.15);margin:8px 0;font-size:13.5px}' +
  '.sp-chips{display:flex;gap:6px;margin:6px 0 10px}.sp-chips button{padding:8px 14px;border-radius:12px;background:rgba(127,127,127,.12)!important;color:inherit!important;border:1px solid rgba(127,127,127,.3)!important}.sp-chips button.on{background:#2457e6!important;color:#fff!important;border-color:#2457e6!important}' +
  '.sp-card{display:flex;align-items:center;gap:12px;width:100%;text-align:left;margin:8px 0;padding:12px;border-radius:14px;background:rgba(127,127,127,.1)!important;color:inherit!important;border:1px solid rgba(127,127,127,.25)!important;box-sizing:border-box}.sp-ic{font-size:26px}.sp-tx b{display:block;font-size:15.5px}.sp-tx small{opacity:.75;font-size:12.5px}' +
  '.sp-big{font-size:26px;font-weight:700;text-align:center;margin:18px 6px;line-height:1.3;overflow-wrap:anywhere}.sp-tip{text-align:center;font-size:13.5px;opacity:.85;margin:0 8px 10px}.sp-row{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:10px 0}.sp-row button{padding:10px 16px;border-radius:12px}' +
  '.sp-mic{display:block;width:100%;padding:16px;font-size:18px;border-radius:16px;margin:12px 0;background:#c62f2f!important;color:#fff!important;border:0!important}.sp-mic:disabled{opacity:.7}' +
  '.sp-words{text-align:center;font-size:20px;line-height:1.7;margin:10px 0}.sp-words .ok{color:#38c172}.sp-words .bad{color:#ff6b6b;text-decoration:underline}.sp-heard{text-align:center;font-size:13px;opacity:.75}.sp-score{text-align:center;font-weight:700;font-size:17px;margin:8px 0}' +
  '.sp-next{display:block;width:100%;padding:14px;border-radius:14px;background:#2457e6!important;color:#fff!important;border:0!important;font-size:16px;margin-top:8px}.sp-opts{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}.sp-opt{padding:20px 8px;font-size:20px;border-radius:14px}.sp-opt.good{background:#1c7c3f!important;color:#fff!important}.sp-opt.bad{background:#a12a2a!important;color:#fff!important}' +
  '.sp-end{text-align:center;padding:24px 0}.sp-bigp{font-size:64px;font-weight:800}';
document.head.appendChild(css);
