// Browser check: the "All features" page on the home screen.
// FRENCH_ACADEMY_URL defaults to http://127.0.0.1:4173
import { chromium } from "playwright";
const base = process.env.FRENCH_ACADEMY_URL || "http://127.0.0.1:4173";
const browser = await chromium.launch({ headless: true });
let failed = 0;
const check = (ok, msg) => { console.log((ok ? "PASS " : "FAIL ") + msg); if (!ok) failed++; };
async function home(page) {
  await page.goto(base, { waitUntil: "networkidle" });
  await page.waitForFunction(() => !!window.FrenchIntelligenceCore?.lookup, { timeout: 20000 });
  if (await page.locator("#hfrenchint").count() === 0) await page.locator("#lgo").click();
  await page.waitForTimeout(200); await page.evaluate(() => window.FAShell && window.FAShell.tab("learn"));
  await page.locator("#hhub").waitFor({ timeout: 10000 });
}
for (const vp of [{ n: "desktop", w: 1365, h: 900 }, { n: "mobile-360", w: 360, h: 800 }]) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, serviceWorkers: "block" });
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  await home(page);
  check(await page.locator("#hhub").count() === 1, vp.n + " the home screen has one All features button");
  await page.locator("#hhub").click();
  await page.locator("#faHub").waitFor();
  const tiles = await page.locator("#faHub button[data-hub]").count();
  check(tiles >= 20, vp.n + " the list shows " + tiles + " features");
  const text = await page.locator("#faHub").innerText();
  for (const word of ["Levels A1", "Flashcards", "Mistakes", "Verb trainer", "Grammar", "Speaking lab", "AI French tutor", "Live tutor", "Sound check", "Dictionary (French first)", "Practice and word of the day", "AI translation", "Conjugate", "Writing check", "My classes", "Live sessions", "Assignments", "Account and sign in"])
    check(text.includes(word), vp.n + " lists " + word);
  const small = await page.locator("#faHub button").evaluateAll(els => els.filter(e => e.getBoundingClientRect().height < 44).length);
  check(small === 0, vp.n + " every button is at least 44px high");
  check(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)), vp.n + " no horizontal scroll with the list open");
  // Escape closes and returns focus
  await page.keyboard.press("Escape");
  check(await page.locator("#faHub").count() === 0 && await page.evaluate(() => document.activeElement?.id === "hhub"), vp.n + " Escape closes the list and returns focus");
  // the card comes back after the home screen is redrawn
  const redrawn = await page.evaluate(() => { if (typeof render !== "function") return null; render(true); return true; });
  if (redrawn) { await page.waitForTimeout(200); check(await page.locator("#hhub").count() === 1, vp.n + " the button is back after a redraw, and only once"); }
  // practice deep link
  await page.locator("#hhub").click();
  await page.locator('#faHub button:has-text("Practice and word of the day")').click();
  await page.locator(".fi-wotd").waitFor({ timeout: 10000 });
  check(await page.locator("#faHub").count() === 0 && await page.locator(".fi-practice").evaluate(d => d.open), vp.n + " Practice opens the dictionary with the practice block open");
  // dictionary and writing check deep links
  await home(page);
  await page.locator("#hhub").click();
  await page.locator('#faHub button:has-text("Writing check")').click();
  await page.locator("#fiCheck").waitFor({ timeout: 10000 });
  check(true, vp.n + " Writing check opens its tab");
  // a plain home button: Flashcards
  await home(page);
  await page.locator("#hhub").click();
  await page.locator('#faHub button:has-text("Flashcards")').click();
  await page.waitForTimeout(300);
  check(await page.locator("#hf").count() === 0, vp.n + " Flashcards leaves the home screen");
  // classes: scrolls to the card and highlights it
  await home(page);
  await page.locator("#hhub").click();
  await page.locator('#faHub button:has-text("My classes")').click();
  await page.waitForTimeout(400);
  const lit = await page.evaluate(() => [...document.querySelectorAll("#app .card")].some(c => /solid/.test(c.style.outline) && /(My classes|Save your progress)/.test(c.textContent)));
  check(lit, vp.n + " My classes scrolls to and highlights the classes card");
  check(errors.length === 0, vp.n + " no page errors " + errors.join("|"));
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
