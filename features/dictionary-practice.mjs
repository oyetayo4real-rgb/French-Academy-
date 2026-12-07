// Word of the day and Quick practice for the Dictionary tab.
// Data: data/dictionary/practice-fr.json (about 400 frequent words with a short French definition and an English hint).
const DATA = new URL("../data/dictionary/practice-fr.json", import.meta.url);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const POS_FR = { noun: "nom", verb: "verbe", adjective: "adjectif", adverb: "adverbe" };
export const QUESTIONS = 5;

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
// Each question: a French definition and four words of the same kind; exactly one is right.
export function buildQuiz(list, rng = Math.random, count = QUESTIONS) {
  const picks = shuffle(list, rng).slice(0, count);
  return picks.map(item => {
    const same = list.filter(x => x.pos === item.pos && x.w !== item.w && x.d !== item.d);
    const wrong = shuffle(same.length >= 3 ? same : list.filter(x => x.w !== item.w), rng).slice(0, 3);
    const options = shuffle([item, ...wrong], rng).map(x => x.w);
    return { word: item.w, ipa: item.ipa, pos: item.pos, definition: item.d, english: item.en, options, answer: item.w };
  });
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

function wotdHtml(item) {
  return '<section class="fi-result fi-wotd" lang="fr"><h3>Mot du jour</h3>' +
    '<p><b style="font-size:1.25em">' + esc(item.w) + "</b> <span class=\"fi-muted\">" + esc(POS_FR[item.pos] || item.pos) + (item.ipa ? " · " + esc(item.ipa) : "") + "</span></p>" +
    "<p>" + esc(item.d) + '</p><p class="fi-muted" lang="en">In English: ' + esc(item.en) + "</p>" +
    '<button type="button" class="fi-say" data-fi-practice-say="' + esc(item.w) + '" aria-label="Écouter « ' + esc(item.w) + ' »" style="' + btn + '">🔊 Écouter</button>' +
    '<button type="button" class="fi-say" data-fi-practice-say="' + esc(item.w) + '" data-rate="0.55" aria-label="Écouter « ' + esc(item.w) + ' » lentement" style="' + btn + '">🐢 Lentement</button></section>';
}

export function quizHtml(state) {
  if (state.step === "intro") {
    return '<button type="button" id="fiPracticeStart" style="' + btn + '">Commencer (' + QUESTIONS + " questions)</button>";
  }
  if (state.step === "done") {
    const msg = state.score === state.quiz.length ? "Parfait !" : state.score >= 3 ? "Bien joué !" : "Continuez, ça vient !";
    return '<p role="status" lang="fr"><b>Score : ' + state.score + " / " + state.quiz.length + "</b> — " + msg + '</p><button type="button" id="fiPracticeStart" style="' + btn + '">Recommencer</button>';
  }
  const q = state.quiz[state.index];
  const picked = state.picked;
  const opts = q.options.map(o => {
    const mark = picked == null ? "" : o === q.answer ? " ✓" : o === picked ? " ✗" : "";
    return '<button type="button" data-fi-option="' + esc(o) + '"' + (picked != null ? " disabled" : "") + ' style="' + btn + '">' + esc(o) + mark + "</button>";
  }).join("");
  const feedback = picked == null ? "" : '<div role="status" aria-live="polite" lang="fr"><p><b>' + (picked === q.answer ? "Correct !" : "Pas tout à fait : la réponse est « " + esc(q.answer) + " ».") + '</b> <span class="fi-muted" lang="en">(' + esc(q.english) + ')</span></p>' +
    '<button type="button" data-fi-practice-say="' + esc(q.answer) + '" aria-label="Écouter « ' + esc(q.answer) + ' »" style="' + btn + '">🔊 Écouter</button>' +
    '<button type="button" id="fiPracticeNext" style="' + btn + '">' + (state.index + 1 === state.quiz.length ? "Voir le score" : "Suivant") + "</button></div>";
  return '<p class="fi-muted" lang="fr">Question ' + (state.index + 1) + " / " + state.quiz.length + '</p><p lang="fr"><b>Quel mot correspond à cette définition ?</b></p><p lang="fr">« ' + esc(q.definition) + " »</p><div>" + opts + "</div>" + feedback;
}

// Adds the practice section at the end of the Dictionary panel. Safe to call again: it never adds a second copy.
export async function mountPractice(panel, { fetchImpl = globalThis.fetch, rng = Math.random, now = new Date() } = {}) {
  if (!panel || panel.querySelector(".fi-practice")) return null;
  const host = document.createElement("section");
  host.className = "fi-practice";
  host.innerHTML = '<h3 lang="fr">Pratique</h3><div class="fi-practice-body fi-muted" lang="fr">Chargement…</div>';
  panel.append(host);
  let list;
  try { list = await load(fetchImpl); } catch { host.remove(); return null; }
  if (!host.isConnected) return null;
  const state = { step: "intro", quiz: [], index: 0, score: 0, picked: null };
  const item = wordOfTheDay(list, now);
  const draw = () => {
    host.innerHTML = '<h3 lang="fr">Pratique</h3>' + wotdHtml(item) + '<section class="fi-result"><h3 lang="fr">Quiz rapide</h3><div class="fi-practice-quiz">' + quizHtml(state) + "</div></section>";
  };
  host.addEventListener("click", event => {
    const t = event.target?.closest?.("button");
    if (!t || !host.contains(t)) return;
    if (t.dataset.fiPracticeSay) { speak(t.dataset.fiPracticeSay, Number(t.dataset.rate) || 0.85); return; }
    if (t.id === "fiPracticeStart") { Object.assign(state, { step: "quiz", quiz: buildQuiz(list, rng), index: 0, score: 0, picked: null }); }
    else if (t.dataset.fiOption != null && state.picked == null) { state.picked = t.dataset.fiOption; if (state.picked === state.quiz[state.index].answer) state.score++; }
    else if (t.id === "fiPracticeNext") { if (state.index + 1 >= state.quiz.length) state.step = "done"; else { state.index++; state.picked = null; } }
    else return;
    host.querySelector(".fi-practice-quiz").innerHTML = quizHtml(state);
    host.querySelector(".fi-practice-quiz button:not([disabled])")?.focus();
  });
  draw();
  return host;
}
