// Browser check: hand-written built-in words show the French entry first and keep the English help below it.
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
  await page.waitForFunction(() => !!window.FrenchIntelligenceCore?.lookup, { timeout: 20000 });
  if (await page.locator("#hfrenchint").count() === 0) await page.locator("#lgo").click();
  await page.waitForTimeout(200); await page.evaluate(() => window.FAShell && window.FAShell.tab("learn"));
  await page.locator("#hfrenchint").first().click();
  await page.locator('[data-fitab="dict"]').click();
  await page.locator("#fiWord").waitFor({ state: "visible" });
  const run = async w => { await page.locator("#fiWord").fill(w); await page.locator("#fiLookup").click(); };
  const text = () => page.locator("#fiAnswer").innerText();
  for (const [word, english] of [["demain", /tomorrow/i], ["manger", /to eat/i]]) {
    await run(word);
    await page.locator("#fiAnswer .fi-english-help").waitFor({ timeout: 10000 });
    const t = await text();
    check(await page.locator("#fiAnswer .fi-extended").count() === 1, vp.n + " " + word + " shows the French entry");
    check(/Source\s*:\s*Wiktionnaire/.test(t), vp.n + " " + word + " shows the source line");
    check(english.test(await page.locator("#fiAnswer .fi-english-help").innerText()), vp.n + " " + word + " keeps the English help");
    check(!/Built-in entry/.test(t), vp.n + " " + word + " has no old built-in label");
    const order = await page.evaluate(() => { const a = document.querySelector("#fiAnswer .fi-imported-entry"), b = document.querySelector("#fiAnswer .fi-english-help"); return !!a && !!b && !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING); });
    check(order, vp.n + " " + word + " French comes first, English below");
    check(!/Définition manquante|\(Ajouter\)/.test(t), vp.n + " " + word + " has no editor-note text");
  }
  await run("grande");
  await page.waitForTimeout(1200);
  const tg = await text();
  check(/forme de\s+grand/.test(tg) && /Meaning:/.test(tg), vp.n + " built-in form grande -> grand, English kept");
  await run("par exemple");
  await page.waitForTimeout(1200);
  const tp = await text();
  check(/Texte rédigé pour French Academy/.test(tp) && await page.locator("#fiAnswer .fi-english-help").count() === 1, vp.n + " built-in phrase par exemple shows its French entry with English help");
  await run("qqqzzz");
  await page.waitForTimeout(600);
  check(/No built-in or imported entry for/.test(await text()), vp.n + " unknown word keeps the original message");
  await run("cheval");
  await page.locator("#fiAnswer .fi-imported-dictionary").waitFor();
  await page.waitForTimeout(500);
  check(await page.locator("#fiAnswer .fi-english-help").count() === 0, vp.n + " first-3,000 word card is unchanged");
  await run("demain");
  await page.locator("#fiAnswer .fi-english-help").waitFor({ timeout: 10000 });
  check(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)), vp.n + " no horizontal scroll");
  check(errors.length === 0, vp.n + " no page errors " + errors.join("|"));
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
