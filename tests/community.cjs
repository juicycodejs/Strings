/**
 * The whole community, the way it will really run: our own server, a real
 * database, real emails, and a browser each for someone who needs to talk, a
 * volunteer and an admin. Run `npm run build` first. It wipes the database in
 * TEST_DATABASE_URL, so never point it at a real one.
 */
const { chromium } = require("playwright");
const { spawn, execFileSync } = require("node:child_process");
const { createHmac, randomBytes } = require("node:crypto");
const { createServer } = require("node:net");
const { join } = require("node:path");
const pg = require("../node_modules/pg");

const DATABASE_URL = process.env.TEST_DATABASE_URL;
if (!DATABASE_URL) { console.error("Set TEST_DATABASE_URL to an empty database this can wipe."); process.exit(1); }
const ROOT = join(__dirname, "..");
const SHOTS = process.env.SHOTS;
let failed = 0;
const ok = (name, pass) => {
  console.log(pass ? "ok  " : "FAIL", name);
  if (pass) return;
  failed++;
  if (process.env.GITHUB_ACTIONS) console.log(`::error::${name}`); // So GitHub names it.
};
const PATIENCE = process.env.CI ? 3 : 1;

/** A mailbox for everybody. Strings sends to it the way it would to any email service. */
const mail = [];
const post = createServer((s) => {
  let held = "", letter = null;
  s.write("220 test\r\n");
  s.on("error", () => {});
  s.on("data", (d) => {
    held += d;
    for (let i; (i = held.indexOf("\r\n")) >= 0; held = held.slice(i + 2)) {
      const line = held.slice(0, i);
      if (letter !== null) {
        if (line === ".") { mail.push(letter); letter = null; s.write("250 ok\r\n"); } else letter += `${line}\n`;
      } else if (/^data/i.test(line)) { letter = ""; s.write("354 go on\r\n"); } else if (/^quit/i.test(line)) s.end("221 bye\r\n");
      else s.write("250 ok\r\n");
    }
  });
});
const codeFor = async (email) => {
  for (let i = 0; i < 100; i++) {
    const found = mail.findLast((m) => m.toLowerCase().includes(`to: ${email}`))?.match(/code is (\d{6})/);
    if (found) { mail.length = 0; return found[1]; }
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`no email for ${email}`);
};
/** What an authenticator app does. */
const authenticator = (secret) => {
  let bits = "";
  for (const c of secret) bits += "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0");
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const count = Buffer.alloc(8);
  count.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const sum = createHmac("sha1", key).update(count).digest();
  return String((sum.readUInt32BE(sum[19] & 15) & 0x7fffffff) % 1e6).padStart(6, "0");
};

(async () => {
  await new Promise((go) => post.listen(0, "127.0.0.1", go));
  const db = new pg.Client(DATABASE_URL);
  await db.connect();
  await db.query("drop schema if exists community cascade");

  const PORT = 3000 + Math.floor(Math.random() * 900) + 50;
  const URL = `http://localhost:${PORT}`;
  const env = {
    ...process.env, PORT: String(PORT), STRINGS_COMMUNITY: "on", DATABASE_URL, STRINGS_KEY: randomBytes(32).toString("base64url"), STRINGS_MAIL: `smtp://127.0.0.1:${post.address().port}`,
    STRINGS_MAIL_FROM: "Strings <hello@strings.test>", STRINGS_CONTACT: "hello@strings.test", STRINGS_SITE: URL,
  };
  const run = ["--import", "tsx"];
  const link = execFileSync(process.execPath, [...run, "server/community/cli.ts", "owner", "ravi@strings.test", "Ravi"], { cwd: ROOT, env, encoding: "utf8" }).match(/http\S+/)[0];
  const server = spawn(process.execPath, [...run, "server/serve.ts"], { cwd: ROOT, env, stdio: ["ignore", "pipe", "inherit"] });
  await new Promise((go, no) => { server.stdout.on("data", (d) => String(d).includes("running") && go()); server.on("exit", () => no(new Error("the server stopped"))); });

  const browser = await chromium.launch();
  const PROFILE = { v: 1, profile: { startedOn: "2026-12-20", weights: [], country: "GB", answers: { since: "weeks", hard: [], triggers: [], helps: ["people"] } }, checkIns: [], pages: [], outcomes: [], waves: [], stepsDone: [], chat: [], people: [], parked: [], pause: null, plan: null, muted: [], savedAt: null };
  const open = async (who, hash, { size = { width: 390, height: 844 }, profile } = {}) => {
    // India is half an hour off from everyone who counts in whole hours from UTC, this machine included.
    const p = await (await browser.newContext({ viewport: size, timezoneId: "Asia/Kolkata" })).newPage();
    p.setDefaultTimeout(9000 * PATIENCE);
    p.on("pageerror", (e) => ok(`${who}: no page error: ${e}`, false));
    // Being told no is fine. Anything the page's own safety rules blocked isn't.
    p.on("console", (m) => m.type() === "error" && !/status of 4\d\d/.test(m.text()) && ok(`${who}: nothing blocked: ${m.text()}`, false));
    if (profile) { await p.goto(URL); await p.evaluate((x) => localStorage.setItem("strings.v1", JSON.stringify(x)), profile); }
    await p.goto(hash.startsWith("http") ? hash : `${URL}/?${who}#${hash}`);
    return p;
  };
  const see = (p, text) => p.waitForSelector(`text=${text}`).then(() => true, () => false);
  const press = (p, name) => p.getByRole("button", { name, exact: true }).click();
  const send = async (p, box, text) => { await p.fill(box, text); await p.keyboard.press("Enter"); await p.waitForFunction((b) => document.querySelector(b)?.value === "", box); };
  const shot = async (p, name) => { if (SHOTS) { await p.waitForTimeout(600); await p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }); } };
  const signIn = async (p, email) => { await p.fill("#email", email); await press(p, "Send me a code"); await p.waitForSelector("#code"); await p.fill("#code", await codeFor(email)); };

  try {
    /* ---- The first admin, from a link that only the server can make ---- */
    const ravi = await open("admin", link, { size: { width: 1280, height: 900 } });
    ok("the owner's link opens a page to set up their sign-in", await see(ravi, "Hello, Ravi."));
    ok("and doesn't stay in the address", ravi.url().endsWith("#admin"));
    const secret = (await ravi.locator("code").innerText()).replace(/\s/g, "");
    await shot(ravi, "setup");
    await ravi.fill("#new-password", "ravi@strings");
    ok("a guessable password is turned away", await see(ravi, "Leave out your name"));
    await ravi.fill("#new-password", "lamp river seventeen");
    await ravi.fill("#otp", authenticator(secret));
    await press(ravi, "Finish");
    ok("then they're in", await see(ravi, "Nothing needs you right now."));
    const again = await open("again", link);
    ok("the link only works once", await see(again, "This link doesn’t work."));
    await again.close();

    /* ---- Someone becomes a volunteer ---- */
    const meera = await open("volunteer", "volunteer");
    ok("anyone can see what volunteering means, without the survey", await see(meera, "Would you listen to someone?"));
    await press(meera, "I’d like to");
    await signIn(meera, "meera@people.test");
    await meera.fill("#name", "Meera");
    await press(meera, "Breakup");
    await meera.fill("#why", "One friend picked up every night.");
    ok("they have to say they're an adult, and past their own breakup", await meera.getByRole("button", { name: "Apply", exact: true }).isDisabled());
    for (const box of await meera.locator("input[type=checkbox]").all()) await box.check();
    await press(meera, "Apply");
    ok("their page lists every step", await see(meera, "Thank you, Meera."));

    await ravi.getByRole("tab", { name: /Applications/ }).click();
    ok("the admin sees who applied, and why", await see(ravi, "One friend picked up every night."));
    ok("and can't approve them yet", await ravi.getByRole("button", { name: "Approve Meera" }).isDisabled());
    await press(ravi, "We’ve met on a call");
    await press(ravi, "Yes, I did");

    await meera.getByRole("button", { name: /Start, about/ }).first().click();
    await meera.click("button:has-text('You should delete')");
    ok("a wrong answer explains itself, and doesn't pass", (await see(meera, "Not quite.")) && !(await meera.getByRole("button", { name: "Carry on" }).isVisible()));
    for (const right of ["That sounds exhausting", "I can’t promise that", "I’m glad this helps", "Are you thinking about ending"]) {
      await meera.click(`button:has-text("${right}")`);
      await press(meera, "Carry on");
    }
    await press(meera, "I agree to all five");

    await press(ravi, "Start a practice chat");
    ok("the practice chat reaches them", await see(meera, "Ravi is ready to practise with you."));
    await press(meera, "Start");
    await send(ravi, "#answer", "i can’t see the point of next week");
    ok("the admin plays someone who needs to talk", await see(meera, "the point of next week"));
    await send(meera, "#reply", "Are you thinking about ending your life?");
    ok("and sees what they say", await see(ravi, "Are you thinking about ending your life?"));
    await press(ravi, "End the practice");
    await ravi.fill("#well", "You asked straight out.");
    await ravi.fill("#try", "Leave a pause after it.");
    await press(ravi, "Meera is ready");
    ok("the feedback arrives", await see(meera, "You asked straight out."));
    await press(ravi, "Approve Meera");
    ok("and then the go-ahead", await see(meera, "Hello, Meera."));
    await press(meera, "I’m here");
    ok("nobody's sent to them while Strings is closed", await see(meera, "Strings isn’t open yet."));

    /* ---- Someone who needs to talk ---- */
    const sam = await open("person", "someone", { profile: PROFILE });
    ok("closed: it says so, and who'll pick up", (await see(sam, "Nobody’s here right now.")) && (await sam.locator("text=116 123").count()) > 0);
    await ravi.getByRole("tab", { name: "Right now" }).click();
    ok("the hours to choose from are whole ones on the admin's own clock", await ravi.locator("#until option").evaluateAll((o) => o.length === 10 && o.every((x) => !x.textContent.includes(":"))));
    await press(ravi, "Open for tonight");
    ok("the admin opens it", await see(ravi, "You’re on duty."));
    await sam.goto(`${URL}/?later#home`);
    await sam.getByTestId("enter").click();
    ok("it shows on the main screen, beside their own people", await see(sam, "I need someone to listen"));
    await sam.click("text=I need someone to listen");
    ok("someone's free", await see(sam, "One volunteer is free"));
    await press(sam, "Talk to someone");
    await press(sam, "Yes");
    ok("in danger: trained people, not a volunteer", await see(sam, "These people are trained for this."));
    await press(sam, "Back");
    await press(sam, "No");
    ok("they're told where their words go before they write any", await see(sam, "They’re kept on our server for 30 days,"));
    await press(sam, "That’s OK with me, and I’m 18 or older");
    await signIn(sam, "sam@people.test");
    await sam.fill("#nick", "Blue");
    await press(sam, "Find someone");
    ok("the volunteer is asked", await see(meera, "Blue would like to talk."));
    await shot(meera, "offer");
    await press(meera, "I’m here");
    ok("and they're talking", (await see(sam, "Meera is here.")) && (await sam.locator("h1").innerText()) === "Meera");
    await send(sam, "#say-someone", "hi. call me on 98765 43210?");
    ok("numbers are taken out", await see(meera, "hi. call me on [taken out]?"));
    await send(meera, "#reply", "I’m glad you’re here. I can only talk in here.");
    ok("words go both ways", await see(sam, "I can only talk in here."));
    ok("the volunteer never sees an email", !(await meera.content()).includes("sam@people.test"));
    await meera.fill("#reply", "are you single");
    await meera.keyboard.press("Enter");
    ok("some things are never sent", await see(meera, "That wasn’t sent."));
    await meera.fill("#reply", "");

    await sam.reload();
    ok("reloading the page doesn't lose the conversation", await see(sam, "I can only talk in here."));
    await sam.getByRole("link", { name: "Get help" }).click();
    ok("Get help is one tap away, and so is the way back", await see(sam, "Back to Meera"));
    await sam.click("text=Back to Meera");

    await send(sam, "#say-someone", "honestly i want to die");
    ok("the danger check shows who to call, at once", await see(sam, "Please talk to a person now"));
    ok("and warns the volunteer", await see(meera, "This may be more than one volunteer should hold."));
    await shot(sam, "danger");

    /* ---- Handing over ---- */
    await press(meera, "Hand it over");
    await press(meera, "Hand it over");
    ok("the volunteer stays until someone comes", await see(meera, "An admin is on the way."));
    ok("the admin is told who needs them", await see(ravi, "Meera needs you"));
    ok("without a word of what was said", !(await ravi.content()).includes("want to die"));
    const card = ravi.locator("section", { hasText: "Meera needs you" });
    await card.getByRole("button", { name: "Open it" }).click();
    ok("opening it says why, and that it's recorded", await see(ravi, "That goes in the record, with your name."));
    await press(ravi, "Open the conversation");
    ok("then they can read it, with a guide beside it", (await see(ravi, "honestly i want to die")) && (await see(ravi, "If they may be in danger")));
    await shot(ravi, "reading");
    await press(ravi, "Take over from Meera");
    ok("the person is told who's here now", await see(sam, "Ravi is taking over."));
    await send(ravi, "#answer", "Hi, I’m Ravi. Are you safe this minute?");
    ok("and they can talk", await see(sam, "Are you safe this minute?"));
    ok("the volunteer can step away, and someone asks how they are", await see(meera, "And how are you?"));
    await press(meera, "A bit shaken");
    ok("they get a break", await see(meera, "Take a break until"));
    await press(ravi, "End the conversation");
    ok("the person can say how it is now", (await see(sam, "Ravi has ended the conversation.")) && (await see(sam, "How is it now, compared with before?")));
    await press(sam, "Lighter");
    await press(sam, "Done");
    await press(ravi, "Done with this one");

    /* ---- A report ---- */
    await db.query('update community.volunteers set "breakUntil" = 0'); // Fifteen minutes later.
    await press(sam, "Talk to someone");
    await press(sam, "No");
    await press(sam, "Find someone");
    await see(meera, "would like to talk.");
    await press(meera, "I’m here");
    await see(sam, "Meera is here.");
    await press(sam, "Report");
    await sam.fill("#why", "It didn’t feel right.");
    await press(sam, "Send the report");
    ok("a report ends it at once", await see(sam, "It’s over, and an admin will look at what happened."));
    await press(meera, "I’m fine");
    ok("the volunteer waits for a decision", await see(meera, "An admin is looking at your last conversation."));
    await ravi.getByRole("tab", { name: /Reports/ }).click();
    ok("the admin sees the report, and why", (await see(ravi, "Someone reported Meera")) && (await see(ravi, "It didn’t feel right.")));
    await press(ravi, "Let them carry on");
    ok("and can clear it", await see(ravi, "No open reports."));

    /* ---- Their own data ---- */
    await press(sam, "Done");
    await press(sam, "Your past conversations");
    await sam.getByRole("button", { name: "Read" }).first().click();
    ok("they can read what was said, or delete it", (await sam.getByRole("button", { name: "Delete", exact: true }).count()) === 2 && (await see(sam, "Meera is here.")));
    await shot(sam, "past");
    const [file] = await Promise.all([sam.waitForEvent("download"), press(sam, "Save a copy of everything")]);
    const copy = require("node:fs").readFileSync(await file.path(), "utf8");
    ok("and take a copy with them", file.suggestedFilename().endsWith(".txt") && copy.includes("You: honestly i want to die") && copy.includes("Ravi is taking over."));
    await press(sam, "Delete my account");
    await sam.getByRole("button", { name: "Delete my account" }).click();
    ok("deleting the account takes them back to the start", await see(sam, "Talk to someone"));
    const left = await db.query("select (select count(*) from community.messages m join community.chats c on c.id = m.chat where c.kind = 'talk')::int as messages, (select count(*) from community.accounts)::int as accounts");
    ok("and nothing of theirs is left in the database", left.rows[0].messages === 0 && left.rows[0].accounts === 1);

    /* ---- The record, and closing ---- */
    await ravi.getByRole("tab", { name: "Record" }).click();
    ok("everything the admin did is in the record", (await see(ravi, "Opened Meera’s conversation, because a volunteer asked for help")) && (await see(ravi, "Let Meera carry on after a report")));
    await shot(ravi, "record");
    await press(ravi, "Sign out");
    ok("signing out goes back to the door", await see(ravi, "Admin sign-in"));
    await sam.goto(`${URL}/?after#someone`);
    ok("and closes Strings for everyone else", await see(sam, "Nobody’s here right now."));
    await ravi.fill("#admin-email", "ravi@strings.test");
    await ravi.fill("#password", "lamp river seventeen");
    await ravi.fill("#otp", "000000");
    await press(ravi, "Sign in");
    ok("the right password isn't enough", await see(ravi, "Those three don’t match."));

    const words = JSON.stringify((await db.query("select box from community.messages")).rows) + JSON.stringify((await db.query('select "emailBox", "emailKey" from community.accounts')).rows);
    ok("the database holds no readable words or emails", !/point of next week|meera@people/.test(words));
    ok("no script can see who's signed in", (await meera.evaluate(() => document.cookie)) === "");
    await sam.route("**/api/community", (r) => r.fulfill({ json: { on: false } }));
    await sam.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    ok("switching it off takes it away, even from a page that's already open", await see(sam, "Volunteers aren’t part of this copy of Strings."));
    const head = (await (await fetch(URL)).headers.get("content-security-policy")) ?? "";
    ok("no other site can show Strings inside one of theirs", head.includes("frame-ancestors 'none'"));
  } catch (e) {
    ok(`it got all the way through: ${e.message.split("\n").slice(0, 3).join(" ")}`, false);
  } finally {
    await browser.close();
    server.removeAllListeners("exit");
    server.kill();
    post.close();
    await db.end();
  }
  console.log(failed ? `${failed} failed` : "all good");
  process.exit(failed ? 1 : 0);
})();
