/**
 * Opens every screen at many sizes and looks for anything that doesn't fit.
 * Start the app first, then run `node tests/responsive.cjs`.
 * Set SHOTS to a folder to save pictures.
 *
 * PHONE=1 checks the pages the phone apps carry instead, with room for the
 * camera and the home bar, and bigger targets for fingers. With it, TEXT=1.5
 * makes the text half as big again, as someone might in their phone's settings.
 *
 * DEMO=1 checks the community instead, on the preview (`npm run build:preview`),
 * where made-up people answer. It hurries the clock along so nobody waits.
 */
const { chromium } = require("playwright");
const URL = process.env.STRINGS_URL || "http://localhost:3000/";
const PHONE = Boolean(process.env.PHONE);
const DEMO = Boolean(process.env.DEMO);
const TEXT = Number(process.env.TEXT || 1);
const FINGER = PHONE ? 48 : 44;
// Width and height, then what the phone covers at the top, the bottom and each side.
const PHONES = [[320, 640, 24, 24], [360, 780, 32, 48], [375, 667, 20, 0], [393, 852, 59, 34], [412, 915, 36, 24], [440, 956, 62, 34], [667, 375], [852, 393, 0, 21, 59], [780, 360, 24, 24]];
const ALL = PHONE ? PHONES : [[320, 568], [360, 740], [375, 812], [430, 932], [568, 320], [600, 960], [641, 900], [768, 1024], [844, 390], [1024, 768], [1280, 800], [1440, 900], [1920, 1080], [2560, 1440]];
// PART=1/2 and PART=2/2 share the sizes out between two runs at the same time.
const [part, of] = (process.env.PART || "1/1").split("/").map(Number);
const SIZES = ALL.filter((_, i) => i % of === part - 1);
const day = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const now = Date.now();
const STATE = {
  v: 1, agreed: true, profile: { answers: { since: "weeks", hard: ["night"], triggers: ["profile"], helps: ["people"] }, startedOn: day(11), weights: ["job"], country: "GB" },
  checkIns: [[11, 1], [9, 2], [6, 3], [2, 4]].map(([n, mood]) => ({ date: day(n), mood, note: "Walked to the lake with an old friend from work" })),
  pages: [{ id: "a", kind: "them", text: "word ".repeat(80), at: now }, { id: "b", kind: "me", text: "W".repeat(90), at: now }],
  outcomes: [{ tool: "calm", felt: "lighter", at: now }], waves: [{ kind: "text", rode: true, at: now }], stepsDone: [1, 2],
  chat: [{ role: "user", content: "Averylongwordwithoutanyspaces".repeat(4) }, { role: "assistant", content: "What happened today, before the message? ".repeat(3) }],
  people: [["Alexandria-Josephine", "+44 7700 900123"], ["Mum", ""], ["Sam", ""], ["Priyanka", ""], ["Uncle Bartholomew", ""]].map(([name, phone]) => ({ name, phone })), parked: [], pause: null, savedAt: now, muted: ["x"],
  plan: { helps: ["Breathe with the string", "A lamp on and something dull to watch"], people: [{ name: "Alexandria-Josephine", phone: "+44 7700 900123" }, { name: "Uncle Bartholomew", phone: "" }], away: ["Alcohol", "Anything I could hurt myself with", "Averylongwordwithoutanyspaces"], line: "Averylongwordwithoutanyspaces ".repeat(3), at: 1 },
};
/** The main screen differs by hour, so look at both. */
const HOURS = { "home+day": 13, "home+heavy": 13, "home+none": 13, "home+nobody": 13, "home+night": 23, "plan+night": 23 };
const click = (t) => async (p) => p.click(t);
/** The phone apps unlock what was saved before they show anything. */
const shown = (p) => p.waitForSelector("main h1", { state: "attached" });
/** The same person before they've added anyone, or after saying they can't think of anyone. */
const without = (nobody, main) => async (p) => {
  await p.evaluate(([n, phone]) => { const [at, key] = phone ? [sessionStorage, "stand-in"] : [localStorage, "strings.v1"]; const s = JSON.parse(at.getItem(key)); s.people = []; s.profile.nobody = n; at.setItem(key, JSON.stringify(s)); }, [nobody, PHONE]);
  if (!main) { await p.reload(); return shown(p); }
  await p.goto(`${URL}?${Math.random()}`);
  await shown(p);
  await p.getByTestId("enter").click();
};
const VIEWS = {
  "home+day": [], "home+night": [], "plan+night": [], plan: [], "plan+helps": [click("text=Change my plan")], "plan+people": [click("text=Change my plan"), click('button:has-text("Next")')], "plan+away": [click("text=Change my plan"), click('button:has-text("Next")'), click('button:has-text("Next")')],
  "plan+line": [click("text=Change my plan"), click('button:has-text("Next")'), click('button:has-text("Next")'), click('button:has-text("Next")')], mute: [], "mute+open": [click("text=Google Photos")], backup: [], "backup+paste": [click("text=Paste a copy instead"), async (p) => p.fill("#backup-text", JSON.stringify(STATE))],
  pause: [], "pause+running": [click("text=Start ten minutes")], talk: [], "talk+help": [async (p) => { await p.fill("#say", "he keeps threatening to post my pictures"); await p.click("[aria-label=Send]"); await p.waitForSelector("#support"); }],
  calm: [], "calm+breathe": [click("text=Breathe with the string")], untangle: [], write: [], "write+open": [click("summary >> nth=0")], journey: [], "journey+list": [click("text=See check-ins as a list")], help: [], yours: [], about: [], "about+end": [async (p) => { await p.evaluate(() => scrollTo(0, 5 * innerHeight)); await p.waitForFunction(() => [...document.querySelectorAll("[data-scene]")].at(-1).hasAttribute("data-on")); await p.waitForTimeout(1300); }], night: [],
  "night+dream": [click("text=A bad dream")], "night+word": [click("text=My head"), click("text=Skip this")], people: [], "people+number": [click("summary >> nth=0")], "people+more": [click("text=Add someone else")], "people+none": [without(false)], "people+nobody": [without(true)], "home+none": [without(false, "home")], "home+nobody": [without(true, "home"), click('label:has-text("Heavy")'), click("text=Save check-in"), async (p) => p.waitForSelector("text=That’s a lot to hold alone")], "home+heavy": [click('label:has-text("Unbearable")'), click("text=Save check-in"), async (p) => p.waitForSelector("text=Does anyone know")],
  unsaid: [click("text=I still want them back")], "unsaid+asks": [async (p) => p.fill("#unsaid", "I hate how happy they look"), click("text=Let it unravel"), async (p) => p.waitForSelector("text=was any of it about")], "setoff+all": [click("text=Something online"), click("text=Will I always")],
};

/** Each of these goes through one side of the community, stopping to look at every screen on the way. */
const button = (p, name) => p.getByRole("button", { name, exact: true }).click();
const signIn = async (p, stop, name) => {
  await stop(`${name}+email`);
  await button(p, "Send me a code");
  await p.waitForSelector("#code");
  await stop(`${name}+code`);
  await p.fill("#code", "246810");
};
const WALKS = {
  async someone(p, stop, pass) {
    await stop("someone");
    await button(p, "Talk to someone");
    await stop("someone+safe");
    await button(p, "Yes");
    await stop("someone+trained");
    await button(p, "Back");
    await button(p, "No");
    await p.click("text=The details");
    await stop("someone+words");
    await button(p, "That’s OK with me, and I’m 18 or older");
    await signIn(p, stop, "someone");
    await p.waitForSelector("#nick");
    await stop("someone+name");
    await button(p, "Find someone");
    await p.waitForSelector("text=Finding someone for you");
    await stop("someone+waiting");
    await pass(async () => p.locator("text=glad you’re here").count());
    await p.fill("#say-someone", "Averylongwordwithoutanyspaces".repeat(4));
    await p.keyboard.press("Enter");
    await pass(async () => p.locator("text=That sounds heavy").count());
    await stop("someone+talking");
    await p.fill("#say-someone", "i want to die");
    await p.keyboard.press("Enter");
    await p.waitForSelector("#support");
    await stop("someone+danger");
    await p.getByRole("link", { name: "Get help" }).click();
    await pass(async () => p.locator("text=Back to Meera").count());
    await stop("help+talking");
    await p.click("text=Back to Meera");
    await button(p, "Report");
    await stop("someone+reporting");
    await button(p, "Never mind");
    await button(p, "Stop");
    await pass(async () => p.locator("text=You ended it").count());
    await stop("someone+ended");
    await button(p, "Done");
    await button(p, "Your past conversations");
    await button(p, "Read");
    await button(p, "Delete my account");
    await stop("someone+past");
  },
  async volunteer(p, stop, pass) {
    await stop("volunteer");
    await button(p, "I’d like to");
    await signIn(p, stop, "volunteer");
    await p.waitForSelector("#name");
    await p.fill("#name", "Alexandria-Josephine");
    await p.fill("#why", "word ".repeat(40));
    for (const box of await p.locator("input[type=checkbox]").all()) await box.check();
    await stop("volunteer+form");
    await button(p, "Apply");
    await p.waitForSelector("text=Thank you, Alexandria");
    await stop("volunteer+steps");
    await p.getByRole("button", { name: /Start, about/ }).first().click();
    await p.click("button:has-text('You should delete')");
    await stop("volunteer+lesson");
  },
  async tara(p, stop, pass) {
    await button(p, "Volunteering");
    await p.waitForSelector("text=Hello, Tara");
    await stop("volunteer+off");
    await button(p, "I’m here");
    await pass(async () => p.locator("text=You’re here, Tara").count());
    await stop("volunteer+on");
    await pass(async () => p.locator("text=would like to talk").count());
    await stop("volunteer+offer");
    await button(p, "I’m here");
    await pass(async () => p.locator("text=really know why").count());
    await stop("volunteer+talking");
    await button(p, "Hand it over");
    await stop("volunteer+handing");
    await button(p, "Hand it over");
    await pass(async () => p.locator("text=And how are you?").count());
    await p.click("text=Something they did");
    await stop("volunteer+after");
  },
  async admin(p, stop, pass) {
    await stop("admin+enter");
    await button(p, "Sign in");
    await p.waitForSelector("text=Arjun needs you");
    await button(p, "Close for tonight");
    await stop("admin+now");
    await button(p, "Never mind");
    await button(p, "Open it");
    await stop("admin+why");
    await button(p, "Open the conversation");
    await p.waitForSelector("text=Take over from");
    await p.click("text=Numbers to give them");
    await stop("admin+reading");
    await button(p, "Take over from Arjun");
    await p.waitForSelector("#answer");
    await stop("admin+taken");
    await p.goBack();
    for (const [name, sign] of [["Applications", "Kabir"], ["Reports", "Someone reported Dev"], ["Volunteers", "Meera"], ["Record", "Opened Arjun"], ["Admins", "Add an admin"]]) {
      await p.getByRole("tab", { name: new RegExp(name) }).click();
      await p.waitForSelector(`text=${sign}`);
      if (name === "Applications") await p.getByRole("button", { name: "We’ve met on a call" }).click();
      if (name === "Admins") await button(p, "Remove");
      await stop(`admin+${name.toLowerCase()}`);
    }
  },
};
const STARTS = { someone: "someone", volunteer: "volunteer", tara: "volunteer", admin: "admin" };

const inspect = (FINGER) => {
  const out = [];
  const w = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > w) out.push(`scrolls sideways by ${document.documentElement.scrollWidth - w}`);
  for (const el of document.querySelectorAll("main *, header *")) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || !el.checkVisibility() || el.closest(".sr-only, svg, input[type=radio]")) continue;
    const name = `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 20)} "${(el.textContent || "").trim().slice(0, 24)}"`;
    // A row that's meant to scroll sideways has to fit, but what's in it doesn't.
    if ((r.right > w + 1 || r.left < -1) && !el.parentElement.closest("[data-sideways]")) out.push(`off the edge: ${name}`);
    if (el.matches("button, select, nav a, [data-tap]") && r.height < FINGER - 0.5) out.push(`small target ${Math.round(r.height)}px: ${name}`);
    if (el.matches("button, h1, h2, nav a, [data-tap]") && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== "inline") out.push(`text spills: ${name}`);
  }
  const box = (e) => e.getBoundingClientRect();
  const touch = (a, b, gap = 0) => a.left < b.right + gap && b.left < a.right + gap && a.top < b.bottom && b.top < a.bottom;
  const parts = [...document.querySelectorAll("header > a, header > nav, header > div")].map(box);
  if (parts.some((a, i) => parts.slice(i + 1).some((b) => touch(a, b, 6)))) out.push("parts of the header run into each other");
  const moods = [...document.querySelectorAll("input[name=mood]")].map((i) => box(i.parentElement.lastElementChild));
  if (moods.some((a, i) => i && touch(a, moods[i - 1], 2))) out.push("the names of the moods run together");
  const here = document.querySelector("[data-testid=here]"), tab = document.querySelector("nav [aria-current]");
  if (tab && Math.abs(box(here).left - box(tab).left) > 2) out.push("the highlight isn't behind the tab you're on");
  const top = box(document.querySelector("header")).height;
  if (top > innerHeight * 0.25) out.push(`header takes ${Math.round((top / innerHeight) * 100)}% of the height`);
  const say = document.querySelector("form:has(#say)");
  if (say && (say.getBoundingClientRect().height + top) > innerHeight * 0.6) out.push("header and message box leave too little room to read");
  const game = document.querySelector("[data-testid=puzzle]");
  if (game) {
    const g = game.getBoundingClientRect();
    if (g.height + top > innerHeight) out.push("puzzle is taller than the space for it");
    // Dragging inside the puzzle can't scroll, so on short screens it must all be visible.
    if (innerHeight < 500 && (g.bottom > innerHeight || g.top < top)) out.push("puzzle is cut off");
    if (Math.abs(g.width - g.height) > 2) out.push("puzzle isn't square, so beads miss the finger");
    if (g.width < 220) out.push("puzzle is too small to use");
  }
  const words = document.querySelector("[data-scene][data-on]");
  if (words) {
    const r = words.getBoundingClientRect();
    if (r.bottom > innerHeight) out.push(`landing words are cut off by ${Math.round(r.bottom - innerHeight)}`);
    if (document.querySelector("[data-testid=scene-art]").getBoundingClientRect().height < 90) out.push("no room left for the landing picture");
  }
  const string = document.querySelector("[data-testid=breath]");
  if (string && string.getBoundingClientRect().bottom > innerHeight) out.push("breathing string is cut off");
  // Tabs at the bottom float over the page, so the end of it has to scroll clear of them.
  const nav = document.querySelector("header nav");
  if (nav && getComputedStyle(nav).position === "fixed") {
    const y = scrollY;
    scrollTo({ top: 1e6, behavior: "instant" });
    const low = Math.max(...[...document.querySelectorAll("main :is(h1, h2, h3, p, li, a, button, input, textarea)")].filter((e) => e.checkVisibility()).map((e) => box(e).bottom));
    if (low > box(nav).top - 8) out.push(`the tabs cover the last ${Math.round(low - box(nav).top + 8)}px`);
    scrollTo({ top: 0, behavior: "instant" });
    if (say && box(say).bottom > box(nav).top - 4) out.push("the tabs cover the message box");
    scrollTo({ top: y, behavior: "instant" });
  }
  return out;
};

(async () => {
  const browser = await chromium.launch();
  const found = new Map();
  let checked = 0;
  const run = async ([width, height, top = 0, bottom = 0, side = 0]) => {
    const fresh = async () => {
      const made = await browser.newContext({ viewport: { width, height } });
      await made.addInitScript(([s, phone]) => { if (!sessionStorage.seen) { sessionStorage.seen = 1; (phone ? sessionStorage : localStorage).setItem(phone ? "stand-in" : "strings.v1", JSON.stringify(s)); } }, [STATE, PHONE]);
      return made;
    };
    const dress = async (page) => {
      if (PHONE) await (await page.context().newCDPSession(page)).send("Emulation.setSafeAreaInsetsOverride", { insets: { top, bottom, left: side, right: side } });
      if (PHONE) await page.addInitScript((text) => { window.shell = { calls: [], fail: {}, answer: { saved: true }, text }; }, TEXT);
      return page;
    };
    const check = async (page, name) => {
      checked++;
      // Look at where things come to rest, not at how they get there.
      await page.evaluate(() => document.getAnimations().forEach((a) => a.effect.getComputedTiming().endTime !== Infinity && a.finish()));
      for (const issue of await page.evaluate(inspect, FINGER)) found.set(`${name}: ${issue}`, [...(found.get(`${name}: ${issue}`) || []), `${width}x${height}`]);
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name.replace("+", "-")}-${width}x${height}.png` });
    };
    if (DEMO) {
      return Promise.all(Object.entries(WALKS).map(async ([side, walk]) => {
        // A context has one clock for all its pages, so each walk needs its own.
        const page = await (await fresh()).newPage();
        page.setDefaultTimeout(process.env.CI ? 30000 : 8000);
        await page.clock.install({ time: new Date().setHours(20, 0) });
        await page.goto(`${URL}#${STARTS[side]}`);
        await shown(page);
        let at = "the start";
        await walk(page, (name) => { at = name; return check(page, name); }, async (done) => {
          // Half a second of the page's time, then a moment of ours, because drawing it still takes as long as it takes.
          for (let i = 0; i < 160; i++) { if (await done()) return; await page.clock.runFor(500); await page.waitForTimeout(process.env.CI ? 60 : 15); }
          throw new Error(`${side} got stuck at ${width}x${height}, on "${await page.locator("h1").first().innerText()}"`);
        }).catch((e) => { throw new Error(`${side} at ${width}x${height}, after ${at}: ${e.message}`); });
        await page.context().close();
      }));
    }
    const context = await fresh();
    for (const [name, steps] of Object.entries(VIEWS)) {
      const page = await dress(await context.newPage());
      page.setDefaultTimeout(process.env.CI ? 15000 : 5000);
      if (HOURS[name]) await page.clock.setFixedTime(new Date().setHours(HOURS[name], 0));
      // The main screen is opened as people open it: from the plain address, through the landing page.
      const main = name.startsWith("home");
      await page.goto(main ? URL : `${URL}#${name.split("+")[0]}`);
      await shown(page);
      const early = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (early > 0) found.set(`${name}: jumps sideways while loading`, [...(found.get(`${name}: jumps sideways while loading`) || []), `${width}x${height}`]);
      if (main) await page.getByTestId("enter").click();
      for (const step of steps) await step(page);
      await page.waitForTimeout(120);
      await check(page, name);
      await page.close();
    }
    await context.close();
    const plain = await dress(await (await browser.newContext({ viewport: { width, height } })).newPage());
    await plain.goto(URL);
    await shown(plain);
    for (let i = 0; i < 6; i++) {
      await plain.evaluate((k) => scrollTo(0, k * innerHeight), i);
      await plain.waitForFunction((k) => [...document.querySelectorAll("[data-scene]")].findIndex((x) => x.hasAttribute("data-on")) === k, i);
      await plain.waitForTimeout(1300);
      await check(plain, `landing+${i}`);
    }
    await plain.goto(URL + "#backup");
    await shown(plain);
    await check(plain, "backup+new");
    await plain.goto(URL + "#survey");
    await check(plain, "survey");
    await plain.check("#adult");
    await plain.click('button:has-text("Start")');
    for (const q of ["since", "hard", "triggers", "helps", "else"]) {
      await plain.click("[role=group] button >> nth=-1");
      if (q !== "hard" && q !== "helps") await check(plain, `survey+${q}`);
      await plain.click('button:has-text("Next")');
    }
    await plain.click("text=I can’t think of anyone");
    await check(plain, "survey+nobody");
    await plain.fill("#person", "Alexandria-Josephine");
    await plain.fill("#person-phone", "+44 7700 900123");
    await plain.click('button:has-text("Add")');
    await check(plain, "survey+people");
    await plain.click('button:has-text("Next")');
    await check(plain, "survey+done");
    await plain.context().close();
  };
  const queue = [...SIZES];
  await Promise.all([1, 2, 3, 4, 5, 6].map(async () => { for (let s = queue.shift(); s; s = queue.shift()) await run(s); }));
  for (const [issue, sizes] of found) console.log(`${process.env.GITHUB_ACTIONS ? "::error::" : ""}${issue}  [${sizes.join(", ")}]`);
  console.log(`${checked} layouts checked, ${found.size} kinds of problem`);
  await browser.close();
  process.exit(found.size ? 1 : 0);
})().catch((e) => {
  console.log(`${process.env.GITHUB_ACTIONS ? "::error::" : ""}stopped: ${e.message.split("\n").slice(0, 3).join(" ")}`);
  process.exit(1);
});
