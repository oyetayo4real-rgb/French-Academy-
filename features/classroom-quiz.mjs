// Live Class Quiz. The lecturer prepares multiple-choice questions, opens one at a time, closes it to reveal the answer.
// Students answer on their phones; the correct answer stays on the server until the lecturer closes the question.
// All access goes through RPCs (live_quiz_*), so students can never read a hidden answer.
let C = null, SC = { n: -1, rows: [] }, tick = 0;
const E = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export function init(ctx) { C = ctx; }
export const lectHtml = () => '<details id="rmQuizBox" style="margin-top:12px"><summary><b>Live quiz</b> <span class="rm-sub" id="rmQuizSum"></span></summary><div id="rmQuizL"></div>' +
  '<div class="rm-sub" style="margin-top:8px">Add a question</div><input class="rm-in" id="rmQzP" maxlength="300" placeholder="Question">' +
  [1, 2, 3, 4].map((i) => '<input class="rm-in" id="rmQzO' + i + '" maxlength="120" placeholder="Option ' + i + (i > 2 ? " (optional)" : "") + '">').join("") +
  '<select class="rm-in" id="rmQzC"><option value="0">Correct: option 1</option><option value="1">Correct: option 2</option><option value="2">Correct: option 3</option><option value="3">Correct: option 4</option></select>' +
  '<button class="rm-btn" data-qz="add">Save question</button><div id="rmQzNote" class="rm-sub"></div></details>';
const note = (t) => { const n = document.getElementById("rmQzNote"); if (n) n.textContent = t || ""; };
const bars = (x) => { const tot = (x.counts || []).reduce((a, b) => a + b, 0) || 1; return x.options.map((o, i) => '<div class="rm-sub">' + (i === x.correct ? "✓ " : "") + E(o) + " · " + ((x.counts || [])[i] || 0) + '</div><div style="height:6px;border-radius:4px;background:rgba(127,127,127,.25)"><i style="display:block;height:100%;width:' + Math.round(100 * ((x.counts || [])[i] || 0) / tot) + '%;background:' + (i === x.correct ? "#1c7c3f" : "#2457e6") + ';border-radius:4px"></i></div>').join(""); };
const board = (rows) => rows.length ? '<div style="margin-top:8px"><b>Leaderboard</b>' + rows.map((r) => '<div class="rm-sub" style="' + (r.is_me ? "font-weight:700" : "") + '">' + r.rank + ". " + E(r.name) + " · " + r.points + " pts</div>").join("") + "</div>" : "";
export async function paintLect() {
  const L = document.getElementById("rmQuizL"); if (!L || !C) return;
  const sid = C.sid(); if (!sid) return;
  let list = []; try { list = await C.rpc("live_quiz_list", { p_session: sid }) || []; } catch (_) { return; }
  const open = list.filter((x) => x.state === "open").length, S = document.getElementById("rmQuizSum"); if (S) S.textContent = list.length ? "(" + list.length + " question" + (list.length > 1 ? "s" : "") + (open ? ", 1 open" : "") + ")" : "";
  let rows = []; if (list.some((x) => x.state === "closed")) { try { rows = await C.rpc("live_quiz_scores", { p_session: sid }) || []; } catch (_) {} }
  L.innerHTML = list.map((x) => '<div class="rm-item"><div><b>' + x.qpos + ". " + E(x.prompt) + '</b> <span class="rm-sub">' + (x.state === "draft" ? "ready" : x.state === "open" ? "OPEN · " + x.answers + " answered" : "closed · " + x.answers + " answered") + "</span></div>" +
    (x.state !== "draft" ? bars(x) : x.options.map((o, i) => '<div class="rm-sub">' + (i === x.correct ? "✓ " : "• ") + E(o) + "</div>").join("")) +
    '<div class="rm-row" style="gap:6px;margin-top:6px">' + (x.state === "open" ? '<button class="rm-btn" data-qz="state" data-id="' + E(x.qid) + '" data-s="closed">Close and reveal</button>' : '<button class="rm-btn" data-qz="state" data-id="' + E(x.qid) + '" data-s="open">' + (x.state === "closed" ? "Open again" : "Open to students") + "</button>") +
    '<button class="rm-btn ghost" data-qz="del" data-id="' + E(x.qid) + '">Delete</button></div></div>').join("") + board(rows);
}
export async function paintStudent() {
  const B = document.getElementById("rmQuizBox"); if (!B || !C) return;
  const sid = C.sid(); if (!sid) return; tick++;
  let list = []; try { list = await C.rpc("live_quiz_list", { p_session: sid }) || []; } catch (_) { return; }
  const open = list.find((x) => x.state === "open"), closed = list.filter((x) => x.state === "closed"), last = closed[closed.length - 1];
  if (closed.length && (closed.length !== SC.n || tick % 4 === 0)) { try { SC = { n: closed.length, rows: await C.rpc("live_quiz_scores", { p_session: sid }) || [] }; } catch (_) {} }
  let h = "";
  if (open) h += '<div class="rm-card"><b>Live quiz</b><div style="margin:6px 0">' + E(open.prompt) + "</div>" + (open.my_choice == null
    ? open.options.map((o, i) => '<button class="rm-opt" data-qz="ans" data-id="' + E(open.qid) + '" data-i="' + i + '">' + E(o) + "</button>").join("")
    : '<div class="rm-sub">Your answer was sent: <b>' + E(open.options[open.my_choice]) + "</b>. Waiting for the lecturer to close the question.</div>") + "</div>";
  else if (last) h += '<div class="rm-card"><b>Live quiz</b><div style="margin:6px 0">' + E(last.prompt) + '</div><div class="rm-sub">' + (last.my_choice == null ? "You did not answer. " : last.my_choice === last.correct ? "✅ Correct! " : "❌ Not this time. ") + "Answer: <b>" + E(last.options[last.correct]) + "</b></div></div>";
  if (SC.rows.length && (open || last)) h += '<div class="rm-card"><b>Quiz leaderboard</b>' + board(SC.rows) + "</div>";
  B.innerHTML = h;
  const pb = document.getElementById("stPollN"); if (pb && open && open.my_choice == null) { pb.style.display = "inline-flex"; pb.textContent = "!"; }
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest && e.target.closest("[data-qz]"); if (!b || !C) return; const a = b.dataset.qz, sid = C.sid(); if (!sid) return;
  try {
    if (a === "add") {
      const p = document.getElementById("rmQzP").value.trim(), opts = [1, 2, 3, 4].map((i) => document.getElementById("rmQzO" + i).value.trim()).filter(Boolean), c = +document.getElementById("rmQzC").value;
      if (!p) throw new Error("Type the question."); if (opts.length < 2) throw new Error("Give at least 2 options.");
      const full = [1, 2, 3, 4].map((i) => document.getElementById("rmQzO" + i).value.trim()); if (!full[c]) throw new Error("The correct option is empty.");
      const idx = full.slice(0, c).filter(Boolean).length;
      await C.rpc("live_quiz_add", { p_session: sid, p_prompt: p, p_options: opts, p_correct: idx });
      ["rmQzP", "rmQzO1", "rmQzO2", "rmQzO3", "rmQzO4"].forEach((i) => { document.getElementById(i).value = ""; }); note("Saved."); await paintLect();
    } else if (a === "state") { await C.rpc("live_quiz_set_state", { p_question: b.dataset.id, p_state: b.dataset.s }); await paintLect(); }
    else if (a === "del") { if (confirm("Delete this question?")) { await C.rpc("live_quiz_delete", { p_question: b.dataset.id }); await paintLect(); } }
    else if (a === "ans") { b.disabled = true; await C.rpc("live_quiz_answer", { p_question: b.dataset.id, p_choice: +b.dataset.i }); await paintStudent(); }
  } catch (err) { if (a === "add") note(C.friendly(err)); else { await paintStudent().catch(() => {}); } }
});
