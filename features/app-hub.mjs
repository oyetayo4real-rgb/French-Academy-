// "All features": one page that lists everything the app can do, with a button for each.
// It adds a card to the home screen and opens a full-screen list. Every tile calls an existing button or card of the app.
const SECTIONS = [
  { t: "Apprendre", items: [
    { i: "📚", n: "Levels A1 → C2", d: "Lessons and tests from beginner to advanced. Pass a test to unlock the next one.", act: { scroll: ".lv" } },
    { i: "🃏", n: "Flashcards", d: "Review the words that are due today.", act: { click: "hf" } },
    { i: "❌", n: "Mistakes", d: "Replay the questions you got wrong.", act: { click: "hm" } },
    { i: "🔤", n: "Verb trainer", d: "Practise verb forms.", act: { click: "hv" } },
    { i: "📘", n: "Grammar", d: "A short guide to French grammar.", act: { click: "hg" } },
    { i: "🎮", n: "Games", d: "Word Match, Speed Quiz, Scramble, Hangman and Sentence Builder. Earn points and climb your class leaderboard.", act: { click: "hgames" } },
    { i: "🎬", n: "Library", d: "French videos and podcasts that play inside the app, with speed control and resume.", act: { click: "hlib" } },
    { i: "🗣️", n: "Speaking", d: "Say-it-back, sound drills, minimal pairs, liaison and tongue twisters, with voice scoring.", act: { click: "hspeak" } }
  ] },
  { t: "Parler et écouter", items: [
    { i: "🗣️", n: "Speaking lab", d: "Listen, repeat and practise speaking.", act: { click: "hs" } },
    { i: "🎙️", n: "Live tutor (talk out loud)", d: "Speak with Académie, the robot tutor. It listens, answers out loud and corrects you.", act: { live: true } },
    { i: "🤖", n: "AI French tutor", d: "Chat with the tutor, ask questions and get corrections.", act: { click: "htutor" } },
    { i: "🔊", n: "Sound check", d: "Test and choose the French voice on your phone.", act: { scrollText: ["Sound check"] } }
  ] },
  { t: "Dictionnaire et outils", items: [
    { i: "📖", n: "Dictionary (French first)", d: "About 35,000 words with French definitions, pronunciation and a listen button.", act: { fi: "dict" } },
    { i: "🎯", n: "Practice and word of the day", d: "Word of the day, four quiz types, a daily streak and a review of the words you missed.", act: { fi: "dict", practice: true } },
    { i: "💬", n: "Ask and explain", d: "Grammar and language questions. No API key needed.", act: { fi: "ask" } },
    { i: "🔤", n: "Conjugate", d: "Verb forms in several tenses.", act: { fi: "verbs" } },
    { i: "✍️", n: "Writing check", d: "Catch common mistakes in your French.", act: { fi: "correct" } },
    { i: "📘", n: "Grammar guide", d: "Searchable grammar rules.", act: { fi: "grammar" } },
    { i: "🌐", n: "AI translation", d: "Translate French and English text with Académie.", act: { click: "hdict" } }
  ] },
  { t: "Classes et sessions en direct", items: [
    { i: "👥", n: "My classes", d: "Join a class with its code. Each class has a video room 📹, an audio room 🎧 and recordings 🎞.", act: { scrollText: ["My classes", "Save your progress"] } },
    { i: "📅", n: "Live sessions", d: "Sessions your lecturer schedules appear on the home page once you have joined a class.", act: { scrollText: ["Live sessions", "Upcoming", "My classes", "Save your progress"] } },
    { i: "📌", n: "Assignments", d: "Work set by your lecturer, with due dates.", act: { scrollText: ["Assignments", "My classes", "Save your progress"] } },
    { i: "📊", n: "Lecturer dashboard", d: "For lecturers: classes, students and assignments.", act: { click: "tdash" }, only: "tdash" }
  ] },
  { t: "Compte et application", items: [
    { i: "👤", n: "Account and sign in", d: "Save your progress on every device.", act: { click: "tacc" } },
    { i: "📲", n: "Install on your home screen", d: "Open the app like any other app on your phone.", act: { click: "tinst" , scrollText: ["Install on your home screen"] }, only: "install" }
  ] }
];

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const byId = id => document.getElementById(id);
const wait = ms => new Promise(r => setTimeout(r, ms));
function findCard(texts) {
  const cards = [...document.querySelectorAll("#app .card")];
  for (const t of texts) { const c = cards.find(x => x.textContent.includes(t)); if (c) return c; }
  return null;
}
function flash(el) {
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  const old = el.style.outline;
  el.style.outline = "3px solid var(--ac, #1d4ed8)";
  setTimeout(() => { el.style.outline = old; }, 2200);
}
function available(item) {
  const a = item.act;
  if (item.only === "tdash") return !!byId("tdash");
  if (item.only === "install") return !!byId("tinst") || !!findCard(a.scrollText);
  if (a.live) return typeof window.FAOpenLiveTutor === "function";
  if (a.click && !a.scrollText) return !!byId(a.click);
  if (a.fi) return !!byId("hfrenchint");
  if (a.scroll) return !!document.querySelector("#app " + a.scroll);
  if (a.scrollText) return !!findCard(a.scrollText);
  return false;
}
async function run(item) {
  const a = item.act;
  if (a.live && typeof window.FAOpenLiveTutor === "function") { window.FAOpenLiveTutor(); return true; }
  if (a.click && byId(a.click)) { byId(a.click).click(); return true; }
  if (a.fi) {
    byId("hfrenchint")?.click();
    for (let i = 0; i < 40; i++) { const tab = document.querySelector('[data-fitab="' + a.fi + '"]'); if (tab) { tab.click(); break; } await wait(100); }
    if (a.practice) {
      for (let i = 0; i < 60; i++) { const s = document.querySelector(".fi-practice summary"); if (s) { const d = s.parentElement; if (!d.open) s.click(); d.scrollIntoView({ block: "start" }); break; } await wait(100); }
    }
    return true;
  }
  if (a.scroll) { const el = document.querySelector("#app " + a.scroll); if (el) { flash(el); return true; } }
  if (a.scrollText) { const el = findCard(a.scrollText); if (el) { flash(el); return true; } }
  return false;
}

let opener = null;
function close(overlay) {
  overlay.remove();
  document.removeEventListener("keydown", overlay._esc, true);
  document.documentElement.style.overflow = overlay._overflow || "";
  (opener && opener.isConnected ? opener : byId("hhub"))?.focus?.();
}

export function openHub() {
  if (byId("faHub")) return;
  const overlay = document.createElement("div");
  overlay.id = "faHub";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-labelledby", "faHubTitle");
  overlay.style.cssText = "position:fixed;inset:0;z-index:9999;overflow:auto;background:var(--bg,#f7f5f0);color:var(--tx,#1d2433);padding:max(16px,env(safe-area-inset-top)) 16px max(24px,env(safe-area-inset-bottom));box-sizing:border-box";
  const tile = (item, idx, s) => {
    const ok = available(item);
    return '<button type="button" data-hub="' + s + "-" + idx + '"' + (ok ? "" : " disabled") + ' style="display:block;width:100%;text-align:left;margin:8px 0;padding:12px 14px;min-height:56px;border-radius:12px;border:1px solid var(--bd,#e5e1d8);background:var(--card,#fff);color:inherit;opacity:' + (ok ? 1 : 0.55) + '">' +
      '<span style="font-size:1.25em">' + item.i + '</span> <b>' + esc(item.n) + '</b><br><span style="color:var(--mu,#6b7280);font-size:.92em">' + esc(item.d) + (ok ? "" : " (not available right now)") + "</span></button>";
  };
  overlay.innerHTML = '<div style="max-width:720px;margin:0 auto"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><h1 id="faHubTitle" style="margin:0;font-size:1.4em">🧭 All features</h1>' +
    '<button type="button" id="faHubClose" aria-label="Close" style="min-height:44px;min-width:44px;border-radius:12px">✕</button></div>' +
    '<p style="color:var(--mu,#6b7280);margin:6px 0 14px">Everything the app can do, in one place. Tap a feature to open it.</p>' +
    SECTIONS.map((sec, s) => '<h2 style="font-size:1.1em;margin:18px 0 4px">' + esc(sec.t) + "</h2>" + sec.items.map((it, i) => tile(it, i, s)).join("")).join("") + "</div>";
  overlay._overflow = document.documentElement.style.overflow;
  document.documentElement.style.overflow = "hidden";
  overlay._esc = e => { if (e.key === "Escape") { e.stopPropagation(); close(overlay); } };
  document.addEventListener("keydown", overlay._esc, true);
  overlay.addEventListener("click", async e => {
    if (e.target.closest("#faHubClose")) { close(overlay); return; }
    const b = e.target.closest("button[data-hub]");
    if (!b || b.disabled) return;
    const [s, i] = b.dataset.hub.split("-").map(Number);
    const item = SECTIONS[s].items[i];
    close(overlay);
    await wait(60);
    await run(item);
  });
  document.body.append(overlay);
  opener = document.activeElement;
  byId("faHubClose").focus();
}

// Adds the "All features" card to the home screen, and again after every redraw of it.
function ensureCard() {
  const app = byId("app");
  if (!app || byId("hhub")) return;
  const anchor = byId("hf")?.closest(".card");
  if (!anchor || !app.querySelector(".lv")) return; // only on the home screen
  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = '<button type="button" id="hhub" style="width:100%;min-height:48px">🧭 All features</button><p class="mu" style="margin:8px 0 0">Levels, flashcards, speaking lab, Académie tutor, dictionary, practice, classes and live sessions — all in one list.</p>';
  anchor.before(card);
}
export function startHub() {
  if (globalThis.__faHubStarted) return;
  globalThis.__faHubStarted = true;
  window.FAOpenHub = openHub;
  document.addEventListener("click", e => { if (e.target.closest?.("#hhub")) { opener = e.target.closest("#hhub"); openHub(); } });
  const app = byId("app");
  if (!app) return;
  let queued = false;
  const schedule = () => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; ensureCard(); }); };
  new MutationObserver(schedule).observe(app, { childList: true, subtree: false });
  ensureCard();
}
startHub();
