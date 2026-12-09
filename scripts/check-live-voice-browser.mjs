import assert from "node:assert/strict";
import { chromium } from "playwright";

const baseUrl = process.env.BASE_URL || "http://127.0.0.1:4173";
const browser = await chromium.launch({ headless: true });
const failures = [];
const passed = [];
const check = async (name, fn) => {
  try { await fn(); passed.push(name); console.log("PASS:", name); }
  catch (error) { failures.push({ test: name, error: error?.stack || String(error) }); console.error("FAIL:", name, error); }
};

try {
  const page = await browser.newPage();
  const testOrigin = new URL(baseUrl).origin;
  const minimalDocument = '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><main><h1>AI French tutor</h1><section id="faLivePanel" class="card"><span id="faLiveProvider">Not connected</span><select id="faLiveMode"><option value="guided">Guided</option></select><button id="faLiveStart" type="button">Start speaking</button><button id="faLiveStop" type="button" disabled>End conversation</button><div id="faGroqTestArea" hidden><strong>Staging diagnostics</strong><button id="faGroqTest" type="button">Test Groq (staging)</button></div><p id="faLiveStatus" role="status">Ready</p><div id="faLiveTranscript"></div></section></main></body></html>';
  await page.route("**/*", route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== testOrigin) return route.abort();
    if (request.isNavigationRequest() && url.pathname === "/") {
      return route.fulfill({ status: 200, contentType: "text/html", body: minimalDocument });
    }
    return route.continue();
  });
  await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    class FakeTrack extends EventTarget {
      kind = "audio";
      stop() { this.stopped = true; }
    }
    class FakeAudioContext extends EventTarget {
      sampleRate = 48000;
      currentTime = 0;
      state = "running";
      destination = {};
      async resume() { this.state = "running"; }
      async close() { this.state = "closed"; this.dispatchEvent(new Event("statechange")); }
      createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
      createScriptProcessor() {
        const processor = { onaudioprocess: null, connect() {}, disconnect() {} };
        window.__processor = processor;
        return processor;
      }
      createGain() { return { gain: { value: 1 }, connect() {}, disconnect() {} }; }
      createBuffer(_channels, length) { const channel = new Float32Array(length); return { getChannelData: () => channel, duration: length / 24000 }; }
      createBufferSource() { return { connect() {}, start(when) { (window.__audioStartTimes ||= []).push(when); }, stop() {}, onended: null }; }
    }
    class FakeMediaRecorder {
      static isTypeSupported() { return true; }
      constructor(_stream, options = {}) { this.state = "inactive"; this.mimeType = options.mimeType || "audio/webm"; }
      start() { this.state = "recording"; }
      stop() {
        if (this.state === "inactive") return;
        this.state = "inactive";
        this.ondataavailable?.({ data: new Blob(["x".repeat(2048)], { type: this.mimeType }) });
        this.onstop?.();
      }
    }
    window.AudioContext = FakeAudioContext;
    window.webkitAudioContext = FakeAudioContext;
    window.MediaRecorder = FakeMediaRecorder;
    Object.defineProperty(window, "SpeechSynthesisUtterance", { configurable: true, writable: true, value: class { constructor(text) { this.text = text; } } });
    window.__speechCalls = 0;
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: {
      paused: false,
      speaking: false,
      cancel() { this.speaking = false; },
      resume() { this.paused = false; },
      getVoices: () => [{ name: "Test French", lang: "fr-FR" }],
      speak(utterance) {
        window.__speechCalls++;
        if (window.__speechError) {
          utterance.onerror?.({ error: window.__speechError });
          return;
        }
        this.speaking = true;
        utterance.onstart?.();
        this.speaking = false;
        utterance.onend?.();
      }
    } });
    window.__getUserMediaCalls = 0;
    window.__tracks = [];
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: async () => {
          window.__getUserMediaCalls++;
          const track = new FakeTrack();
          window.__tracks.push(track);
          return { getAudioTracks: () => [track], getTracks: () => [track] };
        }
      }
    });
    window.__groqCalls = 0;
    window.__audioStartTimes = [];
    window.__savedAssistantTranscripts = [];
    window.__sessionRequests = [];
    window.__stagingGroqAvailable = false;
    window.FA_LIVE_VOICE_CONTEXT = {
      isSignedIn: () => true,
      isStagingGroqTestAvailable: () => window.__stagingGroqAvailable,
      level: () => "A1",
      context: () => ({ level: "A1", topics: [], recent: [], memoryEnabled: false }),
      request: async body => { window.__sessionRequests.push(body); return { ephemeral_token: "mock-one-use-token", instructions: "Test teacher" }; },
      groqTurn: async () => {
        window.__groqCalls++;
        return { transcript: "Bonjour, je voudrais pratiquer.", text: "Très bien ! Comment allez-vous ?" };
      },
      appendTranscript: (role, content) => { if (role === "assistant") window.__savedAssistantTranscripts.push(content); },
      recordVoiceTurn: async () => {}
    };
  });

  await page.route("https://esm.sh/@google/genai@2.32.0?bundle", route => route.fulfill({
    status: 200,
    contentType: "text/javascript",
    body: 'export class GoogleGenAI { constructor(){ this.live={connect:async({callbacks})=>{ if(window.__geminiConnectMode==="open"){window.__geminiCallbacks=callbacks;return {sendRealtimeInput(){},close(){}};} throw new Error("controlled Gemini outage"); }}; } }'
  }));
  await page.addScriptTag({ url: baseUrl + "/features/live-voice.js" });
  await page.locator("#faLivePanel").waitFor({ state: "visible" });

  await check("An existing Tutor panel receives the missing replay and speech diagnostics controls", async () => {
    assert.equal(await page.locator("#faGroqTestReplay").count(), 1, "mount must repair the pre-rendered panel");
    assert.equal(await page.locator("#faGroqSpeechDiagnostics").count(), 1, "speech diagnostics must be present");
    assert.equal(await page.locator("#faGroqTestReplay").isHidden(), true, "replay stays hidden until a response exists");
  });

  await check("Staging Groq diagnostics become visible when the bridge initializes after the panel", async () => {
    assert.equal(await page.locator("#faGroqTestArea").isHidden(), true, "test begins with staging gate unavailable");
    await page.evaluate(() => { window.__stagingGroqAvailable = true; document.body.appendChild(document.createElement("span")); });
    await page.waitForFunction(() => document.querySelector("#faGroqTestArea")?.hidden === false);
    assert.equal(await page.locator("#faGroqTest").innerText(), "Test Groq (staging)");
  });

  await check("Groq staging response exposes a replay that speaks cached text without another API request", async () => {
    await page.locator("#faGroqTest").click();
    await page.waitForFunction(() => document.querySelector("#faLiveStatus")?.innerText.includes("Recording one short test"));
    await page.locator("#faGroqTest").click();
    await page.waitForFunction(() => document.querySelector("#faGroqTestReplay")?.hidden === false);
    assert.match(await page.locator("#faLiveTranscript").innerText(), /Très bien/);
    assert.equal(await page.evaluate(() => window.__groqCalls), 1, "initial staging test must issue exactly one Groq request");
    assert.equal(await page.evaluate(() => window.__speechCalls), 1, "initial answer should attempt speech once");
    assert.match(await page.locator("#faGroqSpeechDiagnostics").innerText(), /onend received/);
    await page.locator("#faGroqTestReplay").click();
    await page.waitForFunction(() => window.__speechCalls === 2);
    assert.equal(await page.evaluate(() => window.__groqCalls), 1, "manual replay must not send another Groq request");
    assert.match(await page.locator("#faGroqSpeechDiagnostics").innerText(), /onend received/);
    await page.evaluate(() => { window.__speechError = "network"; });
    await page.locator("#faGroqTestReplay").click();
    await page.waitForFunction(() => document.querySelector("#faGroqSpeechDiagnostics")?.innerText.includes("Speech engine error: network"));
    assert.equal(await page.evaluate(() => window.__groqCalls), 1, "speech failure diagnostics must not trigger another Groq request");
  });

  let mediaCallsBeforeRecovery = 0;

  await check("Gemini connection failure automatically activates Groq fallback", async () => {
    const mediaCallsBeforeStart = await page.evaluate(() => window.__getUserMediaCalls);
    await page.locator("#faLiveStart").click();
    await page.waitForFunction(() => document.querySelector("#faLiveProvider")?.textContent.includes("Groq Voice"));
    assert.match(await page.locator("#faLiveStatus").innerText(), /Voice backup is selected/i);
    assert.equal(await page.evaluate(() => window.__getUserMediaCalls), mediaCallsBeforeStart + 1);
  });

  await check("Groq fallback records a speech turn and returns a tutor response", async () => {
    const groqCallsBeforeTurn = await page.evaluate(() => window.__groqCalls);
    const transcriptLengthBeforeTurn = (await page.locator("#faLiveTranscript").innerText()).length;
    await page.evaluate(() => {
      const audio = new Float32Array(4096).fill(0.12);
      window.__processor.onaudioprocess({ inputBuffer: { getChannelData: () => audio } });
    });
    await page.waitForTimeout(850);
    await page.evaluate(() => {
      const silence = new Float32Array(4096);
      window.__processor.onaudioprocess({ inputBuffer: { getChannelData: () => silence } });
    });
    await page.waitForFunction(before => window.__groqCalls === before + 1, groqCallsBeforeTurn);
    await page.waitForFunction(length => (document.querySelector("#faLiveTranscript")?.innerText || "").length > length, transcriptLengthBeforeTurn);
    assert.match(await page.locator("#faLiveTranscript").innerText(), /Bonjour, je voudrais pratiquer/);
    assert.match(await page.locator("#faLiveTranscript").innerText(), /Très bien/);
  });

  await check("microphone track loss stops stale resources and allows permission recovery", async () => {
    mediaCallsBeforeRecovery = await page.evaluate(() => window.__getUserMediaCalls);
    await page.evaluate(() => window.__tracks.at(-1).dispatchEvent(new Event("ended")));
    await page.waitForFunction(() => document.querySelector("#faLiveStart")?.disabled === false);
    assert.match(await page.locator("#faLiveStatus").innerText(), /Microphone disconnected/i);
    await page.evaluate(() => { window.__geminiConnectMode = "open"; });
    await page.locator("#faLiveStart").click();
    await page.waitForFunction(() => document.querySelector("#faLiveProvider")?.textContent.includes("Gemini Live"));
    assert.equal(await page.evaluate(() => window.__getUserMediaCalls), mediaCallsBeforeRecovery + 1, "restart should request a fresh microphone stream");
  });

  await check("Gemini session interruption reconnects with a fresh one-use token and preserves the microphone", async () => {
    await page.evaluate(() => {
      window.__geminiCallbacks.onmessage({ sessionResumptionUpdate: { resumable: true, newHandle: "mock-resume-handle" } });
      window.__geminiCallbacks.onclose({ code: 1011, reason: "controlled transient failure" });
    });
    await page.waitForFunction(() => document.querySelector("#faLiveStatus")?.innerText.includes("reconnected"), { timeout: 8000 });
    assert.equal(await page.evaluate(() => window.__getUserMediaCalls), mediaCallsBeforeRecovery + 1, "Gemini recovery must preserve the existing microphone stream");
    assert.match(await page.locator("#faLiveProvider").innerText(), /Gemini Live.*Primary/);
    assert.equal(await page.evaluate(() => window.__sessionRequests.at(-1)?.resumeHandle), "mock-resume-handle", "reconnect must request a fresh token bound to the latest resume handle");
  });

  await check("Gemini fragmented model turns are coalesced into one complete tutor message", async () => {
    const beforeCards = await page.locator("#faLiveTranscript .fa-live-message").count();
    const beforeSaved = await page.evaluate(() => window.__savedAssistantTranscripts.length);
    await page.evaluate(() => {
      window.__geminiCallbacks.onmessage({ serverContent: { outputTranscription: { text: "Bonjour ! I'm here to" } } });
      window.__geminiCallbacks.onmessage({ serverContent: { turnComplete: true } });
    });
    // Gemini may pause for more than two seconds between short model turns.
    // The transcript must remain one message until the complete response settles.
    await page.waitForTimeout(2300);
    await page.evaluate(() => {
      window.__geminiCallbacks.onmessage({ serverContent: { outputTranscription: { text: "help you learn" } } });
      window.__geminiCallbacks.onmessage({ serverContent: { turnComplete: true } });
    });
    await page.waitForTimeout(2300);
    await page.evaluate(() => {
      window.__geminiCallbacks.onmessage({ serverContent: { outputTranscription: { text: "French. What would you like to practise today?" } } });
      window.__geminiCallbacks.onmessage({ serverContent: { turnComplete: true } });
    });
    await page.waitForTimeout(3700);
    const transcript = await page.locator("#faLiveTranscript").innerText();
    assert.match(transcript, /Bonjour ! I'm here to help you learn French\. What would you like to practise today\?/);
    assert.equal(await page.locator("#faLiveTranscript .fa-live-message").count(), beforeCards + 1, "partial output updates must reuse one message card");
    const saved = await page.evaluate(() => window.__savedAssistantTranscripts.slice(-1)[0]);
    assert.equal(saved, "Bonjour ! I'm here to help you learn French. What would you like to practise today?", "save one completed assistant turn, not each partial fragment");
    assert.equal(await page.evaluate(() => window.__savedAssistantTranscripts.length), beforeSaved + 1);
    assert.match(await page.locator("#faLiveProvider").innerText(), /Gemini Live.*Primary/);
  });

  await check("Gemini audio packets are scheduled sequentially without interrupting queued playback", async () => {
    await page.evaluate(() => {
      window.__geminiCallbacks.onmessage({ serverContent: { modelTurn: { parts: [{ inlineData: { data: "AAAAAA==" } }] } } });
      window.__geminiCallbacks.onmessage({ serverContent: { modelTurn: { parts: [{ inlineData: { data: "AAAAAA==" } }] } } });
    });
    const times = await page.evaluate(() => window.__audioStartTimes.slice(-2));
    assert.equal(times.length, 2, "both audio packets should be queued");
    assert.ok(times[1] >= times[0], "later audio packet must not be scheduled before the first packet");
  });

  await check("bounded Gemini reconnect failure falls back to Groq without looping", async () => {
    await page.evaluate(() => { window.__geminiConnectMode = "closed"; window.__geminiCallbacks.onclose({ code: 1011, reason: "controlled persistent failure" }); });
    await page.waitForFunction(() => document.querySelector("#faLiveProvider")?.textContent.includes("Groq Voice"), { timeout: 10000 });
    assert.match(await page.locator("#faLiveStatus").innerText(), /Voice backup is selected/i);
    assert.equal(await page.evaluate(() => window.__getUserMediaCalls), mediaCallsBeforeRecovery + 1, "fallback must keep the same microphone stream");
  });
} finally {
  await browser.close();
}

const report = { passed: passed.length, failed: failures.length, tests: passed, failures };
console.log("LIVE_VOICE_BROWSER_RESULTS_JSON");
console.log(JSON.stringify(report, null, 2));
if (failures.length) process.exitCode = 1;
