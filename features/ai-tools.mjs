// AI help inside French Intelligence: Ask & explain, Conjugate and Writing check.
// Signed-in users get AI-only versions of these three tabs. It uses the same tutor service as the typed tutor
// (window.FATutorAI, set up by ai-classroom.js). Signed-out visitors keep the offline local tools.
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

const TENSES = [["présent", "Présent"], ["imparfait", "Imparfait"], ["futur simple", "Futur simple"], ["conditionnel présent", "Conditionnel présent"], ["passé composé", "Passé composé"], ["plus-que-parfait", "Plus-que-parfait"], ["subjonctif présent", "Subjonctif présent"], ["impératif", "Impératif"]];
const EXAMPLES = ["Explain ne … pas", "When do I use tu and vous?", "Explain passé composé", "Why is maison feminine?"];

// When signed in, these three tabs are AI-only: the old phrase-matching answers and their limits are replaced.
const TOOLS = {
  fiAsk: {
    h: "Ask about French", btn: "✨ Explain", empty: "Type your question first.",
    hint: "Académie AI explains in English with French examples.",
    form: () => '<label class="fi-label" for="fiInput">Your question</label><textarea class="fi-input" id="fiInput" rows="3" maxlength="1500" placeholder="Example: Why do we say « j\'ai vingt ans » instead of « je suis vingt ans » ?"></textarea>' +
      '<div class="fi-row" style="margin:8px 0">' + EXAMPLES.map((x, i) => '<button type="button" class="g" data-faai-ex="' + i + '" style="min-height:44px">' + esc(x) + '</button>').join("") + '</div>',
    read: () => byId("fiInput")?.value.trim() || "", prompt: promptAsk
  },
  fiConjugate: {
    h: "Verb conjugator", btn: "✨ Conjugate", empty: "Type a verb first.",
    hint: "Any French verb, any tense. Académie AI shows the table, the auxiliary and example sentences.",
    form: () => '<label class="fi-label" for="fiVerb">Verb (infinitive)</label><input class="fi-input" id="fiVerb" value="être" placeholder="Infinitive, e.g. parler" maxlength="40">' +
      '<label class="fi-label" for="fiTense">Tense</label><select class="fi-input" id="fiTense" aria-label="Conjugation tense">' + TENSES.map(t => '<option value="' + t[0] + '">' + t[1] + '</option>').join("") + '</select>',
    read: () => byId("fiVerb")?.value.trim() || "", prompt: v => promptVerb(v, byId("fiTense")?.value || "présent")
  },
  fiCheck: {
    h: "French writing checker", btn: "✨ Check my writing", empty: "Write or paste your French text first.",
    hint: "Académie AI corrects the text, explains each mistake and suggests a more natural version.",
    form: () => '<label class="fi-label" for="fiInput">Paste your French text</label><textarea class="fi-input" id="fiInput" rows="5" maxlength="3000" placeholder="Write or paste a sentence…"></textarea>',
    read: () => byId("fiInput")?.value.trim() || "", prompt: promptWriting
  }
};

function mount() {
  if (!ready()) return;
  const key = Object.keys(TOOLS).find(id => byId(id));
  if (!key) return;
  const tool = TOOLS[key], panel = byId(key).closest(".fi-panel"); if (!panel || panel.dataset.aiNative) return;
  panel.dataset.aiNative = "1";
  panel.innerHTML = '<h2>' + esc(tool.h) + '</h2>' + tool.form() + '<div class="fi-muted" style="margin:6px 0 10px">' + esc(tool.hint) + '</div>' +
    '<button type="button" id="faAiGo" style="min-height:48px;width:100%">' + esc(tool.btn) + '</button><div id="faAiOut" class="fa-answer" aria-live="polite" style="margin-top:12px;line-height:1.7"></div>';
  // The "Try one of these" panel of the Ask tab belonged to the old engine; the AI form has its own examples.
  if (key === "fiAsk") { const next = panel.nextElementSibling; if (next && next.querySelector("[data-fiprompt]")) next.remove(); }
  const run = async () => {
    const out = byId("faAiOut"), go = byId("faAiGo"), input = tool.read();
    if (!input) { out.textContent = tool.empty; return; }
    if (!ready()) { out.textContent = "Please sign in to use the AI help."; return; }
    go.disabled = true; const label = go.textContent; go.textContent = "Thinking…"; out.textContent = "";
    try {
      const r = await AI().request({ mode: "chat", level: "none", text: tool.prompt(input) });
      if (!r || typeof r.text !== "string" || !r.text.trim()) throw new Error(r && r.message ? r.message : "The AI did not return an answer.");
      out.innerHTML = (AI().markdown ? AI().markdown(r.text) : esc(r.text)) + '<p class="fi-muted" role="note">AI answers can contain mistakes. Check important points in a dictionary or grammar reference.</p>';
    } catch (e) {
      out.textContent = (e && e.message ? e.message : "The AI could not answer just now.") + " Please try again.";
    } finally { go.disabled = false; go.textContent = label; }
  };
  byId("faAiGo").addEventListener("click", run);
  panel.querySelectorAll("[data-faai-ex]").forEach(b => b.addEventListener("click", () => { const i = byId("fiInput"); if (i) { i.value = EXAMPLES[+b.dataset.faaiEx]; run(); } }));
}

let queued = false;
function schedule() { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; try { mount(); } catch {} }); }
function init() { const app = byId("app"); if (app) new MutationObserver(schedule).observe(app, { childList: true, subtree: true }); schedule(); }
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
