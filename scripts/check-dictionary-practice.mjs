// Node check: practice data and the pure helpers of the Word of the day and Quick practice.
import assert from "node:assert/strict";
import fs from "node:fs";
import { wordOfTheDay, buildQuiz, quizHtml, dayNumber, QUESTIONS, MODES, freshProgress, updateProgress, recordAnswer, streakNow } from "../features/dictionary-practice.mjs";
const list = JSON.parse(fs.readFileSync(new URL("../data/dictionary/practice-fr.json", import.meta.url), "utf8"));
assert.ok(list.length >= 300, "enough words");
for (const x of list) {
  assert.ok(x.w && x.d && x.en && ["noun", "verb", "adjective", "adverb"].includes(x.pos), "complete entry " + x.w);
  assert.ok(x.d.length >= 15 && x.d.length <= 110, "definition length " + x.w);
  assert.ok(!/[<>]/.test(x.d + x.en), "no markup " + x.w);
}
assert.equal(new Set(list.map(x => x.w)).size, list.length, "unique words");
const d1 = wordOfTheDay(list, new Date(2026, 11, 7)), d1b = wordOfTheDay(list, new Date(2026, 11, 7, 23, 59)), d2 = wordOfTheDay(list, new Date(2026, 11, 8));
assert.equal(d1.w, d1b.w, "same word all day");
assert.notEqual(d1.w, d2.w, "next day, new word");
assert.equal(dayNumber(new Date(2026, 11, 8)) - dayNumber(new Date(2026, 11, 7)), 1);
assert.equal(wordOfTheDay([], new Date()), null);
let seed = 7; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let run = 0; run < 200; run++) {
  const quiz = buildQuiz(list, rng);
  assert.equal(quiz.length, QUESTIONS);
  assert.equal(new Set(quiz.map(q => q.word)).size, QUESTIONS, "distinct questions");
  for (const q of quiz) {
    assert.equal(q.options.length, 4); assert.equal(new Set(q.options).size, 4, "distinct options");
    assert.ok(q.options.includes(q.answer), "answer present");
    const pos = new Set(q.options.map(o => list.find(x => x.w === o).pos)); assert.equal(pos.size, 1, "same kind of word");
    assert.ok(!q.definition.toLowerCase().includes(q.answer.toLowerCase().slice(0, Math.max(4, q.answer.length - 2))), "definition does not give the word away");
  }
}
const q = buildQuiz(list, rng);
const html = quizHtml({ step: "quiz", quiz: q, index: 0, score: 0, picked: null });
assert.equal((html.match(/data-fi-option/g) || []).length, 4);
assert.match(quizHtml({ step: "done", quiz: q, score: 5 }), /Score : 5 \/ 5/);

// every quiz type
assert.ok(list.filter(x => x.x).length >= 250, "enough example sentences");
for (const [mode] of MODES) for (let run = 0; run < 100; run++) {
  const quiz = buildQuiz(list, rng, QUESTIONS, mode);
  assert.equal(quiz.length, QUESTIONS, mode + " length");
  assert.equal(new Set(quiz.map(x => x.word)).size, QUESTIONS, mode + " distinct");
  for (const x of quiz) {
    assert.equal(x.kind, mode);
    assert.equal(new Set(x.options).size, 4, mode + " distinct options");
    assert.ok(x.options.includes(x.answer));
    if (mode === "blank") { assert.match(x.sentence, /_____/); assert.ok(!new RegExp("(?<![\\p{L}])" + x.answer.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![\\p{L}])", "iu").test(x.sentence), "the blank hides every occurrence of the word"); }
    if (mode === "en") assert.ok(x.english && !x.options.some(o => o !== x.answer && list.find(y => y.w === o).en === x.english), "no other option has the same English");
    const html = quizHtml({ step: "quiz", quiz: [x], index: 0, score: 0, picked: null });
    assert.equal((html.match(/data-fi-option/g) || []).length, 4);
    if (mode === "listen") { assert.match(html, /data-fi-practice-say/); assert.ok(!html.includes("\u00ab\u202f" + x.answer), "listen question does not print the word"); }
  }
}
// review: missed words come first
const missed = list.slice(10, 13);
for (let run = 0; run < 50; run++) {
  const rq = buildQuiz(list, rng, QUESTIONS, "review", missed);
  assert.equal(rq.length, QUESTIONS);
  assert.ok(missed.every(m => rq.some(x => x.word === m.w)), "all missed words are asked");
}
assert.equal(buildQuiz(list, rng, QUESTIONS, "review", []).length, QUESTIONS, "empty review still builds");
// progress and streak
let p = freshProgress();
const D = 20000;
p = updateProgress(p, D, 4, 5); assert.equal(p.streak, 1); assert.equal(p.quizzes, 1); assert.equal(p.best, 4);
p = updateProgress(p, D, 5, 5); assert.equal(p.streak, 1, "same day keeps the streak"); assert.equal(p.best, 5);
p = updateProgress(p, D + 1, 2, 5); assert.equal(p.streak, 2, "next day extends it"); assert.equal(p.best, 5);
assert.equal(streakNow(p, D + 2), 2, "still alive the day after");
assert.equal(streakNow(p, D + 3), 0, "a missed day resets the shown streak");
p = updateProgress(p, D + 5, 3, 5); assert.equal(p.streak, 1, "a gap restarts the streak");
p = recordAnswer(p, "maison", false); assert.equal(p.wrong.maison, 1);
p = recordAnswer(p, "maison", true); assert.ok(!("maison" in p.wrong), "a later correct answer clears it");
assert.match(quizHtml({ step: "menu" }, recordAnswer(freshProgress(), "maison", false), D), /R\u00e9viser mes erreurs \(1\)/);
assert.match(quizHtml({ step: "menu" }, freshProgress(), D), /Aucune erreur/);

// the service worker cache list: no duplicates (a duplicate makes the whole install fail) and every file exists
const sw = fs.readFileSync(new URL("../sw.js", import.meta.url), "utf8");
const core = [...(/CORE=\[(.*?)\]/s.exec(sw)[1].matchAll(/"([^"]+)"/g))].map(m => m[1]);
assert.equal(new Set(core).size, core.length, "sw.js CORE has duplicate entries");
for (const u of core) assert.ok(u === "/" || fs.existsSync(new URL(".." + u, import.meta.url)), "sw.js CORE file missing: " + u);
for (const must of ["/features/app-hub.mjs", "/features/dictionary-practice.mjs", "/data/dictionary/practice-fr.json", "/data/dictionary/phrases-fr.json"]) assert.ok(core.includes(must), "sw.js caches " + must);
console.log("PRACTICE CHECK OK: " + JSON.stringify({ words: list.length, quizzes: 200 }));
