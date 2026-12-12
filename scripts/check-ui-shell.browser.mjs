// Browser check: theme switch, floating tab bar, compartment Home and More sheet.
import { chromium } from "playwright";
const base = process.env.FRENCH_ACADEMY_URL || "http://127.0.0.1:4173";
const shots = process.env.FA_SHOTS || "";
const browser = await chromium.launch({ headless: true });
let failed = 0;
const check = (ok, msg) => { console.log((ok ? "PASS " : "FAIL ") + msg); if (!ok) failed++; };
const bg = page => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
for (const vp of [{ n: "phone-360", w: 360, h: 740 }, { n: "desktop", w: 1280, h: 860 }]) {
  // The phone is set to LIGHT: the app must still open in the navy Classic look.
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, colorScheme: "light", serviceWorkers: "block" });
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  await page.goto(base, { waitUntil: "networkidle" });
  await page.locator("#lgo").click();
  await page.locator("#faHomeNew").waitFor({ timeout: 10000 });
  check(await page.evaluate(() => document.documentElement.dataset.faTheme) === "classic", vp.n + " opens in Classic even when the phone is light");
  const dark = await page.evaluate(() => { const c = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim(); return c; });
  check(dark === "#10141c", vp.n + " navy background colour is unchanged (" + dark + ")");
  check(await page.locator("#faBar").isVisible(), vp.n + " the floating tab bar is visible on Home");
  check(await page.locator("#faBar button").count() === 5, vp.n + " the bar has five buttons");
  const sizes = await page.locator("#faBar button").evaluateAll(bs => bs.map(b => { const r = b.getBoundingClientRect(); return Math.min(r.width, r.height); }));
  check(sizes.every(s => s >= 44), vp.n + " every bar button is at least 44px");
  check(await page.locator("#faHomeNew").isVisible() && !(await page.locator("#hfrenchint").isVisible()), vp.n + " Home shows compartments, not the long list");
  check(await page.locator("#faHomeNew .fh-robot svg").count() === 1, vp.n + " the robot is in the Home hero");
  await page.locator("#faWotd .w").waitFor({ timeout: 8000 });
  check((await page.locator("#faWotd .w").innerText()).length > 0, vp.n + " Mot du jour shows a word");
  check(await page.locator("#faWeek .d").count() === 7, vp.n + " the weekly chart has seven days");
  check(await page.locator("#faWeek .d.today").count() === 1, vp.n + " today is marked in the chart");
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  check(h <= vp.h * 3.2, vp.n + " Home stays compact (" + h + "px)");
  if (shots) { await page.screenshot({ path: shots + "/home-" + vp.n + ".png" }); await page.screenshot({ path: shots + "/home-full-" + vp.n + ".png", fullPage: true }); }
  await page.locator('#faBar [data-tab="learn"]').click();
  await page.locator(".lv").first().waitFor({ state: "visible" });
  check(await page.locator("#faHomeNew").count() === 0 && await page.locator(".lv:visible").count() === 6, vp.n + " Learn tab shows the six levels");
  check(!(await page.locator("#hfrenchint").isVisible()) && !(await page.locator("#htutor").isVisible()), vp.n + " Learn tab hides the other cards (no long scrolling)");
  check(await page.locator("#faSecHead").innerText().then(t => /Learn/.test(t)), vp.n + " Learn has its own heading");
  const lh = await page.evaluate(() => document.documentElement.scrollHeight);
  check(lh <= 2000, vp.n + " Learn is compact (" + lh + "px)");
  await page.evaluate(() => window.FAShell.tab("classes"));
  check(await page.locator("#gsi, #jc").first().isVisible() && !(await page.locator(".lv").first().isVisible()), vp.n + " Classes shows only the class cards");
  await page.evaluate(() => window.FAShell.tab("tools"));
  check((await page.locator("#app").innerText()).match(/Sound check/i) !== null && !(await page.locator(".lv").first().isVisible()), vp.n + " Sound check and install has its own screen");
  await page.locator('#faBar [data-tab="learn"]').click();
  await page.locator('#faBar [data-tab="home"]').click();
  await page.locator("#faHomeNew").waitFor();
  check(true, vp.n + " Home tab returns to the compartments");
  await page.locator('#faBar [data-tab="more"]').click();
  await page.locator("#faSheet").waitFor();
  await page.locator("#faThemeWhite").click();
  check(await page.evaluate(() => document.documentElement.dataset.faTheme) === "white", vp.n + " White switch applies");
  const wbg = await bg(page);
  check(wbg !== "rgb(16, 20, 28)", vp.n + " the White theme changes the background (" + wbg + ")");
  if (shots) await page.screenshot({ path: shots + "/more-white-" + vp.n + ".png" });
  await page.reload({ waitUntil: "networkidle" });
  check(await page.evaluate(() => document.documentElement.dataset.faTheme) === "white", vp.n + " White is remembered after a reload");
  await page.evaluate(() => window.FAShell.theme("classic"));
  check(await page.evaluate(() => document.documentElement.dataset.faTheme) === "classic", vp.n + " Classic switch applies");
  // licences hidden by default, reachable under About and sources
  await page.evaluate(() => { const c = document.getElementById("lexique-credits"); return c && (document.body.dataset.x = getComputedStyle(c).display); });
  check(await page.evaluate(() => document.body.dataset.x) === "none", vp.n + " licence text is hidden on the main screens");
  await page.locator('#faBar [data-tab="more"]').click();
  await page.locator("#faAboutRow").click();
  check(await page.locator("#lexique-credits").isVisible(), vp.n + " About and sources shows the licences");
  check(await page.locator("#lexique-credits a").count() >= 3, vp.n + " the credit links are still there");
  await page.locator("#faAboutBack").click(); await page.locator("#faSheetClose").click();
  check(await page.locator("#faSheet").count() === 0, vp.n + " the More sheet closes");
  // orb opens the live tutor (signed out: asks to sign in, no crash)
  await page.locator('#faBar [data-tab="home"]').click();
  await page.locator('#faBar [data-tab="live"]').click();
  await page.waitForTimeout(400);
  check(await page.locator("#faLive").count() === 0, vp.n + " the Académie orb does not open the room when signed out");
  check(errors.length === 0, vp.n + " no page errors " + errors.join("|"));
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
