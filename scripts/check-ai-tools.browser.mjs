// Browser check: AI help in French Intelligence (Ask, Conjugate, Writing) and the improved AI Translation screen.
// The tutor service is faked at the network level; no real AI is called.
import { chromium } from "playwright";
const base = process.env.FRENCH_ACADEMY_URL || "http://127.0.0.1:4173";
const browser = await chromium.launch({ headless: true });
let failed = 0;
const check = (ok, msg) => { console.log((ok ? "PASS " : "FAIL ") + msg); if (!ok) failed++; };
for (const vp of [{ n: "phone-360", w: 360, h: 740 }, { n: "desktop", w: 1280, h: 860 }]) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, serviceWorkers: "block" });
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", e => errors.push(e.message));
  const prompts = [];
  await page.route("**/functions/v1/**", async route => {
    let body = {}; try { body = JSON.parse(route.request().postData() || "{}"); } catch {}
    prompts.push(body);
    const text = body.mode === "chat" && /Translate the text/.test(body.text || "")
      ? "**Translation:** Je t'aime\n**Alternatives:** Je t'adore\n**Notes:** Use *vous* only in formal speech."
      : "**Résultat** pour: " + String(body.text || "").slice(0, 30);
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ text }) });
  });
  await page.goto(base, { waitUntil: "networkidle" });
  await page.locator("#lgo").click();
  await page.locator("#faHomeNew").waitFor();
  // Signed out: no AI box in French Intelligence.
  await page.evaluate(() => window.FAShell.tab("all"));
  await page.locator("#hfrenchint").click();
  await page.locator('[data-fitab="ask"]').click();
  await page.waitForTimeout(300);
  check(await page.locator("#faAiGo").count() === 0 && await page.locator("#fiAsk").count() === 1, vp.n + " signed out: the local tool is unchanged");
  check(await page.locator('[data-fitab="translate"]').count() === 0, vp.n + " the old Translate tab is gone from French Intelligence");
  check(await page.locator("[data-fitab]").count() === 5, vp.n + " French Intelligence has five tabs");
  // Sign in (fake) and re-open.
  await page.evaluate(() => { AUTH = { user: { id: "u1" }, access_token: "t" }; });
  await page.locator('[data-fitab="verbs"]').click();
  await page.locator('[data-fitab="ask"]').click();
  await page.locator("#faAiGo").waitFor({ timeout: 5000 });
  await page.locator("#fiInput").fill("Why do we say j'ai vingt ans?");
  await page.locator("#faAiGo").click();
  await page.locator("#faAiOut").getByText(/Résultat/).waitFor({ timeout: 5000 });
  check(prompts.some(p => /Why do we say/.test(p.text || "") && p.mode === "chat"), vp.n + " Ask sends the question to the tutor service");
  await page.locator('[data-fitab="verbs"]').click();
  await page.locator("#faAiGo").waitFor();
  await page.locator("#fiVerb").fill("aller"); await page.locator("#fiTense").selectOption("futur simple");
  await page.locator("#faAiGo").click();
  await page.locator("#faAiOut").getByText(/Résultat/).waitFor();
  check(prompts.some(p => /Conjugate the French verb "aller" in the futur simple/.test(p.text || "")), vp.n + " Conjugate sends the verb and the chosen tense");
  await page.locator('[data-fitab="correct"]').click();
  await page.locator("#faAiGo").waitFor();
  await page.locator("#fiInput").fill("Je suis 20 ans");
  await page.locator("#faAiGo").click();
  await page.locator("#faAiOut").getByText(/Résultat/).waitFor();
  check(prompts.some(p => /Je suis 20 ans/.test(p.text || "") && /Check it/.test(p.text || "")), vp.n + " Writing check sends the text");
  check(await page.locator("#faAiGo").count() === 1 && await page.locator("#fiCheck").count() === 0, vp.n + " signed in: AI-only tab, the old local button is gone");
  await page.locator("#faAiOut").getByText(/Résultat/).waitFor();
  check(!(await page.locator("#app").innerText()).match(/not built in|not in the local|local phrasebook/i), vp.n + " no \"not built in\" messages when signed in");
  await page.locator('[data-fitab="grammar"]').click(); await page.waitForTimeout(200);
  check(await page.locator("#faAiGo").count() === 0, vp.n + " no AI form on the grammar tab");
  // Translation screen.
  await page.evaluate(() => { view = "dict"; render(); });
  await page.locator("#faDictInput").waitFor();
  check(await page.locator("#faTrDir option").count() === 3, vp.n + " translation has a direction picker");
  await page.locator("#faDictInput").fill("I love you");
  await page.locator("#faTrDir").selectOption("en-fr");
  await page.locator("#faDictLookup").click();
  await page.locator("#faTranslateOut .fa-tr-main").waitFor({ timeout: 5000 });
  check((await page.locator("#faTranslateOut .fa-tr-main").innerText()).includes("Je t'aime"), vp.n + " shows the translation text");
  check(await page.locator("#faTranslateOut").getByText(/Je t'adore/).count() === 1, vp.n + " shows other ways to say it");
  check(await page.locator("#faTranslateOut").getByText(/formal speech/).count() === 1, vp.n + " shows notes");
  check(await page.locator("#faTrCopy").isVisible() && await page.locator("#faTrListen").isVisible() && await page.locator("#faTrSwap").isVisible(), vp.n + " copy, listen and swap buttons are there");
  check(prompts.some(p => /from English to French/.test(p.text || "")), vp.n + " the chosen direction is in the request");
  check(await page.locator("[data-fa-trhist]").count() === 1, vp.n + " the translation appears under Recent");
  await page.locator("#faTrSwap").click();
  check((await page.locator("#faDictInput").inputValue()).includes("Je t'aime") && await page.locator("#faTrDir").inputValue() === "fr-en", vp.n + " swap moves the result into the box and flips the direction");
  const sizes = await page.locator("#app button:visible").evaluateAll(bs => bs.map(b => b.getBoundingClientRect().height));
  check(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)), vp.n + " no horizontal scroll");
  check(errors.length === 0, vp.n + " no page errors " + errors.join("|"));
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
