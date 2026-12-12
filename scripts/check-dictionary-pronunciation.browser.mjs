// Browser check: dictionary cards have Listen / Slow buttons that call the app's say() function.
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
  await page.waitForTimeout(200); await page.evaluate(() => window.FAShell && window.FAShell.tab("learn"));
  await page.locator("#hfrenchint").first().click();
  await page.locator('[data-fitab="dict"]').click();
  await page.locator("#fiWord").waitFor({ state: "visible" });
  const run = async w => { await page.locator("#fiWord").fill(w); await page.locator("#fiLookup").click(); };
  const rows = () => page.locator("#fiAnswer .fi-say-row").count();
  const said = () => page.evaluate(() => window.__said.slice());
  // built-in word with a French entry (replaced asynchronously: the buttons must survive the repaint)
  await run("manger");
  await page.locator("#fiAnswer .fi-english-help").waitFor({ timeout: 10000 });
  check(await rows() === 1 && await page.locator("#fiAnswer .fi-say").count() === 2, vp.n + " manger: one row with two buttons after the repaint");
  await page.locator('#fiAnswer .fi-say[aria-label$="»"]').first().click();
  let s = await said();
  check(s.length === 1 && s[0][0] === "manger" && s[0][1] === 0.85, vp.n + " Listen speaks manger at 0.85 " + JSON.stringify(s));
  await page.locator('#fiAnswer .fi-say[aria-label$="lentement"]').click();
  s = await said();
  check(s.length === 2 && s[1][0] === "manger" && s[1][1] === 0.55, vp.n + " Slow speaks manger at 0.55 " + JSON.stringify(s[1]));
  const box = await page.locator("#fiAnswer .fi-say").first().boundingBox();
  check(box && box.height >= 44, vp.n + " button is at least 44px high");
  // extended word, form and phrase
  await run("duralumin");
  await page.locator("#fiAnswer .fi-extended").waitFor({ timeout: 10000 });
  check(await rows() === 1, vp.n + " extended word duralumin has buttons");
  await run("chevaux");
  await page.locator("#fiAnswer .fi-extended").waitFor({ timeout: 10000 });
  await page.locator("#fiAnswer .fi-say").first().click();
  s = await said();
  check(s[s.length - 1][0] === "cheval", vp.n + " form chevaux speaks the base word cheval");
  await run("par exemple");
  await page.waitForTimeout(1000);
  check(await rows() >= 1, vp.n + " built-in phrase without a French entry has buttons");
  await run("qqqzzz");
  await page.waitForTimeout(700);
  check(await rows() === 0, vp.n + " unknown word has no buttons");
  // repeated lookups do not stack buttons
  await run("cheval"); await page.locator("#fiAnswer .fi-imported-dictionary").waitFor(); await page.waitForTimeout(500);
  await run("cheval"); await page.waitForTimeout(700);
  check(await page.locator("#fiAnswer .fi-say").count() === 2, vp.n + " repeated lookups do not stack buttons");
  check(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)), vp.n + " no horizontal scroll");
  check(errors.length === 0, vp.n + " no page errors " + errors.join("|"));
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
