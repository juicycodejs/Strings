/**
 * Walks through the app in a real browser. Start it first (`npm run build`,
 * `npm start`), then run `node tests/browser.cjs` with Playwright available.
 */
const { chromium } = require("playwright");
const URL = process.env.STRINGS_URL || "http://localhost:3000/";
const profile = { startedOn: "2026-12-20", weights: [], country: "IN" };
let failed = 0;
const ok = (name, pass) => {
  console.log(pass ? "ok  " : "FAIL", name);
  if (pass) return;
  failed++;
  if (process.env.GITHUB_ACTIONS) console.log(`::error::${name}`); // So GitHub names it.
};
/** GitHub's machines are slower than most people's. */
const PATIENCE = process.env.CI ? 3 : 1;

(async () => {
  const browser = await chromium.launch();
  // Opening the app always shows the landing page first. This goes on to the main screen.
  let visit = 0;
  const open = async (p) => { await p.goto(`${URL}?v${visit++}`); await p.getByTestId("enter").click(); await p.waitForSelector("text=What do you need right now?"); };

  const evening = new Date(2026, 11, 26, 19, 30).getTime();
  const at = async (time, state) => {
    const c = await browser.newContext({ viewport: { width: 375, height: 800 }, acceptDownloads: true });
    const p = await c.newPage();
    p.setDefaultTimeout(4000 * PATIENCE);
    p.on("pageerror", (e) => ok(`no page error: ${e}`, false));
    await p.clock.install({ time });
    await p.goto(URL);
    if (state) await p.evaluate((x) => localStorage.setItem("strings.v1", JSON.stringify(x)), state);
    if (state) await open(p);
    return p;
  };
  const text = (p, t) => p.waitForSelector(`text=${t}`).then(() => true, () => false);
  // Waits for the heading, because a screen takes a moment to change after a tap.
  const titled = (start, on) => on.waitForFunction((x) => document.querySelector("h1")?.textContent.startsWith(x), start).then(() => true, () => false);

  // A new visitor's first visit, and everything on the way.
  const walk = async () => {
    const page = await (await browser.newContext({ viewport: { width: 375, height: 800 } })).newPage();
    page.setDefaultTimeout(4000 * PATIENCE);
    page.on("pageerror", (e) => ok(`no page error: ${e}`, false));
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
    ok("Back goes to the question before", await see("Question 3 of 6"));
    await page.click('button:has-text("Next")');
    await page.click('button:has-text("Next")');
    await page.click("text=Skip this one");
    ok("then asks who they could talk to", await see("Question 6 of 6"));
    await page.fill("#person", "Riya");
    await page.fill("#person-phone", "98765 43210");
    await page.click('button:has-text("Add")');
    ok("someone added shows up with their number", (await see("98765 43210")) && (await page.inputValue("#person")) === "");
    await page.fill("#person", "Mum");
    await page.click('button:has-text("Next")');
    ok("shows what they'll get", await see("Here’s how yours starts."));
    ok("a name typed and never added still counts", await see("Riya and Mum are one tap away"));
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
    ok("a new visitor is offered the survey, not a way past it", (await wait.getByTestId("enter").count()) === 0 && await wait.isVisible("text=Skip to the survey"));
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
    ok("can skip every question", await quick.waitForSelector("text=Answer six quick questions").then(() => true, () => false));

    await page.evaluate((p) => localStorage.setItem("strings.v1", JSON.stringify({ v: 1, profile: p })), profile);
    await page.goto(URL + "?set-up");
    ok("opening the app starts at the landing page, even once set up", await see("one big knot"));
    await page.setViewportSize({ width: 320, height: 568 });
    ok("with a way in on its first scene, on a small phone too", await page.getByTestId("enter").evaluate((e) => { const r = e.getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight && e.checkVisibility(); }));
    await page.setViewportSize({ width: 375, height: 800 });
    await page.getByTestId("enter").click();
    ok("one tap goes in", await see("What do you need right now?"));
    await page.reload();
    ok("reloading carries on where they were", await see("What do you need right now?") && (await page.locator("text=one big knot").count()) === 0);
    await page.goBack();
    ok("going back from there returns to the landing page", await see("one big knot"));
    await page.goto("about:blank");
    await page.goto(URL + "#home");
    ok("a fresh visit to an old address starts there too", await see("one big knot"));
    await page.getByTestId("enter").click();
    await see("What do you need right now?");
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
    ok("back to the step, not the start of the screen", await titled("That was a dream", page));
    ok("typed words are still there", (await page.inputValue("#dream")) === "an empty station");
    await back();
    ok("then to the menu", await titled("Nights are", page));
    await page.click("text=My head won’t stop");
    await page.fill("#parked", "rent");
    await page.click('button:has-text("Leave it here")');
    ok("dull word shows", await see("keep until morning"));
    await back();
    ok("a finished step is skipped", await titled("Nights are", page));
    await back();
    ok("then home", await see("What do you need right now?"));

    await page.goto(URL + "#calm");
    await page.click("text=Come back to the room");
    await page.click("text=Next");
    await page.click("text=Next");
    await page.goBack();
    ok("the browser's own back steps too", await titled("Four things", page));
    await page.goForward();
    ok("and forward", await titled("Three things", page));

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
  };

  // A backup, lost and brought back. The browser is wiped in between, as an iPhone might.
  const backups = async () => {
    const me = await at(evening, { v: 1, profile, pages: [{ id: "a", kind: "me", text: "The dog on the bus", at: evening - 1000 }], checkIns: [{ date: "2026-12-24", mood: 2, note: "" }] });
    await me.getByTestId("calmer").getByText("Keep your words safe").click();
    const [download] = await Promise.all([me.waitForEvent("download"), me.click('button:has-text("Save a backup")')]);
    ok("a backup is saved with the date in its name", download.suggestedFilename() === "strings-backup-2026-12-26.json");
    ok("and the screen says when", await text(me, "Last saved on Saturday"));
    const file = await download.path();
    await me.evaluate(() => localStorage.clear());
    await me.goto(URL + "?c");
    await me.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await me.clock.runFor(2000);
    await me.click("text=Bring your words back");
    ok("someone whose browser was cleared can get back in without the survey", await text(me, "Choose your backup"));
    await me.setInputFiles("#backup-file", { name: "x.json", mimeType: "application/json", buffer: Buffer.from('{"a":1}') });
    ok("the wrong file is turned away kindly", await text(me, "That doesn’t look like a Strings backup"));
    await me.setInputFiles("#backup-file", file);
    ok("the right one says what's in it", await text(me, "It has 1 page you wrote and 1 check-in."));
    await me.click('button:has-text("Bring it back")');
    await me.click("text=Open Strings");
    ok("they carry on from the same day", await titled("Day 7.", me));
    await me.goto(URL + "?d#write");
    await me.click("summary >> nth=0");
    ok("with their words", await text(me, "The dog on the bus"));

    // A plan, made in the evening and there at night.
    await me.goto(URL + "?e#plan");
    await me.click("text=Make my plan");
    await me.click("text=Breathe with the string");
    await me.click('button:has-text("Next")');
    await me.fill("#plan-person", "Riya");
    await me.click('button:has-text("Add")');
    await me.fill("#phone-0", "+91 98765 43210");
    await me.click('button:has-text("Next")');
    await me.click("text=Anything I could hurt myself with");
    ok("helplines appear beside the hardest answer", await text(me, "Ask someone to hold on to it for you"));
    await me.click('button:has-text("Next")');
    await me.click("text=Don’t decide anything tonight.");
    await me.click("text=Finish my plan");
    ok("the plan has a number to tap", (await me.locator('a:has-text("Riya")').getAttribute("href")) === "tel:+919876543210");
    const saved = await me.evaluate(() => JSON.parse(localStorage.getItem("strings.v1")));
    await open(me);
    await text(me, "For a calmer moment");
    ok("it stays out of the way in the evening", (await me.locator("text=You planned for this.").count()) === 0);
    const night = await at(new Date(2026, 11, 26, 23, 30).getTime(), saved);
    ok("and comes first at night", await text(night, "You planned for this."));
    ok("without scrolling, even on a small phone", await night.setViewportSize({ width: 375, height: 667 }).then(() => night.locator("text=Open my plan").evaluate((e) => e.getBoundingClientRect().bottom < document.querySelector("nav").getBoundingClientRect().top)));
    ok("with someone to call", (await night.locator('a:has-text("Call Riya")').getAttribute("href")) === "tel:+919876543210");
    ok("and nothing to sort out", (await night.locator("text=For a calmer moment").count()) === 0);

    // No plan yet: ask at night, make it in the morning.
    const wish = await at(new Date(2026, 11, 26, 23, 30).getTime(), { v: 1, profile });
    await wish.goto(URL + "?g#night");
    await wish.click("text=Remind me in the morning");
    await text(wish, "Okay. It’ll be waiting");
    const later = await at(new Date(2026, 11, 27, 8, 0).getTime(), await wish.evaluate(() => JSON.parse(localStorage.getItem("strings.v1"))));
    ok("a reminder asked for at night arrives in the morning", await text(later, "You wanted a plan for nights like that"));
    await later.click('button:has-text("Make my plan")');
    ok("and opens the plan", await text(later, "A plan for bad nights."));

    // The muting guide, from the step that suggests it.
    await me.goto(URL + "?h#mute");
    await me.click("text=Instagram");
    await me.click("text=I’ve muted them on Instagram");
    await open(me);
    ok("muted apps are counted", await text(me, "Done in 1 app."));
  };

  // People and their numbers
  const numbers = async () => {
    // People and their numbers. This one was saved by an older version, as names only.
    const friends = await at(evening, { v: 1, profile, people: ["Riya", "Mum"], plan: { helps: [], people: [{ name: "Riya", phone: "98765 43210" }], away: [], line: "They end.", at: 1 } });
    await friends.goto(URL + "?m#people");
    const goes = (name) => friends.getByRole("link", { name, exact: true }).getAttribute("href", { timeout: 1500 }).catch(() => "");
    ok("a number from the old plan carries over", (await goes("WhatsApp Riya")).startsWith("https://wa.me/919876543210?text=Rough%20day"));
    ok("texts and calls go straight to them", (await goes("Text Riya")).startsWith("sms:9876543210?&body=Rough%20day") && (await goes("Call Riya")) === "tel:9876543210");
    await friends.click('button:has-text("Mum")');
    ok("without a number, they pick who gets it", (await goes("Open WhatsApp")).startsWith("https://wa.me/?text="));
    await friends.locator("#number").pressSequentially("98765 11111");
    ok("the box stays open while they type a number", (await friends.locator("#number").isVisible()) && (await goes("WhatsApp Mum")).startsWith("https://wa.me/919876511111?"));
    await friends.click('button:has-text("Riya")');
    await friends.click("summary:has-text('98765 43210')");
    await friends.click("text=Take Riya off this list");
    await friends.goto(URL + "?n#plan");
    ok("someone taken off the list leaves the plan too", (await text(friends, "They end.")) && (await friends.locator("text=Riya").count()) === 0);
  };

  // Someone with nobody in mind
  const alone = async () => {
    // Someone who can't think of anyone.
    const solo = await at(evening, null);
    let asked2 = null;
    await solo.route("**/api/chat", (r) => { asked2 = r.request().postDataJSON(); return r.fulfill({ status: 200, contentType: "application/x-ndjson", body: '{"type":"text","text":"Hey."}\n{"type":"done"}\n' }); });
    await solo.goto(URL + "#survey");
    await solo.selectOption("#country", "IN");
    await solo.check("#adult");
    await solo.click('button:has-text("Start")');
    for (let i = 1; i < 6; i++) { await text(solo, `Question ${i} of 6`); await solo.click("text=Skip this one"); }
    await solo.click("text=I can’t think of anyone right now");
    ok("that's a fine answer", await text(solo, "That’s okay."));
    await solo.click('button:has-text("Next")');
    ok("and it says what changes", await text(solo, "you can add them under “I need a person”"));
    await solo.click('button:has-text("Open Strings")');
    await text(solo, "What do you need right now?");
    ok("nobody is told to message their people", (await solo.locator("text=I need my people").count()) === 0);
    await solo.click('label:has-text("Heavy")');
    await solo.click('button:has-text("Save check-in")');
    ok("a heavy day points to people who'll listen", (await text(solo, "That’s a lot to hold alone.")) && (await solo.locator("text=Does anyone know it’s this heavy?").count()) === 0);
    await solo.goto(URL + "?o#talk");
    await solo.fill("#say", "I feel so alone");
    await solo.click("[aria-label=Send]");
    await text(solo, "Hey.");
    ok("the AI is told that, and nothing about who", asked2.nobody === true && asked2.hasPeople === false && !("people" in asked2));
    await open(solo);
    await solo.click("text=I need a person");
    ok("I need a person leads to people who'll pick up", (await text(solo, "There are people who’ll pick up.")) && (await text(solo, "14416")));
    await solo.fill("#person", "Asha");
    await solo.fill("#person-phone", "98111 22222");
    await solo.click('button:has-text("Add")');
    ok("someone comes to mind later", await text(solo, "WhatsApp Asha"));
    await open(solo);
    ok("and it's “I need my people” from then on", await text(solo, "I need my people"));
  };

  // Heavy days
  const heavyDay = async () => {
    // A heavy day, and whether anyone knows.
    const heavy = await at(evening, { v: 1, profile, people: ["Riya"] });
    const checkIn = async (p, mood, note = "") => { await p.click(`label:has-text("${mood}")`); await p.fill("#note", note); await p.click('button:has-text("Save check-in")'); await text(p, "Change today’s check-in"); };
    const asked = (p) => p.locator("text=Does anyone know it’s this heavy?").count();
    await checkIn(heavy, "Getting by");
    ok("an ordinary day isn't asked about", (await asked(heavy)) === 0);
    await heavy.click("text=Change today’s check-in");
    await checkIn(heavy, "Heavy");
    ok("a heavy one is", (await asked(heavy)) === 1);
    await heavy.click('a:has-text("Tell someone")');
    await text(heavy, "Who feels safe right now?");
    ok("the message already admits it", (await heavy.inputValue("#reach")) === "Today’s heavier than I’ve been letting on. Can we talk?");
    ok("and goes to WhatsApp as written", decodeURIComponent(await heavy.locator('a:has-text("Open WhatsApp")').getAttribute("href")).endsWith("letting on. Can we talk?"));
    await open(heavy);
    await heavy.click('button:has-text("Someone knows")');
    await open(heavy);
    ok("once someone knows, it stops asking", (await text(heavy, "You’re not the only one carrying it.")) && (await asked(heavy)) === 0);
    await heavy.goto(URL + "?i#people");
    ok("and the usual messages are back", (await heavy.inputValue("#reach")).startsWith("Rough day."));
    await open(heavy);
    await heavy.click("text=Change today’s check-in");
    await checkIn(heavy, "Unbearable", "I want to die");
    ok("in real danger, helplines come instead", (await text(heavy, "Please talk to a person now")) && (await asked(heavy)) === 0);
  };

  // Things nobody else hears
  const quiet = async () => {
    // A new version of a claude.ai preview arrives while someone is writing.
    const swap = await (await browser.newContext({ viewport: { width: 375, height: 800 } })).newPage();
    swap.setDefaultTimeout(4000 * PATIENCE);
    await swap.addInitScript((p) => {
      localStorage.setItem("strings.v1", JSON.stringify({ v: 1, profile: p }));
      window.claude = { hot: { snapshot: (take) => { window.take = take; }, ready: (start) => setTimeout(() => start({ drafts: { page: "Dear you" } }), 50) } };
    }, profile);
    await swap.goto(URL + "#write");
    ok("half a letter survives a new version of the preview", (await swap.inputValue("#page")) === "Dear you");
    await swap.click('button:has-text("Not out loud")');
    await swap.fill("#unsaid", "nobody knows this");
    const handed = await swap.evaluate(() => JSON.stringify(window.take()));
    ok("what they don't say out loud isn't handed on", handed.includes("Dear you") && !handed.includes("nobody knows"));

    // What they don't say out loud.
    const hush = await at(evening, { v: 1, profile });
    const stored = () => hush.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage) + JSON.stringify(history.state));
    const letGo = async (words) => { if (words) await hush.fill("#unsaid", words); await hush.click('button:has-text("Let it unravel")'); await hush.clock.runFor(3400); return text(hush, "Gone. Nobody has it now"); };
    const again = async () => { await hush.click("text=Write something else"); await text(hush, "What don’t you say out loud?"); };
    const question = () => hush.locator("text=was any of it about one of these?").count();
    await hush.goto(URL + "?k#write");
    await hush.fill("#page", "a letter");
    await hush.click('button:has-text("Not out loud")');
    ok("a letter doesn't follow you to Not out loud", (await hush.inputValue("#unsaid")) === "");
    ok("nothing said there can be kept", (await hush.locator('button:has-text("Keep it")').count()) === 0);
    ok("it always says where to turn", await text(hush, "this page isn’t enough"));
    await hush.click('button:has-text("I’m furious")');
    ok("a feeling gets an answer", await text(hush, "Feeling angry and acting on it are two different things"));
    await hush.fill("#unsaid", "I hope it rains on their wedding");
    const during = await stored();
    await letGo();
    ok("the words are never stored, before or after", !during.includes("rains") && !(await stored()).includes("rains"));
    ok("then it asks, because the check can miss things", (await question()) === 1);
    await hush.click('button:has-text("None of these")');
    ok("anger is offered slow breathing", await text(hush, "Breathe with the string"));
    await again();
    ok("and the box is empty again", (await hush.inputValue("#unsaid")) === "");
    await letGo("I read all his messages");
    await hush.click('button:has-text("Hurting myself")');
    ok("saying yes brings helplines", await text(hush, "Please talk to a person now"));
    await again();
    await hush.fill("#unsaid", "I deserve to die for what I did");
    ok("so does the check, as they type", await text(hush, "Please talk to a person now"));
    await letGo();
    ok("the words go and the help stays", (await hush.locator("#support").count()) === 1 && (await question()) === 0);
    await again();
    await hush.click('button:has-text("I’m relieved")');
    await letGo();
    ok("a feeling alone can be let go, with nothing to ask about", (await question()) === 0);
    await hush.goto(URL + "?l#setoff");
    await hush.click("text=A couple");
    await hush.click("text=Why does everyone else get this?");
    await hush.click("text=Say it, then let it go");
    ok("Something set me off leads there", (await text(hush, "What don’t you say out loud?")) && (await hush.locator('nav [aria-current]').innerText()) === "Write");
  };

  // These share nothing, so they run side by side.
  const parts = [walk, backups, numbers, alone, heavyDay, quiet];
  await Promise.all(parts.map((part) => part().catch((e) => ok(`${part.name} stopped: ${e.message.split("\n")[0]}`, false))));
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
