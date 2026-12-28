// UI shell: Classic (navy) / White theme, floating glass tab bar, compartment Home, More sheet.
// It sits on top of the existing screens and only clicks their existing buttons, so no screen logic is duplicated.
import { ROBOT } from "./tutor-live.mjs";
import { wordOfTheDay } from "./dictionary-practice.mjs";
const $app = () => document.getElementById("app");
const byId = id => document.getElementById(id);
const KEY = "fa_theme";
let want = "home";
const SECS = { learn: ["Learn", "Levels A1 to C2, flashcards and practice"], classes: ["Classes", "Join a class, see assignments and live sessions"], tools: ["Sound check and install", "Test the French voice and add the app to your home screen"] };           // which part of Home is showing: "home" (compartments) or "learn" (the levels)
let sheet = null;

function savedTheme() { try { return localStorage.getItem(KEY) === "white" ? "white" : "classic"; } catch { return "classic"; } }
function applyTheme(t) {
  document.documentElement.dataset.theme = t === "white" ? "light" : "dark";
  document.documentElement.dataset.faTheme = t;
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.setAttribute("content", t === "white" ? "#eef2fb" : "#10141c");
}
function setTheme(t) { try { localStorage.setItem(KEY, t); } catch {} applyTheme(t); renderSheet(); }

const CSS = `
:root{--glass:rgba(255,255,255,.06);--glass-bd:rgba(255,255,255,.13);--glow1:rgba(60,110,255,.30);--glow2:rgba(124,92,255,.18);--bar:rgba(20,26,42,.72)}
:root[data-fa-theme="white"]{--bg:#eef2fb;--tx:#14203b;--mu:#5b6785;--ac:#2457e6;--bd:rgba(20,32,59,.12);--card:#fff;--glass:rgba(255,255,255,.74);--glass-bd:rgba(255,255,255,.9);--glow1:rgba(80,130,255,.22);--glow2:rgba(160,120,255,.14);--bar:rgba(255,255,255,.82)}
body{background:radial-gradient(520px 380px at 92% -4%,var(--glow1),transparent 70%),radial-gradient(460px 360px at -12% 24%,var(--glow2),transparent 70%),var(--bg);background-repeat:no-repeat;background-attachment:fixed;min-height:100vh}
html{background:var(--bg)}
.card{background:var(--glass);border-color:var(--glass-bd);-webkit-backdrop-filter:blur(14px) saturate(1.25);backdrop-filter:blur(14px) saturate(1.25)}
body.fa-has-bar{padding-bottom:112px}
#lexique-credits{display:none}
#lexique-credits.fa-open{display:block;margin:12px 0!important;width:auto!important;max-width:none!important}
#app[data-sec="home"]>*:not(#faHomeNew){display:none!important}
#faHomeNew{display:grid;gap:10px;margin-top:6px}
#faHomeNew .fh-top{display:flex;align-items:center;justify-content:space-between;gap:10px}
#faHomeNew .fh-hi{font:700 22px Georgia,serif;margin:0}
#faHomeNew .fh-acc{width:44px;height:44px;border-radius:22px;padding:0;background:var(--glass);color:var(--tx);border:1px solid var(--glass-bd);font-size:18px}
#faHomeNew .fh-search{display:flex;align-items:center;gap:10px;width:100%;min-height:48px;text-align:left;background:var(--glass);color:var(--mu);border:1px solid var(--glass-bd);border-radius:16px;padding:0 16px}
#faHomeNew .fh-hero{border-radius:20px;padding:14px 16px;border:1px solid var(--glass-bd);background:linear-gradient(135deg,rgba(36,87,230,.55),rgba(80,60,200,.35)),var(--glass);color:#fff;position:relative;overflow:hidden}
#faHomeNew .fh-hero b{font-size:18px}
#faHomeNew .fh-hero .fh-bar{height:8px;border-radius:6px;background:rgba(255,255,255,.22);margin:8px 0 10px;overflow:hidden}
#faHomeNew .fh-hero .fh-bar i{display:block;height:100%;background:#fff;border-radius:6px}
#faHomeNew .fh-hero button{background:#fff;color:#1b3fae;min-height:44px;font-weight:600}
#faHomeNew .fh-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}#faHomeNew .fh-chips{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}#faHomeNew .fh-chips button{box-shadow:none;min-height:48px;padding:6px;font-size:13px;background:var(--glass);color:var(--tx);border:1px solid var(--glass-bd);border-radius:14px}
#faHomeNew .fh-tile{min-height:70px;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:4px;text-align:left;background:var(--glass);color:var(--tx);border:1px solid var(--glass-bd);border-radius:18px;padding:14px;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
#faHomeNew .fh-tile .e{font-size:26px}
#faHomeNew .fh-tile small{color:var(--mu)}
#faHomeNew .fh-live{display:flex;align-items:center;gap:12px;width:100%;min-height:64px;text-align:left;border-radius:18px;padding:12px 14px;color:var(--tx);background:var(--glass);border:1px solid rgba(60,110,255,.55);box-shadow:0 0 22px rgba(60,110,255,.28)}
.fa-row{display:flex;align-items:center;gap:12px;width:100%;min-height:52px;text-align:left;background:var(--glass);color:var(--tx);border:1px solid var(--glass-bd);border-radius:14px;padding:0 14px;margin:0}
.fa-row .c{margin-left:auto;width:26px;height:26px;border-radius:13px;display:grid;place-items:center;background:var(--glass);border:1px solid var(--glass-bd);color:var(--mu);font-size:13px}
#faBar{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(12px + env(safe-area-inset-bottom,0px));width:min(520px,calc(100% - 24px));height:64px;z-index:9000;display:none;align-items:center;justify-content:space-around;border-radius:32px;background:var(--bar);border:1px solid var(--glass-bd);-webkit-backdrop-filter:blur(18px) saturate(1.3);backdrop-filter:blur(18px) saturate(1.3);box-shadow:0 10px 30px rgba(0,0,0,.35)}
body.fa-has-bar #faBar{display:flex}
#faBar button{box-shadow:none;background:transparent;color:var(--mu);border:0;border-radius:20px;min-width:52px;min-height:48px;padding:4px 6px;display:flex;flex-direction:column;align-items:center;gap:1px;font-size:11px}
#faBar button .e{font-size:20px;line-height:1}
#faBar button[aria-current="page"]{color:var(--ac)}
#faBar button.fa-orb{width:64px;height:64px;min-width:64px;margin-top:-26px;border-radius:32px;color:#fff;border:2px solid rgba(255,255,255,.45);background:radial-gradient(circle at 35% 28%,#c3d6ff,#2457e6 66%);box-shadow:0 0 28px rgba(60,110,255,.9),inset 0 1px 3px rgba(255,255,255,.7)}
#faBar button.fa-orb .e{font-size:26px}
#faHomeNew .fh-hero{padding-right:116px;min-height:150px}
#faHomeNew .fh-robot{position:absolute;right:-6px;bottom:-14px;width:124px;pointer-events:none;filter:drop-shadow(0 6px 14px rgba(0,0,0,.4))}
#faHomeNew .fh-robot svg{width:100%;height:auto;display:block}
#faHomeNew .fh-live .fh-mini{width:44px;height:44px;flex:none}
#faHomeNew .fh-live .fh-mini svg{width:100%;height:auto}
.fh-box{border-radius:18px;padding:14px;border:1px solid var(--glass-bd);background:var(--glass);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
.fh-box h3{margin:0 0 6px;font-size:13px;letter-spacing:.06em;text-transform:uppercase;color:var(--mu)}
.fh-wotd .w{font:700 24px Georgia,serif}
.fh-wotd .m{color:var(--mu);font-size:13px}
.fh-wotd .sp{min-height:44px;margin-top:8px;background:var(--glass);color:var(--ac);border:1px solid var(--glass-bd);border-radius:12px}
.fh-week{display:flex;align-items:flex-end;justify-content:space-between;gap:8px;height:84px;margin-top:8px}
.fh-week .d{flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;justify-content:flex-end;height:100%}
.fh-week .d i{display:block;width:100%;max-width:30px;border-radius:8px;background:var(--glass-bd);height:14%}
.fh-week .d.on i{height:78%;background:linear-gradient(180deg,#8db3ff,#2457e6);box-shadow:0 0 12px rgba(60,110,255,.55)}
.fh-week .d span{font-size:11px;color:var(--mu)}
.fh-week .d.today span{color:var(--ac);font-weight:700}
#app[data-sec="learn"]>*:not([data-grp="progress"]):not([data-grp="study"]):not([data-grp="speak"]):not([data-grp="levels"]):not(#faSecHead){display:none!important}
#app[data-sec="classes"]>*:not([data-grp="classes"]):not(#faSecHead){display:none!important}
#app[data-sec="tools"]>*:not([data-grp="tools"]):not(#faSecHead){display:none!important}
#faSecHead{margin:6px 0 2px}#faSecHead h2{font:700 24px Georgia,serif;margin:0}#faSecHead p{margin:2px 0 0}
#app[data-sec="learn"] .lv.card{padding:14px 16px}
.lv.card{position:relative;padding-right:52px;border-radius:18px}
.lv.card::after{content:"›";position:absolute;right:14px;top:50%;transform:translateY(-50%);width:28px;height:28px;border-radius:14px;display:grid;place-items:center;background:var(--glass);border:1px solid var(--glass-bd);color:var(--mu);font-size:16px}
.lv .b{border-radius:14px;background:linear-gradient(145deg,#6b9bff,#2457e6);box-shadow:0 0 16px rgba(60,110,255,.45),inset 0 1px 2px rgba(255,255,255,.5)}
.lv.lock .b{background:var(--glass);box-shadow:none;color:var(--mu);border:1px solid var(--glass-bd)}.lv.done .b{background:linear-gradient(145deg,#4ade80,#15803d);box-shadow:0 0 14px rgba(74,222,128,.4)}
.bar{background:var(--glass-bd);height:10px}.bar i{background:linear-gradient(90deg,#8db3ff,#2457e6);box-shadow:0 0 10px rgba(60,110,255,.6)}
button:not(.g):not(.fi-tab):not(.fa-row):not(.fh-tile):not(.fh-search):not(.fh-live):not(.fh-acc):not([role="tab"]):not(.opt){background:linear-gradient(180deg,#5b8dff,#2457e6);box-shadow:0 4px 16px rgba(36,87,230,.38),inset 0 1px 1px rgba(255,255,255,.35);border-radius:14px;min-height:44px}
button.g{background:var(--glass);border-color:var(--glass-bd);border-radius:14px;min-height:44px;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
.inp,.fi-input,#app textarea,#app select,#app input:not([type=checkbox]):not([type=radio]):not([type=file]){background:var(--glass);color:var(--tx);border:1px solid var(--glass-bd);border-radius:14px}
.tabs{background:var(--glass);border:1px solid var(--glass-bd);border-radius:16px;padding:4px;gap:4px}.tabs button{border-radius:12px;border:0}.tabs button.g{background:transparent;box-shadow:none}
.opt{background:var(--glass);color:var(--tx);border:1px solid var(--glass-bd);border-radius:14px;min-height:48px;padding:12px 14px;box-shadow:none;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
.opt.ok{border-color:var(--ac);background:linear-gradient(135deg,rgba(75,131,255,.28),rgba(36,87,230,.14));box-shadow:0 0 0 1px var(--ac) inset}
.opt.no{border-color:var(--bad);background:rgba(185,28,28,.14)}
#app .card .fr{font-family:Georgia,serif}
#app .card[style*="text-align:center"]{border-radius:24px;padding:22px 16px;box-shadow:0 14px 40px rgba(0,0,0,.28)}
.cert{border:2px solid var(--glass-bd);outline:2px solid var(--ac);outline-offset:-10px;border-radius:24px;padding:34px 22px;background:var(--glass);box-shadow:0 0 36px rgba(60,110,255,.25)}
.cert h1{font-size:28px;margin:10px 0}
.asg{background:var(--glass);border:1px solid var(--glass-bd);border-radius:16px}
#app{padding-bottom:120px}
body:has(.fa-tutor) #faBar{display:none!important}
#app .fa-tutor{position:fixed;inset:0;z-index:8500;display:flex;flex-direction:column;background:linear-gradient(180deg,#000 0%,#000 42%,#06102e 74%,#14297a 100%);color:#e8eaed;--tx:#e8eaed;--mu:#9aa0a6;--bad:#f28b82;overflow:hidden}
#app .fa-tutor .fa-ib{width:44px;height:44px;min-height:44px!important;padding:0!important;border-radius:22px!important;background:transparent!important;border:0!important;box-shadow:none!important;color:#e8eaed!important;display:flex;align-items:center;justify-content:center;flex:none}
#app .fa-tutor .fa-ib.on{color:#8ab4ff!important;background:rgba(138,180,255,.18)!important}
.fa-th{display:flex;align-items:center;gap:6px;padding:10px 12px 4px;flex:none}
.fa-tt{flex:1;text-align:center;font-size:20px;font-weight:500;letter-spacing:.01em}
.fa-lvb{font-size:12px;font-weight:600;background:rgba(138,180,255,.2);color:#aecbff;border-radius:999px;padding:2px 9px;vertical-align:middle;margin-left:4px}
.fa-empty{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:0 24px;text-align:center}
.fa-logo{border-radius:22px;box-shadow:0 0 40px rgba(60,110,255,.45)}
.fa-empty h2{margin:0;font-size:34px;line-height:1.2;font-weight:400;max-width:300px;color:#e8eaed;font-family:system-ui,sans-serif}
.fa-lv{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;max-width:340px}
#app .fa-tutor .fa-lvchip{min-height:40px!important;min-width:52px;padding:0 16px!important;border-radius:999px!important;background:#1e1f22!important;color:#e8eaed!important;border:1px solid #2e3035!important;box-shadow:none!important;font-size:15px}
#app .fa-tutor .fa-lvchip.on{background:#26398f!important;border-color:#4a68e0!important;color:#fff!important}
.fa-msgs{flex:1;min-height:0;overflow-y:auto;padding:6px 16px 12px}
#app .fa-tutor .card{background:#1a1b1e;border:0;box-shadow:none;color:#e8eaed;backdrop-filter:none;-webkit-backdrop-filter:none}
#app .fa-tutor .fa-msg-user{background:linear-gradient(135deg,#2d4bc4,#1f3597);margin-left:auto}
.fa-note{margin:0 16px 8px;padding:10px 14px;border-radius:16px;background:#1a1b1e;font-size:14px}
#app .fa-tutor .fa-retry{margin:0 16px 8px;border-radius:999px!important;background:#1e1f22!important;color:#8ab4ff!important}
.fa-comp{display:flex;align-items:flex-end;gap:4px;margin:6px 12px calc(14px + env(safe-area-inset-bottom,0px));padding:8px;border-radius:32px;background:#1c1c1e;flex:none}
#app .fa-tutor .fa-comp textarea{flex:1;min-width:0;align-self:center;background:transparent!important;border:0!important;box-shadow:none!important;color:#e8eaed;font-size:17px;resize:none;max-height:120px;padding:10px 6px;outline:0;min-height:44px;border-radius:0}
#app .fa-tutor .fa-send{width:48px;height:48px;min-height:48px!important;padding:0!important;border-radius:24px!important;flex:none;background:#26398f!important;border:0!important;color:#fff!important;display:flex;align-items:center;justify-content:center;box-shadow:none!important}
#app .fa-tutor .fa-send:disabled{opacity:.5}
.fa-tsheet{display:none;position:absolute;inset:0;background:rgba(0,0,0,.55);z-index:5}
.fa-tsheet.open{display:block}
.fa-tsh-in{position:absolute;top:0;bottom:0;right:0;width:min(430px,100%);overflow-y:auto;background:#0d0f1c;padding:10px 14px 40px;display:flex;flex-direction:column;gap:12px;box-shadow:-12px 0 40px rgba(0,0,0,.6)}
.fa-tsh-top{display:flex;align-items:center;justify-content:space-between;font-size:18px}

#app .fi-practice{background:var(--glass);border:1px solid var(--glass-bd);border-radius:22px;padding:6px 14px 14px;margin:14px 0;box-shadow:0 12px 34px rgba(0,0,0,.22)}
#app .fi-practice>summary{list-style:none;font-size:15px}#app .fi-practice>summary::-webkit-details-marker{display:none}
#app .fi-practice>summary::after{content:"▾";margin-left:auto;color:var(--mu)}#app .fi-practice:not([open])>summary::after{content:"▸"}
#app .fi-wotd{background:linear-gradient(135deg,#1e3a8a,#3730a3 60%,#6d28d9);color:#fff;border-radius:18px;padding:16px;margin:6px 0 12px}
#app .fi-wotd h3{font-size:12px;letter-spacing:.08em;text-transform:uppercase;opacity:.8;margin:0 0 6px}
#app .fi-wotd b{font-family:Georgia,serif;font-size:1.6em!important}#app .fi-wotd .fi-muted{color:rgba(255,255,255,.8)}
#app .fi-practice button[style]{border:1px solid var(--glass-bd)!important;background:var(--glass)!important;color:var(--tx)!important;border-radius:14px!important;box-shadow:none!important;min-height:46px!important}
#app .fi-wotd button[style]{background:rgba(255,255,255,.16)!important;color:#fff!important;border-color:rgba(255,255,255,.35)!important}
#app .fi-practice-quiz [data-fi-option]{display:block;width:100%!important;margin:8px 0!important;font-size:16px!important}
#app .fi-practice-quiz [data-fi-mode]{display:block;width:100%!important;margin:8px 0!important}
#app .fi-practice-quiz #fiPracticeNext{background:linear-gradient(180deg,#5b8dff,#2457e6)!important;color:#fff!important;border:0!important;width:100%!important}
#app .fi-practice-quiz p[lang=fr]:nth-of-type(3){font-size:19px;line-height:1.5;background:var(--glass);border:1px solid var(--glass-bd);border-radius:16px;padding:14px}
#app .fi-practice .fi-result:not(.fi-wotd){background:transparent;border:0;padding:0;margin:0}
#app .fi-practice .fi-result:not(.fi-wotd) h3{margin:4px 0 8px}
#app #fiAnswer h3{font-family:Georgia,serif;font-size:26px;margin:4px 0 8px}#app #fiAnswer ol{padding-left:22px}#app #fiAnswer ol li{margin:0 0 10px;line-height:1.55}#app #fiAnswer .fi-muted{font-size:13px}

#stg{border-radius:20px!important;border:1px solid var(--glass-bd);box-shadow:0 10px 30px rgba(0,0,0,.25)}
.fa-msg{border-radius:20px;max-width:92%}
.fa-msg-user{margin-left:auto!important;background:linear-gradient(135deg,rgba(75,131,255,.45),rgba(36,87,230,.3));border-color:rgba(120,160,255,.45)}
.fa-msg-ai{margin-right:auto!important}
.fa-msg b{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--mu)}
#app textarea.inp,#app .fi-input,#app select.inp,#app input.inp{display:block;width:100%;margin:6px 0 10px;padding:12px}
#app .card>label{display:block;margin-top:6px}
#app>.top2 #tacc,#app>.top2 #tinst{display:none}#app>.top2:not(:has(button:not(#tacc):not(#tinst))){display:none}
#app .fi-hero{padding:12px 16px;border-radius:18px;margin:8px 0}#app .fi-hero h1{font-size:20px;margin:2px 0}#app .fi-hero p,#app .fi-wrap>.fi-note,#app .fi-wrap>.fi-source,#app .fa-src{display:none}
#app .fi-grid{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 8px;margin:8px 0;scrollbar-width:none}#app .fi-grid::-webkit-scrollbar{display:none}
#app .fi-tab{flex:0 0 auto;width:auto;min-width:104px;min-height:56px;padding:8px 12px;border-radius:16px;background:var(--glass);border:1px solid var(--glass-bd);text-align:left}
#app .fi-tab .fi-muted{display:none}#app .fi-tab.active{border:2px solid var(--ac);box-shadow:0 0 14px rgba(60,110,255,.4)}
#app .fi-panel,#app .fi-result{border-radius:18px;border-color:var(--glass-bd)}
#faSheet{position:fixed;inset:0;z-index:8900;background:var(--bg);overflow:auto;padding:max(16px,env(safe-area-inset-top)) 16px 120px}
#faSheet .fs-in{max-width:520px;margin:0 auto;display:grid;gap:10px}
#faSheet h1{margin:4px 0}
#faSheet .fs-seg{display:flex;gap:8px}
#faSheet .fs-seg button{flex:1;min-height:48px;background:var(--glass);color:var(--tx);border:1px solid var(--glass-bd);border-radius:14px}
#faSheet .fs-seg button[aria-pressed="true"]{border-color:var(--ac);box-shadow:0 0 0 2px var(--ac) inset}
`;

function mkBtn(cls, html, onclick, attrs) {
  const b = document.createElement("button"); b.type = "button"; if (cls) b.className = cls; b.innerHTML = html;
  if (onclick) b.addEventListener("click", onclick);
  if (attrs) for (const k in attrs) b.setAttribute(k, attrs[k]);
  return b;
}
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
function clickId(id) { const n = byId(id); if (n) { n.click(); return true; } return false; }
function onHome(cb) {
  if (byId("hfrenchint")) return cb();
  if (!clickId("faHome")) return;               // other screens have a back-to-Home button
  let tries = 0; const t = setInterval(() => { if (byId("hfrenchint") || ++tries > 40) { clearInterval(t); if (byId("hfrenchint")) cb(); } }, 50);
}
// The main dictionary is the built-in French-first dictionary (French Intelligence, Dictionary tab).
function openDictionary() {
  if (!clickId("hfrenchint")) return;
  let tries = 0; const t = setInterval(() => { const tab = document.querySelector('[data-fitab="dict"]'); if (tab) { clearInterval(t); tab.click(); } else if (++tries > 40) clearInterval(t); }, 100);
}
function openFeature(name) { const f = window[name]; if (typeof f === "function") f(); }

function whichScreen() {
  const a = $app(); if (!a) return "";
  if (byId("hfrenchint")) return want;
  if (byId("faHome")) { const h = (a.querySelector("h1")?.textContent || "").toLowerCase(); return /translation/.test(h) ? "tutor" : "tutor"; }
  return "";
}

let wordList = null;
function wotdBox() {
  const box = document.createElement("div"); box.className = "fh-box fh-wotd"; box.id = "faWotd";
  box.innerHTML = "<h3>Mot du jour</h3><div class=\"m\">Loading…</div>";
  const fill = list => {
    const it = wordOfTheDay(list); if (!it) { box.remove(); return; }
    box.innerHTML = "<h3>Mot du jour</h3>";
    const w = document.createElement("div"); w.className = "w"; w.lang = "fr"; w.textContent = it.w; box.appendChild(w);
    const m = document.createElement("div"); m.className = "m"; m.textContent = [it.ipa, it.pos, it.en].filter(Boolean).join(" · "); box.appendChild(m);
    const d = document.createElement("p"); d.style.margin = "8px 0 0"; d.lang = "fr"; d.textContent = it.d || ""; box.appendChild(d);
    box.appendChild(mkBtn("sp", "🔊 Listen", () => { try { const u = new SpeechSynthesisUtterance(it.w); u.lang = "fr-FR"; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch {} }, { "aria-label": "Listen to " + it.w }));
  };
  if (wordList) fill(wordList);
  else fetch("/data/dictionary/practice-fr.json").then(r => r.ok ? r.json() : []).then(l => { wordList = Array.isArray(l) ? l : []; if (box.isConnected) fill(wordList); }).catch(() => box.remove());
  return box;
}
function studyDays() {
  // The streak is a run of consecutive days ending on streak.last, so those days are study days.
  const set = new Set(); let st = null;
  try { st = (typeof S !== "undefined" && S && S.streak) ? S.streak : null; } catch {}
  if (st && st.last && st.n > 0) { const end = new Date(st.last + "T00:00:00Z").getTime(); for (let i = 0; i < st.n; i++) set.add(new Date(end - i * 864e5).toISOString().slice(0, 10)); }
  return set;
}
function weekBox() {
  const box = document.createElement("div"); box.className = "fh-box"; box.id = "faWeek";
  const h = document.createElement("h3"); h.textContent = "This week"; box.appendChild(h);
  const days = studyDays(); const row = document.createElement("div"); row.className = "fh-week"; let n = 0;
  const todayIso = new Date().toISOString().slice(0, 10);
  for (let i = 6; i >= 0; i--) {
    const dt = new Date(Date.now() - i * 864e5), iso = dt.toISOString().slice(0, 10), on = days.has(iso); if (on) n++;
    const c = document.createElement("div"); c.className = "d" + (on ? " on" : "") + (iso === todayIso ? " today" : ""); c.dataset.day = iso;
    const bar = document.createElement("i"); const lab = document.createElement("span"); lab.textContent = "SMTWTFS"[dt.getUTCDay()];
    c.appendChild(bar); c.appendChild(lab); row.appendChild(c);
  }
  box.appendChild(row);
  const f = document.createElement("div"); f.className = "mu"; f.style.marginTop = "6px"; f.textContent = n + (n === 1 ? " study day" : " study days") + " in the last 7"; box.appendChild(f);
  return box;
}
function homeBlock() {
  const a = $app();
  const nameEl = a.querySelector(".top b");
  const name = nameEl ? nameEl.textContent.trim() : "";
  let done = 0, total = 6, streak = 0;
  for (const c of a.querySelectorAll(".card b")) { const m = /(\d+)\s*\/\s*(\d+)\s*levels/.exec(c.textContent); if (m) { done = +m[1]; total = +m[2]; const s = /(\d+)-day streak/.exec(c.parentElement.textContent); if (s) streak = +s[1]; break; } }
  const root = document.createElement("section"); root.id = "faHomeNew"; root.setAttribute("aria-label", "Home");
  root.innerHTML =
    `<div class="fh-top"><h2 class="fh-hi">Bonjour${name ? ", " + esc(name) : ""} 👋</h2></div>`;
  const acc = mkBtn("fh-acc", "👤", () => clickId("tacc"), { "aria-label": "Account" });
  root.querySelector(".fh-top").appendChild(acc);
  root.appendChild(mkBtn("fh-search", "🔎 <span>Search a French word…</span>", openDictionary, { "aria-label": "Search the dictionary" }));
  const hero = document.createElement("div"); hero.className = "fh-hero";
  hero.innerHTML = `<b>${done} / ${total} levels</b> <span style="opacity:.9;font-size:14px">· 🔥 ${streak} days</span><div class="fh-bar"><i style="width:${total ? Math.round(done / total * 100) : 0}%"></i></div>`;
  hero.appendChild(mkBtn("", "Continue learning →", () => setTab("learn")));
  const rb = document.createElement("div"); rb.className = "fh-robot"; rb.innerHTML = ROBOT; hero.appendChild(rb);
  root.appendChild(hero);
  root.appendChild(mkBtn("fh-live", `<span class="fh-mini">${ROBOT}</span><span><b>Talk with Académie</b><br><small style="color:var(--mu)">Live voice lesson with your robot tutor</small></span>`, () => (window.FAOpenLiveTutor || window.FAOpenTutor || (() => {}))(), { id: "faHomeLive" }));
  const grid = document.createElement("div"); grid.className = "fh-grid";
  const tile = (e, t, s, fn) => grid.appendChild(mkBtn("fh-tile", `<span class="e">${e}</span><b>${t}</b><small>${s}</small>`, fn));
  tile("📚", "Learn", "A1 to C2", () => setTab("learn"));
  tile("📖", "Dictionary", "Words, phrases", openDictionary);
  tile("🌐", "Translate", "French and English", () => openFeature("FAOpenDictionary"));
  tile("🤖", "AI tutor", "Ask, get corrected", () => openFeature("FAOpenTutor"));
  tile("🎮", "Games", "Play, earn points", () => openFeature("FAOpenGames"));
  tile("🎬", "Library", "Videos and podcasts", () => openFeature("FAOpenLibrary"));
  tile("🗣️", "Speaking", "Pronunciation practice", () => openFeature("FAOpenSpeaking"));
  tile("👥", "Classes", "Live lectures", () => setTab("classes"));
  root.appendChild(grid);
  root.appendChild(wotdBox());
  root.appendChild(weekBox());
  const chips = document.createElement("div"); chips.className = "fh-chips";
  const chip = (t, fn) => chips.appendChild(mkBtn("", t, fn));
  chip("🃏 Flashcards", () => clickId("hf"));
  chip("🧭 All features", () => clickId("hhub"));
  root.appendChild(chips);
  return root;
}

function groupOf(el) {
  if (el.id === "faHomeNew" || el.id === "faSecHead") return "";
  if (el.matches(".top,.top2")) return "top";
  if (el.matches("h1")) return "intro";
  if (el.matches(".lv")) return "levels";
  if (el.querySelector("#rs") || /version/.test(el.textContent || "") && el.matches("p")) return "footer";
  if (el.querySelector("#hf,#hm,#hv,#hg")) return "study";
  if (el.querySelector("#hs")) return "speak";
  if (el.querySelector("#gsi,#jc,[data-room],[data-k],[data-lj]")) return "classes";
  if (el.querySelector("#tinst2,#tinst") || /Sound check|Install on your home/.test(el.textContent || "") && !el.querySelector("#hfrenchint,#htutor,#hhub,#hlive")) return "tools";
  if (el.querySelector("#hfrenchint")) return "fi";
  if (el.querySelector("#htutor,#hdict")) return "tutor";
  if (el.querySelector("#hhub,#hlive")) return "hub";
  if (el.querySelector(".bar") && /levels completed/.test(el.textContent || "")) return "progress";
  if (el.matches(".mu,.muted")) return "intro";
  return "";
}
function sync() {
  const a = $app(); if (!a) return;
  const screen = whichScreen();
  const live = byId("faLive");
  document.body.classList.toggle("fa-has-bar", !!screen && !live);
  if (byId("hfrenchint")) {
    for (const el of a.children) { const g = groupOf(el); if (g) el.dataset.grp = g; }
    byId("faSecHead")?.remove();
    if (want === "home") {
      if (!byId("faHomeNew")) a.prepend(homeBlock());
      a.dataset.sec = "home";
    } else {
      byId("faHomeNew")?.remove();
      if (want === "all") a.removeAttribute("data-sec");
      else {
        a.dataset.sec = want;
        const h = document.createElement("div"); h.id = "faSecHead"; h.innerHTML = "<h2></h2><p class=\"mu\"></p>";
        h.querySelector("h2").textContent = SECS[want][0]; h.querySelector("p").textContent = SECS[want][1]; a.prepend(h);
      }
    }
  } else { a.removeAttribute("data-sec"); }
  const bar = byId("faBar");
  if (bar) bar.querySelectorAll("button[data-tab]").forEach(b => { if (b.dataset.tab === screen) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
}
function setTab(t) {
  want = SECS[t] || t === "all" ? t : "home";
  closeSheet();
  if (byId("hfrenchint")) { sync(); window.scrollTo(0, 0); } else onHome(() => { sync(); window.scrollTo(0, 0); });
}

function closeSheet() { restoreCredits(); if (sheet) { sheet.remove(); sheet = null; } }
function restoreCredits() { const c = byId("lexique-credits"); if (c) { c.classList.remove("fa-open"); document.body.appendChild(c); } }
function renderSheet() {
  if (!sheet) return;
  const t = savedTheme();
  const inner = sheet.querySelector(".fs-in"); restoreCredits(); inner.textContent = "";
  const h = document.createElement("h1"); h.textContent = "More"; inner.appendChild(h);
  const card = document.createElement("div"); card.className = "card"; card.innerHTML = `<b>Appearance</b><p class="mu" style="margin:4px 0 10px">Classic keeps the navy look. White is a light theme. Your choice is remembered on this device.</p>`;
  const seg = document.createElement("div"); seg.className = "fs-seg";
  seg.appendChild(mkBtn("", "🌙 Classic", () => setTheme("classic"), { "aria-pressed": String(t === "classic"), id: "faThemeClassic" }));
  seg.appendChild(mkBtn("", "☀️ White", () => setTheme("white"), { "aria-pressed": String(t === "white"), id: "faThemeWhite" }));
  card.appendChild(seg); inner.appendChild(card);
  const row = (e, label, fn, id) => inner.appendChild(mkBtn("fa-row", `<span>${e}</span><span>${label}</span><span class="c">›</span>`, fn, id ? { id } : null));
  row("👥", "Classes", () => setTab("classes"));
  row("🧭", "All features", () => { closeSheet(); onHome(() => clickId("hhub")); });
  row("🔊", "Sound check and install", () => setTab("tools"));
  row("👤", "Account", () => { closeSheet(); onHome(() => clickId("tacc")); });
  if (byId("tinst")) row("📲", "Install the app", () => { closeSheet(); clickId("tinst"); });
  row("ℹ️", "About and sources", () => showAbout(), "faAboutRow");
  const x = mkBtn("", "Close", closeSheet, { id: "faSheetClose" }); x.className = "g"; x.style.minHeight = "48px"; inner.appendChild(x);
}
function showAbout() {
  const inner = sheet.querySelector(".fs-in"); inner.textContent = "";
  const h = document.createElement("h1"); h.textContent = "About and sources"; inner.appendChild(h);
  const p = document.createElement("p"); p.className = "mu"; p.textContent = "Word data, licences and credits for the dictionary and lessons."; inner.appendChild(p);
  const c = byId("lexique-credits"); if (c) { c.classList.add("fa-open"); inner.appendChild(c); }
  const x = mkBtn("g", "← Back", () => renderSheet(), { id: "faAboutBack" }); x.style.minHeight = "48px"; inner.appendChild(x);
}
function openMore() {
  if (sheet) { closeSheet(); return; }
  sheet = document.createElement("div"); sheet.id = "faSheet"; sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-label", "More");
  const inner = document.createElement("div"); inner.className = "fs-in"; sheet.appendChild(inner);
  document.body.appendChild(sheet); renderSheet();
}

function buildBar() {
  if (byId("faBar")) return;
  const bar = document.createElement("nav"); bar.id = "faBar"; bar.setAttribute("aria-label", "Main");
  const add = (tab, e, label, fn, cls) => bar.appendChild(mkBtn(cls || "", `<span class="e">${e}</span><span>${label}</span>`, fn, { "data-tab": tab, "aria-label": label }));
  add("home", "🏠", "Home", () => setTab("home"));
  add("learn", "📚", "Learn", () => setTab("learn"));
  add("live", "🎙️", "Académie", () => { closeSheet(); (window.FAOpenLiveTutor || window.FAOpenTutor || (() => {}))(); }, "fa-orb");
  add("dict", "📖", "Words", () => { closeSheet(); onHome(openDictionary); });
  add("more", "⋯", "More", openMore);
  document.body.appendChild(bar);
}

function init() {
  applyTheme(savedTheme());
  if (!byId("faShellCss")) { const s = document.createElement("style"); s.id = "faShellCss"; s.textContent = CSS; document.head.appendChild(s); }
  buildBar();
  const a = $app();
  let queued = false;
  const run = () => { queued = false; try { sync(); } catch {} };
  const mo = new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(run); } });
  if (a) mo.observe(a, { childList: true });
  mo.observe(document.body, { childList: true });
  run();
}
window.FAShell = { tab: t => { if (byId("hfrenchint")) setTab(t); }, theme: setTheme, openMore };
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
