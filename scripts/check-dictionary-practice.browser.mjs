// Browser check: Word of the day and Quick practice in the Dictionary tab.
// FRENCH_ACADEMY_URL defaults to http://127.0.0.1:4173
import { chromium } from "playwright";
const base = process.env.FRENCH_ACADEMY_URL || "http://127.0.0.1:4173";
const browser = await chromium.launch({ headless: true });
let failed = 0;
const check = (ok, msg) => { console.log((ok ? "PASS " : "FAIL ") + msg); if (!ok) failed++; };
for (const vp of [{ n: "desktop", w: 1365, h: 900 }, { n: "mobile-360", w: 360, h: 800 }]) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, serviceWorkers: "block" });
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  await page.goto(base, { waitUntil: "networkidle" });
  await page.waitForFunction(() => !!window.FrenchIntelligenceCore?.lookup && typeof window.say === "function", { timeout: 20000 });
  await page.evaluate(() => { window.__said = []; window.say = (t, r) => window.__said.push([t, r]); });
  if (await page.locator("#hfrenchint").count() === 0) await page.locator("#lgo").click();
  await page.locator("#hfrenchint").first().click();
  await page.locator('[data-fitab="dict"]').click();
  await page.locator(".fi-wotd").waitFor({ timeout: 10000 });
  check(await page.locator(".fi-practice").count() === 1, vp.n + " one practice section");
  const word = (await page.locator(".fi-wotd b").first().innerText()).trim();
  check(word.length >= 3, vp.n + " word of the day: " + word);
  await page.locator(".fi-wotd [data-fi-practice-say]").first().click();
  await page.locator(".fi-wotd [data-fi-practice-say]").nth(1).click();
  const said = await page.evaluate(() => window.__said.slice());
  check(said.length === 2 && said[0][0] === word && said[0][1] === 0.85 && said[1][1] === 0.55, vp.n + " listen buttons speak the word " + JSON.stringify(said));
  // leaving and returning to the tab does not stack sections
  await page.locator('[data-fitab="ask"]').click(); await page.locator('[data-fitab="dict"]').click();
  await page.locator(".fi-wotd").waitFor();
  check(await page.locator(".fi-practice").count() === 1, vp.n + " returning to the tab keeps one section");
  // lookup still works next to the practice section
  await page.locator("#fiWord").fill("bonjour"); await page.locator("#fiLookup").click();
  await page.locator("#fiAnswer .fi-imported-dictionary, #fiAnswer .fi-answer").first().waitFor({ timeout: 10000 });
  check(await page.locator(".fi-practice").count() === 1, vp.n + " lookup does not remove practice");
  // quiz
  await page.locator("#fiPracticeStart").click();
  let right = 0;
  for (let i = 0; i < 5; i++) {
    check(await page.locator("[data-fi-option]").count() === 4, vp.n + " question " + (i + 1) + " has four options");
    const opts = await page.locator("[data-fi-option]").evaluateAll(els => els.map(e => e.dataset.fiOption));
    const pick = i < 3 ? 0 : 1; // answers are unknown to the test: just pick, then read the verdict
    await page.locator("[data-fi-option]").nth(pick).click();
    const verdict = await page.locator(".fi-practice-quiz [role=status]").innerText();
    if (/^Correct/.test(verdict)) right++;
    check(/Correct|Pas tout/.test(verdict) && await page.locator("[data-fi-option][disabled]").count() === 4, vp.n + " question " + (i + 1) + " shows a verdict and locks the options");
    const box = await page.locator("[data-fi-option]").first().boundingBox();
    if (i === 0) check(box && box.height >= 44, vp.n + " options are at least 44px high");
    await page.locator("#fiPracticeNext").click();
    void opts;
  }
  const done = await page.locator(".fi-practice-quiz").innerText();
  const m = /Score : (\d) \/ 5/.exec(done);
  check(m && Number(m[1]) === right, vp.n + " final score matches the correct answers (" + (m && m[1]) + " = " + right + ")");
  await page.locator("#fiPracticeStart").click();
  check(await page.locator("[data-fi-option]").count() === 4 && /Question 1 \/ 5/.test(await page.locator(".fi-practice-quiz").innerText()), vp.n + " try again starts a new quiz");
  check(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)), vp.n + " no horizontal scroll");
  check(errors.length === 0, vp.n + " no page errors " + errors.join("|"));
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
