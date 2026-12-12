// AI help inside French Intelligence: Ask & explain, Conjugate and Writing check.
// Signed-in users get an "Ask Académie AI" box under each local tool. It uses the same tutor service as the typed tutor
// (window.FATutorAI, set up by ai-classroom.js). The instant local answer above it keeps working offline.
const byId = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const AI = () => window.FATutorAI;
const ready = () => { const a = AI(); return !!(a && typeof a.request === "function" && a.signedIn && a.signedIn()); };

export function promptAsk(q) {
  return "You are Académie, a precise, friendly French teacher for English-speaking learners. Answer the learner's question about French. Explain the rule clearly, give 2 to 4 French examples each with an English translation, point out one common mistake, and keep the answer under 250 words. If the question is not about French language or culture, say so briefly and offer to help with French instead.\nQuestion:\n\"\"\"\n" + q + "\n\"\"\"";
}
export function promptVerb(verb, tense) {
  return "Conjugate the French verb \"" + verb + "\" in the " + tense + ". Reply in Markdown. First a table with the columns Pronoun and Form for je, tu, il/elle/on, nous, vous, ils/elles. Then short bullet points: the auxiliary (avoir or être) and the past participle, whether the verb is regular or irregular and why, any spelling or sound changes, and 3 example sentences with English translations. If \"" + verb + "\" is not a French verb, say so and suggest the closest real verb instead.";
}
export function promptWriting(text) {
  return "A learner wrote the French text between the triple quotes. Check it. Reply in Markdown with these parts: **Corrected text**; **Mistakes** as a list, each item as original → correction with a one-line reason in English; **More natural version** (one idiomatic rewrite); **Level** (estimated CEFR level). If there are no mistakes, say so kindly. Do not translate the text unless asked.\nText:\n\"\"\"\n" + text + "\n\"\"\"";
}

const TOOLS = {
  fiAsk: { title: "Ask Académie AI", btn: "✨ Explain with AI", read: () => byId("fiInput")?.value.trim() || "", prompt: promptAsk, empty: "Type your question first." },
  fiConjugate: { title: "Ask Académie AI", btn: "✨ Full conjugation with AI", read: () => byId("fiVerb")?.value.trim() || "", prompt: v => promptVerb(v, byId("fiTense")?.value || "present"), empty: "Type a verb first." },
  fiCheck: { title: "Ask Académie AI", btn: "✨ Check my writing with AI", read: () => byId("fiInput")?.value.trim() || "", prompt: promptWriting, empty: "Write or paste your French text first." }
};

function mount() {
  if (!ready() || byId("faAiBox")) return;
  const key = Object.keys(TOOLS).find(id => byId(id));
  if (!key) return;
  const tool = TOOLS[key], host = byId(key).closest(".fi-panel"); if (!host) return;
  const box = document.createElement("section"); box.id = "faAiBox"; box.className = "fi-result"; box.setAttribute("aria-label", tool.title);
  box.innerHTML = '<div class="fi-muted" style="margin-bottom:8px">Want a deeper answer? ' + esc(tool.title) + ' explains it step by step.</div>' +
    '<button type="button" id="faAiGo" style="min-height:48px;width:100%">' + esc(tool.btn) + '</button><div id="faAiOut" class="fa-answer" aria-live="polite" style="margin-top:10px;line-height:1.7"></div>';
  host.appendChild(box);
  byId("faAiGo").addEventListener("click", async () => {
    const out = byId("faAiOut"), go = byId("faAiGo"), input = tool.read();
    if (!input) { out.textContent = tool.empty; return; }
    if (!ready()) { out.textContent = "Please sign in to use the AI help."; return; }
    go.disabled = true; const label = go.textContent; go.textContent = "Thinking…"; out.textContent = "";
    try {
      const r = await AI().request({ mode: "chat", level: "none", text: tool.prompt(input) });
      if (!r || typeof r.text !== "string" || !r.text.trim()) throw new Error(r && r.message ? r.message : "The AI did not return an answer.");
      out.innerHTML = (AI().markdown ? AI().markdown(r.text) : esc(r.text)) + '<p class="fi-muted" role="note">AI answers can contain mistakes. Check important points in a dictionary or grammar reference.</p>';
    } catch (e) {
      out.textContent = (e && e.message ? e.message : "The AI could not answer just now.") + " The quick local answer above still works.";
    } finally { go.disabled = false; go.textContent = label; }
  });
}

let queued = false;
function schedule() { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; try { mount(); } catch {} }); }
function init() { const app = byId("app"); if (app) new MutationObserver(schedule).observe(app, { childList: true, subtree: true }); schedule(); }
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
