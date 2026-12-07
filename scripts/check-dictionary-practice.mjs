// Node check: practice data and the pure helpers of the Word of the day and Quick practice.
import assert from "node:assert/strict";
import fs from "node:fs";
import { wordOfTheDay, buildQuiz, quizHtml, dayNumber, QUESTIONS } from "../features/dictionary-practice.mjs";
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
console.log("PRACTICE CHECK OK: " + JSON.stringify({ words: list.length, quizzes: 200 }));
