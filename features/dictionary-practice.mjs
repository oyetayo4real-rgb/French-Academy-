// Practice for the Dictionary tab: Word of the day, five quiz types, a daily streak and a review of missed words.
// Data: data/dictionary/practice-fr.json (about 400 frequent words: French definition, English hint, example sentence).
// Progress is kept on the phone (localStorage); the section works without it.
const DATA = new URL("../data/dictionary/practice-fr.json", import.meta.url);
const KEY = "fa-practice-v1";
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const POS_FR = { noun: "nom", verb: "verbe", adjective: "adjectif", adverb: "adverbe" };
export const QUESTIONS = 5;
export const MODES = [
  ["def", "Définition → mot"],
  ["en", "English → français"],
  ["listen", "Écoute"],
  ["blank", "Phrase à trous"]
];

// ---- pure helpers (tested in Node) ----
export function dayNumber(date = new Date()) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}
export function wordOfTheDay(list, date = new Date()) {
  if (!Array.isArray(list) || !list.length) return null;
  return list[dayNumber(date) % list.length];
}
function shuffle(items, rng) {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const hole = (sentence, word) => {
  const src = "(?<![\\p{L}])" + word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![\\p{L}])";
  return new RegExp(src, "iu").test(sentence) ? sentence.replace(new RegExp(src, "giu"), "_____") : null;
};
// mode: def | en | listen | blank | review (review: the words in `pool` first, then others).
export function buildQuiz(list, rng = Math.random, count = QUESTIONS, mode = "def", pool = []) {
  let picks;
  if (mode === "blank") picks = shuffle(list.filter(x => x.x && hole(x.x, x.w)), rng).slice(0, count);
  else if (mode === "review") {
    const first = shuffle(pool, rng).slice(0, count);
    const have = new Set(first.map(x => x.w));
    picks = first.concat(shuffle(list.filter(x => !have.has(x.w)), rng).slice(0, count - first.length));
  } else picks = shuffle(list, rng).slice(0, count);
  const kind = mode === "review" ? "def" : mode;
  return picks.map(item => {
    let same = list.filter(x => x.pos === item.pos && x.w !== item.w && x.d !== item.d && x.en !== item.en);
    if (same.length < 3) same = list.filter(x => x.w !== item.w);
    const wrong = shuffle(same, rng).slice(0, 3);
    const options = shuffle([item, ...wrong], rng).map(x => x.w);
    return { kind, word: item.w, ipa: item.ipa, pos: item.pos, definition: item.d, english: item.en, sentence: kind === "blank" ? hole(item.x, item.w) : "", options, answer: item.w };
  });
}
export const freshProgress = () => ({ streak: 0, last: -1, best: 0, quizzes: 0, wrong: {} });
export function updateProgress(p, today, score, total) {
  const n = { ...freshProgress(), ...p, wrong: { ...(p?.wrong || {}) } };
  if (n.last === today) { /* already practised today */ }
  else if (n.last === today - 1) n.streak += 1;
  else n.streak = 1;
  n.last = today;
  n.quizzes += 1;
  n.best = Math.max(n.best, score === total ? total : score);
  return n;
}
export function recordAnswer(p, word, correct) {
  const n = { ...freshProgress(), ...p, wrong: { ...(p?.wrong || {}) } };
  if (correct) delete n.wrong[word]; else n.wrong[word] = 1;
  return n;
}
export const streakNow = (p, today) => (p && p.last >= today - 1 ? p.streak : 0);

// ---- storage ----
let memory = null;
function loadProgress() {
  try { const raw = globalThis.localStorage?.getItem(KEY); if (raw) { const v = JSON.parse(raw); if (v && typeof v === "object") return { ...freshProgress(), ...v, wrong: v.wrong && typeof v.wrong === "object" ? v.wrong : {} }; } } catch { /* storage blocked: stay in memory */ }
  return memory ? { ...memory } : freshProgress();
}
function saveProgress(p) {
  memory = p;
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify(p)); } catch { /* private window or blocked: memory only */ }
}

// ---- browser part ----
let dataPromise = null;
const load = (fetchImpl = globalThis.fetch) => (dataPromise ||= fetchImpl(DATA.href).then(r => { if (!r.ok) throw new Error("practice HTTP " + r.status); return r.json(); }).catch(e => { dataPromise = null; throw e; }));

function speak(text, rate = 0.85) {
  const t = String(text || "").trim();
  if (!t) return;
  if (typeof globalThis.say === "function") { globalThis.say(t, rate); return; }
  try { const u = new SpeechSynthesisUtterance(t); u.lang = "fr-FR"; u.rate = rate; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch { /* no speech available */ }
}

const btn = "width:auto;min-height:44px;margin:0 8px 8px 0;padding:8px 14px;border-radius:12px;border:1px solid currentColor;background:transparent;color:inherit;font:inherit;cursor:pointer;text-align:left";
const sayBtn = (word, rate, label, aria) => '<button type="button" class="fi-say" data-fi-practice-say="' + esc(word) + '"' + (rate ? ' data-rate="' + rate + '"' : "") + ' aria-label="' + esc(aria) + '" style="' + btn + '">' + label + "</button>";

function wotdHtml(item) {
  return '<section class="fi-result fi-wotd" lang="fr"><h3>Mot du jour</h3>' +
    '<p><b style="font-size:1.25em">' + esc(item.w) + "</b> <span class=\"fi-muted\">" + esc(POS_FR[item.pos] || item.pos) + (item.ipa ? " · " + esc(item.ipa) : "") + "</span></p>" +
    "<p>" + esc(item.d) + '</p><p class="fi-muted" lang="en">In English: ' + esc(item.en) + "</p>" +
    sayBtn(item.w, "", "🔊 Écouter", "Écouter « " + item.w + " »") + sayBtn(item.w, "0.55", "🐢 Lentement", "Écouter « " + item.w + " » lentement") + "</section>";
}

function progressHtml(p, today) {
  const wrong = Object.keys(p.wrong).length;
  const s = streakNow(p, today);
  return '<p class="fi-muted fi-practice-progress" lang="fr" role="status">Série : <b>' + s + "</b> jour" + (s > 1 ? "s" : "") + " · Quiz terminés : <b>" + p.quizzes + "</b> · Meilleur score : <b>" + p.best + " / " + QUESTIONS + "</b> · À revoir : <b>" + wrong + "</b> mot" + (wrong > 1 ? "s" : "") + "</p>";
}

const PROMPT = {
  def: "Quel mot correspond à cette définition ?",
  en: "Quel mot français veut dire :",
  listen: "Écoutez, puis choisissez le mot que vous entendez.",
  blank: "Quel mot manque dans cette phrase ?"
};

export function quizHtml(state, progress = freshProgress(), today = 0) {
  if (state.step === "menu") {
    const wrong = Object.keys(progress.wrong).length;
    return progressHtml(progress, today) + '<p lang="fr"><b>Choisissez un type de quiz (' + QUESTIONS + " questions)</b></p><div>" +
      MODES.map(([id, label]) => '<button type="button" data-fi-mode="' + id + '" style="' + btn + '">' + label + "</button>").join("") +
      '<button type="button" data-fi-mode="review"' + (wrong ? "" : " disabled") + ' style="' + btn + '">' + (wrong ? "Réviser mes erreurs (" + wrong + ")" : "Aucune erreur à revoir") + "</button></div>" +
      (progress.quizzes || wrong ? (state.confirmReset
        ? '<p lang="fr" role="alert"><b>Effacer la série, le meilleur score et la liste des erreurs ?</b></p><button type="button" id="fiPracticeResetYes" style="' + btn + '">Oui, effacer</button><button type="button" id="fiPracticeResetNo" style="' + btn + '">Annuler</button>'
        : '<button type="button" id="fiPracticeReset" style="' + btn + '">Remettre à zéro</button>') : "");
  }
  if (state.step === "done") {
    const msg = state.score === state.quiz.length ? "Parfait !" : state.score >= 3 ? "Bien joué !" : "Continuez, ça vient !";
    const left = Object.keys(progress.wrong).length;
    const review = state.mode === "review" ? '<p lang="fr" role="status">' + (left ? "Il reste <b>" + left + "</b> mot" + (left > 1 ? "s" : "") + " à revoir. Refaites une révision pour les maîtriser." : "Bravo, plus aucune erreur à revoir !") + "</p>" : "";
    return '<p role="status" lang="fr"><b>Score : ' + state.score + " / " + state.quiz.length + "</b> — " + msg + "</p>" + review + progressHtml(progress, today) +
      '<button type="button" data-fi-mode="' + esc(state.mode) + '"' + (state.mode === "review" && !left ? " disabled" : "") + ' style="' + btn + '">Recommencer</button><button type="button" id="fiPracticeMenu" style="' + btn + '">Changer de type</button>';
  }
  const q = state.quiz[state.index];
  const picked = state.picked;
  const opts = q.options.map(o => {
    const mark = picked == null ? "" : o === q.answer ? " ✓" : o === picked ? " ✗" : "";
    return '<button type="button" data-fi-option="' + esc(o) + '"' + (picked != null ? " disabled" : "") + ' style="' + btn + '">' + esc(o) + mark + "</button>";
  }).join("");
  let body = "";
  if (q.kind === "def") body = "« " + esc(q.definition) + " »";
  else if (q.kind === "en") body = '<span lang="en">' + esc(q.english) + "</span>";
  else if (q.kind === "blank") body = "« " + esc(q.sentence) + " »";
  else body = sayBtn(q.answer, "", "🔊 Écouter", "Écouter le mot") + sayBtn(q.answer, "0.55", "🐢 Lentement", "Écouter le mot lentement");
  const feedback = picked == null ? "" : '<div role="status" aria-live="polite" lang="fr"><p><b>' + (picked === q.answer ? "Correct !" : "Pas tout à fait : la réponse est « " + esc(q.answer) + " ».") + '</b> <span class="fi-muted" lang="en">(' + esc(q.english) + ")</span></p>" +
    (q.kind === "listen" ? "" : sayBtn(q.answer, "", "🔊 Écouter", "Écouter « " + q.answer + " »")) +
    '<button type="button" id="fiPracticeNext" style="' + btn + '">' + (state.index + 1 === state.quiz.length ? "Voir le score" : "Suivant") + "</button></div>";
  return '<p class="fi-muted" lang="fr">Question ' + (state.index + 1) + " / " + state.quiz.length + '</p><p lang="fr"><b>' + PROMPT[q.kind] + '</b></p><p lang="fr">' + body + "</p><div>" + opts + "</div>" + feedback;
}

// Adds the practice block (collapsed) right under the search button. Safe to call again: it never adds a second copy.
export async function mountPractice(panel, { fetchImpl = globalThis.fetch, rng = Math.random, now = () => new Date() } = {}) {
  if (!panel || panel.querySelector(".fi-practice")) return null;
  const host = document.createElement("details");
  host.className = "fi-practice";
  host.open = true;
  host.innerHTML = '<summary lang="fr" style="min-height:44px;display:flex;align-items:center;cursor:pointer"><b>Pratique</b>&nbsp;· mot du jour et quiz</summary><div class="fi-practice-body fi-muted" lang="fr">Chargement…</div>';
  const anchor = panel.querySelector("#fiLookup");
  if (anchor) anchor.after(host); else panel.append(host);
  let list;
  try { list = await load(fetchImpl); } catch { host.remove(); return null; }
  if (!host.isConnected) return null;
  const state = { step: "menu", mode: "def", quiz: [], index: 0, score: 0, picked: null };
  let progress = loadProgress();
  const today = () => dayNumber(now());
  const item = wordOfTheDay(list, now());
  const body = () => host.querySelector(".fi-practice-body");
  const drawQuiz = () => { host.querySelector(".fi-practice-quiz").innerHTML = quizHtml(state, progress, today()); };
  body().className = "fi-practice-body";
  body().innerHTML = wotdHtml(item) + '<section class="fi-result"><h3 lang="fr">Quiz</h3><div class="fi-practice-quiz"></div></section>';
  drawQuiz();
  host.addEventListener("click", event => {
    const t = event.target?.closest?.("button");
    if (!t || !host.contains(t)) return;
    if (t.dataset.fiPracticeSay) { speak(t.dataset.fiPracticeSay, Number(t.dataset.rate) || 0.85); return; }
    if (t.dataset.fiMode) {
      const mode = t.dataset.fiMode;
      const pool = mode === "review" ? list.filter(x => progress.wrong[x.w]) : [];
      const quiz = buildQuiz(list, rng, QUESTIONS, mode, pool);
      if (!quiz.length) return;
      Object.assign(state, { step: "quiz", mode, quiz, index: 0, score: 0, picked: null });
    } else if (t.dataset.fiOption != null && state.picked == null) {
      state.picked = t.dataset.fiOption;
      const q = state.quiz[state.index];
      const ok = state.picked === q.answer;
      if (ok) state.score++;
      progress = recordAnswer(progress, q.word, ok);
      saveProgress(progress);
    } else if (t.id === "fiPracticeNext") {
      if (state.index + 1 >= state.quiz.length) {
        state.step = "done";
        progress = updateProgress(progress, today(), state.score, state.quiz.length);
        saveProgress(progress);
      } else { state.index++; state.picked = null; }
    } else if (t.id === "fiPracticeMenu") { state.step = "menu"; state.confirmReset = false; }
    else if (t.id === "fiPracticeReset") state.confirmReset = true;
    else if (t.id === "fiPracticeResetNo") state.confirmReset = false;
    else if (t.id === "fiPracticeResetYes") { progress = freshProgress(); saveProgress(progress); state.confirmReset = false; }
    else return;
    drawQuiz();
    const quiz = host.querySelector(".fi-practice-quiz");
    (quiz.querySelector("#fiPracticeNext") || quiz.querySelector("button:not([disabled])"))?.focus();
  });
  return host;
}
