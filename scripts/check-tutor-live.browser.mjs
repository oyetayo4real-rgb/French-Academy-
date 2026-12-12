// Browser check: the live-room entry points in the real app. FRENCH_ACADEMY_URL defaults to http://127.0.0.1:4173
import { chromium } from "playwright";
const base = process.env.FRENCH_ACADEMY_URL || "http://127.0.0.1:4173";
const browser = await chromium.launch({ headless: true });
let failed = 0;
const check = (ok, msg) => { console.log((ok ? "PASS " : "FAIL ") + msg); if (!ok) failed++; };
for (const vp of [{ n: "desktop", w: 1365, h: 900 }, { n: "mobile-360", w: 360, h: 740 }]) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, serviceWorkers: "block" });
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  await page.goto(base, { waitUntil: "networkidle" });
  await page.waitForFunction(() => !!window.FrenchIntelligenceCore?.lookup, { timeout: 20000 });
  if (await page.locator("#hfrenchint").count() === 0) await page.locator("#lgo").click();
  await page.evaluate(() => window.FAShell && window.FAShell.tab("learn"));
  await page.locator("#hlive").waitFor({ timeout: 10000 });
  check(await page.locator("#hlive").count() === 1, vp.n + " Home has one Académie live button");
  check(await page.evaluate(() => typeof window.FAOpenLiveTutor === "function" && typeof window.FALiveVoice?.start === "function"), vp.n + " the room and the voice engine are both loaded");
  check(await page.locator("#faLivePanel").count() === 0, vp.n + " there is no second live panel");
  await page.locator("#hlive").click();
  await page.waitForTimeout(500);
  check(await page.locator("#faLive").count() === 0, vp.n + " signed out: the room does not open (it asks you to sign in)");
  check(errors.length === 0, vp.n + " no page errors " + errors.join("|"));
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
