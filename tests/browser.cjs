/**
 * Checks Back in a real browser. Start the app first (`npm run build`, `npm start`),
 * then run `node tests/browser.cjs` with Playwright available.
 */
const { chromium } = require("playwright");
const URL = process.env.STRINGS_URL || "http://localhost:3000/";
const profile = { endedOn: "2026-12-20", startedOn: "2026-12-20", weights: [], country: "IN" };
let failed = 0;
const ok = (name, pass) => { console.log(pass ? "ok  " : "FAIL", name); if (!pass) failed++; };

(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 375, height: 800 } })).newPage();
  page.setDefaultTimeout(4000);
  page.on("pageerror", (e) => ok(`no page error: ${e}`, false));
  const h1 = () => page.locator("h1").first().innerText();
  const back = () => page.click(".back button");
  const see = (text) => page.waitForSelector(`text=${text}`).then(() => true, () => false);

  await page.goto(URL);
  ok("no Back on the welcome screen", (await page.locator(".back").count()) === 0);
  await page.click("text=Get help");
  await back();
  ok("help goes back to welcome", await see("one big knot"));

  await page.evaluate((p) => localStorage.setItem("strings.v1", JSON.stringify({ v: 1, profile: p })), profile);
  await page.goto(URL + "?a#home");
  await page.reload();
  ok("no Back on the first screen", (await page.locator(".back").count()) === 0);

  await page.click("text=I can't sleep");
  await page.click("text=A bad dream woke me");
  await page.fill("#dream", "an empty station");
  await page.click("text=Message someone");
  await back();
  ok("back to the step, not the start of the screen", (await h1()).startsWith("That was a dream"));
  ok("typed words are still there", (await page.inputValue("#dream")) === "an empty station");
  await back();
  ok("then to the menu", (await h1()).startsWith("Nights are"));
  await page.click("text=My head won't stop");
  await page.fill("#parked", "rent");
  await page.click('button:has-text("Leave it here")');
  ok("dull word shows", await see("keep until morning"));
  await back();
  ok("a finished step is skipped", (await h1()).startsWith("Nights are"));
  await back();
  ok("then home", await see("What do you need right now?"));

  await page.goto(URL + "#calm");
  await page.click("text=Come back to the room");
  await page.click("text=Next");
  await page.click("text=Next");
  await page.goBack();
  ok("the browser's own back steps too", (await h1()).startsWith("Four things"));
  await page.goForward();
  ok("and forward", (await h1()).startsWith("Three things"));

  await page.goto(URL + "#write");
  await page.fill("#page", "half a letter");
  await back();
  await page.goto(URL + "#write");
  ok("half a letter survives leaving", (await page.inputValue("#page")) === "half a letter");
  await page.click("text=Let it unravel");
  await back();
  await page.waitForTimeout(3600);
  ok("leaving mid-unravel stays left", (await page.locator("text=Gone. Nobody").count()) === 0);
  await page.goto(URL + "#write");
  await page.fill("#page", "keep me");
  await page.click("text=Keep it");
  await see("Kept, just for you.");
  await page.click("nav >> text=Write");
  ok("tapping the same tab starts over", await see("Get it out of your head."));

  const fresh = await (await browser.newContext({ storageState: await page.context().storageState() })).newPage();
  await fresh.goto(URL + "#journey");
  await fresh.click(".back button");
  ok("opened directly, Back goes home", await fresh.waitForSelector("text=What do you need right now?").then(() => true, () => false));
  await page.goto(URL + "#people");
  await page.screenshot({ path: process.env.SHOT || "/dev/null", type: "png" }).catch(() => {});
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
