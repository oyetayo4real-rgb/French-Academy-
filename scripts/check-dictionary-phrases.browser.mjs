// Browser check: the hand-written built-in phrases show a French entry first (with the English help kept below).
// FRENCH_ACADEMY_URL defaults to http://127.0.0.1:4173
import { chromium } from "playwright";
const base = process.env.FRENCH_ACADEMY_URL || "http://127.0.0.1:4173";
const browser = await chromium.launch({ headless: true });
let failed = 0;
const check = (ok, msg) => { console.log((ok ? "PASS " : "FAIL ") + msg); if (!ok) failed++; };
const phrases = ["s'il vous plaît", "s’il te plaît", "en revanche", "tout à fait", "pas du tout", "de temps en temps", "en train de", "avoir besoin de", "avoir envie de", "avoir raison", "avoir tort", "il faut", "tout de suite", "à cause de", "grâce à", "en fait", "quand même", "d'accord", "ça dépend", "par exemple", "en général", "de plus", "au contraire", "aujourd'hui", "parce que", "est-ce que"];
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
  for (const w of phrases) {
    await page.locator("#fiWord").fill(w);
    await page.locator("#fiLookup").click();
    let ok = true;
    try { await page.locator("#fiAnswer .fi-extended").waitFor({ timeout: 8000 }); } catch { ok = false; }
    const text = ok ? await page.locator("#fiAnswer").innerText() : "";
    const good = ok && /Texte rédigé pour French Academy/.test(text) && /Prononciation/.test(text) && await page.locator("#fiAnswer .fi-say-row").count() === 1 && await page.locator("#fiAnswer .fi-english-help").count() === 1;
    check(good, vp.n + " " + w + " shows French entry, pronunciation, buttons and English help");
  }
  check(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)), vp.n + " no horizontal scroll");
  check(errors.length === 0, vp.n + " no page errors " + errors.join("|"));
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
