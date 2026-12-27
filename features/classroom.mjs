// University classroom (Milestone 1): courses, timetable, live sessions, attendance, hand raising,
// written questions, polls, announcements and materials. Control plane only: live video comes in a later phase.
// All permission decisions are enforced by the database (row level security and RPC functions).
import * as MD from "./classroom-media.mjs";
import * as SL from "./classroom-slides.mjs";
import * as DK from "./classroom-desk.mjs";
import * as AD from "./classroom-admin.mjs";
import * as QZ from "./classroom-quiz.mjs";
const E = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const app = () => document.getElementById("app");
const q = (s) => app().querySelector(s);
const R = { scr: "home", sid: null, timer: null, courses: [], busy: false };
const SLOTS = [8, 10, 12, 14];
const when = (iso) => { try { return new Date(iso).toLocaleString([], { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); } catch (_) { return ""; } };
const clock = (iso) => { try { return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); } catch (_) { return ""; } };
const me = () => (AUTH && AUTH.user ? AUTH.user.id : "");
const lect = () => { try { return (typeof isLect === "function" && isLect()) || AD.isAdmin(); } catch (_) { return false; } };
const nm = (p) => E((p && p.full_name) || "Student");
const rpc = (name, body) => api("/rest/v1/rpc/" + name, { m: "POST", body });
const friendly = (e) => {
  const m = (e && e.message) || String(e || "");
  if (/duplicate key/i.test(m)) return "That slot is already taken for this course. Pick another time.";
  if (/row-level security|not allowed/i.test(m)) return "You do not have permission to do that.";
  if (/not live|not enrolled/i.test(m)) return "This lecture is not live, or you are not enrolled in its course.";
  return m;
};
function stop() { if (R.timer) { clearInterval(R.timer); R.timer = null; } MD.disconnect(); try { app().classList.remove("rm-wideapp", "rm-dk-on", "rm-st-on"); delete app().dataset.sheet; } catch (_) {} }
function go(scr, sid) { stop(); R.scr = scr; R.sid = sid || null; if (typeof render === "function") { view = "room"; render(); } }
function top(title, sub, back) {
  return '<div class="rm-top">' + (back ? '<button class="rm-back" data-rm="back" aria-label="Back">&#8249;</button>' : "") + '<div style="flex:1;min-width:0"><h1>' + E(title) + "</h1>" + (sub ? '<div class="rm-sub">' + E(sub) + "</div>" : "") + "</div></div>";
}
function err(msg) { const n = q("#rmErr"); if (n) n.textContent = msg || ""; }

/* ---------- entry ---------- */
export function roomView() {
  const a = app(); if (!a) return;
  if (!AUTH) { a.innerHTML = top("Live classes", "", true) + '<div class="rm-card">Sign in to see your lectures.</div>'; return; }
  if (R.scr === "lecture") return lectureView();
  if (R.scr === "control") return controlView();
  if (R.scr === "timetable") return AD.timetableView();
  if (R.scr === "course") return AD.courseView();
  if (R.scr === "admin" || (R.scr === "home" && AD.isAdmin() && !R.asLect)) return AD.adminView();
  return lect() ? lecturerHome() : studentHome();
}

/* ---------- student ---------- */
async function studentHome() {
  const a = app(); stop();
  a.innerHTML = top("Live classes", "Your lectures and timetable", true) + '<div class="rm-body"><div id="rmErr" class="rm-err"></div><div id="rmList" class="rm-muted">Loading…</div>' +
    '<div class="rm-card"><b>Join a course</b><div class="rm-row"><input class="rm-in" id="rmCode" placeholder="Course code" autocapitalize="characters"><button class="rm-btn" data-rm="joincourse">Join</button></div></div></div>';
  try {
    const [ses, ann] = await Promise.all([
      api("/rest/v1/class_sessions?select=id,topic,starts_at,ends_at,status,courses(code,title)&status=in.(scheduled,live)&order=starts_at.asc&limit=50"),
      api("/rest/v1/class_announcements?select=body,created_at,courses(code)&order=created_at.desc&limit=3")]);
    const mine = await api("/rest/v1/course_enrollments?select=courses(id,code,title)").catch(() => []);
    const live = ses.filter((s) => s.status === "live"), next = ses.filter((s) => s.status !== "live");
    let h = "";
    live.forEach((s) => { h += '<div class="rm-hero"><div class="rm-live">LIVE NOW</div><div class="rm-title">' + E(s.courses ? s.courses.code : "") + " · " + E(s.topic) + '</div><button class="rm-btn light" data-rm="enter" data-id="' + E(s.id) + '">Join the lecture</button></div>'; });
    if (next.length) h += '<h2 class="rm-h2">Upcoming</h2>' + next.map((s) => '<div class="rm-card"><b>' + E(s.courses ? s.courses.code : "") + " · " + E(s.topic) + '</b><div class="rm-sub">' + E(when(s.starts_at)) + " to " + E(clock(s.ends_at)) + "</div></div>").join("");
    h = '<button class="rm-btn" data-ad="open" data-s="timetable" style="width:100%;margin-bottom:6px">Open my timetable</button>' + h;
    if (mine.length) h += '<h2 class="rm-h2">My courses</h2>' + mine.filter((x) => x.courses).map((x) => '<div class="rm-card"><div class="rm-row"><b style="flex:1">' + E(x.courses.code) + " · " + E(x.courses.title) + '</b><button class="rm-btn ghost" data-ad="open" data-s="course" data-id="' + E(x.courses.id) + '">Modules and recordings</button></div></div>').join("");
    if (!ses.length) h += '<div class="rm-card rm-muted">No lectures yet. Join a course with its code, and your lectures will appear here.</div>';
    if (ann.length) h += '<h2 class="rm-h2">Announcements</h2>' + ann.map((x) => '<div class="rm-card"><div class="rm-sub">' + E(x.courses ? x.courses.code : "") + " · " + E(when(x.created_at)) + "</div>" + E(x.body) + "</div>").join("");
    q("#rmList").outerHTML = '<div id="rmList">' + h + "</div>";
  } catch (e) { q("#rmList").textContent = "Could not load lectures: " + friendly(e); }
}

async function lectureView() {
  const a = app(); stop(); a.classList.add("rm-st-on"); R.slidesOnly = false; R.mediaOk = undefined;
  a.innerHTML = '<div class="st">' + top("Lecture", "", true) + '<div class="rm-body"><div id="rmErr" class="rm-err"></div>' +
    MD.stageHtml(false).replace('<div class="rm-vids">', SL.slideHtml(false) + '<div class="rm-vids">') +
    '<div id="rmHand" class="rm-card"></div><div id="rmPoll"><div id="rmQuizBox"></div><div id="rmPollBox"></div></div>' +
    '<div class="rm-card" id="rmAskCard"><b>Ask a question</b><textarea class="rm-in" id="rmQtext" rows="2" maxlength="500" placeholder="Type your question"></textarea><label class="rm-chk"><input type="checkbox" id="rmAnon"> Ask anonymously</label><button class="rm-btn" data-rm="ask">Send question</button></div>' +
    '<div id="rmQs"></div><div id="rmMat"></div></div>' + DK.stNav() + '</div>';
  try { await rpc("join_class_session", { p_id: R.sid }); } catch (e) { err(friendly(e)); }
  await refreshLecture(true); R.timer = setInterval(() => { if (view !== "room" || R.scr !== "lecture") return stop(); refreshLecture(); }, 4000 + Math.floor(Math.random() * 2000));
}
async function refreshLecture(first) {
  // Light refresh (3 queries) most of the time, full refresh (6 queries) every 4th tick, to keep database load low for big classes.
  if (!first && document.hidden) return;
  R.lt = first ? 0 : (R.lt || 0) + 1; const heavy = R.lt % 4 === 0;
  const id = R.sid, now = encodeURIComponent(new Date().toISOString());
  try {
    const [s, hands, perms, feed, polls, mats] = await Promise.all([
      api("/rest/v1/class_sessions?id=eq." + id + "&select=status,topic,slides,slide_index,courses(code,title)"),
      api("/rest/v1/hand_raises?session_id=eq." + id + "&student_id=eq." + me() + "&status=in.(waiting,approved)&select=id,status,created_at&order=created_at.asc"),
      api("/rest/v1/speaker_permissions?session_id=eq." + id + "&student_id=eq." + me() + "&revoked_at=is.null&expires_at=gt." + now + "&select=id,expires_at"),
      heavy ? rpc("class_question_feed", { p_session: id }) : null,
      heavy ? api("/rest/v1/class_polls?session_id=eq." + id + "&status=eq.open&select=id,question,options&order=created_at.desc&limit=1") : null,
      heavy ? api("/rest/v1/lecture_materials?select=title,url&order=created_at.desc&limit=8") : null]);
    const ses = s && s[0]; if (!ses) return;
    const t = q(".rm-top h1"); if (t) t.textContent = (ses.courses ? ses.courses.code + " · " : "") + ses.topic;
    const hd = q("#rmHand"); if (!hd) return;
    SL.show(q("#rmStage"), ses);
    if (ses.status === "live") {
      if (R.mediaOk === undefined || heavy) { try { const ms = await rpc("media_status", {}); R.mediaOk = !!ms.allowed; } catch (_) {} }
      const noVid = R.slidesOnly || R.mediaOk === false;
      if (noVid) {
        MD.disconnect();
        const nt = q("#rmStage .rm-note"); if (nt) nt.textContent = R.mediaOk === false ? "Live video is paused to stay inside this month's free limit. Slides, questions and polls still work." : "Slides only. Tap Watch live video to join the camera.";
      } else { MD.connect(id, q("#rmStage"), false); MD.setSpeaking(perms.length > 0); }
      const vb = q('[data-rm="vid"]'); if (vb) { vb.textContent = R.slidesOnly ? "Watch live video" : "Slides only (save data)"; vb.style.display = R.mediaOk === false ? "none" : ""; }
    } else MD.disconnect();
    if (ses.status !== "live") { hd.innerHTML = "<b>" + (ses.status === "ended" ? "This lecture has ended." : "The lecturer has not started yet.") + "</b>"; }
    else if (perms.length) hd.innerHTML = '<div class="rm-ok"><b>You may speak</b><div class="rm-sub">The lecturer approved your turn until ' + E(clock(perms[0].expires_at)) + ".</div></div>";
    else if (hands.length) hd.innerHTML = '<div class="rm-wait"><b>Your hand is raised</b><div class="rm-sub">' + (hands[0].status === "waiting" ? "Waiting for the lecturer to answer." : "Your turn has ended.") + '</div><button class="rm-btn ghost" data-rm="lower">Lower hand</button></div>';
    else hd.innerHTML = '<div class="rm-row"><div style="flex:1"><b>Want to speak?</b><div class="rm-sub">The lecturer decides who gets the microphone.</div></div><button class="rm-btn" data-rm="raise">Raise hand</button></div>';
    if (heavy) {
    q("#rmQs").innerHTML = feed.length ? '<h2 class="rm-h2">Questions</h2>' + feed.map((x) => '<div class="rm-card"><div class="rm-sub">' + (x.mine ? "You" : E(x.author_name || "Anonymous")) + " · " + E(clock(x.created_at)) + "</div>" + E(x.body) + (x.answer ? '<div class="rm-answer"><b>Lecturer:</b> ' + E(x.answer) + "</div>" : "") + "</div>").join("") : "";
    const pl = q("#rmPollBox");
    if (polls.length) {
      const p = polls[0], mine = await api("/rest/v1/poll_responses?poll_id=eq." + p.id + "&student_id=eq." + me() + "&select=choice");
      pl.innerHTML = '<div class="rm-card"><b>Poll</b><div style="margin:6px 0">' + E(p.question) + "</div>" + (mine.length ? '<div class="rm-sub">Thanks, your answer was sent.</div>' : p.options.map((o, i) => '<button class="rm-opt" data-rm="vote" data-poll="' + E(p.id) + '" data-i="' + i + '">' + E(o) + "</button>").join("")) + "</div>";
    } else pl.innerHTML = "";
    { const pb = q("#stPollN"); if (pb) { pb.style.display = polls.length ? "inline-flex" : "none"; pb.textContent = polls.length ? "1" : ""; } }
    q("#rmMat").innerHTML = mats.length ? '<h2 class="rm-h2">Materials</h2>' + mats.map((m) => '<div class="rm-card"><a href="' + E(m.url) + '" target="_blank" rel="noopener">' + E(m.title) + "</a></div>").join("") : "";
    }
    QZ.paintStudent().catch(() => {});
  } catch (e) { err(friendly(e)); }
}

/* ---------- lecturer ---------- */
async function lecturerHome() {
  const a = app(); stop();
  a.innerHTML = top("Classroom", "Courses, timetable and lectures", true) + '<div class="rm-body"><div id="rmErr" class="rm-err"></div><div id="rmList" class="rm-muted">Loading…</div></div>';
  try {
    const [courses, ses] = await Promise.all([
      api("/rest/v1/courses?select=id,code,title,join_code&order=created_at.desc"),
      api("/rest/v1/class_sessions?select=id,topic,starts_at,ends_at,status,courses(code)&status=in.(scheduled,live)&order=starts_at.asc&limit=50")]);
    R.courses = courses;
    const day = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
    let h = ses.map((s) => '<div class="rm-card"><div class="rm-row"><div style="flex:1;min-width:0"><b>' + E(s.courses ? s.courses.code : "") + " · " + E(s.topic) + '</b><div class="rm-sub">' + E(when(s.starts_at)) + " to " + E(clock(s.ends_at)) + (s.status === "live" ? ' · <span class="rm-livetag">LIVE</span>' : "") + "</div></div></div>" +
      '<div class="rm-row" style="margin-top:8px">' + (s.status === "live" ? '<button class="rm-btn" data-rm="control" data-id="' + E(s.id) + '">Open control room</button>' : '<button class="rm-btn" data-rm="start" data-id="' + E(s.id) + '">Start lecture</button><button class="rm-btn ghost" data-rm="cancel" data-id="' + E(s.id) + '">Delete</button>') + "</div></div>").join("");
    if (!ses.length) h = '<div class="rm-card rm-muted">No lectures scheduled yet.</div>';
    h = (AD.isAdmin() ? '<button class="rm-btn ghost" data-ad="adminview" style="width:100%;margin-bottom:6px">Back to admin view</button>' : '') + '<button class="rm-btn" data-ad="open" data-s="timetable" style="width:100%;margin-bottom:6px">Open my timetable</button><h2 class="rm-h2">Lectures</h2>' + h;
    h += '<h2 class="rm-h2">Schedule a lecture</h2><div class="rm-card">' + (courses.length ?
      '<label class="rm-l" for="rmC">Course</label><select class="rm-in" id="rmC">' + courses.map((c) => '<option value="' + E(c.id) + '">' + E(c.code) + " · " + E(c.title) + "</option>").join("") + "</select>" +
      '<label class="rm-l" for="rmT">Topic</label><input class="rm-in" id="rmT" placeholder="Lecture topic">' +
      '<div class="rm-row"><div style="flex:1"><label class="rm-l" for="rmD">Date</label><input class="rm-in" id="rmD" type="date" value="' + day + '"></div><div style="flex:1"><label class="rm-l" for="rmS">Slot</label><select class="rm-in" id="rmS">' + SLOTS.map((x, i) => '<option value="' + (i + 1) + '">Slot ' + (i + 1) + " · " + String(x).padStart(2, "0") + ":00</option>").join("") + "</select></div></div>" +
      '<label class="rm-l" for="rmL">Length</label><select class="rm-in" id="rmL"><option value="1">1 hour</option><option value="2">2 hours</option><option value="3">3 hours</option></select>' +
      '<button class="rm-btn" data-rm="schedule" style="width:100%;margin-top:10px">Schedule lecture</button>' : '<div class="rm-muted">Create a course first.</div>') + "</div>";
    h += '<h2 class="rm-h2">Your courses</h2>' + courses.map((c) => '<div class="rm-card"><b>' + E(c.code) + " · " + E(c.title) + '</b><div class="rm-sub">Students join with the code <b class="rm-code">' + E(c.join_code) + '</b></div><button class="rm-btn ghost" data-ad="open" data-s="course" data-id="' + E(c.id) + '" style="margin-top:6px">Modules and recordings</button></div>').join("");
    h += '<div class="rm-card"><b>New course</b><div class="rm-row"><input class="rm-in" id="rmNc" placeholder="Code, e.g. FRE101" style="flex:1"><input class="rm-in" id="rmNt" placeholder="Title" style="flex:2"></div><button class="rm-btn" data-rm="newcourse" style="margin-top:8px">Create course</button></div>';
    q("#rmList").outerHTML = '<div id="rmList">' + h + "</div>";
  } catch (e) { q("#rmList").textContent = "Could not load: " + friendly(e); }
}

async function controlView() {
  const a = app(); stop(); R.side = null; R.sideAt = 0; a.classList.add("rm-wideapp", "rm-dk-on"); delete a.dataset.sheet;
  const meName = (typeof PROF !== "undefined" && PROF && (PROF.full_name || PROF.name)) || "Lecturer", meAv = (typeof S !== "undefined" && S && S.avatar) || "";
  a.innerHTML = '<div class="dk">' + DK.mbHead(meAv, meName) + DK.side() + DK.top(meName, meAv) + DK.bar() + top("Control room", "", true) + '<div class="rm-body rm-ctl2"><div id="rmErr" class="rm-err"></div>' +
    '<div class="ca-main">' + MD.stageHtml(true).replace('<div class="rm-vids">', SL.slideHtml(true) + '<div class="rm-vids">') + '<div id="rmStats" class="rm-stats"></div>' +
    SL.panelHtml() + '<div class="rm-card" id="rmQueueCard"><b>Speaking queue</b><div id="rmQueue" class="rm-muted">Loading…</div></div>' +
    '<div class="rm-card" id="rmQCard"><b>Written questions</b><div id="rmQs" class="rm-muted"></div></div>' +
    '<div class="rm-card" id="rmPollCard"><b>Live poll results</b><div id="rmPolls"></div><details id="rmPollNew"><summary>Launch a poll</summary><input class="rm-in" id="rmPq" placeholder="Question"><input class="rm-in" id="rmPo1" placeholder="Option 1"><input class="rm-in" id="rmPo2" placeholder="Option 2"><input class="rm-in" id="rmPo3" placeholder="Option 3 (optional)"><button class="rm-btn" data-rm="poll">Launch poll</button></details>' + QZ.lectHtml() + '</div>' +
    '<div class="rm-card" id="rmShareCard"><b>Share with the class</b><textarea class="rm-in" id="rmAnn" rows="2" maxlength="1000" placeholder="Announcement"></textarea><button class="rm-btn" data-rm="announce">Post announcement</button><input class="rm-in" id="rmMt" placeholder="Material title" style="margin-top:10px"><input class="rm-in" id="rmMu" placeholder="https:// link" inputmode="url"><button class="rm-btn" data-rm="material">Share link</button></div>' +
    '<div class="rm-card" id="rmResCard"><b>Resources shared</b><div id="rmRes" class="rm-muted">None yet.</div></div>' +
    '<button class="rm-btn danger" id="rmEndBtn" data-rm="end" style="width:100%">End lecture for everyone</button></div>' +
    '<div class="ca-right"><div class="rm-card" id="rmPartCard"><b>Participants <span id="dkOnline" class="dk-online"></span> <span id="rmAttN" class="rm-sub"></span></b><div id="dkStack" class="dk-stack"></div><div id="rmAtt" class="rm-pres"></div></div>' +
    '<div class="rm-card"><b>Engagement</b><div id="rmEng" class="rm-eng"></div></div>' +
    '<div class="rm-card" id="rmNotesCard"><b>Instructor notes</b><textarea class="rm-in" id="rmNotes" rows="5" placeholder="Private notes for this lecture. Saved on this device only."></textarea></div></div>' +
    '<div class="ca-left"><div class="rm-card"><b id="rmLTitle">Lecture</b><div id="rmLInfo" class="rm-sub"></div></div>' +
    '<div class="rm-card"><b>Quick actions</b><button class="rm-btn" data-rm="jump" data-t="rmPollNew">Launch poll</button><button class="rm-btn ghost" data-rm="jump" data-t="rmShareCard">Share document</button></div>' +
    '<div class="rm-card"><b>Course lectures</b><div id="rmCL" class="rm-muted"></div></div></div></div>' + DK.mbMid() + DK.mbAnn() + DK.mbNav() + '</div>';
  try { const nt = q("#rmNotes"); nt.value = localStorage.getItem("fa_notes_" + R.sid) || ""; nt.addEventListener("input", () => { try { localStorage.setItem("fa_notes_" + R.sid, nt.value); } catch (_) {} }); } catch (_) {}
  await refreshControl(); R.timer = setInterval(() => { if (view !== "room" || R.scr !== "control") return stop(); refreshControl(); }, 3500);
}
async function refreshControl() {
  const id = R.sid, now = encodeURIComponent(new Date().toISOString());
  try {
    const [s, hands, perms, qs, att, polls] = await Promise.all([
      api("/rest/v1/class_sessions?id=eq." + id + "&select=status,topic,started_at,starts_at,ends_at,course_id,slides,slide_index,courses(code,title)"),
      api("/rest/v1/hand_raises?session_id=eq." + id + "&status=eq.waiting&select=id,student_id,note,created_at,profiles!hand_raises_student_id_fkey(full_name)&order=created_at.asc"),
      api("/rest/v1/speaker_permissions?session_id=eq." + id + "&revoked_at=is.null&expires_at=gt." + now + "&select=id,student_id,expires_at,profiles!speaker_permissions_student_id_fkey(full_name)"),
      api("/rest/v1/class_questions?session_id=eq." + id + "&hidden=eq.false&select=id,body,answer,anonymous,created_at,profiles!class_questions_student_id_fkey(full_name)&order=created_at.desc&limit=50"),
      api("/rest/v1/class_attendance?session_id=eq." + id + "&select=student_id,joined_at,profiles!class_attendance_student_id_fkey(full_name)&order=joined_at.asc"),
      api("/rest/v1/class_polls?session_id=eq." + id + "&select=id,question,options,status&order=created_at.desc&limit=3")]);
    const ses = s && s[0]; if (!ses) return; R.courseId = ses.course_id;
    const t = q(".rm-top h1"); if (t) t.textContent = "Control room"; const sb = q(".rm-top .rm-sub"); if (sb) sb.textContent = (ses.courses ? ses.courses.code + " · " : "") + ses.topic + (ses.status !== "live" ? " (" + ses.status + ")" : "");
    if (ses.status === "live") MD.connect(id, q("#rmStage"), true); else MD.disconnect();
    R.ses = ses; SL.show(q("#rmStage"), ses); SL.paintInfo(ses); SL.paintThumbs(ses); DK.paint(ses, MD.state());
    const open = qs.filter((x) => !x.answer).length;
    q("#rmStats").innerHTML = [["Present", att.length], ["Hands up", hands.length], ["Questions", open], ["Speaking", perms.length]].map((x) => '<div class="rm-stat"><b>' + x[1] + "</b><span>" + x[0] + "</span></div>").join("");
    q("#rmQueue").innerHTML = (perms.map((p) => '<div class="rm-row rm-ok"><div style="flex:1"><b>' + nm(p.profiles) + '</b><div class="rm-sub">Speaking until ' + E(clock(p.expires_at)) + '</div></div><button class="rm-btn ghost" data-rm="revoke" data-id="' + E(p.id) + '" data-st="' + E(p.student_id) + '">End turn</button></div>').join("")) +
      (hands.map((h) => '<div class="rm-item"><b>' + nm(h.profiles) + "</b>" + (h.note ? '<div class="rm-sub">' + E(h.note) + "</div>" : "") + '<div class="rm-row"><button class="rm-btn" data-rm="approve" data-id="' + E(h.id) + '">Approve</button><button class="rm-btn ghost" data-rm="decline" data-id="' + E(h.id) + '">Decline</button></div></div>').join("")) || (perms.length ? "" : "No raised hands.");
    const qsEl = q("#rmQs"), typing = document.activeElement && document.activeElement.classList.contains("rm-ans");
    if (!typing) qsEl.innerHTML = qs.length ? qs.map((x) => '<div class="rm-item"><div class="rm-sub">' + (x.anonymous ? "Anonymous" : nm(x.profiles)) + " · " + E(clock(x.created_at)) + "</div>" + E(x.body) + (x.answer ? '<div class="rm-answer"><b>You:</b> ' + E(x.answer) + "</div>" : '<div class="rm-row"><input class="rm-in rm-ans" id="ans' + E(x.id) + '" placeholder="Your answer" style="flex:1"><button class="rm-btn" data-rm="answer" data-id="' + E(x.id) + '">Answer</button></div>') + '<button class="rm-link" data-rm="hide" data-id="' + E(x.id) + '">Hide</button></div>').join("") : "No questions yet.";
    q("#rmAttN").textContent = ""; q("#dkOnline").textContent = "Online: " + att.length;
    q("#dkStack").innerHTML = att.slice(0, 4).map((x) => '<span class="rm-av">' + E(((x.profiles && x.profiles.full_name) || "S").trim().charAt(0).toUpperCase()) + "</span>").join("") + (att.length > 4 ? '<span class="dk-more">+' + (att.length - 4) + "</span>" : "");
    const hs = new Set(hands.map((h) => h.student_id)), sp = new Set(perms.map((x) => x.student_id));
    const rank = (x) => (sp.has(x.student_id) ? 0 : hs.has(x.student_id) ? 1 : 2);
    q("#rmAtt").innerHTML = att.slice().sort((x, y) => rank(x) - rank(y)).map((x) => '<div class="rm-row"><span class="rm-av">' + E(((x.profiles && x.profiles.full_name) || "S").trim().charAt(0).toUpperCase()) + '</span><span style="flex:1;min-width:0">' + nm(x.profiles) + '</span>' + (sp.has(x.student_id) ? '<span class="rm-badge sp">Speaking</span>' : hs.has(x.student_id) ? '<span class="rm-badge hd">Hand raised</span>' : '<span class="rm-badge">Online</span>') + "</div>").join("") || '<div class="rm-muted">Nobody has joined yet.</div>';
    q("#rmLTitle").textContent = (ses.courses ? ses.courses.code + " · " : "") + ses.topic;
    q("#rmLInfo").textContent = ses.status === "live" ? "Live now" + (ses.started_at ? " since " + clock(ses.started_at) : "") : "Status: " + ses.status;
    if (!R.side || Date.now() - R.sideAt > 15000) {
      R.sideAt = Date.now();
      try {
        const [enr, cl, res] = await Promise.all([
          api("/rest/v1/course_enrollments?course_id=eq." + ses.course_id + "&select=student_id"),
          api("/rest/v1/class_sessions?course_id=eq." + ses.course_id + "&select=id,topic,starts_at,status&order=starts_at.asc&limit=12"),
          api("/rest/v1/lecture_materials?course_id=eq." + ses.course_id + "&select=title,url&order=created_at.desc&limit=8")]);
        R.side = { enr: enr.length, cl, res };
      } catch (_) { R.side = R.side || { enr: 0, cl: [], res: [] }; }
    }
    const sd = R.side || { enr: 0, cl: [], res: [] };
    q("#rmCL").innerHTML = sd.cl.map((x) => '<div class="rm-row"><span style="flex:1;min-width:0">' + E(x.topic) + '<div class="rm-sub">' + E(when(x.starts_at)) + '</div></div>' + (x.id === id ? '<span class="rm-badge sp">This one</span>' : x.status === "live" ? '<span class="rm-badge hd">Live</span>' : "")+ "</div>").join("") || "No lectures.";
    q("#rmRes").innerHTML = sd.res.map((m) => '<div><a href="' + E(m.url) + '" target="_blank" rel="noopener">' + E(m.title) + "</a></div>").join("") || "None yet.";
    let ph = "", pollN = 0;
    if (polls.length) {
      const rs = await api("/rest/v1/poll_responses?poll_id=in.(" + polls.map((p) => p.id).join(",") + ")&select=poll_id,choice"); pollN = rs.filter((r) => r.poll_id === polls[0].id).length;
      ph = polls.map((p) => { const mine = rs.filter((r) => r.poll_id === p.id), tot = mine.length || 1; return '<div class="rm-item"><div>' + E(p.question) + (p.status === "open" ? ' <button class="rm-link" data-rm="closepoll" data-id="' + E(p.id) + '">Close</button>' : ' <span class="rm-sub">closed</span>') + "</div>" + p.options.map((o, i) => { const n = mine.filter((r) => r.choice === i).length; return '<div class="rm-bar"><span>' + E(o) + '</span><i style="width:' + Math.round(n / tot * 100) + '%"></i><em>' + n + "</em></div>"; }).join("") + "</div>"; }).join("");
    }
    q("#rmPolls").innerHTML = ph;
    q("#rmEng").innerHTML = [["Attendees", att.length], ["Questions", qs.length], ["Poll responses", polls.length ? pollN : 0], ["Raised hands", hands.length], ["Speaking now", perms.length], ["Attendance", sd.enr ? Math.min(100, Math.round(att.length * 100 / sd.enr)) + "%" : "–"]].map((x) => '<div class="rm-stat"><b>' + x[1] + "</b><span>" + x[0] + "</span></div>").join("");
    DK.paintMobile({ att, hands, qs, perms, enr: sd.enr, pollN: polls.length ? pollN : 0 });
    QZ.paintLect().catch(() => {});
  } catch (e) { err(friendly(e)); }
}

/* ---------- actions ---------- */
async function act(btn) {
  const a = btn.dataset.rm, id = btn.dataset.id; if (R.busy) return; R.busy = true; err("");
  try {
    if (a === "back") { if (R.scr === "home") { view = "home"; render(); } else go("home"); }
    else if (a === "jump") { const t = document.getElementById(btn.dataset.t); if (t) { if (t.tagName === "DETAILS") t.open = true; t.scrollIntoView({ behavior: "smooth", block: "center" }); } }
    else if (a === "noop") { /* current page */ }
    else if (a === "sheet") { app().dataset.sheet = btn.dataset.s; }
    else if (a === "sheet-x") { delete app().dataset.sheet; }
    else if (a === "mb-announce") { const iv = q("#mbAnnIn"); if (iv && iv.value.trim()) { q("#rmAnn").value = iv.value; iv.value = ""; q('[data-rm="announce"]').click(); } }
    else if (a === "acct") { view = "acct"; render(); }
    else if (a === "fs") { const st = q("#rmStage"); if (document.fullscreenElement) document.exitFullscreen(); else if (st && st.requestFullscreen) st.requestFullscreen(); }
    else if (a === "sl-go") { await SL.go(R.sid, Number(btn.dataset.i)); await refreshControl(); }
    else if (a === "sl-toggle") { const sv = R.ses || {}, n = (sv.slides || []).length; if (!n) { const t = document.getElementById("rmSlideCard"); if (t) t.scrollIntoView({ behavior: "smooth", block: "center" }); throw new Error("Add slide pictures first."); } await SL.go(R.sid, sv.slide_index >= 0 ? -1 : 0); await refreshControl(); }
    else if (a === "sl-next" || a === "sl-prev" || a === "sl-hide" || a === "sl-clear") {
      const sv = R.ses || {}, n = (sv.slides || []).length;
      if (!n) throw new Error("Add slide pictures first.");
      if (a === "sl-clear") { if (confirm("Remove all slides?")) { await SL.clear(R.sid, sv.slides); await refreshControl(); } }
      else { const i = a === "sl-hide" ? -1 : a === "sl-next" ? Math.min(n - 1, (sv.slide_index < 0 ? -1 : sv.slide_index) + 1) : Math.max(0, (sv.slide_index < 0 ? 1 : sv.slide_index) - 1); await SL.go(R.sid, i); await refreshControl(); }
    }
    else if (a === "enter") go("lecture", id);
    else if (a === "control") go("control", id);
    else if (a === "start") { await rpc("start_class_session", { p_id: id }); go("control", id); }
    else if (a === "cancel") { if (confirm("Delete this lecture?")) { await api("/rest/v1/class_sessions?id=eq." + id, { m: "DELETE", h: { Prefer: "return=minimal" } }); go("home"); } }
    else if (a === "joincourse") { const c = q("#rmCode").value.trim(); if (!c) throw new Error("Enter the course code."); const n = await rpc("join_course", { p_code: c }); if (!n) { const old = await rpc("join_class", { code: c }).catch(() => null); if (old) { R.scr = "home"; throw new Error("That is a class code. You joined the class " + old + ". Live lectures use the course code your lecturer gave you for the course."); } throw new Error("No course found with that code. Check it with your lecturer."); } go("home"); }
    else if (a === "newcourse") { const c = q("#rmNc").value.trim(), t = q("#rmNt").value.trim(); if (!c || !t) throw new Error("Enter a code and a title."); await rpc("create_course", { p_code: c, p_title: t, p_description: "" }); go("home"); }
    else if (a === "schedule") {
      const course = q("#rmC").value, topic = q("#rmT").value.trim(), d = q("#rmD").value, slot = +q("#rmS").value, len = +q("#rmL").value;
      if (!topic || !d) throw new Error("Enter a topic and a date.");
      const start = new Date(d + "T" + String(SLOTS[slot - 1]).padStart(2, "0") + ":00:00"), end = new Date(start.getTime() + len * 36e5);
      await api("/rest/v1/class_sessions", { m: "POST", h: { Prefer: "return=minimal" }, body: { course_id: course, lecturer_id: me(), topic, starts_at: start.toISOString(), ends_at: end.toISOString(), slot } });
      go("home");
    }
    else if (a === "end") { if (confirm("End the lecture for everyone?")) { await rpc("end_class_session", { p_id: R.sid }); await MD.endMedia(R.sid); go("home"); } }
    else if (a === "approve" || a === "decline") { await rpc("decide_hand_raise", { p_id: id, p_approve: a === "approve", p_minutes: 3 }); await refreshControl(); }
    else if (a === "revoke") { await rpc("revoke_speaker", { p_permission: id }); MD.revokeMedia(R.sid, btn.dataset.st); await refreshControl(); }
    else if (a === "answer") { const v = (q("#ans" + id) || {}).value; if (v && v.trim()) { await api("/rest/v1/class_questions?id=eq." + id, { m: "PATCH", h: { Prefer: "return=minimal" }, body: { answer: v.trim().slice(0, 1000), answered_at: new Date().toISOString() } }); await refreshControl(); } }
    else if (a === "hide") { await api("/rest/v1/class_questions?id=eq." + id, { m: "PATCH", h: { Prefer: "return=minimal" }, body: { hidden: true } }); await refreshControl(); }
    else if (a === "poll") {
      const qn = q("#rmPq").value.trim(), opts = ["#rmPo1", "#rmPo2", "#rmPo3"].map((s) => q(s).value.trim()).filter(Boolean);
      if (!qn || opts.length < 2) throw new Error("Enter a question and at least two options.");
      await api("/rest/v1/class_polls", { m: "POST", h: { Prefer: "return=minimal" }, body: { session_id: R.sid, question: qn, options: opts } });
      ["#rmPq", "#rmPo1", "#rmPo2", "#rmPo3"].forEach((s) => { q(s).value = ""; }); await refreshControl();
    }
    else if (a === "closepoll") { await api("/rest/v1/class_polls?id=eq." + id, { m: "PATCH", h: { Prefer: "return=minimal" }, body: { status: "closed" } }); await refreshControl(); }
    else if (a === "announce") { const v = q("#rmAnn").value.trim(); if (v) { await api("/rest/v1/class_announcements", { m: "POST", h: { Prefer: "return=minimal" }, body: { course_id: R.courseId, author_id: me(), body: v } }); q("#rmAnn").value = ""; err("Announcement posted."); } }
    else if (a === "material") { const t = q("#rmMt").value.trim(), u = q("#rmMu").value.trim(); if (!t || !/^https:\/\//i.test(u)) throw new Error("Enter a title and a link starting with https://"); await api("/rest/v1/lecture_materials", { m: "POST", h: { Prefer: "return=minimal" }, body: { course_id: R.courseId, session_id: R.sid, title: t, url: u, uploaded_by: me() } }); q("#rmMt").value = ""; q("#rmMu").value = ""; err("Link shared."); }
    else if (a === "raise") { await api("/rest/v1/hand_raises?session_id=eq." + R.sid + "&student_id=eq." + me() + "&status=in.(waiting,approved)", { m: "PATCH", h: { Prefer: "return=minimal" }, body: { status: "withdrawn" } }); await api("/rest/v1/hand_raises", { m: "POST", h: { Prefer: "return=minimal" }, body: { session_id: R.sid, student_id: me(), status: "waiting" } }); await refreshLecture(); }
    else if (a === "lower") { await api("/rest/v1/hand_raises?session_id=eq." + R.sid + "&student_id=eq." + me() + "&status=in.(waiting,approved)", { m: "PATCH", h: { Prefer: "return=minimal" }, body: { status: "withdrawn" } }); await refreshLecture(); }
    else if (a === "vid") { R.slidesOnly = !R.slidesOnly; await refreshLecture(); }
    else if (a === "ask") { const v = q("#rmQtext").value.trim(); if (v) { await api("/rest/v1/class_questions", { m: "POST", h: { Prefer: "return=minimal" }, body: { session_id: R.sid, student_id: me(), body: v.slice(0, 500), anonymous: q("#rmAnon").checked } }); q("#rmQtext").value = ""; await refreshLecture(); } }
    else if (a === "vote") { await api("/rest/v1/poll_responses", { m: "POST", h: { Prefer: "return=minimal" }, body: { poll_id: btn.dataset.poll, student_id: me(), choice: +btn.dataset.i } }); await refreshLecture(); }
  } catch (e) { err(friendly(e)); } finally { R.busy = false; }
}

const CSS = DK.CSS + DK.ST + AD.CSS + '.rm-sctl{position:absolute;left:10px;bottom:10px;display:flex;align-items:center;gap:6px;background:rgba(0,0,0,.6);border-radius:10px;padding:2px 8px;color:#fff;z-index:3}.rm-sctl .rm-pg{position:static;background:none;padding:0}.rm-sb{min-height:36px;min-width:36px;border-radius:10px;background:rgba(0,0,0,.6)!important;border:0!important;color:#fff!important;font-size:20px;padding:0 8px!important;box-shadow:none!important;cursor:pointer}.rm-sctl .rm-sb{background:none!important}.rm-fs{position:absolute;right:10px;bottom:10px;z-index:3}.rm-stage.slideon{padding:0;background:#000;display:block}.rm-slide{position:relative;background:#000}.rm-slide img{width:100%;max-height:62vh;object-fit:contain;display:block;background:#fff}.rm-pg{position:absolute;left:8px;top:8px;background:rgba(0,0,0,.6);color:#fff;border-radius:8px;padding:2px 8px;font-size:12px}.rm-stage.slideon .rm-vids{position:absolute;right:8px;bottom:8px;width:32%;z-index:2}.rm-stage.slideon .rm-vids video{max-height:20vh;border-radius:10px}.rm-ctl2row{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}#app.rm-wideapp{max-width:1500px}.rm-stats>*,.rm-ctl2>*,.ca-main>*{min-width:0}.rm-stat{min-width:0;overflow:hidden}.rm-body.rm-ctl2{display:flex;flex-direction:column;gap:10px}.ca-main,.ca-right,.ca-left{display:grid;gap:10px;align-content:start}.ca-right{order:2}.ca-left{order:3}.ca-main{order:1}.rm-av{width:30px;height:30px;border-radius:50%;background:#2457e6;color:#fff;display:inline-flex;align-items:center;justify-content:center;font-weight:700;flex:none}.rm-badge{font-size:11px;font-weight:700;border-radius:999px;padding:3px 9px;background:rgba(255,255,255,.12);color:#c9d5f5;white-space:nowrap}.rm-badge.hd{background:#f1b500;color:#2b2100}.rm-badge.sp{background:#2ea043;color:#fff}.rm-pres,.rm-eng{display:grid;gap:8px;max-height:46vh;overflow:auto}.rm-eng{grid-template-columns:1fr 1fr;max-height:none}.rm-row{min-width:0}@media(min-width:1000px){.rm-body.rm-ctl2{display:grid;grid-template-columns:230px minmax(0,1fr) 310px;grid-template-areas:"err err err" "l m r";align-items:start}.rm-ctl2 .rm-err{grid-area:err}.ca-left{grid-area:l;order:0}.ca-main{grid-area:m;order:0}.ca-right{grid-area:r;order:0}.rm-ctl2 .rm-stage{min-height:46vh}.rm-ctl2 .rm-stats{display:none}.rm-ctl2 .rm-vids video{max-height:58vh}}.rm-stage{position:relative;flex-direction:column;gap:8px}.rm-stage.live{padding:0;overflow:hidden;background:#000;display:block}.rm-vids{display:grid;gap:4px;width:100%}.rm-vids video{width:100%;max-height:62vh;background:#000;object-fit:contain}.rm-note{font-size:14px;color:#c9d5f5;padding:6px 10px}.rm-stage.live .rm-note{position:absolute;left:6px;bottom:6px;background:rgba(0,0,0,.55);border-radius:8px;padding:4px 8px;font-size:12px}.rm-ctl{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;padding:8px}.rm-stage.live .rm-ctl{position:absolute;right:6px;top:6px;padding:0}.rm-md{min-height:44px;padding:0 14px;border-radius:12px;background:rgba(255,255,255,.14)!important;border:1px solid rgba(255,255,255,.3)!important;color:#fff!important;box-shadow:none!important;font-weight:700}.rm-md.on{background:#2457e6!important}.rm-top{display:flex;align-items:center;gap:10px;margin:6px 0 12px}.rm-top h1{margin:0;font:700 22px Georgia,serif}.rm-back{width:44px;height:44px;min-height:44px;border-radius:14px;padding:0;font-size:26px;background:var(--glass,rgba(255,255,255,.08))!important;color:var(--tx,#fff)!important;border:1px solid var(--glass-bd,rgba(255,255,255,.16))!important;box-shadow:none!important}.rm-body{display:grid;gap:10px;padding-bottom:120px}.rm-card{border-radius:16px;padding:12px 14px;background:var(--glass,rgba(255,255,255,.07));border:1px solid var(--glass-bd,rgba(255,255,255,.14));display:grid;gap:8px}.rm-hero{border-radius:20px;padding:16px;background:linear-gradient(135deg,rgba(36,87,230,.75),rgba(90,63,208,.5));border:1px solid rgba(255,255,255,.2);display:grid;gap:10px;color:#fff}.rm-live,.rm-livetag{font-size:12px;font-weight:700;letter-spacing:.08em;color:#ffb3b3}.rm-title{font:700 19px Georgia,serif}.rm-sub{font-size:12px;color:var(--mu,#a9b8e0)}.rm-muted{color:var(--mu,#a9b8e0);font-size:14px}.rm-h2{margin:6px 0 0;font-size:15px;color:var(--mu,#a9b8e0);font-weight:600}.rm-row{display:flex;gap:8px;align-items:center}.rm-in{width:100%;box-sizing:border-box;min-height:46px;border-radius:12px;border:1px solid var(--glass-bd,rgba(255,255,255,.18));background:rgba(255,255,255,.08);color:inherit;padding:8px 12px;font-size:15px}.rm-btn{min-height:46px;padding:0 16px;border-radius:12px;font-weight:700}.rm-btn.ghost{background:transparent!important;border:1px solid rgba(255,255,255,.3)!important;box-shadow:none!important;color:inherit!important}.rm-btn.light{background:#fff!important;color:#1b3fae!important}.rm-btn.danger{background:#c92a2a!important}.rm-stage{border-radius:18px;min-height:150px;background:#050a1c;border:1px solid rgba(255,255,255,.14);display:flex;align-items:center;justify-content:center;text-align:center;color:#a9b8e0;line-height:1.5;padding:12px}.rm-err{color:#ffb3b3;font-size:14px;min-height:0}.rm-ok{border-radius:14px;padding:10px 12px;background:rgba(46,160,67,.18);border:1px solid rgba(46,160,67,.5)}.rm-wait{display:grid;gap:8px}.rm-answer{margin-top:6px;padding:8px;border-radius:10px;background:rgba(36,87,230,.3);font-size:14px}.rm-opt{display:block;width:100%;margin-top:6px;min-height:46px;border-radius:12px;background:rgba(255,255,255,.08)!important;border:1px solid rgba(255,255,255,.2)!important;box-shadow:none!important;color:inherit!important;text-align:left;padding:0 12px}.rm-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.rm-stat{border-radius:14px;padding:10px;background:var(--glass,rgba(255,255,255,.07));border:1px solid var(--glass-bd,rgba(255,255,255,.14));display:grid}.rm-stat b{font:700 20px Georgia,serif}.rm-stat span{font-size:11px;color:var(--mu,#a9b8e0)}.rm-item{padding:10px 0;border-top:1px solid rgba(255,255,255,.1);display:grid;gap:6px}.rm-link{background:none!important;border:0!important;box-shadow:none!important;color:#8fb0ff!important;min-height:36px;justify-self:start;padding:0}.rm-chk{display:flex;gap:8px;align-items:center;font-size:14px}.rm-l{font-size:12px;color:var(--mu,#a9b8e0)}.rm-code{letter-spacing:.12em}.rm-bar{position:relative;display:flex;justify-content:space-between;padding:6px 8px;margin-top:4px;border-radius:8px;background:rgba(255,255,255,.08);overflow:hidden;font-size:13px}.rm-bar i{position:absolute;left:0;top:0;bottom:0;background:rgba(122,162,255,.35);z-index:0}.rm-bar span,.rm-bar em{position:relative;z-index:1;font-style:normal}';

function start() {
  if (document.getElementById("faRoomCss")) return;
  const s = document.createElement("style"); s.id = "faRoomCss"; s.textContent = CSS; document.head.appendChild(s);
  document.addEventListener("change", async (e) => {
    const f = e.target && e.target.id === "rmSlideFile" ? e.target : null;
    if (!f || !f.files || !f.files.length || R.busy) return;
    R.busy = true; err("");
    try {
      const info = document.getElementById("rmSlideInfo");
      await SL.add(R.sid, f.files, (R.ses && R.ses.slides) || [], (n, t) => { if (info) info.textContent = "Uploading " + n + " of " + t + "…"; });
      f.value = ""; await refreshControl();
    } catch (x) { err(friendly(x)); f.value = ""; }
    R.busy = false;
  });
  document.addEventListener("click", (e) => {
    const o = e.target.closest && e.target.closest("#faRoomOpen");
    if (o) { e.preventDefault(); go("home"); return; }
    const md = e.target.closest && e.target.closest("[data-md]");
    if (md && view === "room" && app().contains(md)) { e.preventDefault(); MD.toggle(md.dataset.md); return; }
    const b = e.target.closest && e.target.closest("[data-rm]");
    if (b && view === "room" && app().contains(b)) { e.preventDefault(); act(b); }
  });
}
QZ.init({ rpc, friendly, sid: () => R.sid });
AD.init({ app, q, api, rpc, friendly, when, clock, top, go, lect, stop, R });
window.FARoomView = roomView;
window.FAOpenRoom = async () => {
  // The saved profile can be old (for example after an admin changes a role), so refresh it before drawing.
  try { const p = await api("/rest/v1/profiles?id=eq." + AUTH.user.id + "&select=*"); if (p[0]) { PROF = p[0]; localStorage.setItem("fa_prof", JSON.stringify(PROF)); } } catch (_) {}
  go("home");
};
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
