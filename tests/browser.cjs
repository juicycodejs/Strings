/**
 * Walks through the app in a real browser. Start it first (`npm run build`,
 * `npm start`), then run `node tests/browser.cjs` with Playwright available.
 */
const { chromium } = require("playwright");
const URL = process.env.STRINGS_URL || "http://localhost:3000/";
const profile = { startedOn: "2026-12-20", weights: [], country: "IN" };
let failed = 0;
const ok = (name, pass) => { console.log(pass ? "ok  " : "FAIL", name); if (!pass) failed++; };

(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 375, height: 800 } })).newPage();
  page.setDefaultTimeout(4000);
  page.on("pageerror", (e) => ok(`no page error: ${e}`, false));
  const h1 = () => page.locator("h1").first().innerText();
  const backButton = page.getByRole("button", { name: "Back", exact: true });
  const tabs = page.getByRole("navigation");
  const back = () => backButton.click();
  const scene = "[data-scene][data-on]"; // The landing scene on show.
  const choices = page.getByTestId("needs").locator("b");
  const see = (text) => page.waitForSelector(`text=${text}`).then(() => true, () => false);

  await page.goto(URL);
  ok("no Back on the landing page", (await backButton.count()) === 0);
  await page.click("text=Get help");
  await back();
  ok("help goes back to the landing page", await see("one big knot"));

  // The survey, answered by someone who is helped by quiet and set off by couples.
  await page.click("text=Keep going");
  await page.waitForFunction(() => document.querySelector("[data-scene][data-on] h2")?.textContent.includes("about to text"));
  ok("the button moves the story on", true);
  await page.mouse.click(180, 300);
  ok("so does a tap", await page.waitForFunction(() => document.querySelector("[data-scene][data-on] h2")?.textContent.includes("nights that go on")).then(() => true, () => false));
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  ok("scrolling to the end reaches the survey", await page.waitForSelector(`${scene} >> text=Take the survey`).then(() => true, () => false));
  await page.waitForTimeout(1300);
  await page.click("text=Take the survey");
  await page.click('button:has-text("Start")');
  ok("can't go on without the 18+ tick", (await page.locator("text=Question 1").count()) === 0);
  await page.check("#adult");
  await page.click('button:has-text("Start")');
  await page.click("text=In the last few weeks");
  await page.click('button:has-text("Next")');
  await page.click("text=Skip this one");
  await page.click("text=Couples and romantic films");
  await page.click('button:has-text("Next")');
  await page.click("text=Quiet and breathing");
  await page.click("text=Get help");
  await back();
  ok("answers survive a trip to Get help", (await page.locator('[aria-pressed="true"]').innerText()) === "Quiet and breathing");
  await back();
  ok("Back goes to the question before", await see("Question 3 of 5"));
  await page.click('button:has-text("Next")');
  await page.click('button:has-text("Next")');
  await page.click("text=Skip this one");
  ok("shows what they'll get", await see("Here’s how yours starts."));
  const promised = await choices.allInnerTexts();
  await page.click('button:has-text("Open Strings")');
  await see("What do you need right now?");
  const got = await choices.allInnerTexts();
  ok("and then gives exactly that", promised.length === 4 && promised.join() === got.join());
  ok("their answers changed the order", got.slice(0, 3).includes("Calm me down"));
  await page.click("text=Change your answers");
  await page.click('button:has-text("Start")');
  ok("answers are filled in when they come back", (await page.locator('[aria-pressed="true"]').innerText()) === "In the last few weeks");

  // The landing page's ten minutes. The clock is moved by hand, so this takes no time.
  const wait = await (await browser.newContext({ viewport: { width: 375, height: 800 } })).newPage();
  await wait.clock.install();
  await wait.goto(URL);
  await wait.evaluate(() => scrollTo(0, innerHeight));
  await wait.clock.runFor(200);
  const left = () => wait.getByTestId("countdown").innerText();
  const seen = [await left()];
  for (let i = 0; i < 13; i++) { await wait.clock.runFor(1000); seen.push(await left()); }
  ok("the ten minutes start at 10:00 and run down to 00:00", seen[0] === "10:00" && seen.at(-1) === "00:00");
  ok("and never go back up", seen.every((t, i) => i === 0 || t <= seen[i - 1]) && new Set(seen).size > 5);

  // Straight in, for someone who can't face questions.
  const quick = await (await browser.newContext()).newPage();
  await quick.goto(URL + "#survey");
  await quick.check("#adult");
  await quick.click("text=I need it now");
  await quick.click('button:has-text("Open Strings")');
  ok("can skip every question", await quick.waitForSelector("text=Answer five quick questions").then(() => true, () => false));

  await page.evaluate((p) => localStorage.setItem("strings.v1", JSON.stringify({ v: 1, profile: p })), profile);
  await page.goto(URL + "?a#home");
  await page.reload();
  ok("no Back on the first screen", (await backButton.count()) === 0);

  // Someone already set up gets the same landing page as a new visitor.
  await page.goto(URL + "#about");
  await see("one big knot");
  ok("no Back or tabs on the landing page once set up", (await backButton.count()) + (await tabs.count()) === 0);
  ok("Get help is still on it", await page.isVisible("text=Get help"));
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  ok("it still ends at the survey", await page.waitForSelector(`${scene} >> text=Take the survey`).then(() => true, () => false));
  await page.goto(URL + "#survey");
  await see("Let’s see what’s changed.");
  ok("the survey keeps Back and drops the tabs", (await backButton.count()) === 1 && (await tabs.count()) === 0);
  await page.goto(URL + "#home");
  await see("What do you need right now?");

  // Colours and movement that once broke without anyone noticing.
  const bar = () => page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    return document.querySelector('meta[name="theme-color"]').content === root.getPropertyValue("--sky-top").trim();
  });
  await page.waitForTimeout(1700);
  ok("the phone's status bar matches the sky", await bar());
  await page.getByTestId("needs").locator("a").first().hover();
  ok("an icon draws itself again when pointed at", await page.waitForFunction(() => document.querySelector('[data-testid="needs"] path').getAnimations().some((a) => a.playState === "running"), null, { timeout: 1000 }).then(() => true, () => false));

  await page.click("text=I can’t sleep");
  ok("the sky dims for reading in bed", await page.waitForFunction(() => document.documentElement.dataset.sky === "bed", null, { timeout: 1000 }).then(() => true, () => false));
  await page.click("text=A bad dream woke me");
  await page.fill("#dream", "an empty station");
  await page.click("text=Message someone");
  await back();
  ok("back to the step, not the start of the screen", (await h1()).startsWith("That was a dream"));
  ok("typed words are still there", (await page.inputValue("#dream")) === "an empty station");
  await back();
  ok("then to the menu", (await h1()).startsWith("Nights are"));
  await page.click("text=My head won’t stop");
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
  const corners = () => page.locator("#page").evaluate((e) => getComputedStyle(e).borderRadius);
  const before = await corners();
  await page.fill("#page", "half a letter");
  ok("a box keeps its rounded corners while typing", parseFloat(before) > 8 && (await corners()) === before);
  const height = () => page.locator("#page").evaluate((e) => e.clientHeight);
  const short = await height();
  await page.fill("#page", "one more line\n".repeat(30));
  ok("and grows with the letter", (await height()) > short * 2);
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
  await tabs.getByText("Write").click();
  ok("tapping the same tab starts over", await see("Get it out of your head."));

  // The menu. `here` is the highlight that slides to the tab you're on.
  const marked = () => page.evaluate(() => {
    const tab = document.querySelector("nav [aria-current]").getBoundingClientRect();
    const here = document.querySelector("[data-testid=here]").getBoundingClientRect();
    return Math.abs(tab.left - here.left) < 2 && Math.abs(tab.width - here.width) < 2 && here.height > 30;
  });
  await page.goto(URL + "#journey");
  await page.waitForTimeout(700);
  ok("the highlight is behind the tab you're on", (await tabs.locator("[aria-current=page]").innerText()) === "Journey" && await marked());
  await page.goto(URL + "#calm");
  await page.waitForTimeout(700);
  ok("a screen opened from Now keeps Now lit", (await tabs.locator("[aria-current]").innerText()) === "Now" && await marked());
  const place = () => tabs.evaluate((e) => { const r = e.getBoundingClientRect(); return { above: r.top, below: innerHeight - r.bottom }; });
  ok("on a phone the tabs are by your thumb", (await place()).below < 40);
  await page.setViewportSize({ width: 1200, height: 800 });
  ok("on a computer they're at the top", (await place()).above < 40);
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto(URL + "#pause");
  await page.fill("#unsent", "one more line\n".repeat(30));
  await page.click("text=Start ten minutes");
  await see("Let the wave go past.");
  ok("the ten minutes start at the top of the screen", (await page.evaluate(() => scrollY)) === 0);
  await page.getByRole("link", { name: "Your data and settings" }).click();
  ok("settings are one tap away", await see("Yours, and only here."));

  const fresh = await (await browser.newContext({ storageState: await page.context().storageState() })).newPage();
  await fresh.goto(URL + "#journey");
  await fresh.getByRole("button", { name: "Back", exact: true }).click();
  ok("opened directly, Back goes home", await fresh.waitForSelector("text=What do you need right now?").then(() => true, () => false));
  await page.goto(URL + "#people");
  await page.screenshot({ path: process.env.SHOT || "/dev/null", type: "png" }).catch(() => {});
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
