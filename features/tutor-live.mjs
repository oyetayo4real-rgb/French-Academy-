// Live tutor room: talk out loud with Professeur Léo, the robot tutor.
// You speak (browser speech recognition), the existing AI tutor answers, and the phone reads the answer aloud.
// Nothing new is stored. It uses the same signed-in tutor service as the typed tutor.
const byId = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ROBOT = `<svg viewBox="0 0 200 230" aria-hidden="true" focusable="false">
<defs>
<radialGradient id="flrh" cx=".38" cy=".28" r=".95"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#e9eef7"/><stop offset="1" stop-color="#aab6cc"/></radialGradient>
<radialGradient id="flre" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#e6fdff"/><stop offset=".35" stop-color="#3fe0ff"/><stop offset=".8" stop-color="#0a6fb8"/><stop offset="1" stop-color="#06304f"/></radialGradient>
<linearGradient id="flrr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7b6b"/><stop offset="1" stop-color="#b3201f"/></linearGradient>
<linearGradient id="flrc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c3347"/><stop offset="1" stop-color="#0d111c"/></linearGradient>
<linearGradient id="flrv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9aa3b2"/><stop offset="1" stop-color="#5d6676"/></linearGradient>
<linearGradient id="flrt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2f6bff"/><stop offset="1" stop-color="#0f2f8a"/></linearGradient>
<filter id="flgw" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.2"/></filter>
</defs>
<path d="M30 230c0-34 28-54 70-54s70 20 70 54z" fill="url(#flrv)"/>
<path d="M62 176l38 54 38-54-14-6-24 22-24-22z" fill="#f5f7fb"/>
<path d="M92 184h16l5 10-13 8-13-8z" fill="url(#flrt)"/><path d="M93 200l7 30 7-30-7 4z" fill="#1c43c7"/>
<circle cx="34" cy="206" r="15" fill="url(#flrh)"/><circle cx="34" cy="206" r="8" fill="none" stroke="url(#flrr)" stroke-width="3"/>
<circle cx="166" cy="206" r="15" fill="url(#flrh)"/><circle cx="166" cy="206" r="8" fill="none" stroke="url(#flrr)" stroke-width="3"/>
<rect x="82" y="150" width="36" height="30" rx="8" fill="#8d97aa"/>
<g stroke="#c43a35" stroke-width="2.4" fill="none"><path d="M86 160h28M86 168h28"/></g>
<ellipse cx="100" cy="106" rx="60" ry="62" fill="url(#flrh)"/>
<ellipse cx="78" cy="68" rx="26" ry="12" fill="#fff" opacity=".6" transform="rotate(-18 78 68)"/>
<g><ellipse cx="38" cy="110" rx="11" ry="22" fill="url(#flrh)"/><ellipse cx="38" cy="110" rx="6.5" ry="15" fill="none" stroke="url(#flrr)" stroke-width="3.4"/><ellipse cx="38" cy="110" rx="2.6" ry="7" fill="#4b5568"/>
<ellipse cx="162" cy="110" rx="11" ry="22" fill="url(#flrh)"/><ellipse cx="162" cy="110" rx="6.5" ry="15" fill="none" stroke="url(#flrr)" stroke-width="3.4"/><ellipse cx="162" cy="110" rx="2.6" ry="7" fill="#4b5568"/></g>
<circle cx="72" cy="108" r="24" fill="#fbe9e8"/><circle cx="128" cy="108" r="24" fill="#fbe9e8"/>
<circle cx="72" cy="108" r="22.5" fill="none" stroke="url(#flrr)" stroke-width="3.6"/><circle cx="128" cy="108" r="22.5" fill="none" stroke="url(#flrr)" stroke-width="3.6"/>
<circle cx="72" cy="108" r="20" fill="#06304f" opacity=".95"/><circle cx="128" cy="108" r="20" fill="#06304f" opacity=".95"/>
<g class="fl-glow"><circle cx="72" cy="108" r="17" fill="#3fe0ff" filter="url(#flgw)" opacity=".9"/><circle cx="128" cy="108" r="17" fill="#3fe0ff" filter="url(#flgw)" opacity=".9"/></g>
<circle cx="72" cy="108" r="16" fill="url(#flre)"/><circle cx="128" cy="108" r="16" fill="url(#flre)"/>
<g stroke="#bff6ff" stroke-width=".9" fill="none" opacity=".75"><circle cx="72" cy="108" r="9"/><circle cx="72" cy="108" r="4.5"/><path d="M72 99v18M64 103l16 10M64 113l16-10"/><circle cx="128" cy="108" r="9"/><circle cx="128" cy="108" r="4.5"/><path d="M128 99v18M120 103l16 10M120 113l16-10"/></g>
<ellipse cx="66" cy="100" rx="4" ry="2.6" fill="#fff" opacity=".9"/><ellipse cx="122" cy="100" rx="4" ry="2.6" fill="#fff" opacity=".9"/>
<path d="M96 118q4 12 8 0" stroke="#b9c3d6" stroke-width="2" fill="none" stroke-linecap="round"/>
<path class="fl-mouth" d="M80 140q20 14 40 0" stroke="#7b869b" stroke-width="3.4" fill="none" stroke-linecap="round"/>
<path d="M44 126q-2 12 6 26M156 126q2 12-6 26" stroke="#d6dbe6" stroke-width="3" fill="none"/>
<path d="M30 56L100 28l70 28-70 28z" fill="url(#flrc)"/><path d="M30 56L100 28l70 28" fill="none" stroke="#5d6a8a" stroke-width="1.4" opacity=".7"/>
<path d="M60 64v24q40 22 80 0V64l-40 16z" fill="#0f1320"/>
<circle cx="100" cy="56" r="4.4" fill="#d9b25b"/>
<path d="M100 56L40 60" stroke="#d9b25b" stroke-width="1.6" fill="none"/><path d="M40 60v34" stroke="#ef4444" stroke-width="3" fill="none"/>
<path d="M33 92q7-5 14 0l3 24q-10 7-20 0z" fill="url(#flrr)"/><path d="M33 100v14M37 98v18M41 98v18M45 100v14" stroke="#7a1313" stroke-width=".9" opacity=".6"/><circle cx="40" cy="91" r="3.4" fill="#d9b25b"/>
</svg>`;
const WAVE_A = `<svg viewBox="0 0 330 120" width="100%" height="110" aria-hidden="true" focusable="false"><defs><linearGradient id="flw1" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2457e6" stop-opacity="0"/><stop offset=".3" stop-color="#6b9bff"/><stop offset=".65" stop-color="#a78bfa"/><stop offset="1" stop-color="#ef4444" stop-opacity="0"/></linearGradient><filter id="flwg"><feGaussianBlur stdDeviation="2.4"/></filter></defs>
<g class="fl-wv" fill="none" stroke="url(#flw1)" stroke-linecap="round"><path d="M0 62C40 62 50 58 70 52S100 20 126 28 150 100 176 88 214 12 240 40 280 66 330 60" stroke-width="3" filter="url(#flwg)" opacity=".9"/>
<path d="M0 60C40 62 52 56 74 56S104 30 128 36 152 92 178 82 216 22 242 46 282 64 330 60" stroke-width="2"/>
<path d="M0 64C42 60 56 62 78 58S108 40 130 46 156 82 180 76 220 34 246 52 284 62 330 62" stroke-width="1.4" opacity=".7"/>
<path d="M0 58C46 66 60 52 84 60S112 46 134 54 160 74 184 70 224 44 250 56 290 60 330 58" stroke-width="1.1" opacity=".5"/></g></svg>`;
const WAVE_B = `<svg viewBox="0 0 330 120" width="100%" height="110" aria-hidden="true" focusable="false"><defs><linearGradient id="flw2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2457e6" stop-opacity="0"/><stop offset=".3" stop-color="#6b9bff"/><stop offset=".65" stop-color="#a78bfa"/><stop offset="1" stop-color="#5eead4" stop-opacity="0"/></linearGradient><filter id="flwg2"><feGaussianBlur stdDeviation="2.4"/></filter></defs>
<g class="fl-wv" fill="none" stroke="url(#flw2)" stroke-linecap="round"><path d="M0 62C40 62 50 58 70 52S100 20 126 28 150 100 176 88 214 12 240 40 280 66 330 60" stroke-width="3" filter="url(#flwg2)" opacity=".9"/>
<path d="M0 60C40 62 52 56 74 56S104 30 128 36 152 92 178 82 216 22 242 46 282 64 330 60" stroke-width="2"/>
<path d="M0 64C42 60 56 62 78 58S108 40 130 46 156 82 180 76 220 34 246 52 284 62 330 62" stroke-width="1.4" opacity=".7"/>
<path d="M0 58C46 66 60 52 84 60S112 46 134 54 160 74 184 70 224 44 250 56 290 60 330 58" stroke-width="1.1" opacity=".5"/></g></svg>`;
export const MAX_HISTORY = 12;

// ---------- pure helpers (checked by scripts/check-tutor-live.mjs) ----------
export function buildPrompt(text, lang) {
  const who = lang === "en" ? "an English speaker learning French (they are speaking English now)" : "a learner of French (they are speaking French)";
  return "[Live voice lesson with " + who + ". Reply in plain text only: no markdown, no lists, no emoji. " +
    "Line 1: a short, natural French reply of at most two sentences, easy for a beginner. If the learner made a French mistake, correct it gently in this line. " +
    "Line 2: start with \"EN:\" followed by one short English tip or translation. When it fits, end line 1 with a short French question to keep the conversation going.]\n" +
    "Learner said: " + String(text).trim();
}
export function cleanForSpeech(s) {
  return String(s || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[*_`#>~]+/g, "")
    .replace(/^\s*[-•]\s+/gm, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}
export function parseReply(raw) {
  const text = String(raw || "").replace(/\r/g, "").replace(/```[\s\S]*?```/g, " ");
  const lines = text.split("\n").map(l => l.replace(/^\s*(?:[-•*]|\d+[.)])\s+/, "").trim()).filter(Boolean);
  let en = "";
  const fr = [];
  for (const line of lines) {
    const m = /^(?:\*\*|__)?\s*EN\s*(?:\*\*|__)?\s*:\s*(.*)$/i.exec(line);
    if (m) en = (en ? en + " " : "") + m[1];
    else if (en) en += " " + line;
    else fr.push(line);
  }
  let frText = cleanForSpeech(fr.join(" "));
  const enText = cleanForSpeech(en);
  if (frText.length > 420) {
    const cut = frText.slice(0, 420);
    const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
    frText = end > 120 ? cut.slice(0, end + 1) : cut;
  }
  return { fr: frText, en: enText.slice(0, 300) };
}
export function trimHistory(h) { return h.slice(-MAX_HISTORY); }
export function errorMessage(code, fallback) {
  if (code === "quota_exceeded") return "You have reached today's tutor limit. Please try again tomorrow.";
  if (code === "provider_rate_limit") return "The tutor is busy right now. Please try again in a moment.";
  if (code === "provider_timeout") return "The tutor took too long to answer. Tap the microphone to try again.";
  if (code === "provider_unavailable") return "The tutor is temporarily unavailable. Please try again.";
  return fallback || "The tutor could not answer just now.";
}
export function recognitionLang(lang) { return lang === "en" ? "en-US" : "fr-FR"; }

// ---------- styles ----------
const CSS = `
#faLive{position:fixed;inset:0;z-index:10000;display:flex;flex-direction:column;color:#eef1f7;font:16px/1.4 system-ui,-apple-system,Segoe UI,sans-serif;background:radial-gradient(420px 320px at 85% -4%,rgba(60,110,255,.42),transparent 70%),radial-gradient(380px 300px at -10% 98%,rgba(124,58,237,.28),transparent 70%),#0b1020;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom);overflow:hidden}
#faLive::before{content:"";position:absolute;left:0;right:0;top:0;height:3px;background:linear-gradient(90deg,#2457e6 33.3%,#fff 33.3% 66.6%,#ef4444 66.6%);z-index:2}
#faLive *{box-sizing:border-box}
#faLive button{font:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
#faLive .fl-top{display:flex;align-items:center;gap:10px;padding:14px 16px 6px;flex:none}
#faLive .fl-top h1{flex:1;margin:0;text-align:center;font-size:18px;font-weight:700}
#faLive .fl-g{background:rgba(255,255,255,.08);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);border:1px solid rgba(255,255,255,.16);box-shadow:0 10px 30px rgba(0,0,0,.35)}
#faLive .fl-ib{width:48px;height:48px;border-radius:24px;font-weight:700;font-size:13px;flex:none;display:flex;align-items:center;justify-content:center}
#faLive .fl-body{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;gap:10px;padding:8px 20px 4px;overflow-y:auto;overscroll-behavior:contain}
#faLive .fl-stage{position:relative;width:min(44vw,184px);aspect-ratio:1;flex:none;margin:20px 0 14px;display:flex;align-items:center;justify-content:center}
#faLive .fl-stage::before,#faLive .fl-stage::after{content:"";position:absolute;border-radius:50%;border:1px solid rgba(141,179,255,.35)}
#faLive .fl-stage::before{inset:-12px;box-shadow:0 0 40px rgba(60,110,255,.35)}
#faLive .fl-stage::after{inset:-26px;border-color:rgba(141,179,255,.16)}
#faLive .fl-disc{position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle at 50% 38%,rgba(120,160,255,.55),rgba(36,87,230,.25) 60%,rgba(15,20,50,.5));border:1px solid rgba(255,255,255,.25);box-shadow:inset 0 2px 12px rgba(255,255,255,.25),0 0 50px rgba(60,110,255,.55)}
#faLive .fl-stage svg{position:relative;width:82%;height:auto}
#faLive .fl-hi{margin:0;color:#a3adc2;font-size:14px;text-align:center}
#faLive .fl-big{margin:0;font:700 clamp(22px,7vw,28px)/1.2 Georgia,serif;text-align:center}
#faLive .fl-sub{margin:0;color:#a3adc2;font-size:14px;text-align:center;max-width:320px}
#faLive .fl-chip{display:inline-flex;align-items:center;gap:8px;border-radius:999px;padding:8px 14px;font-size:13px;font-weight:600}
#faLive .fl-chip i{width:8px;height:8px;border-radius:4px;background:#a3adc2}
#faLive[data-state="listening"] .fl-chip i{background:#4ade80;box-shadow:0 0 10px #4ade80}
#faLive[data-state="thinking"] .fl-chip i{background:#facc15;box-shadow:0 0 10px #facc15}
#faLive[data-state="speaking"] .fl-chip i{background:#5eead4;box-shadow:0 0 10px #5eead4}
#faLive .fl-wave{width:100%;max-width:340px;flex:none;min-height:110px}
#faLive .fl-wave svg{display:block;width:100%;height:110px}
#faLive .fl-wb{display:none}
#faLive[data-state="speaking"] .fl-wa{display:none}
#faLive[data-state="speaking"] .fl-wb{display:block}
#faLive .fl-wv path{transform-box:fill-box;transform-origin:center;transform:scaleY(.18)}
#faLive[data-state="listening"] .fl-wv path,#faLive[data-state="speaking"] .fl-wv path{animation:flwave 1.3s ease-in-out infinite}
#faLive[data-state="thinking"] .fl-wv path{animation:flwave 2.4s ease-in-out infinite}
#faLive .fl-wv path:nth-child(2){animation-delay:-.3s!important}
#faLive .fl-wv path:nth-child(3){animation-delay:-.6s!important}
#faLive .fl-wv path:nth-child(4){animation-delay:-.9s!important}
@keyframes flwave{0%,100%{transform:scaleY(.25)}50%{transform:scaleY(1)}}
#faLive .fl-glow{transition:opacity .3s}
#faLive[data-state="listening"] .fl-glow,#faLive[data-state="thinking"] .fl-glow{animation:flglow 1.4s ease-in-out infinite}
#faLive[data-state="speaking"] .fl-glow{animation:flglow .5s ease-in-out infinite}
@keyframes flglow{0%,100%{opacity:.55}50%{opacity:1}}
#faLive[data-state="speaking"] .fl-mouth{animation:flmouth .32s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
@keyframes flmouth{0%,100%{transform:scaleY(.4)}50%{transform:scaleY(1.5)}}
#faLive .fl-say{margin:0;text-align:center;font-size:18px;line-height:1.4;min-height:26px;color:#eef1f7;max-width:340px}
#faLive .fl-say em{font-style:normal;color:#a3adc2}
#faLive .fl-cap{width:100%;max-width:360px;border-radius:22px;padding:14px 16px;flex:none}
#faLive .fl-cap[hidden],#faLive form[hidden],#faLive [hidden]{display:none!important}
#faLive .fl-lab{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#a3adc2}
#faLive .fl-fr{font:700 22px/1.25 Georgia,serif;margin-top:6px}
#faLive .fl-en{font-size:14px;color:#a3adc2;margin-top:4px}
#faLive .fl-row{display:flex;gap:8px;margin-top:12px}
#faLive .fl-sm{flex:1;min-height:44px;border-radius:14px;font-weight:600;font-size:14px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.16)}
#faLive .fl-type{display:flex;gap:8px;width:100%;max-width:360px;flex:none}
#faLive .fl-type input{flex:1;min-width:0;min-height:48px;border-radius:24px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.08);color:#eef1f7;padding:0 16px;font:inherit}
#faLive .fl-type button{min-height:48px;padding:0 18px;border-radius:24px;border:0;background:linear-gradient(180deg,#4b83ff,#2457e6);font-weight:700;color:#fff}
#faLive .fl-ctl{display:flex;align-items:center;justify-content:center;gap:28px;padding:8px 0 22px;flex:none}
#faLive .fl-cb{width:56px;height:56px;border-radius:28px;font-weight:700;font-size:12px}
#faLive .fl-mic{width:76px;height:76px;border-radius:38px;border:2px solid rgba(255,255,255,.4);background:radial-gradient(circle at 35% 28%,#c3d6ff,#2457e6 66%);box-shadow:0 0 36px rgba(60,110,255,.95),inset 0 1px 3px rgba(255,255,255,.7);display:flex;align-items:center;justify-content:center}
#faLive[data-state="listening"] .fl-mic{animation:flpulse 1.4s ease-in-out infinite}
@keyframes flpulse{0%,100%{box-shadow:0 0 30px rgba(60,110,255,.8),0 0 0 0 rgba(107,155,255,.5)}50%{box-shadow:0 0 44px rgba(60,110,255,1),0 0 0 14px rgba(107,155,255,0)}}
#faLive .fl-mic svg{width:32px;height:32px;fill:none;stroke:#fff;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
#faLive .fl-start{width:100%;max-width:340px;min-height:56px;border-radius:28px;border:0;background:linear-gradient(180deg,#4b83ff,#2457e6);color:#fff;font-weight:700;font-size:17px;box-shadow:0 10px 28px rgba(36,87,230,.6)}
#faLive .fl-tags{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
#faLive .fl-tags span{border-radius:999px;padding:4px 10px;font-size:11px;font-weight:600;background:rgba(107,155,255,.28);color:#d6e4ff}
#faLive[data-state="intro"] .fl-live,#faLive:not([data-state="intro"]) .fl-intro{display:none!important}
#faLive .fl-err{color:#fca5a5;text-align:center;font-size:14px;max-width:320px}
#faLive button:focus-visible,#faLive input:focus-visible{outline:3px solid #fff;outline-offset:2px}
@media (max-height:640px){#faLive .fl-stage{width:120px;margin:14px 0 8px}#faLive .fl-wave,#faLive .fl-wave svg{min-height:70px;height:70px}}
@media (prefers-reduced-motion:reduce){#faLive *{animation:none!important}}
`;

// ---------- the room ----------
let live = null;
let opener = null;

function speechApi() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const synth = "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance === "function" ? window.speechSynthesis : null;
  return { SR, synth };
}
function loadLang() { try { return localStorage.getItem("fa-live-lang") === "en" ? "en" : "fr"; } catch (_) { return "fr"; } }
function saveLang(l) { try { localStorage.setItem("fa-live-lang", l); } catch (_) {} }

function pickVoice(synth, lang) {
  let voices = [];
  try { voices = synth.getVoices() || []; } catch (_) {}
  const want = lang === "en" ? /^en/i : /^fr/i;
  const exact = voices.filter(v => want.test(v.lang));
  return exact.find(v => /^fr[-_]FR$/i.test(v.lang) || /^en[-_](US|GB)$/i.test(v.lang)) || exact[0] || null;
}
function speakOne(synth, text, lang, rate) {
  return new Promise(resolve => {
    if (!synth || !text) { resolve(); return; }
    let done = false;
    const finish = () => { if (done) return; done = true; clearTimeout(guard); resolve(); };
    const u = new window.SpeechSynthesisUtterance(text);
    u.lang = lang === "en" ? "en-US" : "fr-FR";
    u.rate = rate || 0.95;
    const v = pickVoice(synth, lang);
    if (v) u.voice = v;
    u.onend = finish; u.onerror = finish;
    const guard = setTimeout(finish, 1500 + text.length * 110 / (rate || 1));
    try { synth.speak(u); } catch (_) { finish(); }
  });
}

export async function openLive() {
  if (byId("faLive")) return;
  const bridge = window.FATutorLive;
  if (!bridge || typeof bridge.ask !== "function") { alert("The tutor is not available right now. Please reload the app and try again."); return; }
  if (typeof bridge.gate === "function" && !(await bridge.gate())) return; // sends to sign-in
  opener = opener && opener.isConnected ? opener : document.activeElement;
  if (!byId("faLiveCss")) { const st = document.createElement("style"); st.id = "faLiveCss"; st.textContent = CSS; document.head.append(st); }
  const { SR, synth } = speechApi();
  const o = document.createElement("div");
  o.id = "faLive";
  o.setAttribute("role", "dialog");
  o.setAttribute("aria-modal", "true");
  o.setAttribute("aria-labelledby", "faLiveTitle");
  o.dataset.state = "intro";
  o.innerHTML =
    '<div class="fl-top"><button type="button" id="faLiveClose" class="fl-g fl-ib" aria-label="Close the live tutor">←</button>' +
    '<h1 id="faLiveTitle">Talk with Léo</h1>' +
    '<button type="button" id="faLiveLang" class="fl-g fl-ib" aria-label="Language you are speaking"></button></div>' +
    '<div class="fl-body">' +
    '<div class="fl-stage"><div class="fl-disc"></div>' + ROBOT + '</div>' +
    '<div class="fl-intro" style="display:contents">' +
    '<h2 class="fl-big" style="margin-top:6px">Parle avec ton professeur</h2>' +
    '<p class="fl-sub">Speak French out loud. Professeur Léo listens, answers out loud and gently corrects you, like a real lesson.</p>' +
    '<div class="fl-tags"><span>Pronunciation</span><span>Grammar</span><span>Conversation</span></div>' +
    '<p class="fl-sub" id="faLiveNote"></p></div>' +
    '<div class="fl-live" style="display:contents">' +
    '<p class="fl-hi" id="faLiveHi"></p><h2 class="fl-big">Comment puis-je<br>t’aider ?</h2>' +
    '<div class="fl-chip fl-g" role="status" aria-live="polite"><i></i><span id="faLiveStatus">Ready</span></div>' +
    '<div class="fl-wave"><div class="fl-wa">' + WAVE_A + '</div><div class="fl-wb">' + WAVE_B + '</div></div>' +
    '<p class="fl-say" id="faLiveSay" aria-live="polite"></p>' +
    '<p class="fl-err" id="faLiveErr" role="alert" hidden></p>' +
    '<div class="fl-cap fl-g" id="faLiveCap" hidden><div class="fl-lab">Réponse</div><div class="fl-fr" id="faLiveFr" lang="fr"></div><div class="fl-en" id="faLiveEn"></div>' +
    '<div class="fl-row"><button type="button" class="fl-sm" id="faLiveAgain">Listen</button><button type="button" class="fl-sm" id="faLiveSlow">Slowly</button></div></div>' +
    '<form class="fl-type" id="faLiveForm" hidden><label for="faLiveInput" style="position:absolute;left:-9999px">Type a message to Léo</label><input id="faLiveInput" autocomplete="off" placeholder="Write in French or English…"><button type="submit">Send</button></form>' +
    '</div></div>' +
    '<div class="fl-intro" style="padding:0 20px 22px;flex:none;display:flex;justify-content:center"><button type="button" class="fl-start" id="faLiveStart">Start a conversation</button></div>' +
    '<div class="fl-live fl-ctl"><button type="button" class="fl-cb fl-g" id="faLiveEnd" aria-label="End the conversation">End</button>' +
    '<button type="button" class="fl-mic" id="faLiveMic" aria-label="Speak">' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/></svg></button>' +
    '<button type="button" class="fl-cb fl-g" id="faLiveType" aria-label="Type instead">Type</button></div>';
  document.body.append(o);
  const prevOverflow = document.documentElement.style.overflow;
  document.documentElement.style.overflow = "hidden";

  const $ = id => byId(id);
  const S = { lang: loadLang(), history: [], state: "intro", rec: null, last: null, busy: false, typed: !SR, token: 0 };
  live = { o, S };
  const setState = (st, status) => { S.state = st; o.dataset.state = st; if (status !== undefined) $("faLiveStatus").textContent = status; };
  const setLangBtn = () => { $("faLiveLang").textContent = S.lang === "fr" ? "FR" : "EN"; $("faLiveLang").setAttribute("aria-label", "You are speaking " + (S.lang === "fr" ? "French" : "English") + ". Tap to switch."); };
  setLangBtn();
  const hr = new Date().getHours();
  $("faLiveHi").textContent = hr < 18 ? "Bonjour" : "Bonsoir";
  if (!SR) $("faLiveNote").textContent = "Your browser cannot listen, so you will type to Léo and he will still answer out loud. Chrome or Safari can listen.";
  else if (!synth) $("faLiveNote").textContent = "Your browser cannot read answers aloud, so Léo will show them on screen.";
  const showErr = msg => { const e = $("faLiveErr"); e.textContent = msg || ""; e.hidden = !msg; };
  const stopRec = () => { const r = S.rec; S.rec = null; if (r) { r.onresult = r.onerror = r.onend = null; try { r.abort(); } catch (_) {} } };
  const stopSpeech = () => { S.token++; try { synth && synth.cancel(); } catch (_) {} };

  function showReply(rep) {
    S.last = rep;
    $("faLiveFr").textContent = rep.fr;
    $("faLiveEn").textContent = rep.en;
    $("faLiveEn").hidden = !rep.en;
    $("faLiveCap").hidden = false;
    try { $("faLiveCap").scrollIntoView({ block: "nearest" }); } catch (_) {}
  }
  async function speakReply(rep, rate) {
    const my = ++S.token;
    if (!synth) return;
    setState("speaking", "Léo is speaking");
    try { synth.cancel(); } catch (_) {}
    await speakOne(synth, rep.fr, "fr", rate);
    if (S.token !== my) return;
    if (rep.en) { await speakOne(synth, rep.en, "en", 1); if (S.token !== my) return; }
  }
  async function submit(text) {
    text = (text || "").trim();
    if (!text || S.busy) return;
    S.busy = true; showErr(""); stopRec(); stopSpeech();
    $("faLiveSay").innerHTML = "“" + esc(text) + "”";
    setState("thinking", "Léo is thinking");
    try {
      const res = await (window.FATutorLive || bridge).ask({ mode: "chat", level: "none", depth: "quick", text: buildPrompt(text, S.lang), history: trimHistory(S.history).map(m => ({ role: m.role, content: m.content })) });
      const raw = res && typeof res.text === "string" ? res.text.trim() : "";
      if (!raw) throw new Error(errorMessage(res && res.error, res && res.message));
      const rep = parseReply(raw);
      if (!rep.fr) throw new Error(errorMessage("", "Léo did not have an answer. Please try again."));
      S.history.push({ role: "user", content: text }, { role: "assistant", content: raw });
      S.history = trimHistory(S.history);
      showReply(rep);
      S.busy = false;
      if (!byId("faLive")) return;
      await speakReply(rep, 0.95);
      if (!byId("faLive")) return;
      setState("idle", "Your turn");
      if (!S.typed && live && live.o === o && !document.hidden) startListening(true);
    } catch (e) {
      S.busy = false;
      if (!byId("faLive")) return;
      showErr((e && e.message) || "The tutor could not answer just now.");
      setState("idle", "Tap the microphone to try again");
    }
  }
  function startListening(auto) {
    if (!SR || S.busy) return;
    if (S.typed) { S.typed = false; $("faLiveForm").hidden = true; }
    stopRec(); stopSpeech(); showErr("");
    const rec = new SR();
    S.rec = rec;
    rec.lang = recognitionLang(S.lang);
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    let heard = "", final = false;
    rec.onresult = ev => {
      let txt = "", fin = false;
      for (let i = 0; i < ev.results.length; i++) { txt += ev.results[i][0].transcript; if (ev.results[i].isFinal) fin = true; }
      heard = txt.trim();
      $("faLiveSay").innerHTML = "<em>" + esc(heard) + "</em>";
      if (fin && !final) { final = true; S.rec = null; try { rec.stop(); } catch (_) {} submit(heard); }
    };
    rec.onerror = ev => {
      const code = ev && ev.error;
      if (code === "no-speech" || code === "aborted") return;
      S.rec = null;
      if (code === "not-allowed" || code === "service-not-allowed") { S.typed = true; $("faLiveForm").hidden = false; showErr("The microphone is blocked. Allow it in your browser settings, or type to Léo."); setState("idle", "Typing mode"); return; }
      showErr(code === "network" ? "Listening needs an internet connection." : "Léo could not hear you. Tap the microphone to try again.");
      setState("idle", "Tap the microphone");
    };
    rec.onend = () => {
      if (S.rec !== rec) return;
      S.rec = null;
      if (!final) { setState("idle", "I did not hear you. Tap the microphone"); if (heard) submit(heard); }
    };
    setState("listening", "I’m listening");
    $("faLiveSay").innerHTML = auto ? "" : $("faLiveSay").innerHTML;
    try { rec.start(); } catch (_) { S.rec = null; setState("idle", "Tap the microphone"); }
  }
  function close() {
    stopRec(); stopSpeech(); S.busy = false;
    document.removeEventListener("keydown", onKey, true);
    document.removeEventListener("visibilitychange", onVis);
    document.documentElement.style.overflow = prevOverflow;
    o.remove(); live = null;
    try { opener && opener.isConnected && opener.focus(); } catch (_) {}
  }
  const onKey = e => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
  const onVis = () => { if (document.hidden) { stopRec(); stopSpeech(); if (S.state === "listening" || S.state === "speaking") setState("idle", "Paused"); } };
  document.addEventListener("keydown", onKey, true);
  document.addEventListener("visibilitychange", onVis);

  o.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.id === "faLiveClose" || b.id === "faLiveEnd") { close(); return; }
    if (b.id === "faLiveStart") { setState("idle", SR ? "Tap the microphone and speak" : "Type to Léo"); if (!SR) { $("faLiveForm").hidden = false; $("faLiveInput").focus(); } else $("faLiveMic").focus(); return; }
    if (b.id === "faLiveLang") { S.lang = S.lang === "fr" ? "en" : "fr"; saveLang(S.lang); setLangBtn(); if (S.state === "listening") startListening(false); return; }
    if (b.id === "faLiveMic") {
      if (!SR) { S.typed = true; $("faLiveForm").hidden = false; $("faLiveInput").focus(); return; }
      if (S.state === "listening") { stopRec(); setState("idle", "Paused. Tap the microphone"); return; }
      if (S.state === "thinking") return;
      startListening(false); return;
    }
    if (b.id === "faLiveType") { S.typed = true; stopRec(); const f = $("faLiveForm"); f.hidden = !f.hidden; if (!f.hidden) $("faLiveInput").focus(); else S.typed = !SR; return; }
    if ((b.id === "faLiveAgain" || b.id === "faLiveSlow") && S.last) { stopRec(); speakReply(S.last, b.id === "faLiveSlow" ? 0.65 : 0.95).then(() => { if (byId("faLive") && S.state === "speaking") setState("idle", "Your turn"); }); }
  });
  $("faLiveForm").addEventListener("submit", e => { e.preventDefault(); const i = $("faLiveInput"); const t = i.value; i.value = ""; submit(t); });
  $("faLiveStart").focus();
}

// ---------- entry points ----------
function ensureEntries() {
  const app = byId("app");
  if (!app) return;
  const tutorBtn = byId("htutor");
  if (tutorBtn && !byId("hlive") && app.querySelector(".lv")) {
    const anchor = tutorBtn.closest(".card");
    if (anchor) {
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = '<button type="button" id="hlive" style="width:100%;min-height:48px">🎙️ Live tutor · talk out loud</button><p class="mu" style="margin:8px 0 0">Speak French with Léo, the robot tutor. He listens, answers out loud and corrects you.</p>';
      anchor.before(card);
    }
  }
  const send = byId("faTutorSend");
  if (send && !byId("faTutorLive")) {
    const b = document.createElement("button");
    b.type = "button"; b.id = "faTutorLive"; b.className = "g";
    b.style.cssText = "width:100%;margin-top:8px;min-height:48px";
    b.textContent = "🎙️ Talk to the tutor out loud";
    send.after(b);
  }
}
export function startLive() {
  if (globalThis.__faLiveStarted) return;
  globalThis.__faLiveStarted = true;
  window.FAOpenLiveTutor = openLive;
  document.addEventListener("click", e => {
    const t = e.target.closest?.("#hlive,#faTutorLive");
    if (t) { opener = t; openLive(); }
  });
  const app = byId("app");
  if (!app) return;
  let queued = false;
  new MutationObserver(() => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; ensureEntries(); }); }).observe(app, { childList: true });
  ensureEntries();
}
if (typeof document !== "undefined") startLive();
