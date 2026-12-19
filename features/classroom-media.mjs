// Live video and audio for the classroom (LiveKit). The browser only ever receives a short-lived ticket
// from the "classroom-media" function; the function decides who may publish. Provider details stay in this file.
const LIB = "https://cdnjs.cloudflare.com/ajax/libs/livekit-client/2.5.7/livekit-client.esm.mjs";
let lib = null;
const loadLib = () => lib || (lib = import(LIB));
const call = (body) => api("/functions/v1/classroom-media", { m: "POST", body });
const M = { gen: 0, failAt: 0, room: null, sid: null, role: null, stage: null, host: false, busy: false, note: "" };

function paint() {
  const st = M.stage; if (!st) return;
  const n = st.querySelector(".rm-note"); if (n) n.textContent = M.note;
  const c = st.querySelector(".rm-ctl");
  if (c) {
    c.style.display = M.host && M.room ? "flex" : "none";
    const lp = M.room && M.room.localParticipant;
    const set = (k, on) => document.querySelectorAll('[data-md="' + k + '"]').forEach((b) => { b.classList.toggle("on", !!on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
    const canShare = !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia);
    document.querySelectorAll('[data-md="screen"]').forEach((sb) => { sb.style.display = canShare ? "" : "none"; });
    if (!canShare && M.host && !M.note) M.note = "Screen sharing works on a laptop or desktop browser, not on phones.";
    if (lp) { set("cam", lp.isCameraEnabled); set("mic", lp.isMicrophoneEnabled); set("screen", lp.isScreenShareEnabled); }
  }
  const v = st.querySelector(".rm-vids");
  st.classList.toggle("live", !!(v && v.children.length));
}
function attach(track) {
  const st = M.stage; if (!st) return;
  const el = track.attach();
  el.dataset.sid = track.sid || "";
  if (track.kind === "video") { el.setAttribute("playsinline", ""); el.muted = true; st.querySelector(".rm-vids").appendChild(el); }
  else { el.style.display = "none"; st.appendChild(el); }
  paint();
}
function detach(track) { track.detach().forEach((e) => e.remove()); paint(); }

export async function connect(sessionId, stage, host) {
  if (M.sid === sessionId && M.stage === stage) return;
  if (!M.sid && Date.now() - M.failAt < 15000) return;
  await disconnect();
  const gen = ++M.gen;
  M.sid = sessionId; M.stage = stage; M.host = !!host; M.note = "Connecting to the live lecture…";
  paint();
  try {
    const [{ Room, RoomEvent }, t] = await Promise.all([loadLib(), call({ session_id: sessionId })]);
    if (M.gen !== gen) return;
    const room = new Room({ adaptiveStream: true, dynacast: true });
    room.on(RoomEvent.TrackSubscribed, (tr) => attach(tr));
    room.on(RoomEvent.TrackUnsubscribed, (tr) => { detach(tr); M.note = host ? "" : "Waiting for the lecturer's camera…"; paint(); });
    room.on(RoomEvent.LocalTrackPublished, (pub) => { if (pub.track && pub.track.kind === "video") attach(pub.track); paint(); });
    room.on(RoomEvent.LocalTrackUnpublished, (pub) => { if (pub.track) detach(pub.track); paint(); });
    room.on(RoomEvent.AudioPlaybackStatusChanged, () => { const b = stage.querySelector('[data-md="sound"]'); if (b) b.style.display = room.canPlaybackAudio ? "none" : "inline-block"; });
    room.on(RoomEvent.Disconnected, () => { if (M.room === room && M.gen === gen) { M.room = null; M.sid = null; M.note = "Connection lost. Reconnecting…"; paint(); setTimeout(() => { if (M.gen === gen) { M.failAt = 0; connect(sessionId, stage, host).catch(() => {}); } }, 2500); } });
    await room.connect(t.url, t.token);
    M.room = room; M.role = t.role;
    M.note = host ? "You are live. Turn on your camera and microphone." : t.role === "speaker" ? "" : "Waiting for the lecturer's camera…";
    if (t.role === "speaker") { try { await room.localParticipant.setMicrophoneEnabled(true); } catch (_) { M.note = "Allow the microphone to speak."; } }
    if (!room.canPlaybackAudio) { const b = stage.querySelector('[data-md="sound"]'); if (b) b.style.display = "inline-block"; }
    paint();
  } catch (e) {
    M.room = null; M.sid = null; M.stage = stage; M.failAt = Date.now();
    M.note = (e && e.message) || "Could not connect to live video.";
    if (/not live/i.test(M.note)) M.note = "This lecture is not live yet.";
    if (/invalid token|signal connection|unauthor/i.test(M.note) && host) {
      try {
        const d = await call({ action: "diag" });
        M.note = "LiveKit refused the ticket. Check: address " + (d.url_ok ? "looks right" : "is wrong (" + d.url_host + ")") + "; key " + (d.key_starts_API ? "starts with API" : "does not start with API") + " (" + d.key_len + " chars); secret " + d.secret_len + " chars; LiveKit replied " + d.livekit_status + (d.livekit_status === 200 ? " (keys are valid)" : " (key and secret do not match this project)") + ".";
      } catch (_) {}
    }
    paint();
  }
}
export async function disconnect() {
  M.gen++;
  const r = M.room; M.room = null; M.sid = null;
  if (M.stage) { M.stage.querySelectorAll("video,audio").forEach((e) => e.remove()); M.stage.classList.remove("live"); }
  M.stage = null; M.role = null;
  if (r) { try { await r.disconnect(); } catch (_) {} }
}
// Student: reconnect when the lecturer approves or ends a speaking turn.
export async function setSpeaking(on) {
  if (!M.room || M.host) return;
  if ((M.role === "speaker") === !!on) return;
  const sid = M.sid, st = M.stage; await disconnect(); await connect(sid, st, false);
}
export async function toggle(kind) {
  const r = M.room; if (!r || M.busy) return; M.busy = true;
  try {
    const lp = r.localParticipant;
    if (kind === "cam") await lp.setCameraEnabled(!lp.isCameraEnabled);
    else if (kind === "mic") await lp.setMicrophoneEnabled(!lp.isMicrophoneEnabled);
    else if (kind === "screen") { if (!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia)) throw new Error("NoScreen"); await lp.setScreenShareEnabled(!lp.isScreenShareEnabled, { audio: true }); }
    else if (kind === "sound") await r.startAudio();
  } catch (e) { M.note = /NoScreen/.test(String(e && e.message)) ? "Screen sharing works on a laptop or desktop browser, not on phones." : /denied|permission|NotAllowed/i.test(String(e && e.message)) ? "Allow camera, microphone or screen access in your browser." : "That did not work. Please try again."; }
  M.busy = false; paint();
}
export const revokeMedia = (sid, student) => call({ action: "revoke", session_id: sid, student_id: student }).catch(() => {});
export const endMedia = (sid) => call({ action: "end", session_id: sid }).catch(() => {});
export const stageHtml = (host) => '<div id="rmStage" class="rm-stage"><div class="rm-vids"></div><div class="rm-note"></div>' +
  '<div class="rm-ctl" style="display:none">' + (host ? '<button class="rm-md" data-md="cam">Camera</button><button class="rm-md" data-md="mic">Mic</button><button class="rm-md" data-md="screen">Share screen</button>' : "") + "</div>" +
  '<button class="rm-md" data-md="sound" style="display:none">Tap to hear the lecture</button></div>';

export const state = () => ({ connected: !!M.room, note: M.note });
