/**
 * Walks through the phone apps' pages in an ordinary browser, with a stand-in
 * for the phone. Run `npm run test:pages` in /mobile. What only a real phone
 * can show is tested on one: see android/app/src/androidTest and ios/App/AppTests.
 */
const { chromium } = require("playwright");
const { execSync } = require("node:child_process");
const { createServer } = require("node:http");
const { existsSync, readFileSync, statSync } = require("node:fs");
const { extname, join } = require("node:path");

const CACHE = join(__dirname, "../../node_modules/.cache");
let failed = 0;
const ok = (name, pass) => {
  console.log(pass ? "ok  " : "FAIL", name);
  if (pass) return;
  failed++;
  if (process.env.GITHUB_ACTIONS) console.log(`::error::${name}`); // So GitHub names it.
};
/** GitHub's machines are slower than most people's. */
const PATIENCE = process.env.CI ? 3 : 1;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".woff": "font/woff" };
const files = (root) => new Promise((go) => {
  const s = createServer((req, res) => {
    const path = join(root, req.url.split("?")[0]);
    const file = existsSync(path) && statSync(path).isFile() ? path : join(root, "index.html");
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "text/plain" }).end(readFileSync(file));
  }).listen(0, () => go(`http://localhost:${s.address().port}/`));
});

/** Twine's server, which can be told to misbehave. */
const twine = { status: { twine: true, oldest: "0.0.0" }, drop: 0, asked: [] };
const api = createServer(async (req, res) => {
  const head = { "access-control-allow-origin": req.headers.origin ?? "*", "access-control-allow-headers": "content-type" };
  if (req.method === "OPTIONS") return res.writeHead(204, head).end();
  if (req.url === "/api/v1/status") return res.writeHead(200, head).end(JSON.stringify(twine.status));
  let raw = "";
  for await (const c of req) raw += c;
  if (twine.drop-- > 0) return req.socket.destroy();
  twine.asked.push(JSON.parse(raw));
  res.writeHead(200, head).end('{"type":"text","text":"Hey. What happened?"}\n{"type":"done"}\n');
});

(async () => {
  await new Promise((go) => api.listen(0, go));
  const env = (server, out) => ({ cwd: join(__dirname, ".."), env: { ...process.env, STRINGS_SERVER: server, OUT: join(CACHE, out) }, stdio: "pipe" });
  execSync("npx vite build --mode check", env("", "strings-check"));
  execSync("npx vite build --mode check", env(`http://localhost:${api.address().port}`, "strings-check-twine"));
  const ALONE = await files(join(CACHE, "strings-check"));
  const WITH_TWINE = await files(join(CACHE, "strings-check-twine"));
  const browser = await chromium.launch();

  const profile = { startedOn: "2026-12-20", weights: [], country: "IN", answers: { since: "weeks", hard: [], triggers: [], helps: ["people"] } };
  const saved = { v: 1, profile, people: [{ name: "Riya", phone: "98765 43210" }], pages: [{ id: "a", kind: "me", text: "The dog on the bus", at: 1_766_700_000_000 }], checkIns: [] };
  const open = async (state, { url = ALONE, set, screen } = {}) => {
    const p = await (await browser.newContext({ viewport: { width: 393, height: 852 } })).newPage();
    p.setDefaultTimeout(5000 * PATIENCE);
    p.outside = [];
    p.on("request", (r) => { if (!/^http:\/\/localhost:|^data:/.test(r.url())) p.outside.push(r.url()); });
    p.on("pageerror", (e) => ok(`no page error: ${e}`, false));
    if (state) await p.addInitScript((s) => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; sessionStorage["stand-in"] = s; } }, JSON.stringify(state));
    if (set) await p.addInitScript((fail) => { window.shell = { calls: [], fail, answer: { saved: true } }; }, set);
    await p.goto(url);
    await p.waitForSelector("h1");
    if (screen) { await p.evaluate((h) => { location.hash = h; }, screen); await p.waitForTimeout(150); }
    return p;
  };
  const text = (p, t) => p.waitForSelector(`text=${t}`).then(() => true, () => false);
  const calls = (p, name) => p.evaluate((n) => window.shell.calls.filter((c) => c[0] === n).map((c) => c[1]), name);
  const kept = (p) => p.evaluate(() => sessionStorage["stand-in"] ?? null);
  const until = (p, f, ...a) => p.waitForFunction(f, ...a).then(() => true, () => false);

  const firstVisit = async () => {
    const p = await open(null);
    ok("starts at the landing page", await text(p, "It feels like one big knot"));
    ok("which may be seen in the app switcher", (await calls(p, "screen")).at(-1).hidden === false);
    await p.click("text=Skip to the survey");
    ok("says the answers stay on this phone", await text(p, "Your answers stay on this phone."));
    await p.click("#adult");
    await p.click("text=I need it now");
    await p.click("text=Open Strings");
    ok("goes on to the main screen", await text(p, "What do you need right now?"));
    ok("which is hidden", (await calls(p, "screen")).at(-1).hidden === true);
    ok("the phone was given it to keep", await until(p, () => JSON.parse(sessionStorage["stand-in"] ?? "{}").profile));
    ok("and the page keeps nothing itself", (await p.evaluate(() => localStorage.length)) === 0);

    await p.evaluate(() => { location.hash = "write"; });
    await p.fill("#page", "The kettle still makes me think of you.");
    await p.click('button:has-text("Keep it")');
    ok("a letter is kept", await until(p, () => sessionStorage["stand-in"].includes("kettle")));
    await p.reload();
    await p.goto(p.url().split("#")[0]);
    await p.getByTestId("enter").click();
    await p.evaluate(() => { location.hash = "write"; });
    await p.click("text=Letter to them");
    ok("and still there after closing the app", await text(p, "The kettle still makes me think of you."));

    await p.evaluate(() => { location.hash = "yours"; });
    ok("settings are guarded as well as hidden", await until(p, () => { const c = window.shell.calls.filter((x) => x[0] === "screen").at(-1)[1]; return c.hidden && c.guarded; }));
    await p.click('button:has-text("Delete everything")');
    await p.click('button:has-text("Delete everything")');
    ok("deleting everything deletes it from the phone", await until(p, () => !sessionStorage["stand-in"] && window.shell.calls.some((c) => c[0] === "erase")));
    ok("nothing was fetched from anywhere else", p.outside.length === 0);
  };

  const wording = async () => {
    const p = await open(saved);
    const odd = [];
    for (const s of ["home", "pause", "talk", "calm", "untangle", "write", "unsaid", "journey", "help", "yours", "night", "people", "setoff", "survey", "about", "plan", "mute"]) {
      await p.evaluate((h) => { location.hash = h; }, s);
      await p.waitForTimeout(120);
      const found = (await p.evaluate(() => document.body.innerText)).match(/.{0,30}(browser|Safari|this site).{0,20}/i);
      if (found) odd.push(`${s}: ${found[0]}`);
    }
    ok(`no screen talks about a browser ${odd.join(" | ")}`, odd.length === 0);
    await p.evaluate(() => { location.hash = "backup"; });
    ok("the backup page says where the words are", await text(p, "are locked on this phone and nowhere else"));
    ok("and doesn't suggest the Home Screen, where the app already is", (await p.locator("text=Add to Home Screen").count()) === 0);
  };

  const backups = async () => {
    const p = await open(saved, { screen: "backup" });
    await p.evaluate(() => { window.shell.answer = { saved: false }; });
    await p.click('button:has-text("Save a backup")');
    ok("changing their mind isn't a backup", (await text(p, "Not saved yet.")) && JSON.parse(await kept(p)).savedAt == null);
    await p.evaluate(() => { window.shell.answer = { saved: true }; });
    await p.click('button:has-text("Save a backup")');
    ok("saving one is", await text(p, "Last saved on"));
    const [file] = (await calls(p, "hand")).slice(-1);
    ok("it's a file with everything in it", /^strings-backup-\d{4}-\d\d-\d\d\.json$/.test(file.name) && JSON.parse(file.text).state.pages[0].text === "The dog on the bus");
    await p.evaluate(() => { window.shell.fail.hand = true; });
    await p.click('button:has-text("Save a backup")');
    ok("says so if the phone couldn't save it", await text(p, "The file couldn’t be saved. Copy it instead"));
    await p.click("text=Copy it instead");
    ok("copying goes through the phone, which marks it private", (await until(p, () => window.shell.calls.some((c) => c[0] === "copy"))) && (await calls(p, "copy"))[0].includes("The dog on the bus"));
    await p.evaluate(() => { location.hash = "people"; });
    await p.click('button:has-text("Copy")');
    ok("so does copying a message", (await text(p, "Copied.")) && (await calls(p, "copy")).length === 2);
  };

  const noTwine = async () => {
    const p = await open(saved, { screen: "talk" });
    ok("says Twine isn't there before anyone starts typing", (await text(p, "isn’t connected in this version yet")) && (await p.locator("#say").count()) === 0);
    await p.click("text=I need my people");
    ok("and points to people instead", await text(p, "Who feels safe right now?"));
  };

  // One after another, because they share a server.
  const talking = async () => {
    const p = await open(saved, { url: WITH_TWINE, screen: "talk" });
    ok("asks before anything goes to an AI", (await text(p, "Is this okay with you?")) && (await p.locator("#say").count()) === 0);
    await p.click("text=Yes, let’s talk");
    twine.drop = 2;
    await p.fill("#say", "I miss her");
    await p.click("[aria-label=Send]");
    ok("gets through after the signal drops twice", (await text(p, "Hey. What happened?")) && twine.asked.length === 1 && twine.asked[0].messages[0].content === "I miss her");
    ok("never sends who their people are, or what they wrote elsewhere", !/Riya|98765|dog on the bus/.test(JSON.stringify(twine.asked)));
    twine.drop = 99; // A browser quietly tries again by itself too.
    await p.fill("#say", "Are you there?");
    await p.click("[aria-label=Send]");
    ok("gives up after three tries and keeps the message", (await p.waitForSelector("text=The connection dropped", { timeout: 9000 }).then(() => true, () => false)) && (await p.inputValue("#say")) === "Are you there?");
    twine.drop = 0;
    await p.click("[aria-label='Your data and settings']");
    await p.click("text=Stop, and delete the chat");
    ok("yes can be taken back", await until(p, () => { const s = JSON.parse(sessionStorage["stand-in"]); return s.agreed === false && s.chat.length === 0; }));
    twine.status = { twine: false, oldest: "0.0.0" };
    ok("Twine can be switched off from the server", await text(await open({ ...saved, agreed: true }, { url: WITH_TWINE, screen: "talk" }), "isn’t connected in this version yet"));
    twine.status = { twine: true, oldest: "99.0.0" };
    ok("and kept away from old versions", await text(await open({ ...saved, agreed: true }, { url: WITH_TWINE, screen: "talk" }), "needs a newer version of Strings"));
  };

  const trouble = async () => {
    const p = await open(saved, { set: { open: true } });
    ok("says so when the words can't be unlocked", await text(p, "Strings can’t open your words."));
    ok("with helplines, whatever happens", await text(p, "findahelpline.com"));
    await p.click("text=Start again without them");
    ok("never deletes them without asking", (await text(p, "This deletes what’s on this phone for good")) && (await calls(p, "erase")).length === 0 && (await kept(p)) !== null);
    await p.click("text=Keep them");
    ok("and they can still be kept", (await kept(p)) !== null);

    const full = await open(saved, { screen: "write" });
    await full.evaluate(() => { window.shell.fail.save = true; });
    await full.fill("#page", "Please keep this.");
    await full.click('button:has-text("Keep it")');
    ok("says so when the phone is full", await text(full, "Strings couldn’t save that"));
    await full.evaluate(() => { window.shell.fail.save = false; document.dispatchEvent(new Event("visibilitychange")); });
    ok("and saves it once there's room", (await until(full, () => sessionStorage["stand-in"].includes("Please keep this."))) && (await until(full, () => !document.getElementById("phone-notice"))));
  };

  const locked = async () => {
    const p = await open(saved, { screen: "home" });
    ok("code that isn't ours doesn't run", await p.evaluate(() => { try { const s = document.createElement("script"); s.textContent = "window.got = 1"; document.body.append(s); } catch { /* Refused before it could even be added. */ } return window.got !== 1; }));
    ok("and nor does code hidden inside words", await p.evaluate(() => { try { document.createElement("div").innerHTML = "<img src=x onerror=alert(1)>"; return false; } catch { return true; } }));
    ok("the page can't send anything to another address", await p.evaluate(() => fetch("https://example.com", { mode: "no-cors" }).then(() => false, () => true)));
    await p.evaluate(() => { location.hash = "calm"; });
    await text(p, "Breathe with the string");
    ok("Android's back gesture goes back a step", (await p.evaluate(() => window.stepBack())) && (await text(p, "What do you need right now?")));
    ok("then to the landing page", (await p.evaluate(() => window.stepBack())) && (await text(p, "It feels like one big knot")));
    ok("and from there it leaves", (await p.evaluate(() => window.stepBack())) === false);
    await p.getByTestId("enter").click();
    const tabs = p.getByRole("navigation");
    // Take a picture of the page, and see what colour its edges really are.
    const viewer = await browser.newPage();
    for (const sky of ["night", "evening", "morning", "day", "bed"]) {
      await p.evaluate((name) => { document.documentElement.dataset.sky = name; document.querySelector("header").style.visibility = "hidden"; document.querySelector("main").style.visibility = "hidden"; }, sky);
      await p.waitForTimeout(sky === "night" ? 1700 : 2600);
      const picture = (await p.screenshot()).toString("base64");
      const [top, low] = await viewer.evaluate(async (data) => {
        const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
        const paper = new OffscreenCanvas(image.width, image.height).getContext("2d");
        paper.drawImage(image, 0, 0);
        return [0, image.height - 1].map((y) => [...paper.getImageData(image.width / 2, y, 1, 1).data.slice(0, 3)]);
      }, picture);
      const sent = (await calls(p, "sky")).at(-1);
      const near = (number, rgb) => rgb.every((c, i) => Math.abs(((number >> (16 - 8 * i)) & 255) - c) <= 4);
      ok(`the phone paints its edges the same ${sky} sky`, near(sent.top, top) && near(sent.low, low));
    }
    await p.evaluate(() => { document.querySelector("header").style.visibility = document.querySelector("main").style.visibility = ""; });
    ok("the tabs are there", await tabs.waitFor({ state: "visible" }).then(() => true, () => false));
    await p.setViewportSize({ width: 393, height: 520 });
    ok("they make room for the keyboard", await tabs.waitFor({ state: "hidden" }).then(() => true, () => false));
    ok("and Get help stays where it is", await p.getByRole("link", { name: "Get help" }).isVisible());
    await p.setViewportSize({ width: 393, height: 852 });
    ok("and come back after it", await tabs.waitFor({ state: "visible" }).then(() => true, () => false));
  };

  const parts = [firstVisit, wording, backups, noTwine, talking, trouble, locked];
  await Promise.all(parts.map((part) => part().catch((e) => ok(`${part.name} stopped: ${e.message.split("\n")[0]}`, false))));
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
