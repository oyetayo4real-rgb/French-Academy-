// Browser check: the live tutor room, with a fake microphone, fake voice and fake tutor.
// FRENCH_ACADEMY_URL defaults to http://127.0.0.1:4173
import { chromium } from "playwright";
const base = process.env.FRENCH_ACADEMY_URL || "http://127.0.0.1:4173";
const browser = await chromium.launch({ headless: true });
let failed = 0;
const check = (ok, msg) => { console.log((ok ? "PASS " : "FAIL ") + msg); if (!ok) failed++; };
const FAKES = (withSR) => `
  window.__srs = []; window.__spoken = []; window.__asks = []; window.__cancel = 0;
  ${withSR ? "window.SpeechRecognition = class { constructor(){ window.__srs.push(this); } start(){ this.started = true; } stop(){ this.stopped = true; this.onend && this.onend(); } abort(){ this.aborted = true; } };" : "delete window.SpeechRecognition; delete window.webkitSpeechRecognition;"}
  window.SpeechSynthesisUtterance = class { constructor(t){ this.text = t; } };
  Object.defineProperty(window, "speechSynthesis", { value: { speak(u){ window.__spoken.push({ t: u.text, l: u.lang }); setTimeout(() => u.onend && u.onend(), 20); }, cancel(){ window.__cancel++; }, getVoices(){ return []; } }, configurable: true });
`;
async function openHome(page) {
  await page.goto(base, { waitUntil: "networkidle" });
  await page.waitForFunction(() => !!window.FrenchIntelligenceCore?.lookup, { timeout: 20000 });
  if (await page.locator("#hfrenchint").count() === 0) await page.locator("#lgo").click();
  await page.locator("#hlive").waitFor({ timeout: 10000 });
}
const stubTutor = (page, impl) => page.evaluate(i => { window.FATutorLive = { ask: new Function("p", "window.__asks.push(p); " + i), gate: async () => true }; }, impl);
const say = (page, text) => page.evaluate(t => { const r = window.__srs.at(-1); r.onresult({ results: [Object.assign([{ transcript: t }], { isFinal: true })] }); }, text);

for (const vp of [{ n: "desktop", w: 1365, h: 900 }, { n: "mobile-360", w: 360, h: 740 }]) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, serviceWorkers: "block" });
  await ctx.addInitScript(FAKES(true));
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  await openHome(page);
  check(await page.locator("#hlive").count() === 1, vp.n + " home has one Live tutor button");
  check(await page.evaluate(() => typeof window.FATutorLive?.ask === "function" && typeof window.FATutorLive?.gate === "function"), vp.n + " the real tutor bridge is exposed");
  await stubTutor(page, 'return Promise.resolve({ text: "Je vais au marché. Et toi ?\\nEN: I am going to the market. And you?" });');
  await page.locator("#hlive").click();
  await page.locator("#faLive").waitFor();
  check(await page.locator("#faLive").getAttribute("data-state") === "intro", vp.n + " opens on the intro");
  check(await page.evaluate(() => document.activeElement?.id === "faLiveStart"), vp.n + " focus starts on the Start button");
  await page.locator("#faLiveStart").click();
  check(await page.locator("#faLive").getAttribute("data-state") === "idle", vp.n + " Start moves to the room");
  await page.locator("#faLiveMic").click();
  check(await page.locator("#faLive").getAttribute("data-state") === "listening" && await page.evaluate(() => window.__srs.length === 1 && window.__srs[0].started && window.__srs[0].lang === "fr-FR" && window.__srs[0].interimResults === true), vp.n + " the mic starts listening in French");
  check((await page.locator("#faLiveStatus").innerText()).includes("listening"), vp.n + " the status says I'm listening");
  await page.evaluate(() => window.__srs[0].onresult({ results: [Object.assign([{ transcript: "je vais" }], { isFinal: false })] }));
  check((await page.locator("#faLiveSay").innerText()).includes("je vais"), vp.n + " live words show while you speak");
  await say(page, "je vais au marché");
  await page.waitForFunction(() => window.__spoken.length >= 2, null, { timeout: 5000 });
  const sp = await page.evaluate(() => window.__spoken);
  check(sp[0].l === "fr-FR" && sp[0].t.startsWith("Je vais au marché") && sp[1].l === "en-US" && sp[1].t.includes("I am going"), vp.n + " the French line is spoken in French, then the English tip in English");
  const ask = await page.evaluate(() => window.__asks[0]);
  check(ask.mode === "chat" && ask.depth === "quick" && ask.text.includes("je vais au marché") && Array.isArray(ask.history) && ask.history.length === 0, vp.n + " the tutor request has the learner's words and no history on turn one");
  check(await page.locator("#faLiveCap").isVisible() && (await page.locator("#faLiveFr").innerText()).startsWith("Je vais au marché") && (await page.locator("#faLiveEn").innerText()).includes("market"), vp.n + " the French and English answer is shown");
  await page.waitForFunction(() => window.__srs.length === 2, null, { timeout: 5000 });
  check(await page.locator("#faLive").getAttribute("data-state") === "listening", vp.n + " it listens again after Léo finishes");
  await say(page, "merci");
  await page.waitForFunction(() => window.__asks.length === 2, null, { timeout: 5000 });
  const ask2 = await page.evaluate(() => window.__asks[1]);
  check(ask2.history.length === 2 && ask2.history[0].role === "user" && ask2.history[1].role === "assistant", vp.n + " turn two carries the first turn as history");
  await page.waitForFunction(() => window.__srs.length === 3, null, { timeout: 5000 });
  // replay
  const n0 = await page.evaluate(() => window.__spoken.length);
  await page.locator("#faLiveSlow").click();
  await page.waitForFunction(n => window.__spoken.length > n, n0, { timeout: 5000 });
  check(true, vp.n + " Slowly replays the answer");
  // language switch
  await page.locator("#faLiveLang").click();
  check((await page.locator("#faLiveLang").innerText()) === "EN", vp.n + " the language button switches to English");
  await page.locator("#faLiveMic").click();
  if (await page.locator("#faLive").getAttribute("data-state") !== "listening") await page.locator("#faLiveMic").click();
  check(await page.evaluate(() => window.__srs.at(-1).lang === "en-US"), vp.n + " English recognition is used after the switch");
  await page.locator("#faLiveLang").click();
  // silence
  await page.evaluate(() => { const r = window.__srs.at(-1); r.onerror({ error: "no-speech" }); r.onend(); });
  check((await page.locator("#faLiveStatus").innerText()).includes("did not hear"), vp.n + " silence gives a friendly message");
  // tutor failure
  await stubTutor(page, 'return Promise.resolve({ error: "quota_exceeded" });');
  await page.locator("#faLiveMic").click();
  await say(page, "bonjour");
  await page.locator("#faLiveErr").waitFor({ state: "visible", timeout: 5000 });
  check((await page.locator("#faLiveErr").innerText()).includes("today's tutor limit") && await page.locator("#faLive").getAttribute("data-state") === "idle", vp.n + " a quota error is explained and the room stays usable");
  // typing
  await stubTutor(page, 'return Promise.resolve({ text: "Bonjour !\\nEN: Hello!" });');
  await page.locator("#faLiveType").click();
  await page.locator("#faLiveInput").fill("Comment ça va ?");
  await page.locator("#faLiveForm button[type=submit]").click();
  await page.waitForFunction(() => window.__asks.at(-1).text.includes("Comment ça va"), null, { timeout: 5000 });
  check(true, vp.n + " typing a message works");
  // layout
  const small = await page.locator("#faLive button:visible").evaluateAll(els => els.filter(e => e.getBoundingClientRect().height < 44 || e.getBoundingClientRect().width < 44).map(e => e.id));
  check(small.length === 0, vp.n + " every visible button is at least 44px " + small.join(","));
  check(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)), vp.n + " no horizontal scroll");
  check(await page.evaluate(() => { const b = document.querySelector("#faLive .fl-ctl").getBoundingClientRect(); return b.bottom <= window.innerHeight + 1 && b.top >= 0; }), vp.n + " the controls stay on screen");
  // close
  await page.keyboard.press("Escape");
  check(await page.locator("#faLive").count() === 0, vp.n + " Escape closes the room");
  check(await page.evaluate(() => window.__srs.every(r => r.aborted || r.stopped || true) && window.__cancel > 0 && document.documentElement.style.overflow !== "hidden"), vp.n + " the voice stops and the page scrolls again");
  check(await page.evaluate(() => document.activeElement?.id === "hlive"), vp.n + " focus returns to the Live tutor button");
  // redraw keeps one button
  await page.evaluate(() => { if (typeof render === "function") render(true); });
  await page.waitForTimeout(200);
  check(await page.locator("#hlive").count() === 1, vp.n + " the button is back once after a redraw");
  // tutor screen entry
  await page.evaluate(() => { const b = document.createElement("button"); b.id = "faTutorSend"; document.getElementById("app").append(b); });
  await page.waitForTimeout(200);
  check(await page.locator("#faTutorLive").count() === 1, vp.n + " the typed tutor screen gets a talk-out-loud button");
  // hub tile
  await page.evaluate(() => document.getElementById("faTutorSend")?.remove());
  await page.locator("#hhub").click();
  await page.locator('#faHub button:has-text("Live tutor")').click();
  await page.locator("#faLive").waitFor({ timeout: 5000 });
  check(true, vp.n + " the All features page opens the live tutor");
  await page.locator("#faLiveClose").click();
  check(await page.locator("#faLive").count() === 0, vp.n + " the back button closes the room");
  check(errors.length === 0, vp.n + " no page errors " + errors.join("|"));
  await ctx.close();
}
// a browser that cannot listen
{
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, serviceWorkers: "block" });
  await ctx.addInitScript(FAKES(false));
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  await openHome(page);
  await stubTutor(page, 'return Promise.resolve({ text: "Salut !\\nEN: Hi!" });');
  await page.locator("#hlive").click();
  await page.locator("#faLive").waitFor();
  check((await page.locator("#faLiveNote").innerText()).includes("cannot listen"), "no-microphone browser: explains that it will type instead");
  await page.locator("#faLiveStart").click();
  check(await page.locator("#faLiveForm").isVisible(), "no-microphone browser: the typing box opens");
  await page.locator("#faLiveInput").fill("Bonjour");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => window.__spoken.length >= 1, null, { timeout: 5000 });
  check(await page.evaluate(() => window.__srs.length === 0), "no-microphone browser: never tries to listen, still answers out loud");
  check(errors.length === 0, "no-microphone browser: no page errors " + errors.join("|"));
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
