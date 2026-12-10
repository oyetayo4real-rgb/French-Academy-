// Node checks for the live tutor room: the pure helpers and the wiring files.
import { readFileSync } from "node:fs";
import { buildPrompt, parseReply, cleanForSpeech, trimHistory, errorMessage, recognitionLang, MAX_HISTORY } from "../features/tutor-live.mjs";
let failed = 0;
const check = (ok, msg) => { console.log((ok ? "PASS " : "FAIL ") + msg); if (!ok) failed++; };
// prompt
const p = buildPrompt("  Bonjour  ", "fr");
check(p.includes("Learner said: Bonjour") && p.includes("EN:") && /plain text/i.test(p), "the prompt carries the learner's words and the reply format");
check(buildPrompt("hello", "en").includes("English speaker"), "the prompt knows when the learner speaks English");
// parseReply
let r = parseReply("Je vais au marché. Et toi ?\nEN: I am going to the market. And you?");
check(r.fr === "Je vais au marché. Et toi ?" && r.en === "I am going to the market. And you?", "a two-line reply splits into French and English");
r = parseReply("**Très bien !** Tu parles bien.\n**EN:** Very good! You speak well.");
check(r.fr === "Très bien ! Tu parles bien." && r.en === "Very good! You speak well.", "markdown marks are removed");
r = parseReply("Bonjour !");
check(r.fr === "Bonjour !" && r.en === "", "a reply with no English line still works");
r = parseReply("- Salut\n- Ça va ?\nEN: Hi. How are you?");
check(r.fr === "Salut Ça va ?" && r.en === "Hi. How are you?", "list bullets are removed");
r = parseReply("```js\ncode\n```\nBonjour\nEN: Hello");
check(r.fr === "Bonjour" && !r.en.includes("code"), "code blocks are never read aloud");
r = parseReply("A".repeat(300) + ". " + "B".repeat(300));
check(r.fr.length <= 420, "a very long reply is cut for speech");
r = parseReply("");
check(r.fr === "" && r.en === "", "an empty reply gives empty text");
check(cleanForSpeech("a  *b*  [c](http://x)") === "a b c", "cleanForSpeech removes marks and link addresses");
// history
const long = Array.from({ length: 40 }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: "m" + i }));
check(trimHistory(long).length === MAX_HISTORY && trimHistory(long).at(-1).content === "m39", "history keeps the last " + MAX_HISTORY + " turns");
check(errorMessage("quota_exceeded").includes("limit") && errorMessage("provider_timeout").includes("too long") && errorMessage("", "x") === "x", "error codes become plain messages");
check(recognitionLang("en") === "en-US" && recognitionLang("fr") === "fr-FR", "recognition language follows the chosen language");
// wiring
const sw = readFileSync("sw.js", "utf8");
const core = JSON.parse(sw.match(/CORE=(\[[^\]]*\])/)[1]);
check(core.filter(x => x === "/features/tutor-live.mjs").length === 1, "sw.js caches the live tutor file exactly once");
check(new Set(core).size === core.length, "sw.js CORE has no duplicate entries");
check(/const V="fa-v(\d+)"/.test(sw) && Number(sw.match(/const V="fa-v(\d+)"/)[1]) >= 53, "sw.js version was bumped");
check(readFileSync("index.html", "utf8").includes('src="/features/tutor-live.mjs"'), "index.html loads the live tutor");
check(readFileSync("features/ai-classroom.js", "utf8").includes("window.FATutorLive"), "the tutor bridge is exposed to the live room");
check(readFileSync("features/app-hub.mjs", "utf8").includes("Live tutor"), "the All features page lists the live tutor");
process.exit(failed ? 1 : 0);
