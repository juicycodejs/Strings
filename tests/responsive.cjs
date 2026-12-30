/**
 * Opens every screen at many sizes and looks for anything that doesn't fit.
 * Start the app first, then run `node tests/responsive.cjs`.
 * Set SHOTS to a folder to save pictures.
 *
 * PHONE=1 checks the pages the phone apps carry instead, with room for the
 * camera and the home bar, and bigger targets for fingers. With it, TEXT=1.5
 * makes the text half as big again, as someone might in their phone's settings.
 */
const { chromium } = require("playwright");
const URL = process.env.STRINGS_URL || "http://localhost:3000/";
const PHONE = Boolean(process.env.PHONE);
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

const inspect = (FINGER) => {
  const out = [];
  const w = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth > w) out.push(`scrolls sideways by ${document.documentElement.scrollWidth - w}`);
  for (const el of document.querySelectorAll("main *, header *")) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || !el.checkVisibility() || el.closest(".sr-only, svg, input[type=radio]")) continue;
    const name = `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 20)} "${(el.textContent || "").trim().slice(0, 24)}"`;
    if (r.right > w + 1 || r.left < -1) out.push(`off the edge: ${name}`);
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
    const context = await browser.newContext({ viewport: { width, height } });
    await context.addInitScript(([s, phone]) => { if (!sessionStorage.seen) { sessionStorage.seen = 1; (phone ? sessionStorage : localStorage).setItem(phone ? "stand-in" : "strings.v1", JSON.stringify(s)); } }, [STATE, PHONE]);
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
})();
