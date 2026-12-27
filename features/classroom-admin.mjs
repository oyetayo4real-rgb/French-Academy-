// Admin portal, weekly timetable, course modules and recording links for the classroom.
// Every permission is enforced by the database; this file only draws screens and calls RPCs.
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];
let X = null; // context from classroom.mjs
const S = { sel: null, data: null };
const E = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const hm = (t) => String(t || "").slice(0, 5);
const note = (m, ok) => { const n = document.getElementById("adErr"); if (n) { n.textContent = m || ""; n.style.color = ok ? "#1c7c3f" : ""; } };

export function init(ctx) {
  X = ctx;
  document.addEventListener("click", async (e) => {
    const b = e.target.closest && e.target.closest("[data-ad]");
    if (!b || typeof view === "undefined" || view !== "room" || !X.app().contains(b)) return;
    e.preventDefault();
    if (b.dataset.busy) return; b.dataset.busy = "1"; note("");
    try { await act(b); } catch (x) { note(X.friendly(x)); }
    delete b.dataset.busy;
  });
}
export const isAdmin = () => { try { return !!(PROF && PROF.role === "admin"); } catch (_) { return false; } };
const csvCell = (v) => { let s = String(v == null ? "" : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
function download(name, head, rows) {
  const text = "\ufeff" + [head].concat(rows).map((r) => r.map(csvCell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const l = document.createElement("a"); l.href = url; l.download = name; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
}
const val = (id) => { const n = document.getElementById(id); return n ? n.value.trim() : ""; };

async function act(b) {
  const a = b.dataset.ad, rpc = X.rpc;
  if (a === "open") return X.go(b.dataset.s, b.dataset.id);
  if (a === "lectview") { X.R.asLect = true; return X.go("home"); }
  if (a === "adminview") { X.R.asLect = false; return X.go("home"); }
  if (a === "invite") { const m = await rpc("admin_invite_lecturer", { p_email: val("adInv") }); note(m, true); return adminView(); }
  if (a === "active") { const ok = await rpc("admin_set_active", { p_email: val("adAcc"), p_active: b.dataset.on === "1" }); if (!ok) throw new Error("No account with that email."); note(b.dataset.on === "1" ? "Account reactivated." : "Account deactivated. They are signed out within an hour.", true); return; }
  if (a === "dept-del") { if (confirm("Delete this department? Its courses stay, without a department.")) { await rpc("admin_delete_department", { p_dept: b.dataset.id }); return adminView(); } return; }
  if (a === "enrol") { const m = await rpc("admin_enrol", { p_course: X.R.sid, p_email: val("adStu"), p_on: b.dataset.on !== "0" }); await courseView(); note(m, true); return; }
  if (a === "unenrol") { await rpc("admin_enrol", { p_course: X.R.sid, p_email: b.dataset.email, p_on: false }); return courseView(); }
  if (a === "csv-att") { const rows = await rpc("admin_attendance", { p_course: X.R.sid }); download("attendance.csv", ["Course", "Lecture", "Date", "Student", "Email", "Joined"], rows.map((r) => [r.code, r.topic, r.starts_at, r.student || "", r.email || "", r.joined_at || ""])); return note(rows.length + " rows downloaded.", true); }
  if (a === "csv-stu") { const rows = await rpc("admin_course_students", { p_course: X.R.sid }); download("students.csv", ["Name", "Email", "Enrolled", "Lectures attended", "Lectures held"], rows.map((r) => [r.full_name, r.email, r.enrolled_at, r.attended, r.lectures])); return note(rows.length + " students downloaded.", true); }
  if (a === "csave") { await rpc("admin_update_course", { p_course: X.R.sid, p_code: val("adEC"), p_title: val("adET"), p_department: val("adED") || null }); await courseView(); note("Course saved.", true); return; }
  if (a === "cdel") { if (confirm("Delete this course with all its lectures, questions and attendance? This cannot be undone.")) { await rpc("admin_delete_course", { p_course: X.R.sid }); return X.go("home"); } return; }
  if (a === "role") { const ok = await rpc("admin_set_role", { p_email: val("adEmail"), p_role: val("adRole") }); if (!ok) throw new Error("No account with that email."); note("Role updated.", true); return adminView(); }
  if (a === "dept") { if (!val("adDept")) throw new Error("Type a department name."); await rpc("admin_create_department", { p_name: val("adDept") }); return adminView(); }
  if (a === "course") {
    if (!val("adCode") || !val("adTitle")) throw new Error("Enter a code and a title.");
    await rpc("admin_create_course", { p_code: val("adCode"), p_title: val("adTitle"), p_department: val("adCDept") || null, p_lecturer: val("adCLec") });
    return adminView();
  }
  if (a === "assign") { await rpc("admin_assign_lecturer", { p_course: val("adACourse"), p_lecturer: val("adALec"), p_on: b.dataset.on === "1" }); note(b.dataset.on === "1" ? "Lecturer assigned." : "Lecturer removed.", true); return adminView(); }
  if (a === "cell") { S.sel = { wd: Number(b.dataset.wd), slot: Number(b.dataset.slot) }; return paintTimetable(); }
  if (a === "tt-save") {
    const s = S.sel; if (!s) return;
    const c = val("adTC"); if (!c) throw new Error("Pick a course.");
    await rpc("admin_set_timetable", { p_course: c, p_weekday: s.wd, p_slot: s.slot, p_lecturer: val("adTL"), p_topic: val("adTT"), p_hours: Number(val("adTH") || 2), p_on: true });
    S.sel = null; return timetableView();
  }
  if (a === "tt-del") { const s = S.sel, ent = s && cellEntry(s.wd, s.slot); if (!ent) return; await rpc("admin_set_timetable", { p_course: ent.course_id, p_weekday: s.wd, p_slot: s.slot, p_lecturer: null, p_topic: "", p_hours: 2, p_on: false }); S.sel = null; return timetableView(); }
  if (a === "tt-gen") { const n = await rpc("admin_generate_sessions", { p_weeks: Number(val("adWeeks") || 4) }); note(n + " new lectures created from the timetable.", true); return; }
  if (a === "mod-add") { const t = val("cmTitle"); if (!t) throw new Error("Type a module name."); await X.api("/rest/v1/course_modules", { m: "POST", h: { Prefer: "return=minimal" }, body: { course_id: X.R.sid, title: t.slice(0, 120), position: (S.data && S.data.mods.length) || 0 } }); return courseView(); }
  if (a === "mod-del") { if (confirm("Delete this module? Its lectures stay in the course.")) { await X.api("/rest/v1/course_modules?id=eq." + b.dataset.id, { m: "DELETE", h: { Prefer: "return=minimal" } }); return courseView(); } return; }
  if (a === "ses-save") {
    const id = b.dataset.id, mod = val("cmMod-" + id) || null;
    await rpc("set_session_module", { p_session: id, p_module: mod });
    await rpc("set_session_recording", { p_session: id, p_url: val("cmRec-" + id), p_note: val("cmNote-" + id) });
    note("Saved.", true); return courseView();
  }
}

/* ---------- admin home ---------- */
export async function adminView() {
  const a = X.app(); X.stop();
  a.innerHTML = X.top("Admin", "People, courses and timetable", true) + '<div class="rm-body"><div id="adErr" class="rm-err"></div><div id="adBody" class="rm-muted">Loading…</div></div>';
  try {
    const [ov, people, depts, courses, asg, ms] = await Promise.all([X.rpc("admin_overview", {}), X.rpc("admin_people", {}), X.api("/rest/v1/departments?select=id,name&order=name.asc"), X.rpc("admin_course_list", {}), X.rpc("admin_assignments", {}), X.rpc("media_status", {}).catch(() => null)]);
    const lecs = people.filter((p) => p.role === "lecturer");
    const opt = (arr, f) => arr.map((x) => '<option value="' + E(x.id) + '">' + E(f(x)) + "</option>").join("");
    let h = '<div class="ad-tiles">' + [["Students", ov.students], ["Lecturers", ov.lecturers], ["Courses", ov.courses], ["Live now", ov.live], ["Upcoming", ov.upcoming]].map((t) => '<div class="ad-tile"><b>' + E(t[1]) + "</b><span>" + t[0] + "</span></div>").join("") + "</div>";
    if (ms && ms.budget) { const pc = Math.min(100, Math.round(ms.used / ms.budget * 100)); h += '<div class="rm-card"><b>Live video minutes this month</b><div class="rm-sub">' + E(ms.used) + " of " + E(ms.budget) + " free minutes used (" + pc + "%). " + (ms.allowed ? "Video is on." : "Video is paused for students until next month.") + '</div><div class="ad-bar"><i style="width:' + pc + '%"></i></div></div>'; }
    h += '<button class="rm-btn" data-ad="open" data-s="timetable" style="width:100%;margin:10px 0 6px">Open weekly timetable</button><button class="rm-btn ghost" data-ad="lectview" style="width:100%;margin-bottom:6px">Switch to lecturer view (teach a class)</button>';
    h += '<h2 class="rm-h2">Courses</h2>' + (courses.length ? courses.map((c) => '<div class="rm-card"><b>' + E(c.code) + " · " + E(c.title) + '</b><div class="rm-sub">' + E(c.department || "No department") + " · " + E(c.lecturers || "No lecturer") + " · " + E(c.students) + ' students</div><button class="rm-btn ghost" data-ad="open" data-s="course" data-id="' + E(c.id) + '" style="margin-top:6px">Open</button></div>').join("") : '<div class="rm-card rm-muted">No courses yet.</div>');
    h += '<div class="rm-card"><b>New course</b><div class="rm-row"><input class="rm-in" id="adCode" placeholder="Code" style="flex:1"><input class="rm-in" id="adTitle" placeholder="Title" style="flex:2"></div>' +
      '<label class="rm-l" for="adCDept">Department</label><select class="rm-in" id="adCDept"><option value="">None</option>' + opt(depts, (d) => d.name) + "</select>" +
      '<label class="rm-l" for="adCLec">Lecturer</label><select class="rm-in" id="adCLec">' + (lecs.length ? opt(lecs, (l) => l.full_name || l.email) : '<option value="">No lecturers yet</option>') + "</select>" +
      '<button class="rm-btn" data-ad="course" style="margin-top:8px">Create course</button></div>';
    h += '<div class="rm-card"><b>Add or remove a lecturer on a course</b><label class="rm-l" for="adACourse">Course</label><select class="rm-in" id="adACourse">' + opt(courses, (c) => c.code + " · " + c.title) + '</select><label class="rm-l" for="adALec">Lecturer</label><select class="rm-in" id="adALec">' + opt(lecs, (l) => l.full_name || l.email) + '</select><div class="rm-row" style="margin-top:8px"><button class="rm-btn" data-ad="assign" data-on="1">Assign</button><button class="rm-btn ghost" data-ad="assign" data-on="0">Remove</button></div>' +
      (asg.length ? '<div class="rm-sub" style="margin-top:8px">' + asg.length + " assignments in total.</div>" : "") + "</div>";
    h += '<h2 class="rm-h2">Departments</h2><div class="rm-card">' + (depts.length ? depts.map((d) => '<span class="ad-chip">' + E(d.name) + ' <button data-ad="dept-del" data-id="' + E(d.id) + '" aria-label="Delete department" style="all:unset;cursor:pointer;opacity:.7;padding:0 2px">&#10005;</button></span>').join("") : '<span class="rm-muted">None yet.</span>') + '<div class="rm-row" style="margin-top:8px"><input class="rm-in" id="adDept" placeholder="New department" style="flex:1"><button class="rm-btn" data-ad="dept">Add</button></div></div>';
    h += '<h2 class="rm-h2">People</h2><div class="rm-card"><b>Change a role</b><div class="rm-sub">Type the account email. Roles: student, lecturer, admin.</div><input class="rm-in" id="adEmail" type="email" placeholder="email@example.com"><select class="rm-in" id="adRole"><option>student</option><option>lecturer</option><option>admin</option></select><button class="rm-btn" data-ad="role" style="margin-top:8px">Apply role</button></div>' +
      '<div class="rm-card"><b>Invite a lecturer by email</b><div class="rm-sub">If they already have an account they become a lecturer now. Otherwise they become one when they sign up with that email.</div><input class="rm-in" id="adInv" type="email" placeholder="lecturer@example.com"><button class="rm-btn" data-ad="invite" style="margin-top:8px">Invite</button></div>' +
      '<div class="rm-card"><b>Deactivate or reactivate an account</b><input class="rm-in" id="adAcc" type="email" placeholder="email@example.com"><div class="rm-row" style="margin-top:8px"><button class="rm-btn ghost" data-ad="active" data-on="0">Deactivate</button><button class="rm-btn ghost" data-ad="active" data-on="1">Reactivate</button></div></div>' +
      '<div class="rm-card">' + people.map((p) => '<div class="ad-prow"><span>' + E(p.full_name || p.email) + '</span><em>' + E(p.role) + "</em></div>").join("") + "</div>";
    X.q("#adBody").outerHTML = '<div id="adBody">' + h + "</div>";
  } catch (e) { X.q("#adBody").textContent = "Could not load: " + X.friendly(e); }
}

/* ---------- timetable ---------- */
let TT = null;
const cellEntry = (wd, slot) => TT && TT.rows.find((r) => r.weekday === wd && r.slot === slot);
export async function timetableView() {
  const a = X.app(); X.stop(); const adm = isAdmin();
  a.innerHTML = X.top("Timetable", adm ? "Tap a cell to set a lecture" : "Your week", true) + '<div class="rm-body"><div id="adErr" class="rm-err"></div><div id="adBody" class="rm-muted">Loading…</div></div>';
  try {
    const [rows, slots, soon, asg, courses] = await Promise.all([X.rpc("my_timetable", {}), X.api("/rest/v1/timetable_slots?select=*&order=slot.asc"),
      X.api("/rest/v1/class_sessions?select=id,topic,starts_at,status,reminder_minutes,courses(code)&status=in.(scheduled,live)&order=starts_at.asc&limit=40"),
      adm ? X.rpc("admin_assignments", {}) : Promise.resolve([]), adm ? X.rpc("admin_course_list", {}) : Promise.resolve([])]);
    TT = { rows, slots, asg, courses, soon }; S.sel = null; paintTimetable();
  } catch (e) { X.q("#adBody").textContent = "Could not load: " + X.friendly(e); }
}
function paintTimetable() {
  const { rows, slots, asg, courses, soon } = TT, adm = isAdmin(), sel = S.sel;
  let h = "";
  const now = Date.now(), near = soon.filter((s) => s.status === "live" || (new Date(s.starts_at).getTime() - now) <= (s.reminder_minutes || 15) * 60000 && new Date(s.starts_at).getTime() > now - 3600000);
  near.forEach((s) => { const m = Math.round((new Date(s.starts_at).getTime() - now) / 60000); h += '<div class="ad-remind">' + (s.status === "live" ? "LIVE now: " : "Starting in " + Math.max(m, 0) + " min: ") + E(s.courses ? s.courses.code : "") + " · " + E(s.topic) + "</div>"; });
  h += '<div class="ad-grid"><div></div>' + DAYS.map((d) => "<div class=\"ad-dh\">" + d + "</div>").join("");
  slots.forEach((s) => {
    h += '<div class="ad-sh"><b>' + s.slot + "</b><span>" + hm(s.start_time) + "</span></div>";
    for (let wd = 1; wd <= 5; wd++) { const en = cellEntry(wd, s.slot), on = sel && sel.wd === wd && sel.slot === s.slot; h += '<button class="ad-cell' + (en ? " has" : "") + (on ? " on" : "") + '" ' + (adm || en ? 'data-ad="cell" data-wd="' + wd + '" data-slot="' + s.slot + '"' : "disabled") + ">" + (en ? E(en.code) : (adm ? "+" : "")) + "</button>"; }
  });
  h += "</div>";
  if (sel) {
    const en = cellEntry(sel.wd, sel.slot), sl = slots.find((x) => x.slot === sel.slot);
    h += '<div class="rm-card"><b>' + DAYS[sel.wd - 1] + " · slot " + sel.slot + " · " + hm(sl && sl.start_time) + "</b>";
    if (en) h += '<div class="rm-sub">' + E(en.code) + " · " + E(en.title) + "<br>" + E(en.topic) + " · " + hm(en.start_time) + " to " + hm(en.end_time) + (en.lecturer ? " · " + E(en.lecturer) : "") + "</div>";
    if (adm) {
      const cOpts = courses.map((c) => '<option value="' + E(c.id) + '"' + (en && en.course_id === c.id ? " selected" : "") + ">" + E(c.code) + " · " + E(c.title) + "</option>").join("");
      h += '<label class="rm-l" for="adTC">Course</label><select class="rm-in" id="adTC">' + cOpts + '</select><label class="rm-l" for="adTL">Lecturer (assigned to the course)</label><select class="rm-in" id="adTL"></select>' +
        '<input class="rm-in" id="adTT" placeholder="Topic" value="' + E(en ? en.topic : "") + '"><label class="rm-l" for="adTH">Length</label><select class="rm-in" id="adTH"><option value="1">1 hour</option><option value="2" selected>2 hours</option><option value="3">3 hours</option></select>' +
        '<div class="rm-row" style="margin-top:8px"><button class="rm-btn" data-ad="tt-save">Save</button>' + (en ? '<button class="rm-btn ghost" data-ad="tt-del">Clear</button>' : "") + "</div>";
    }
    h += "</div>";
  }
  if (adm) h += '<div class="rm-card"><b>Create dated lectures</b><div class="rm-sub">Turns the weekly timetable into real lectures people can join. Running it again never makes duplicates.</div><div class="rm-row"><select class="rm-in" id="adWeeks" style="flex:1"><option value="2">Next 2 weeks</option><option value="4" selected>Next 4 weeks</option><option value="8">Next 8 weeks</option><option value="16">Next 16 weeks</option></select><button class="rm-btn" data-ad="tt-gen">Create</button></div></div>';
  if (!adm && !rows.length) h += '<div class="rm-card rm-muted">No timetable entries for your courses yet.</div>';
  X.q("#adBody").outerHTML = '<div id="adBody">' + h + "</div>";
  const tc = document.getElementById("adTC");
  if (tc) { const fill = () => { const tl = document.getElementById("adTL"), en = sel && cellEntry(sel.wd, sel.slot); tl.innerHTML = asg.filter((x) => x.course_id === tc.value).map((x) => '<option value="' + E(x.lecturer_id) + '"' + (en && en.course_id === x.course_id && en.lecturer === x.lecturer ? " selected" : "") + ">" + E(x.lecturer) + "</option>").join(""); }; tc.addEventListener("change", fill); fill(); }
}

/* ---------- course: modules and recordings ---------- */
export async function courseView() {
  const a = X.app(); X.stop(); const cid = X.R.sid, mine = X.lect() || isAdmin();
  a.innerHTML = X.top("Course", "Modules and recordings", true) + '<div class="rm-body"><div id="adErr" class="rm-err"></div><div id="adBody" class="rm-muted">Loading…</div></div>';
  try {
    const [c, mods, ses] = await Promise.all([X.api("/rest/v1/courses?id=eq." + cid + "&select=code,title,department_id"), X.api("/rest/v1/course_modules?course_id=eq." + cid + "&select=id,title,position&order=position.asc,created_at.asc"),
      X.api("/rest/v1/class_sessions?course_id=eq." + cid + "&select=id,topic,starts_at,ends_at,status,module_id,recording_url,recording_note&order=starts_at.asc&limit=200")]);
    S.data = { mods, ses };
    const t = X.q(".rm-top h1"); if (t && c[0]) t.textContent = c[0].code + " · " + c[0].title;
    const card = (s) => {
      let h = '<div class="rm-card"><b>' + E(s.topic) + '</b><div class="rm-sub">' + E(X.when(s.starts_at)) + " to " + E(X.clock(s.ends_at)) + " · " + E(s.status) + "</div>";
      if (s.status === "live") h += '<button class="rm-btn" data-rm="' + (X.lect() ? "control" : "enter") + '" data-id="' + E(s.id) + '" style="margin-top:6px">' + (X.lect() ? "Open control room" : "Join the lecture") + "</button>";
      if (s.recording_url) h += '<a class="ad-rec" href="' + E(s.recording_url) + '" target="_blank" rel="noopener" >Watch recording</a>' + (s.recording_note ? '<div class="rm-sub">' + E(s.recording_note) + "</div>" : "");
      if (mine && X.lect()) h += '<details style="margin-top:6px"><summary class="rm-sub">Module and recording</summary><label class="rm-l" for="cmMod-' + E(s.id) + '">Module</label><select class="rm-in" id="cmMod-' + E(s.id) + '"><option value="">No module</option>' + mods.map((m) => '<option value="' + E(m.id) + '"' + (m.id === s.module_id ? " selected" : "") + ">" + E(m.title) + "</option>").join("") + '</select><label class="rm-l" for="cmRec-' + E(s.id) + '">Recording link (https)</label><input class="rm-in" id="cmRec-' + E(s.id) + '" value="' + E(s.recording_url || "") + '" placeholder="https://…"><input class="rm-in" id="cmNote-' + E(s.id) + '" value="' + E(s.recording_note || "") + '" placeholder="Note, e.g. Part 1"><button class="rm-btn" data-ad="ses-save" data-id="' + E(s.id) + '" style="margin-top:8px">Save</button></details>';
      return h + "</div>";
    };
    let h = "";
    mods.forEach((m) => { const list = ses.filter((s) => s.module_id === m.id); h += '<h2 class="rm-h2">' + E(m.title) + (X.lect() ? ' <button class="rm-btn ghost" data-ad="mod-del" data-id="' + E(m.id) + '" style="min-height:28px;padding:0 8px;font-size:12px">Delete</button>' : "") + "</h2>" + (list.length ? list.map(card).join("") : '<div class="rm-card rm-muted">No lectures in this module yet.</div>'); });
    const loose = ses.filter((s) => !s.module_id || !mods.some((m) => m.id === s.module_id));
    if (loose.length) h += '<h2 class="rm-h2">' + (mods.length ? "Other lectures" : "Lectures") + "</h2>" + loose.map(card).join("");
    if (!ses.length) h += '<div class="rm-card rm-muted">No lectures in this course yet.</div>';
    if (X.lect()) h += '<div class="rm-card"><b>New module</b><div class="rm-row"><input class="rm-in" id="cmTitle" placeholder="e.g. Module 1 · Verbs" style="flex:1"><button class="rm-btn" data-ad="mod-add">Add</button></div></div>';
    if (isAdmin()) {
      const [studs, depts] = await Promise.all([X.rpc("admin_course_students", { p_course: cid }), X.api("/rest/v1/departments?select=id,name&order=name.asc")]);
      const cur = c[0] || {};
      h += '<h2 class="rm-h2">Students (' + studs.length + ')</h2><div class="rm-card">' + (studs.length ? studs.map((s) => '<div class="ad-prow"><span>' + E(s.full_name || s.email) + '<br><small class="rm-sub">' + E(s.attended) + " of " + E(s.lectures) + ' lectures</small></span><button class="rm-btn ghost" data-ad="unenrol" data-email="' + E(s.email) + '" style="min-height:32px;padding:0 10px;font-size:12px">Remove</button></div>').join("") : '<span class="rm-muted">No students yet.</span>') +
        '<input class="rm-in" id="adStu" type="email" placeholder="Student email to enrol" style="margin-top:8px"><button class="rm-btn" data-ad="enrol" data-on="1" style="margin-top:8px">Enrol student</button></div>' +
        '<div class="rm-card"><b>Reports</b><div class="rm-row" style="margin-top:8px"><button class="rm-btn" data-ad="csv-att">Attendance (CSV)</button><button class="rm-btn ghost" data-ad="csv-stu">Student list (CSV)</button></div></div>' +
        '<div class="rm-card"><b>Edit course</b><div class="rm-row"><input class="rm-in" id="adEC" value="' + E(cur.code || "") + '" style="flex:1"><input class="rm-in" id="adET" value="' + E(cur.title || "") + '" style="flex:2"></div><label class="rm-l" for="adED">Department</label><select class="rm-in" id="adED"><option value="">None</option>' + depts.map((d) => '<option value="' + E(d.id) + '"' + (cur.department_id === d.id ? " selected" : "") + ">" + E(d.name) + "</option>").join("") + '</select><div class="rm-row" style="margin-top:8px"><button class="rm-btn" data-ad="csave">Save</button><button class="rm-btn ghost" data-ad="cdel" style="color:#ff8a8a!important">Delete course</button></div></div>';
    }
    X.q("#adBody").outerHTML = '<div id="adBody">' + h + "</div>";
  } catch (e) { X.q("#adBody").textContent = "Could not load: " + X.friendly(e); }
}

export const CSS = '.ad-tiles{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}.ad-tile{background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.16);border-radius:12px;padding:8px 2px;text-align:center;color:#fff}.ad-tile b{display:block;font-size:20px;color:#fff}.ad-tile span{font-size:10.5px;color:#b8c4ea}' +
  '.ad-chip{display:inline-block;padding:4px 10px;margin:0 6px 6px 0;border-radius:999px;background:rgba(91,141,255,.2);font-size:13px}.ad-rec{display:inline-block;margin-top:6px;padding:10px 16px;border-radius:11px;background:linear-gradient(180deg,#2d63f0,#2050d6);color:#fff!important;font-weight:700;text-decoration:none}.ad-prow{display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,.1)}.ad-prow em{font-style:normal;color:#7da2ff;font-size:12px}' +
  '.ad-grid{display:grid;grid-template-columns:44px repeat(5,minmax(0,1fr));gap:5px;margin:8px 0}.ad-dh{text-align:center;font-weight:700;font-size:12px;padding:4px 0}.ad-sh{display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:11px;color:#b8c4ea}.ad-sh b{font-size:14px;color:#fff}' +
  '.ad-cell{min-height:52px;border-radius:10px;border:1px dashed rgba(255,255,255,.25)!important;background:rgba(255,255,255,.04)!important;color:#b8c4ea!important;font-size:12px;font-weight:700;padding:2px!important;overflow:hidden;box-shadow:none!important}.ad-cell.has{background:linear-gradient(180deg,#2d63f0,#2050d6)!important;border:0!important;color:#fff!important}.ad-cell.on{outline:3px solid #f5c542}.ad-cell:disabled{opacity:.5}' +
  '.ad-bar{height:8px;border-radius:99px;background:rgba(255,255,255,.12);margin-top:8px;overflow:hidden}.ad-bar i{display:block;height:100%;background:linear-gradient(90deg,#2d63f0,#f5c542)}.ad-remind{background:#fff3cd;border:1px solid #f0d27a;color:#6b5200;border-radius:12px;padding:10px 12px;margin:6px 0;font-weight:600}';
