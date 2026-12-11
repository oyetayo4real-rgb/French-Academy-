// Browser check: Académie's room driving the Gemini Live engine (features/live-voice.js), with fakes for the microphone, audio and Gemini.
import assert from "node:assert/strict";
import { chromium } from "playwright";
const baseUrl = process.env.BASE_URL || process.env.FRENCH_ACADEMY_URL || "http://127.0.0.1:4173";
const browser = await chromium.launch({ headless: true });
let failed = 0;
const check = async (name, fn) => { try { await fn(); console.log("PASS: " + name); } catch (e) { failed++; console.error("FAIL: " + name + " :: " + (e?.message || e)); } };
const pcm = () => Buffer.alloc(9600).toString("base64");
for (const vp of [{ n: "desktop", w: 1280, h: 900 }, { n: "mobile-360", w: 360, h: 740 }]) {
  const page = await browser.newPage({ viewport: { width: vp.w, height: vp.h } });
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  const origin = new URL(baseUrl).origin;
  await page.route("**/*", route => {
    const r = route.request(), u = new URL(r.url());
    if (u.origin === "https://esm.sh" && u.pathname.startsWith("/@google/genai")) return route.fulfill({ status: 200, contentType: "text/javascript", body: 'export class GoogleGenAI { constructor(){ this.live={connect:async({callbacks})=>{ if(window.__geminiConnectMode==="open"){window.__geminiCallbacks=callbacks;return {sendRealtimeInput(){},close(){}};} throw new Error("controlled Gemini outage"); }}; } }' });
    if (u.origin !== origin) return route.abort();
    if (r.isNavigationRequest() && u.pathname === "/") return route.fulfill({ status: 200, contentType: "text/html", body: '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><div id="app" class="w"><button id="x">home</button></div></body></html>' });
    return route.continue();
  });
  await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    class FakeTrack extends EventTarget { kind = "audio"; stop() { this.stopped = true; } }
    class FakeAudioContext extends EventTarget {
      sampleRate = 48000; currentTime = 0; state = "running"; destination = {};
      async resume() {} async close() { this.state = "closed"; }
      createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
      createScriptProcessor() { const p = { onaudioprocess: null, connect() {}, disconnect() {} }; window.__processor = p; return p; }
      createGain() { return { gain: { value: 1 }, connect() {}, disconnect() {} }; }
      createBuffer(_c, length) { const ch = new Float32Array(length); return { getChannelData: () => ch, duration: length / 24000 }; }
      createBufferSource() { return { connect() {}, start() {}, stop() {}, onended: null }; }
    }
    class FakeMediaRecorder { static isTypeSupported() { return true; } constructor() { this.state = "inactive"; } start() { this.state = "recording"; } stop() { this.state = "inactive"; this.onstop?.(); } }
    window.AudioContext = window.webkitAudioContext = FakeAudioContext; window.MediaRecorder = FakeMediaRecorder;
    Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, writable: true, value: class { constructor(t) { this.text = t; } } });
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { paused: false, speaking: false, cancel() {}, resume() {}, getVoices: () => [], speak(u) { u.onstart?.(); u.onend?.(); } } });
    window.__tracks = [];
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: async () => { const t = new FakeTrack(); window.__tracks.push(t); return { getAudioTracks: () => [t], getTracks: () => [t] }; } } });
    window.__sessionRequests = []; window.__saved = [];
    window.FA_LIVE_VOICE_CONTEXT = {
      isSignedIn: () => true, level: () => "A1", context: () => ({ level: "A1", topics: [], recent: [] }),
      request: async b => { window.__sessionRequests.push(b); return { ephemeral_token: "tok", instructions: "Test teacher" }; },
      groqTurn: async () => ({ transcript: "Bonjour.", text: "Très bien !" }),
      appendTranscript: (role, c) => window.__saved.push([role, c]), recordVoiceTurn: async () => {}
    };
    window.__geminiConnectMode = "open";
  });
  await page.addScriptTag({ url: baseUrl + "/features/live-voice.js" });
  await page.addScriptTag({ url: baseUrl + "/features/tutor-live.mjs", type: "module" });
  await page.waitForFunction(() => typeof window.FAOpenLiveTutor === "function" && !!window.FALiveVoice);
  const T = n => vp.n + " " + n;
  await check(T("the old live panel is not added to any page"), async () => { assert.equal(await page.locator("#faLivePanel").count(), 0); });
  await page.evaluate(() => window.FAOpenLiveTutor());
  await page.locator("#faLive").waitFor();
  await check(T("Académie's room opens in Gemini mode with the engine's hidden controls"), async () => {
    assert.equal(await page.locator("#faLiveTranscript").count(), 1);
    assert.equal(await page.locator("#faLiveStart").count(), 1);
    assert.equal((await page.locator("#flStyle").innerText()), "Lesson");
    assert.equal(await page.locator("#faLive").getAttribute("data-state"), "intro");
  });
  await page.locator("#flStart").click();
  await page.waitForFunction(() => document.querySelector("#faLiveProvider")?.textContent.includes("Gemini Live"));
  await check(T("Start connects Gemini Live in guided lesson mode"), async () => {
    const req = await page.evaluate(() => window.__sessionRequests);
    assert.equal(req.length, 1); assert.equal(req[0].mode, "guided");
    assert.equal(await page.locator("#faLive").getAttribute("data-state"), "listening");
    assert.ok((await page.locator("#faLiveStatus").innerText()).length > 3);
  });
  await page.evaluate(() => window.__geminiCallbacks.onmessage({ serverContent: { inputTranscription: { text: "Bonjour Académie" } } }));
  await check(T("what you say appears in the room"), async () => {
    assert.ok((await page.locator("#faLiveTranscript").innerText()).includes("Bonjour Académie"));
    assert.equal(await page.locator("#faLive").getAttribute("data-talk"), "1");
  });
  await page.evaluate(b => window.__geminiCallbacks.onmessage({ serverContent: { outputTranscription: { text: "Bonjour Marie ! Prête ?" }, modelTurn: { parts: [{ inlineData: { data: b } }] } } }), pcm());
  await check(T("Académie's voice switches him to speaking and his words appear"), async () => {
    assert.equal(await page.locator("#faLive").getAttribute("data-state"), "speaking");
    assert.ok((await page.locator("#faLiveTranscript").innerText()).includes("Bonjour Marie"));
  });
  await page.evaluate(() => window.__geminiCallbacks.onmessage({ serverContent: { turnComplete: true } }));
  await check(T("when Académie finishes he goes back to listening"), async () => { assert.equal(await page.locator("#faLive").getAttribute("data-state"), "listening"); });
  await page.evaluate(() => window.__geminiCallbacks.onmessage({ serverContent: { interrupted: true } }));
  await check(T("interrupting him returns to listening"), async () => { assert.ok((await page.locator("#faLiveStatus").innerText()).includes("interrupted")); });
  await page.locator("#flStyle").click();
  await check(T("the style button switches to free chat"), async () => {
    assert.equal(await page.locator("#flStyle").innerText(), "Chat");
    assert.equal(await page.locator("#faLiveMode").inputValue(), "conversation");
  });
  await page.locator("#flMic").click();
  await check(T("the mic button pauses and stops the microphone"), async () => {
    assert.equal(await page.evaluate(() => window.FALiveVoice.isActive()), false);
    assert.equal(await page.evaluate(() => window.__tracks[0].stopped === true), true);
    assert.equal(await page.locator("#faLive").getAttribute("data-state"), "idle");
  });
  await page.locator("#flMic").click();
  await page.waitForFunction(() => window.__sessionRequests.length === 2);
  await check(T("tapping it again starts a new session in the chosen style"), async () => {
    assert.equal(await page.evaluate(() => window.__sessionRequests[1].mode), "conversation");
  });
  await check(T("every visible button is 44px or more and nothing scrolls sideways"), async () => {
    const small = await page.locator("#faLive button:visible:not(.fl-hide)").evaluateAll(els => els.filter(e => e.getBoundingClientRect().height < 44 || e.getBoundingClientRect().width < 44).map(e => e.id));
    assert.deepEqual(small, []);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);
    assert.equal(await page.evaluate(() => { const b = document.querySelector("#faLive .fl-ctl").getBoundingClientRect(); return b.bottom <= window.innerHeight + 1; }), true);
  });
  await page.locator("#flEnd").click();
  await check(T("End closes the room and turns the microphone off"), async () => {
    assert.equal(await page.locator("#faLive").count(), 0);
    assert.equal(await page.evaluate(() => window.FALiveVoice.isActive()), false);
    assert.equal(await page.evaluate(() => window.__tracks.every(t => t.stopped)), true);
    assert.notEqual(await page.evaluate(() => document.documentElement.style.overflow), "hidden");
  });
  // Gemini outage: Académie's room shows the backup provider
  await page.evaluate(() => { window.__geminiConnectMode = "down"; window.FAOpenLiveTutor(); });
  await page.locator("#faLive").waitFor();
  await page.locator("#flStart").click();
  await page.waitForFunction(() => /Groq/.test(document.querySelector("#faLiveProvider")?.textContent || ""), null, { timeout: 8000 });
  await check(T("if Gemini is down the room shows the backup voice"), async () => { assert.ok((await page.locator("#faLiveProvider").innerText()).includes("Groq")); });
  await page.keyboard.press("Escape");
  await check(T("Escape closes the room and stops the voice"), async () => { assert.equal(await page.locator("#faLive").count(), 0); assert.equal(await page.evaluate(() => window.FALiveVoice.isActive()), false); });
  await check(T("no page errors"), async () => { assert.deepEqual(errors, []); });
  await page.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
