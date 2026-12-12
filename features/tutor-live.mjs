// Académie live room: the screen for the live conversation.
// The voice itself is the existing Gemini Live engine in features/live-voice.js (with its Groq backup).
// This file only draws the room and presses that engine's controls; it adds no voice logic of its own.
const byId = id => document.getElementById(id);
export const ROBOT = `<svg viewBox="0 0 200 230" aria-hidden="true" focusable="false">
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
#faLive [hidden]{display:none!important}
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
#faLive .fl-hide{position:absolute!important;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none}
#faLive .fl-prov{min-height:0}
#faLive #faLiveProvider{display:inline-flex!important;font-size:12px!important;padding:5px 10px!important;border-radius:999px!important;border:1px solid rgba(255,255,255,.18)!important;background:rgba(255,255,255,.06)!important;color:#a3adc2!important}
#faLive #faLiveProvider:empty{display:none!important}
#faLive .fl-tr{width:100%;max-width:360px;display:flex;flex-direction:column;gap:8px;flex:1 1 auto;min-height:0}
#faLive .fl-tr .fa-live-message{border-radius:18px;padding:10px 14px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);max-width:92%;align-self:flex-start}
#faLive .fl-tr .fa-live-message:has(.fa-live-speaker:where(:first-child)){}
#faLive .fl-tr .fa-live-speaker{display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#a3adc2;margin-bottom:2px}
#faLive .fl-tr .fa-live-answer{font-size:16px;line-height:1.45;color:#eef1f7;word-break:break-word}
#faLive[data-talk="1"] .fl-stage{width:112px;margin:10px 0 8px}
#faLive[data-talk="1"] .fl-hi,#faLive[data-talk="1"] .fl-big{display:none}
#faLive[data-talk="1"] .fl-wave,#faLive[data-talk="1"] .fl-wave svg{min-height:56px;height:56px}
#faLive .fl-err{color:#fca5a5;text-align:center;font-size:14px;max-width:320px}
#faLive button:focus-visible,#faLive input:focus-visible{outline:3px solid #fff;outline-offset:2px}
@media (max-height:640px){#faLive .fl-stage{width:120px;margin:14px 0 8px}#faLive .fl-wave,#faLive .fl-wave svg{min-height:70px;height:70px}}
@media (prefers-reduced-motion:reduce){#faLive *{animation:none!important}}
`;

let opener = null;

export async function openLive() {
  if (byId("faLive")) return;
  const V = window.FALiveVoice;
  if (!V || typeof V.start !== "function" || !window.FA_LIVE_VOICE_CONTEXT) { alert("Live conversation is not available in this version of the app."); return; }
  if (!window.FA_LIVE_VOICE_CONTEXT.isSignedIn?.()) { try { view = "auth"; render(); } catch (_) { alert("Please sign in to start a live conversation."); } return; }
  opener = opener && opener.isConnected ? opener : document.activeElement;
  if (!byId("faLiveCss")) { const st = document.createElement("style"); st.id = "faLiveCss"; st.textContent = CSS; document.head.append(st); }
  const o = document.createElement("div");
  o.id = "faLive";
  o.setAttribute("role", "dialog");
  o.setAttribute("aria-modal", "true");
  o.setAttribute("aria-labelledby", "faLiveTitle");
  o.dataset.state = "intro";
  o.innerHTML =
    '<div class="fl-top"><button type="button" id="flClose" class="fl-g fl-ib" aria-label="Close the live conversation">←</button>' +
    '<h1 id="faLiveTitle">Talk with Académie</h1><span class="fl-ib" aria-hidden="true"></span></div>' +
    '<div class="fl-body">' +
    '<div class="fl-stage"><div class="fl-disc"></div>' + ROBOT + '</div>' +
    '<div class="fl-intro" style="display:contents">' +
    '<h2 class="fl-big" style="margin-top:6px">Parle avec ton professeur</h2>' +
    '<p class="fl-sub">Speak French or English out loud. Académie listens, answers in its own voice and teaches you step by step. You can interrupt at any time.</p>' +
    '<div class="fl-tags"><span>Pronunciation</span><span>Grammar</span><span>Conversation</span></div>' +
    '<p class="fl-sub">Your microphone is only used while a conversation is open.</p></div>' +
    '<div class="fl-live" style="display:contents">' +
    '<p class="fl-hi" id="flHi"></p><h2 class="fl-big">Comment puis-je<br>t’aider ?</h2>' +
    '<div class="fl-chip fl-g" role="status" aria-live="polite"><i></i><span id="faLiveStatus">Ready</span></div>' +
    '<div class="fl-prov"><span id="faLiveProvider" class="mu"></span></div>' +
    '<div class="fl-wave"><div class="fl-wa">' + WAVE_A + '</div><div class="fl-wb">' + WAVE_B + '</div></div>' +
    '<div id="faLiveTranscript" class="fl-tr" aria-live="polite"></div>' +
    '</div></div>' +
    '<div class="fl-intro" style="padding:0 20px 22px;flex:none;display:flex;justify-content:center"><button type="button" class="fl-start" id="flStart">Start a conversation</button></div>' +
    '<div class="fl-live fl-ctl"><button type="button" class="fl-cb fl-g" id="flEnd" aria-label="End the conversation">End</button>' +
    '<button type="button" class="fl-mic" id="flMic" aria-label="Start or pause the microphone">' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/></svg></button>' +
    '<button type="button" class="fl-cb fl-g" id="flStyle" aria-label="Teaching style: guided lesson. Tap to switch to free chat.">Lesson</button></div>' +
    '<button type="button" id="faLiveStart" class="fl-hide" tabindex="-1" aria-hidden="true">Start</button>' +
    '<button type="button" id="faLiveStop" class="fl-hide" tabindex="-1" aria-hidden="true" disabled>Stop</button>' +
    '<select id="faLiveMode" class="fl-hide" tabindex="-1" aria-hidden="true"><option value="guided">Lesson</option><option value="conversation">Chat</option></select>';
  document.body.append(o);
  const prevOverflow = document.documentElement.style.overflow;
  document.documentElement.style.overflow = "hidden";
  const $ = id => byId(id);
  const setState = st => { o.dataset.state = st; };
  $("flHi").textContent = new Date().getHours() < 18 ? "Bonjour" : "Bonsoir";
  const tr = $("faLiveTranscript");
  new MutationObserver(() => { o.dataset.talk = tr.children.length ? "1" : "0"; try { tr.lastElementChild && tr.lastElementChild.scrollIntoView({ block: "nearest" }); } catch (_) {} }).observe(tr, { childList: true, subtree: true, characterData: true });
  const onState = ev => { if (byId("faLive") && ev.detail && ev.detail.state) setState(ev.detail.state); };
  window.addEventListener("fa-live-state", onState);
  function close() {
    window.removeEventListener("fa-live-state", onState);
    document.removeEventListener("keydown", onKey, true);
    try { V.stop(); } catch (_) {}
    document.documentElement.style.overflow = prevOverflow;
    o.remove();
    try { opener && opener.isConnected && opener.focus(); } catch (_) {}
  }
  const onKey = e => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
  document.addEventListener("keydown", onKey, true);
  o.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.id === "flClose" || b.id === "flEnd") { close(); return; }
    if (b.id === "flStart") { setState("thinking"); V.start(); return; }
    if (b.id === "flMic") {
      if (V.isActive()) { V.stop(); setState("idle"); $("faLiveStatus").textContent = "Paused. Tap the microphone to talk again"; }
      else { setState("thinking"); V.start(); }
      return;
    }
    if (b.id === "flStyle") {
      const m = $("faLiveMode"); m.value = m.value === "guided" ? "conversation" : "guided";
      b.textContent = m.value === "guided" ? "Lesson" : "Chat";
      b.setAttribute("aria-label", "Teaching style: " + (m.value === "guided" ? "guided lesson" : "free chat") + ". Tap to switch.");
    }
  });
  $("flStart").focus();
}

// ---------- entry points ----------
function ensureEntries() {
  const app = byId("app");
  const tutorBtn = byId("htutor");
  if (!app || !tutorBtn || byId("hlive") || !app.querySelector(".lv")) return;
  const anchor = tutorBtn.closest(".card");
  if (!anchor) return;
  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = '<button type="button" id="hlive" style="width:100%;min-height:48px">🎙️ Académie live · talk out loud</button><p class="mu" style="margin:8px 0 0">Speak with Académie, the robot tutor. It listens, answers out loud and corrects you.</p>';
  anchor.before(card);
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
