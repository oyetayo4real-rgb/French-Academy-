// Listen buttons for dictionary cards. Reuses the app's global say(text, rate) so the voice, the online fallback
// and the "no sound" hint behave exactly like in the lessons.
const ROW_CLASS = "fi-say-row";

function speak(text, rate) {
  const t = String(text || "").trim();
  if (!t) return;
  if (typeof globalThis.say === "function") { globalThis.say(t, rate); return; }
  try {
    const u = new SpeechSynthesisUtterance(t);
    u.lang = "fr-FR";
    u.rate = rate;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch { /* no speech available */ }
}

function button(text, label, rate, caption) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "fi-say";
  b.dataset.fiSay = text;
  b.dataset.fiRate = String(rate);
  b.setAttribute("aria-label", label);
  b.textContent = caption;
  b.style.cssText = "width:auto;min-height:44px;margin:0 8px 8px 0;padding:8px 14px;border-radius:12px;border:1px solid currentColor;background:transparent;color:inherit;font:inherit;cursor:pointer";
  return b;
}

// Adds the buttons under every dictionary headword that does not have them yet.
export function addListenButtons(root) {
  if (!root) return 0;
  const heads = root.querySelectorAll(".fi-imported-entry > h3, .fi-answer > h3");
  let added = 0;
  for (const h of heads) {
    if (h.nextElementSibling?.classList.contains(ROW_CLASS)) continue;
    const word = h.textContent.trim();
    if (!word) continue;
    const row = document.createElement("div");
    row.className = ROW_CLASS;
    row.lang = "fr";
    row.append(
      button(word, "Écouter « " + word + " »", 0.85, "🔊 Écouter"),
      button(word, "Écouter « " + word + " » lentement", 0.55, "🐢 Lentement")
    );
    h.after(row);
    added++;
  }
  return added;
}

// Keeps the buttons in place while the answer is repainted (French layer, form note, sensitive toggle).
export function watchPronunciation(answer) {
  if (!answer || answer.dataset.fiSayWatch) return;
  answer.dataset.fiSayWatch = "1";
  answer.addEventListener("click", event => {
    const b = event.target?.closest?.("button[data-fi-say]");
    if (!b || !answer.contains(b)) return;
    speak(b.dataset.fiSay, Number(b.dataset.fiRate) || 0.85);
  });
  const observer = new MutationObserver(() => addListenButtons(answer));
  observer.observe(answer, { childList: true, subtree: true });
  addListenButtons(answer);
}
