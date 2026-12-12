// Browser check: Practice in the Dictionary tab (word of the day, quiz types, streak, review of missed words).
// FRENCH_ACADEMY_URL defaults to http://127.0.0.1:4173
import { chromium } from "playwright";
const base = process.env.FRENCH_ACADEMY_URL || "http://127.0.0.1:4173";
const browser = await chromium.launch({ headless: true });
let failed = 0;
const check = (ok, msg) => { console.log((ok ? "PASS " : "FAIL ") + msg); if (!ok) failed++; };
async function openDictionary(page) {
  await page.goto(base, { waitUntil: "networkidle" });
  await page.waitForFunction(() => !!window.FrenchIntelligenceCore?.lookup && typeof window.say === "function", { timeout: 20000 });
  await page.evaluate(() => { window.__said = []; window.say = (t, r) => window.__said.push([t, r]); });
  if (await page.locator("#hfrenchint").count() === 0) await page.locator("#lgo").click();
  await page.waitForTimeout(200); await page.evaluate(() => window.FAShell && window.FAShell.tab("learn"));
  await page.locator("#hfrenchint").first().click();
  await page.locator('[data-fitab="dict"]').click();
  await page.locator(".fi-practice summary").waitFor({ timeout: 10000 });
}
const openPractice = async page => { if (!(await page.locator(".fi-practice").evaluate(d => d.open))) await page.locator(".fi-practice summary").click(); await page.locator(".fi-wotd").waitFor(); };
for (const vp of [{ n: "desktop", w: 1365, h: 900 }, { n: "mobile-360", w: 360, h: 800 }]) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, serviceWorkers: "block" });
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  await openDictionary(page);
  const data = await page.evaluate(async () => (await fetch("/data/dictionary/practice-fr.json")).json());
  const strip = t => t.replace(/^«\s*/, "").replace(/\s*»$/, "").trim();
  // placement and collapsed state
  const order = await page.evaluate(() => { const d = document.querySelector(".fi-practice"), a = document.querySelector("#fiAnswer"); return { before: !!(d.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING), open: d.open, count: document.querySelectorAll(".fi-practice").length }; });
  check(order.before && !order.open && order.count === 1, vp.n + " practice sits above the answer, collapsed, once");
  const sbox = await page.locator(".fi-practice summary").boundingBox();
  check(sbox && sbox.height >= 44, vp.n + " the summary is at least 44px high");
  await openPractice(page);
  const word = (await page.locator(".fi-wotd b").first().innerText()).trim();
  await page.locator(".fi-wotd [data-fi-practice-say]").first().click();
  await page.locator(".fi-wotd [data-fi-practice-say]").nth(1).click();
  const said = await page.evaluate(() => window.__said.slice());
  check(said.length === 2 && said[0][0] === word && said[0][1] === 0.85 && said[1][1] === 0.55, vp.n + " word of the day " + word + ": listen buttons work");
  check(/Série : 0 jour/.test(await page.locator(".fi-practice-progress").innerText()) && await page.locator('[data-fi-mode="review"]').isDisabled(), vp.n + " starts with streak 0 and no review");
  check(await page.locator("[data-fi-mode]").count() === 5, vp.n + " four quiz types and the review button");
  // lookups still work and the section is kept once
  await page.locator('[data-fitab="ask"]').click(); await page.locator('[data-fitab="dict"]').click();
  await page.locator(".fi-practice summary").waitFor();
  check(await page.locator(".fi-practice").count() === 1, vp.n + " returning to the tab keeps one section");
  await page.locator("#fiWord").fill("bonjour"); await page.locator("#fiLookup").click();
  await page.locator("#fiAnswer .fi-imported-dictionary, #fiAnswer .fi-answer").first().waitFor({ timeout: 10000 });
  check(await page.locator(".fi-practice").count() === 1, vp.n + " a lookup keeps practice");
  await openPractice(page);
  // definition quiz: miss question 1 on purpose, answer the others correctly
  await page.locator('[data-fi-mode="def"]').click();
  let missedWord = "";
  for (let i = 0; i < 5; i++) {
    check(await page.locator("[data-fi-option]").count() === 4, vp.n + " def question " + (i + 1) + " has four options");
    const text = strip(await page.locator(".fi-practice-quiz p[lang=fr]").nth(2).innerText());
    const answer = data.find(x => x.d === text)?.w;
    const opts = await page.locator("[data-fi-option]").evaluateAll(els => els.map(e => e.dataset.fiOption));
    const pick = i === 0 ? opts.find(o => o !== answer) : answer;
    if (i === 0) missedWord = answer;
    await page.locator('[data-fi-option="' + pick.replace(/"/g, '\\"') + '"]').click();
    const verdict = await page.locator(".fi-practice-quiz [role=status]").innerText();
    check((i === 0 ? /Pas tout/.test(verdict) : /^Correct/.test(verdict)) && await page.locator("[data-fi-option][disabled]").count() === 4, vp.n + " def question " + (i + 1) + " verdict " + (i === 0 ? "wrong" : "right"));
    await page.locator("#fiPracticeNext").click();
  }
  let done = await page.locator(".fi-practice-quiz").innerText();
  check(/Score : 4 \/ 5/.test(done) && /Série : 1 jour/.test(done) && /Quiz terminés : 1/.test(done) && /Meilleur score : 4 \/ 5/.test(done) && /À revoir : 1 mot/.test(done), vp.n + " score and progress after the first quiz");
  // progress survives a reload
  await openDictionary(page); await openPractice(page);
  const prog = await page.locator(".fi-practice-progress").innerText();
  check(/Série : 1 jour/.test(prog) && /Quiz terminés : 1/.test(prog) && /À revoir : 1 mot/.test(prog), vp.n + " progress is still there after a reload");
  check(/Réviser mes erreurs \(1\)/.test(await page.locator('[data-fi-mode="review"]').innerText()), vp.n + " review button shows 1 missed word");
  // review quiz asks the missed word, and a right answer clears it
  await page.locator('[data-fi-mode="review"]').click();
  const defs = [];
  for (let i = 0; i < 5; i++) {
    const text = strip(await page.locator(".fi-practice-quiz p[lang=fr]").nth(2).innerText());
    const answer = data.find(x => x.d === text)?.w;
    defs.push(answer);
    await page.locator('[data-fi-option="' + answer.replace(/"/g, '\\"') + '"]').click();
    await page.locator("#fiPracticeNext").click();
  }
  check(defs.includes(missedWord), vp.n + " the review quiz asks the missed word " + missedWord);
  done = await page.locator(".fi-practice-quiz").innerText();
  check(/Score : 5 \/ 5/.test(done) && /À revoir : 0 mot/.test(done) && /Meilleur score : 5 \/ 5/.test(done), vp.n + " all right: score 5/5 and nothing left to review");
  check(/Bravo, plus aucune erreur/.test(done), vp.n + " finishing a review with nothing left shows the congratulation");
  await page.locator("#fiPracticeMenu").click();
  check(await page.locator('[data-fi-mode="review"]').isDisabled(), vp.n + " back to the menu: review is empty again");
  // reset asks first, then clears
  await page.locator("#fiPracticeReset").click();
  check(await page.locator("#fiPracticeResetYes").count() === 1, vp.n + " reset asks for confirmation");
  await page.locator("#fiPracticeResetNo").click();
  check(/Quiz terminés : 2/.test(await page.locator(".fi-practice-progress").innerText()), vp.n + " cancelling keeps the progress");
  await page.locator("#fiPracticeReset").click(); await page.locator("#fiPracticeResetYes").click();
  const cleared = await page.locator(".fi-practice-progress").innerText();
  check(/Série : 0 jour/.test(cleared) && /Quiz terminés : 0/.test(cleared) && /Meilleur score : 0 \/ 5/.test(cleared) && /À revoir : 0 mot/.test(cleared) && await page.locator("#fiPracticeReset").count() === 0, vp.n + " reset clears everything");
  // English, listening and fill-in-the-blank quizzes
  await page.locator('[data-fi-mode="en"]').click();
  check(await page.locator(".fi-practice-quiz span[lang=en]").count() === 1 && await page.locator("[data-fi-option]").count() === 4, vp.n + " English question shows an English prompt");
  for (let i = 0; i < 5; i++) { await page.locator("[data-fi-option]").first().click(); await page.locator("#fiPracticeNext").click(); }
  check(/Score : \d \/ 5/.test(await page.locator(".fi-practice-quiz").innerText()), vp.n + " English quiz finishes");
  await page.locator("#fiPracticeMenu").click();
  await page.locator('[data-fi-mode="listen"]').click();
  const before = await page.evaluate(() => window.__said.length);
  await page.locator(".fi-practice-quiz [data-fi-practice-say]").first().click();
  const afterSay = await page.evaluate(() => window.__said.slice());
  const heard = afterSay[afterSay.length - 1][0];
  const shown = await page.locator(".fi-practice-quiz").innerText();
  const opts = await page.locator("[data-fi-option]").evaluateAll(els => els.map(e => e.dataset.fiOption));
  check(afterSay.length === before + 1 && opts.includes(heard) && !new RegExp("«\\s*" + heard).test(shown), vp.n + " listening question speaks one of the options without printing it (" + heard + ")");
  for (let i = 0; i < 5; i++) { await page.locator("[data-fi-option]").first().click(); await page.locator("#fiPracticeNext").click(); }
  await page.locator("#fiPracticeMenu").click();
  await page.locator('[data-fi-mode="blank"]').click();
  const sentence = await page.locator(".fi-practice-quiz p[lang=fr]").nth(2).innerText();
  check(/_____/.test(sentence) && await page.locator("[data-fi-option]").count() === 4, vp.n + " blank question shows a gap: " + sentence);
  for (let i = 0; i < 5; i++) { await page.locator("[data-fi-option]").first().click(); await page.locator("#fiPracticeNext").click(); }
  check(/Score : \d \/ 5/.test(await page.locator(".fi-practice-quiz").innerText()), vp.n + " fill-in quiz finishes");
  await page.locator('[data-fi-mode="blank"]').click();
  check(/Question 1 \/ 5/.test(await page.locator(".fi-practice-quiz").innerText()), vp.n + " try again starts a new quiz of the same type");
  check(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)), vp.n + " no horizontal scroll");
  check(errors.length === 0, vp.n + " no page errors " + errors.join("|"));
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
