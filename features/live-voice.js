// Gemini Live primary + authenticated Groq voice fallback. Continuous listening, VAD and barge-in.
(function () {
  "use strict";
  let ws = null, liveSession = null, stream = null, audio = null, source = null, processor = null, silent = null;
  let active = false, busy = false, provider = "none", sessionId = 0, playAt = 0;
  let playing = new Set(), recorder = null, chunks = [], speechStarted = 0, lastVoiceAt = 0;
  let groqTurnBusy = false, groqResponseSpeaking = false, lastTranscript = "", geminiFailure = "", geminiAudioPackets = 0;
  let stagingTestRecorder = null, stagingTestStream = null, stagingTestChunks = [], stagingTestBusy = false, stagingTestUsed = false, stagingLastResponse = "";
  let geminiReady = false, geminiRecovering = false, geminiResumeHandle = "", geminiConnectionEpoch = 0;
  let assistantDraftText = "", assistantDraftNode = null, assistantFinalizeTimer = null;
  const ASSISTANT_TURN_SETTLE_MS = 3500;
  const $ = id => document.getElementById(id);
  const bridge = () => window.FA_LIVE_VOICE_CONTEXT;
  const now = () => performance.now();
  function status(message, bad) {
    const node = $("faLiveStatus");
    if (node) { node.textContent = message; node.style.color = bad ? "var(--bad)" : "var(--mu)"; }
    const badge = $("faLiveProvider");
    if (badge) {
      badge.textContent = provider === "gemini" ? "● Gemini Live · Primary" : provider === "recovering" ? "↻ Switching / reconnecting Gemini…" : provider === "groq" ? "● Groq Voice · Backup active" : "○ Not connected";
      badge.dataset.provider = provider;
      badge.setAttribute("aria-label", badge.textContent);
      badge.style.cssText = "display:inline-flex;align-items:center;justify-content:center;max-width:100%;padding:7px 11px;border:1px solid var(--bd);border-radius:999px;font-size:13px;font-weight:700;line-height:1.3;white-space:normal;background:var(--bg);color:var(--tx)";
      if (provider === "groq") { badge.style.borderColor = "var(--ok)"; badge.style.color = "var(--ok)"; }
      else if (provider === "recovering") { badge.style.borderColor = "var(--ac)"; badge.style.color = "var(--ac)"; }
    }
  }
  function line(who, value) {
    const text = String(value || "").trim();
    if (!text) return;
    const box = $("faLiveTranscript");
    if (box) {
      const p = document.createElement("article");
      p.className = "fa-live-message";
      const b = document.createElement("strong"); b.className = "fa-live-speaker"; b.textContent = who;
      const body = document.createElement("div"); body.className = "fa-live-answer";
      const formatter = bridge()?.formatAssistantText;
      if (who.startsWith("Académie AI") && typeof formatter === "function") {
        try { body.innerHTML = formatter(text); }
        catch { body.textContent = text; }
      } else body.textContent = text;
      p.append(b, body);
      box.appendChild(p);
    }
    bridge()?.appendTranscript?.(who === "You" || who.startsWith("You ") ? "user" : "assistant", text);
  }
  function scheduleAssistantFinalize() {
    if (assistantFinalizeTimer) clearTimeout(assistantFinalizeTimer);
    if (!assistantDraftText) return;
    assistantFinalizeTimer = setTimeout(() => {
      assistantFinalizeTimer = null;
      assistantTranscript("", true);
    }, ASSISTANT_TURN_SETTLE_MS);
  }
  function assistantTranscript(text, finalize = false) {
    const chunk = String(text || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim();
    if (chunk && assistantFinalizeTimer) { clearTimeout(assistantFinalizeTimer); assistantFinalizeTimer = null; }
    if (chunk) {
      if (!assistantDraftNode) {
        const box = $("faLiveTranscript");
        if (box) {
          assistantDraftNode = document.createElement("article");
          assistantDraftNode.className = "fa-live-message";
          const speaker = document.createElement("strong"); speaker.className = "fa-live-speaker"; speaker.textContent = "Académie AI";
          const body = document.createElement("div"); body.className = "fa-live-answer";
          assistantDraftNode.append(speaker, body); box.appendChild(assistantDraftNode);
        }
      }
      if (!assistantDraftText) assistantDraftText = chunk;
      else if (chunk.startsWith(assistantDraftText)) assistantDraftText = chunk;
      else if (assistantDraftText.endsWith(chunk)) { /* repeated partial; ignore */ }
      else assistantDraftText += (/[\s([{—–-]$/.test(assistantDraftText) ? "" : " ") + chunk;
      const body = assistantDraftNode?.querySelector(".fa-live-answer");
      if (body) body.textContent = assistantDraftText;
    }
    if (finalize && assistantFinalizeTimer) { clearTimeout(assistantFinalizeTimer); assistantFinalizeTimer = null; }
    if (finalize && assistantDraftText) {
      const finalText = assistantDraftText.trim();
      const body = assistantDraftNode?.querySelector(".fa-live-answer");
      const formatter = bridge()?.formatAssistantText;
      if (body && typeof formatter === "function") { try { body.innerHTML = formatter(finalText); } catch { body.textContent = finalText; } }
      bridge()?.appendTranscript?.("assistant", finalText);
      assistantDraftText = ""; assistantDraftNode = null;
      return finalText;
    }
    return assistantDraftText;
  }
  function ensureGroqReplayControls(panel) {
    const area = panel?.querySelector("#faGroqTestArea");
    if (!area) return;
    if (!$("faGroqTestReplay")) {
      const replay = document.createElement("button");
      replay.id = "faGroqTestReplay";
      replay.type = "button";
      replay.className = "g";
      replay.hidden = true;
      replay.style.marginLeft = "8px";
      replay.textContent = "🔊 Play Groq response";
      area.appendChild(replay);
    }
    if (!$("faGroqSpeechProbe")) {
      const probe = document.createElement("button");
      probe.id = "faGroqSpeechProbe";
      probe.type = "button";
      probe.className = "g";
      probe.style.marginTop = "8px";
      probe.textContent = "Test short French voice";
      area.appendChild(probe);
    }
    if (!$("faGroqSpeechDiagnostics")) {
      const diagnostics = document.createElement("p");
      diagnostics.id = "faGroqSpeechDiagnostics";
      diagnostics.className = "mu";
      diagnostics.setAttribute("role", "status");
      diagnostics.setAttribute("aria-live", "polite");
      diagnostics.style.marginBottom = "0";
      area.appendChild(diagnostics);
    }
  }
  function mount() {
    const existingPanel = $("faLivePanel");
    if (existingPanel) {
      ensureGroqReplayControls(existingPanel);
      const diagnostics = $("faGroqTestArea");
      if (diagnostics) diagnostics.hidden = !(bridge()?.isStagingGroqTestAvailable?.());
      return;
    }
    const heading = [...document.querySelectorAll("h1")].find(n => /Académie French Intelligence|AI French tutor/i.test(n.textContent || ""));
    if (!heading) return;
    const section = document.createElement("section");
    section.id = "faLivePanel"; section.className = "card";
    section.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><h2 style="margin:0">🎙️ Académie Live Conversation</h2><span id="faLiveProvider" class="mu" data-provider="none" aria-live="polite">○ Not connected</span></div><p class="mu">Speak naturally in French or English. Académie listens continuously and you can interrupt its response.</p><label class="mu" for="faLiveMode">Teaching style</label><select id="faLiveMode" style="width:100%;padding:10px;border:1px solid var(--bd);border-radius:9px;background:var(--bg);color:var(--tx)"><option value="guided">Guided lesson — teach, practise, correct</option><option value="conversation">Free conversation practice</option></select><div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button id="faLiveStart" type="button">Start speaking</button><button id="faLiveStop" type="button" class="g" disabled>End conversation</button></div><div id="faGroqTestArea" hidden style="margin-top:14px;padding:12px;border:1px dashed var(--bd);border-radius:10px"><strong>Staging diagnostics</strong><p class="mu">One isolated Groq request. This does not start Gemini or save learning memory.</p><button id="faGroqTest" type="button" class="g">Test Groq (staging)</button><button id="faGroqTestReplay" type="button" class="g" hidden style="margin-left:8px">🔊 Play Groq response</button></div><p id="faLiveStatus" class="mu" role="status" aria-live="polite">Ready. Microphone permission is requested only when you start.</p><div id="faLiveTranscript" aria-live="polite" style="max-height:220px;overflow:auto"></div>';
    if (bridge()?.isStagingGroqTestAvailable?.()) $("faGroqTestArea").hidden = false;
    heading.insertAdjacentElement("afterend", section);
  }
  function b64(bytes) {
    let value = ""; for (let i = 0; i < bytes.length; i++) value += String.fromCharCode(bytes[i]);
    return btoa(value);
  }
  function fromB64(value) {
    const raw = atob(value), bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return bytes;
  }
  function pcm16(input) {
    const out = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) { const x = Math.max(-1, Math.min(1, input[i])); out[i] = x < 0 ? x * 32768 : x * 32767; }
    return new Uint8Array(out.buffer);
  }
  function resample(input, fromRate, toRate) {
    if (fromRate === toRate) return input;
    const ratio = fromRate / toRate, length = Math.floor(input.length / ratio), output = new Float32Array(length);
    for (let i = 0; i < length; i++) {
      const start = Math.floor(i * ratio), end = Math.min(input.length, Math.floor((i + 1) * ratio));
      let sum = 0; for (let j = start; j < end; j++) sum += input[j];
      output[i] = sum / Math.max(1, end - start);
    }
    return output;
  }
  let pcmQueue = [];
  function sendGeminiAudio(input) {
    if (!liveSession || provider !== "gemini") return;
    const samples = resample(input, audio.sampleRate, 16000);
    for (let i = 0; i < samples.length; i++) pcmQueue.push(samples[i]);
    // 1,600 mono samples at 16 kHz form a 100 ms realtime audio packet.
    while (pcmQueue.length >= 1600) {
      const packet = new Float32Array(pcmQueue.splice(0, 1600));
      const bytes = pcm16(packet);
      try {
        // Use the SDK's explicit realtime audio field. This is the documented
        // browser payload shape and avoids media/Blob conversion ambiguity.
        liveSession.sendRealtimeInput({ audio: { data: b64(bytes), mimeType: "audio/pcm;rate=16000" } });
        geminiAudioPackets++;
        if (geminiAudioPackets === 1) status("Microphone audio is streaming to Gemini — keep speaking.");
      }
      catch (error) { fallbackToGroq(error?.message || "Could not stream microphone audio to Gemini."); return; }
    }
  }
  function playPcm(encoded) {
    if (!audio) return;
    const bytes = fromB64(encoded), view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const samples = new Float32Array(Math.floor(bytes.byteLength / 2));
    for (let i = 0; i < samples.length; i++) samples[i] = view.getInt16(i * 2, true) / 32768;
    const buffer = audio.createBuffer(1, samples.length, 24000), channel = buffer.getChannelData(0);
    channel.set(samples);
    const node = audio.createBufferSource(); node.buffer = buffer; node.connect(audio.destination);
    const start = Math.max(audio.currentTime + 0.02, playAt); node.start(start); playAt = start + buffer.duration;
    playing.add(node); node.onended = () => playing.delete(node);
  }
  function stopPlayback() {
    for (const node of playing) { try { node.stop(); } catch {} }
    playing.clear(); playAt = audio ? audio.currentTime : 0;
  }
  function stopSpeech() {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    groqResponseSpeaking = false;
  }
  function primeSpeechFromGesture() {
    if (!("speechSynthesis" in window)) return false;
    try {
      // Resume the device speech engine while the user is still inside a tap gesture.
      window.speechSynthesis.cancel();
      window.speechSynthesis.resume();
      window.speechSynthesis.getVoices();
      return true;
    } catch { return false; }
  }
  function speechDiagnostic(message) {
    const node = $("faGroqSpeechDiagnostics");
    if (node) node.textContent = message;
  }
  function speak(text, language) {
    if (!("speechSynthesis" in window) || !window.SpeechSynthesisUtterance) {
      const detail = "SpeechSynthesis API unavailable in this browser.";
      speechDiagnostic(detail);
      status("Speech playback is unavailable in this browser. Your response remains available as text.", true);
      return Promise.resolve(false);
    }
    const phrase = String(text || "").trim();
    if (!phrase) return Promise.resolve(false);
    stopSpeech();
    return new Promise(resolve => {
      const utterance = new SpeechSynthesisUtterance(phrase);
      const engine = window.speechSynthesis;
      const wanted = language === "en" ? "en" : "fr";
      const voices = engine.getVoices();
      const voice = voices.find(v => String(v.lang || "").toLowerCase().startsWith(wanted));
      if (voice) utterance.voice = voice;
      utterance.lang = voice?.lang || (wanted === "fr" ? "fr-FR" : "en-US");
      utterance.rate = 0.94; utterance.pitch = 1; utterance.volume = 1;
      let settled = false, started = false;
      const finish = played => {
        if (settled) return;
        settled = true;
        clearTimeout(playbackTimeout);
        groqResponseSpeaking = false;
        resolve(Boolean(played && started));
      };
      const snapshot = () => "voices=" + voices.length +
        "; selected=" + (voice ? (voice.name + " (" + voice.lang + ")") : "browser default (" + utterance.lang + ")") +
        "; paused=" + engine.paused + "; speaking=" + engine.speaking;
      speechDiagnostic("Speech attempt: " + snapshot() + ". Waiting for device speech events…");
      const playbackTimeout = setTimeout(() => {
        speechDiagnostic("Speech timeout after 30 seconds; " + snapshot() + "; onstart=" + started + ".");
        finish(false);
      }, 30000);
      utterance.onstart = () => {
        started = true;
        groqResponseSpeaking = true;
        speechDiagnostic("Speech engine onstart received; " + snapshot() + ". This does not prove physical audio was audible.");
        status("Speech engine started the answer. Check that your device volume is audible.");
      };
      utterance.onend = () => {
        const completed = started;
        speechDiagnostic("Speech engine onend received; " + snapshot() + ". Browser playback completed; confirm whether sound was audible.");
        finish(completed);
        if (completed && active && provider === "groq") status("Listening — speak whenever you're ready.");
      };
      utterance.onerror = event => {
        const code = String(event?.error || "unknown").slice(0, 60);
        speechDiagnostic("Speech engine error: " + code + "; " + snapshot() + ".");
        finish(false);
        if (code !== "canceled" && code !== "interrupted") {
          status("Device speech playback failed (" + code + "). Your text answer is still available.", true);
        }
      };
      try {
        engine.resume();
        engine.speak(utterance);
      } catch (error) {
        speechDiagnostic("Speech call threw: " + String(error?.message || error).slice(0, 120) + "; " + snapshot() + ".");
        finish(false);
      }
    });
  }
  function config() {
    const ctx = bridge()?.context?.() || {};
    return {
      level: ctx.level || bridge()?.level?.() || "A1",
      mode: $("faLiveMode")?.value || "guided",
      language: "auto",
      topics: ctx.topics || [], recent: ctx.recent || []
    };
  }
  function handleGeminiMessage(data, id, epoch) {
    if (id !== sessionId || epoch !== geminiConnectionEpoch || !data) return;
    const resume = data.sessionResumptionUpdate || data.session_resumption_update;
    if (resume?.resumable && resume.newHandle) geminiResumeHandle = String(resume.newHandle).slice(0, 4096);
    else if (resume?.resumable === false) geminiResumeHandle = "";
    const content = data.serverContent || {};
    const inputTranscript = data.inputTranscription?.text || content.inputTranscription?.text;
    const outputTranscript = data.outputTranscription?.text || content.outputTranscription?.text;
    if (inputTranscript) {
      const text = inputTranscript.trim();
      if (text && text !== lastTranscript) {
        assistantTranscript("", true);
        lastTranscript = text; line("You", text);
        Promise.resolve(bridge()?.recordVoiceTurn?.(text)).catch(() => status("Voice worked, but learning progress could not be saved.", true));
      }
    }
    if (outputTranscript) assistantTranscript(outputTranscript);
    if (content.interrupted) { assistantTranscript("", true); stopPlayback(); status("Listening — you interrupted. Go ahead."); }
    for (const part of content.modelTurn?.parts || []) if (part.inlineData?.data) playPcm(part.inlineData.data);
    if (content.turnComplete) { scheduleAssistantFinalize(); status("Listening — speak whenever you're ready."); }
    if (data.goAway) {
      status("Gemini is preparing to rotate this connection. Preserving your conversation…");
      void recoverGemini("Gemini requested a connection rotation.", id);
    }
    if (data.error) void recoverGemini(data.error.message || data.error.status || "Gemini Live reported an error.", id);
  }
  let genaiSdkPromise = null;
  function loadGoogleGenAI() {
    if (!genaiSdkPromise) {
      genaiSdkPromise = import("https://esm.sh/@google/genai@2.32.0?bundle").catch(() =>
        import("https://cdn.jsdelivr.net/npm/@google/genai@2.32.0/+esm")
      );
    }
    return genaiSdkPromise;
  }
  async function connectGemini(token, settings, id, resumeHandle = "") {
    status("Loading Google's official Live SDK…");
    let sdk;
    try { sdk = await loadGoogleGenAI(); }
    catch { throw new Error("The official Gemini SDK could not load from either CDN. Check your connection and retry."); }
    const { GoogleGenAI } = sdk;
    if (id !== sessionId || !active) throw new Error("Live conversation was cancelled.");

    const ai = new GoogleGenAI({
      apiKey: token,
      // Constrained ephemeral-token connections are currently supported on v1alpha.
      httpOptions: { apiVersion: "v1alpha" }
    });
    const epoch = ++geminiConnectionEpoch;

    let closeError = null;
    let rejectTransport;
    const transportFailure = new Promise((_, reject) => { rejectTransport = reject; });

    const connectPromise = ai.live.connect({
      model: "gemini-3.8-live",
      config: {
        responseModalities: ["AUDIO"],
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        realtimeInputConfig: {
          automaticActivityDetection: { disabled: false }
        },
        sessionResumption: resumeHandle ? { handle: resumeHandle } : {},
        systemInstruction: { parts: [{ text: settings.instructions || "" }] }
      },
      callbacks: {
        onopen: () => status("Gemini transport opened — configuring live session…"),
        onmessage: message => handleGeminiMessage(message, id, epoch),
        onerror: event => {
          const detail = event?.message || event?.error?.message || "WebSocket transport error";
          closeError = new Error("Gemini Live transport: " + String(detail).slice(0, 180));
          rejectTransport(closeError);
          if (id === sessionId && epoch === geminiConnectionEpoch && active && geminiReady) void recoverGemini(closeError.message, id);
        },
        onclose: event => {
          const reason = String(event?.reason || "").replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, 140);
          closeError = new Error("Gemini Live closed (code " + (event?.code ?? 1006) + (reason ? ": " + reason : "") + ").");
          rejectTransport(closeError);
          if (id === sessionId && epoch === geminiConnectionEpoch && active && geminiReady) void recoverGemini(closeError.message, id);
        }
      }
    });

    let timeoutId;
    try {
      liveSession = await Promise.race([
        connectPromise,
        transportFailure,
        new Promise((_, reject) => {
          timeoutId = setTimeout(() => reject(closeError || new Error("Gemini Live setup timed out after 20 seconds.")), 20000);
        })
      ]);
    } catch (error) {
      try { liveSession?.close(); } catch {}
      liveSession = null;
      throw closeError || error;
    } finally {
      clearTimeout(timeoutId);
    }

    if (id !== sessionId || !active) {
      try { liveSession.close(); } catch {}
      liveSession = null;
      throw new Error("Live conversation was cancelled during connection.");
    }
    provider = "gemini";
    geminiReady = true;
    geminiFailure = "";
    geminiAudioPackets = 0;
    status("Gemini Live connected. Listening for your voice…");
    return liveSession;
  }
  function recorderType() {
    if (!window.MediaRecorder) throw new Error("This browser cannot record audio for the Groq backup.");
    return ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"]
      .find(type => MediaRecorder.isTypeSupported(type)) || "";
  }
  function beginRecording() {
    if (recorder || !stream || !active || provider !== "groq" || groqTurnBusy) return;
    try {
      const type = recorderType();
      recorder = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      chunks = []; speechStarted = now();
      recorder.ondataavailable = event => { if (event.data?.size) chunks.push(event.data); };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: recorder?.mimeType || "audio/webm" });
        recorder = null; chunks = [];
        if (blob.size >= 1500 && active && provider === "groq") submitGroqTurn(blob).catch(error => {
        const message = error.message || "Groq voice turn failed.";
        if (/disabled|rate_limit|unavailable|not_signed_in|quota_exceeded|provider_auth_failed/i.test(message)) {
          provider = "none";
          status((geminiFailure ? geminiFailure + " " : "") + "Voice backup unavailable: " + message + ". End and restart later; no repeated paid requests will be made.", true);
        } else status("Voice backup error: " + message + ". You can try speaking again.", true);
      });
      };
      recorder.start(250);
    } catch (error) { recorder = null; status(error.message || "Could not start microphone recording.", true); }
  }
  function endRecording() {
    if (recorder && recorder.state !== "inactive") { try { recorder.stop(); } catch {} }
  }
  async function submitGroqTurn(blob) {
    if (groqTurnBusy || !active) return;
    groqTurnBusy = true; status("Understanding your speech…");
    try {
      const ctx = bridge()?.context?.() || {}, settings = config(), payload = new FormData();
      payload.append("audio", blob, "voice-turn.webm");
      payload.append("language", settings.language);
      payload.append("level", settings.level);
      payload.append("history", JSON.stringify((ctx.recent || []).slice(-6)));
      payload.append("useLearningMemory", String(!!ctx.memoryEnabled));
      const result = await bridge().groqTurn(payload);
      if (!active || provider !== "groq") return;
      if (result.transcript) { lastTranscript = result.transcript; line("You", result.transcript); }
      if (result.text) {
        line("Académie AI", result.text);
        const spoken = await speak(result.text, "fr");
        if (!spoken) status("Groq answered in text, but this device did not confirm speech playback. Tap the visible Play response control to retry.", true);
      }
      if (active && provider === "groq" && !groqResponseSpeaking) status("Groq backup is active — listening continuously.");
    } finally { groqTurnBusy = false; }
  }
  async function stagingGroqTest() {
    const button = $("faGroqTest");
    if (stagingTestBusy) {
      if (stagingTestRecorder && stagingTestRecorder.state !== "inactive") { button.disabled = true; button.textContent = "Processing one test…"; stagingTestRecorder.stop(); }
      return;
    }
    if (stagingTestUsed) { status("This page has already sent its single Groq staging test. Reload only if you intentionally need another test.", true); return; }
    const app = bridge();
    if (!app?.isSignedIn?.() || !app?.isStagingGroqTestAvailable?.()) { status("The isolated Groq test is available only to signed-in users on the approved staging preview.", true); return; }
    if (active || busy) { status("End the normal Gemini conversation before running the isolated Groq test.", true); return; }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { status("This browser cannot record audio for the staging test.", true); return; }
    primeSpeechFromGesture();
    stagingTestBusy = true; button.textContent = "Stop and send one test";
    try {
      status("Requesting microphone for one isolated Groq test…");
      stagingTestStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      const type = recorderType();
      stagingTestRecorder = new MediaRecorder(stagingTestStream, type ? { mimeType: type } : undefined);
      stagingTestChunks = [];
      stagingTestRecorder.ondataavailable = event => { if (event.data?.size) stagingTestChunks.push(event.data); };
      stagingTestRecorder.onstop = async () => {
        const mime = stagingTestRecorder?.mimeType || "audio/webm";
        const blob = new Blob(stagingTestChunks, { type: mime });
        stagingTestRecorder = null; stagingTestChunks = [];
        stagingTestStream?.getTracks().forEach(track => track.stop()); stagingTestStream = null;
        stagingTestUsed = true; button.disabled = true; button.textContent = "Test already used";
        try {
          if (blob.size < 1500) throw new Error("Recording was too short. Reload the preview before another test.");
          if (blob.size > 2 * 1024 * 1024) throw new Error("Recording exceeded the 2 MB staging test limit.");
          const ctx = app.context?.() || {}, settings = config(), payload = new FormData();
          payload.append("audio", blob, "groq-staging-test.webm"); payload.append("language", settings.language); payload.append("level", settings.level);
          payload.append("history", JSON.stringify((ctx.recent || []).slice(-2))); payload.append("useLearningMemory", "false"); payload.append("stagingTest", "true");
          status("Sending exactly one authenticated Groq staging request…");
          const result = await app.groqTurn(payload);
          if (result.transcript) line("You (Groq test)", result.transcript);

          if (!result.text) throw new Error("Groq returned no tutor text. Transcription may have succeeded, but response generation did not.");

          stagingLastResponse = result.text;

          line("Académie AI (Groq test)", result.text);

          ensureGroqReplayControls($("faLivePanel"));
          const replay = $("faGroqTestReplay");
          if (replay) replay.hidden = false;
          speechDiagnostic("Groq text response received. You can replay it without sending another request.");

          status("Groq generated a response. Testing spoken playback…");

          const spoken = await speak(stagingLastResponse, "fr");

          if (spoken) status("Groq staging test passed: transcription, response generation and browser speech playback completed. Gemini settings and learning memory were not changed.");

          else status("Groq transcription and text response passed, but browser speech playback could not be confirmed. Tap Play Groq response; this will not send another API request.", true);
        } catch (error) { status("Groq staging test failed: " + String(error?.message || error).slice(0, 220), true); }
        finally { stagingTestBusy = false; }
      };
      stagingTestRecorder.start(250);
      status("Recording one short test. Speak a sentence, then tap Stop and send one test.");
    } catch (error) {
      stagingTestStream?.getTracks().forEach(track => track.stop()); stagingTestStream = null; stagingTestRecorder = null; stagingTestBusy = false;
      button.disabled = false; button.textContent = "Test Groq (staging)"; status(error?.message || "Could not start the staging test recording.", true);
    }
  }
  function onAudioFrame(input) {
    if (!active || !input?.length) return;
    if (provider === "gemini") { sendGeminiAudio(input); return; }
    if (provider !== "groq") return;
    let energy = 0; for (let i = 0; i < input.length; i++) energy += input[i] * input[i];
    const rms = Math.sqrt(energy / input.length);
    const voice = rms > 0.022;
    if (voice) {
      lastVoiceAt = now();
      if (groqResponseSpeaking) { stopSpeech(); status("You interrupted Académie — listening."); }
      if (!groqTurnBusy) beginRecording();
    } else if (recorder && ((now() - lastVoiceAt > 720 && now() - speechStarted > 450) || now() - speechStarted > 15000)) {
      endRecording();
    }
  }
  function handleMicrophoneEnded(id) {
    if (id !== sessionId || !active) return;
    void stop().then(() => status("Microphone disconnected. Tap Start speaking to request microphone access again.", true));
  }
  function setupAudio() {
    audio = new (window.AudioContext || window.webkitAudioContext)();
    return audio.resume().then(() => {
      source = audio.createMediaStreamSource(stream);
      processor = audio.createScriptProcessor(4096, 1, 1);
      silent = audio.createGain(); silent.gain.value = 0;
      processor.onaudioprocess = event => onAudioFrame(event.inputBuffer.getChannelData(0));
      source.connect(processor); processor.connect(silent); silent.connect(audio.destination);
    });
  }
  async function recoverGemini(reason, id) {
    if (!active || id !== sessionId || geminiRecovering || provider === "groq") return;
    geminiRecovering = true;
    const previousHandle = geminiResumeHandle;
    provider = "recovering";
    if (liveSession) { const old = liveSession; liveSession = null; try { old.close(); } catch {} }
    pcmQueue = []; stopPlayback();
    const app = bridge(), settings = config();
    const attempts = previousHandle ? [previousHandle, ""] : ["", ""];
    let lastError = reason;
    for (let index = 0; index < 2; index++) {
      if (!active || id !== sessionId) { geminiRecovering = false; return; }
      const handle = attempts[index];
      status("Gemini connection interrupted. Reconnecting " + (index + 1) + "/2" + (handle ? " and restoring your conversation…" : " with a fresh session…"));
      await new Promise(resolve => setTimeout(resolve, index === 0 ? 900 : 2200));
      try {
        const ticket = await app.request({ ...settings, resumeHandle: handle });
        if (!ticket?.ephemeral_token) throw new Error("Gemini did not issue a reconnect token.");
        settings.instructions = ticket.instructions || "";
        await connectGemini(ticket.ephemeral_token, settings, id, handle);
        geminiRecovering = false;
        status("Gemini Live reconnected. Continue speaking.");
        return;
      } catch (error) { lastError = error?.message || String(error); }
    }
    geminiRecovering = false;
    await fallbackToGroq(String(reason || "Gemini reconnect failed") + " Reconnection attempts exhausted: " + String(lastError).slice(0, 160));
  }
  async function fallbackToGroq(reason) {
    if (!active || provider === "groq") return;
    geminiFailure = String(reason || "Gemini Live connection failed.");
    geminiReady = false; geminiRecovering = false; geminiResumeHandle = "";
    provider = "groq";
    if (liveSession) { const old = liveSession; liveSession = null; try { old.close(); } catch {} }
    if (ws) { const old = ws; ws = null; try { old.close(); } catch {} }
    pcmQueue = []; stopPlayback();
    if (!window.MediaRecorder) {
      provider = "none";
      status("Gemini is unavailable (" + String(reason).slice(0, 180) + "). This browser cannot record audio for voice backup.", true);
      return;
    }
    status("Gemini is unavailable (" + String(reason).slice(0, 180) + "). Voice backup is selected; checking its service when you speak.");
  }
  async function start() {
    if (busy || active) return;
    const app = bridge();
    if (!app?.isSignedIn?.()) { status("Please sign in before starting a live conversation.", true); return; }
    busy = true; $("faLiveStart").disabled = true;
    primeSpeechFromGesture();
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.WebSocket) throw new Error("Live voice requires a recent browser over HTTPS.");
      status("Requesting microphone permission…");
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      await setupAudio();
      active = true; const id = ++sessionId, settings = config();
      for (const track of stream.getAudioTracks()) {
        track.addEventListener("ended", () => handleMicrophoneEnded(id), { once: true });
        track.addEventListener("mute", () => {
          if (id === sessionId && active) status("Microphone is muted or temporarily unavailable.", true);
        });
        track.addEventListener("unmute", () => {
          if (id === sessionId && active) status("Microphone restored. Continue speaking.");
        });
      }
      audio.addEventListener("statechange", () => {
        if (id === sessionId && active && audio?.state === "suspended") {
          status("Audio was paused by the browser. Bring this tab forward and tap the page to resume.");
        }
      });
      try {
        status("Preparing Google's official Live SDK…");
        await loadGoogleGenAI();
        status("Requesting a fresh Gemini Live session token…");
        const ticket = await app.request(settings);
        if (!ticket?.ephemeral_token) throw new Error("Gemini Live could not authorize this session.");
        settings.instructions = ticket.instructions || "";
        await connectGemini(ticket.ephemeral_token, settings, id);
        provider = "gemini"; $("faLiveStop").disabled = false;
        const startButton = $("faLiveStart");
        if (startButton) startButton.textContent = "Listening…";
        status("Gemini Live connected. Listening for your voice…");
      } catch (error) {
        provider = "none";
        await fallbackToGroq(error.message || "Gemini Live is unavailable.");
        $("faLiveStop").disabled = false;
      }
    } catch (error) {
      await stop(); status(error?.message || "Could not start live conversation.", true);
    } finally { busy = false; if ($("faLiveStart")) { $("faLiveStart").disabled = active; if (active) $("faLiveStart").textContent = "Listening…"; } }
  }
  async function stop() {
    active = false; provider = "none"; geminiReady = false; geminiRecovering = false; geminiResumeHandle = ""; sessionId++;
    stopSpeech(); stopPlayback();
    if (liveSession) { try { liveSession.close(); } catch {} liveSession = null; }
    if (ws) { try { ws.close(); } catch {} ws = null; }
    if (recorder) { try { recorder.onstop = null; recorder.stop(); } catch {} recorder = null; }
    if (processor) { processor.disconnect(); processor.onaudioprocess = null; processor = null; }
    if (source) { source.disconnect(); source = null; }
    if (silent) { silent.disconnect(); silent = null; }
    if (stream) { stream.getTracks().forEach(track => track.stop()); stream = null; }
    if (audio) { try { await audio.close(); } catch {} audio = null; }
    chunks = []; pcmQueue = []; groqTurnBusy = false; groqResponseSpeaking = false; assistantTranscript("", true);
    if ($("faLiveStart")) { $("faLiveStart").disabled = false; $("faLiveStart").textContent = "Start speaking"; }
    if ($("faLiveStop")) $("faLiveStop").disabled = true;
    status("Conversation ended. Microphone is off.");
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && active && audio?.state === "suspended") {
      audio.resume().then(() => status("Audio restored. Listening again."))
        .catch(() => status("Audio is still paused. Tap the page to resume microphone playback.", true));
    }
  });
  document.addEventListener("click", event => {
    if (event.target?.id === "faLiveStart") start();
    if (event.target?.id === "faLiveStop") stop();
    if (event.target?.id === "faGroqTest") stagingGroqTest();
    if (event.target?.id === "faGroqSpeechProbe") {
      primeSpeechFromGesture();
      speechDiagnostic("Short French voice test requested. Expected phrase: Bonjour. Comment ça va ?");
      void speak("Bonjour. Comment ça va ?", "fr").then(spoken => {
        if (!spoken) status("The short French voice test did not start successfully. Read the speech diagnostics.", true);
        else status("The browser completed the short French voice test. Please confirm whether you heard it.");
      });
      return;
    }
    if (event.target?.id === "faGroqTestReplay" && stagingLastResponse) {
      primeSpeechFromGesture();
      speechDiagnostic("Manual replay requested from a direct button tap.");
      void speak(stagingLastResponse, "fr").then(spoken => {
        if (!spoken) status("Replay did not complete. Check the speech diagnostics and Android text-to-speech settings.", true);
      });
    }
  });
  new MutationObserver(mount).observe(document.body, { childList: true, subtree: true });
  mount(); window.addEventListener("pagehide", () => { void stop(); stagingTestStream?.getTracks().forEach(track => track.stop()); });
})();
