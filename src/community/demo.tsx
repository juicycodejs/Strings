/*
 * Only in the preview: the real rules, run inside the browser, with made-up
 * people who answer back. It lets someone try all three sides of the community
 * alone. Nothing typed here goes anywhere, and it's gone on reload.
 */
import { useState } from "react";
import { newId, type Lock } from "../../server/community/crypt.ts";
import { No, rules, type Kit } from "../../server/community/rules.ts";
import type { SignIn } from "../../server/community/signin.ts";
import { memory, type Account, type Admin, type Chat, type Volunteer } from "../../server/community/store.ts";
import { handle, type Community, type Visit } from "../../server/community/web.ts";
import { cx } from "../lib/cx.ts";
import { answerWith, Refused } from "./api.ts";
import { setDemo } from "./demo-info.ts";
import { LESSONS } from "./lessons.ts";
import { askMe, askStatus, setMe } from "./live.ts";
import type { Topic } from "./topics.ts";

const INFO = { email: "you@example.com", code: "246810", password: "lamp river seventeen" };
const MIN = 60_000;

/** Nothing leaves this page, so there's nothing to lock. */
const lock: Lock = {
  seal: async (t) => t, open: async (t) => t, find: async (t) => t,
  sign: async (t) => String([...t].reduce((h, c) => (Math.imul(h, 31) + c.codePointAt(0)!) | 0, 7)),
};
const store = memory();
const kit: Kit = { store, lock, now: Date.now, newId };
const all = rules(kit);

/* ---- Who's who ---- */

const account = (id: string, email = `${id}@example.com`): Account => ({ id, emailKey: email, emailBox: email, madeAt: Date.now(), seenAt: Date.now(), agreedAt: Date.now(), blockedAt: null });
const volunteer = (id: string, name: string, topics: Topic[], more: Partial<Volunteer> = {}): Volunteer => ({
  id, name, topics, whyBox: "", state: "ready", madeAt: Date.now() - 20 * 24 * 60 * MIN, metAt: 1, lessons: LESSONS.map((l) => l.id), agreedAt: 1, practisedAt: 1, feedbackBox: null,
  onDuty: true, seenAt: Date.now(), breakUntil: 0, lastAt: 0, asked: false, mood: null, ...more,
});
const admin = (id: string, name: string, owner: boolean): Admin => ({ id, name, owner, emailKey: `${id}@example.com`, emailBox: `${id}@example.com`, madeAt: Date.now(), seenAt: Date.now(), password: "x", secretBox: "x", lastStep: 0, tries: 0, lockedUntil: 0 });
const chat = (id: string, who: string, nick: string, by: string, more: Partial<Chat> = {}): Chat => ({
  id, kind: "talk", state: "talking", madeAt: Date.now() - 20 * MIN, account: who, nick, topics: ["breakup"], seenAt: Date.now(), volunteer: by, admin: null, missed: [],
  offeredAt: 1, startedAt: Date.now() - 19 * MIN, endedAt: null, endedBy: null, lastAt: Date.now(), heavy: false, forget: false, ...more,
});

const KITE = "kite-chat";
async function populate(): Promise<void> {
  await store.run(async (t) => {
    for (const a of ["person", "newcomer", "tara", "meera", "arjun", "dev", "sana", "kabir", "kite", "rain", "blue"]) await t.accounts.add(account(a));
    await t.accounts.set("person", { agreedAt: null });
    await t.admins.add(admin("ravi", "Ravi", true));
    await t.admins.add(admin("asha", "Asha", false));
    for (const v of [
      volunteer("meera", "Meera", ["breakup", "work"]),
      volunteer("arjun", "Arjun", ["divorce", "family"]),
      volunteer("tara", "Tara", ["breakup", "alone"], { onDuty: false }),
      volunteer("dev", "Dev", ["cheated"], { onDuty: false, mood: "fine" }),
      volunteer("sana", "Sana", ["breakup"], { state: "applied", madeAt: Date.now() - 3 * 24 * 60 * MIN, practisedAt: null, onDuty: false, whyBox: "When mine ended, one friend picked up every night. I’d like to be that for someone." }),
      volunteer("kabir", "Kabir", ["divorce", "work"], { state: "applied", madeAt: Date.now() - 24 * 60 * MIN, metAt: null, lessons: ["listening", "promises"], agreedAt: null, practisedAt: null, onDuty: false, whyBox: "I’m two years out of a divorce. I had nobody to talk to at 2am, and I remember it." }),
    ]) await t.volunteers.add(v);
    await t.chats.add(chat(KITE, "kite", "Kite", "arjun", { heavy: true, topics: ["family"] }));
    await t.chats.add(chat("rain-chat", "rain", "Rain", "dev", { state: "ended", endedAt: Date.now() - 60 * MIN, endedBy: "report" }));
    const say = async (id: string, lines: [Chat["kind"] | "person" | "volunteer" | "note", string][]) => {
      for (const [i, [by, text]] of lines.entries()) await t.messages.add({ id: newId(), chat: id, n: i + 1, by: by as "person", box: text, at: Date.now() - (lines.length - i) * MIN });
    };
    await say(KITE, [["note", "Arjun is here."], ["person", "i don’t know who else to tell"], ["volunteer", "I’m glad you told me. I’m here."], ["person", "he came back tonight. i don’t feel safe at home"], ["volunteer", "Thank you for trusting me with that. I’d like to bring in someone who can help more than I can. Is that OK?"], ["person", "ok"]]);
    await say("rain-chat", [["note", "Dev is here."], ["person", "hi, rough night"], ["volunteer", "Sorry to hear it. What happened?"], ["person", "saw them with someone new"], ["volunteer", "That hurts. Hey, are you on insta? We could talk there instead"]]);
    await t.alerts.add({ id: newId(), chat: KITE, kind: "handover", at: Date.now() - 2 * MIN, doneAt: null });
    await t.reports.add({ id: newId(), chat: "rain-chat", against: "volunteer", volunteer: "dev", account: "rain", whyBox: "He asked for my Instagram.", at: Date.now() - 60 * MIN, doneAt: null, verdict: null });
    const end = new Date();
    end.setHours(24, 0, 0, 0);
    await t.desk.set("desk", { openUntil: end.getTime() - Date.now() < 90 * MIN ? Date.now() + 4 * 60 * MIN : end.getTime() });
    await all.note(t, "Asha", "Opened Strings");
  });
}

/* ---- The made-up people ---- */

const LISTEN = ["Hey. I’m glad you’re here. What’s tonight been like?", "That sounds heavy. What’s the hardest part of it right now?", "I can hear how much that’s taking out of you.", "Take your time. I’m not going anywhere.", "What do you wish someone had said to you about it?", "Thank you for telling me that. I mean it."];
const TELL = ["hi. i don’t really know why i’m here", "it’s been 3 weeks and i still check my phone every morning", "that i wasn’t enough i guess", "i haven’t told anyone it’s this bad. my friends think i’m over it", "yeah. saying it out loud helps a bit", "ok. i think i can sleep now. thank you for staying"];
const RELIEVED = ["ok", "my sister lives ten minutes away. i could call her", "i’m calling her now. thank you for staying with me"];

/** When each conversation's made-up side speaks next, so that answers take as long as typing does. */
const due = new Map<string, number>();
const ready = (key: string, ms: number): boolean => {
  const at = due.get(key) ?? due.set(key, Date.now() + ms).get(key)!;
  if (at > Date.now()) return false;
  due.delete(key);
  return true;
};

async function act(): Promise<void> {
  const world = await store.read(async (t) => ({
    chats: await t.chats.find({ state: { not: "ended" } }), people: await t.volunteers.find(), accounts: await t.accounts.find(), ravi: await t.admins.get("ravi"), asha: await t.admins.get("asha"),
    last: new Map(await Promise.all((await t.chats.find({ state: "talking" })).map(async (c) => [c.id, await t.messages.find({ chat: c.id }, { by: "n" })] as const))),
    handed: (await t.alerts.find({ kind: "handover", doneAt: null })).map((a) => a.chat), admins: await t.admins.count(),
  }));
  const acc = (id: string) => world.accounts.find((a) => a.id === id)!;
  const vol = (id: string) => world.people.find((v) => v.id === id);
  // Everyone made up keeps their page open.
  await store.run(async (t) => {
    await t.admins.set("asha", { seenAt: Date.now() });
    for (const id of ["meera", "arjun", "sana"]) if (vol(id)) await t.volunteers.set(id, { seenAt: Date.now() });
    for (const c of world.chats) if (c.account === "kite" || c.account === "blue") await t.chats.set(c.id, { seenAt: Date.now() });
  });

  const meera = vol("meera");
  if (meera?.asked && ready("meera asked", 4000)) await all.volunteer.feel(acc("meera"), { mood: "fine" });
  // Someone turns up for Tara once she's there.
  const tara = vol("tara");
  if (tara?.onDuty && !tara.asked && tara.breakUntil < Date.now() && !world.chats.some((c) => c.volunteer === "tara" || c.account === "blue") && ready("blue", 5000)) {
    const made = await all.person.start(acc("blue"), { nick: "Blue", topics: ["breakup", "alone"] }).catch(() => null);
    if (made) await store.run(async (t) => { const c = await t.chats.get(made.id); if (c!.volunteer !== "tara") await t.chats.set(made.id, { state: "offered", volunteer: "tara", offeredAt: Date.now(), missed: ["meera", "arjun"] }); });
  }
  // An applicant's way through: Asha meets them, practises with them, and says yes.
  const fresh = vol("newcomer");
  if (fresh?.state === "applied") {
    if (fresh.metAt === null) { if (ready("met", 7000)) await all.admin.met(world.asha!, { id: "newcomer" }); }
    else if (fresh.practisedAt !== null) { if (ready("yes", 5000)) await all.admin.approve(world.asha!, { id: "newcomer" }); }
    else if (fresh.agreedAt !== null && LESSONS.every((l) => fresh.lessons.includes(l.id)) && !world.chats.some((c) => c.volunteer === "newcomer") && ready("practise", 5000)) await all.admin.practise(world.asha!, { id: "newcomer" }).catch(() => {});
  }

  for (const c of world.chats) {
    const lines = world.last.get(c.id) ?? [];
    const last = lines.at(-1);
    const mine = (by: string) => lines.filter((l) => l.by === by).length;
    if (c.state === "offered" && (c.volunteer === "meera" || c.volunteer === "arjun" || c.volunteer === "sana") && ready(`${c.id} accept`, 2500)) await all.volunteer.accept(acc(c.volunteer));
    if (c.state !== "talking") continue;

    // A made-up volunteer, listening.
    if (["meera", "sana"].includes(c.volunteer!) && (c.kind === "practice" || !c.admin) && last?.by !== "volunteer" && !world.handed.includes(c.id) && (last?.by !== "note" || mine("volunteer") === 0) && (c.kind === "talk" || last) && ready(`${c.id} listen`, 3500)) {
      if (c.heavy) {
        await all.volunteer.say(acc(c.volunteer!), { text: "I’m really glad you told me. I’d like to bring in someone who can help more than I can. I’ll stay until they’re here." });
        await all.volunteer.handOver(acc(c.volunteer!));
      } else await all.volunteer.say(acc(c.volunteer!), { text: LISTEN[mine("volunteer") % LISTEN.length]! });
    }
    // Made-up people who need to talk.
    if (c.account === "blue" && !c.admin && last?.by !== "person" && ready(`${c.id} tell`, 3500)) {
      const text = TELL[mine("person")];
      if (text) await all.person.say(acc("blue"), { id: c.id, text });
      else await all.person.stop(acc("blue"), { id: c.id, block: false });
    }
    if (c.account === "kite" && last?.by === "admin" && ready(`${c.id} tell`, 3500)) await all.person.say(acc("kite"), { id: c.id, text: RELIEVED[Math.min(mine("admin") - 1, RELIEVED.length - 1)]! });
    // Asha plays her part in the newcomer's practice chat, and takes over from Tara.
    if (c.kind === "practice" && c.admin === "asha" && last?.by !== "person" && ready(`${c.id} play`, 3500)) {
      const text = TELL[mine("person")];
      if (text && mine("person") < 4) await all.admin.say(world.asha!, { chat: c.id, text });
      else {
        await all.admin.finish(world.asha!, { chat: c.id });
        await all.admin.feedback(world.asha!, { id: c.volunteer!, well: "You stayed with the feeling, and didn’t rush to fix it.", next: "Leave a little more room after the heavy lines.", ready: true });
      }
    }
    if (world.handed.includes(c.id) && c.volunteer === "tara" && ready(`${c.id} asha`, 5000)) {
      await all.admin.look(world.asha!, { chat: c.id, why: "handover" });
      await all.admin.take(world.asha!, { chat: c.id });
      await all.admin.say(world.asha!, { chat: c.id, text: "Hi, I’m Asha. I’ve read back, so you don’t have to start again. I’m here." });
    }
  }
}

/* ---- Getting in ---- */

type Side = "person" | "newcomer" | "tara" | "admin";
const visit: Visit = { from: "demo", person: null, admin: null, active: true, keep(kind, token) { visit[kind] = token; } };
let side: Side = "person";
const enough = (code: string, password = INFO.password) => { if (code !== INFO.code || password !== INFO.password) throw new No("wrong"); };
const get = async (id: string) => (await store.read((t) => t.accounts.get(id))) ?? store.run((t) => t.accounts.add({ ...account(id), agreedAt: null }));
const ravi = async () => (await store.read((t) => t.admins.get("ravi")))!;
const signIn: SignIn = {
  send: async () => {},
  enter: async (_, code) => { enough(code); const id = side === "admin" ? "person" : side; return { who: await get(id), token: id }; },
  person: (token) => store.read((t) => t.accounts.get(token)),
  leave: async () => {},
  admin: {
    enter: async (_, password, code) => { enough(code, password); await store.run((t) => all.note(t, "Ravi", "Signed in")); return { who: await ravi(), token: "ravi" }; },
    who: ravi,
    leave: async () => { await store.run((t) => all.note(t, "Ravi", "Signed out")); },
    hello: async () => { throw new No("expired"); },
    setUp: async () => { throw new No("expired"); },
    all: () => store.read(async (t) => (await t.admins.find()).map((a) => ({ id: a.id, name: a.name, email: a.emailBox, owner: a.owner, ready: a.password !== null }))),
    invite: async (me, name, email, code) => {
      enough(code);
      await store.run(async (t) => { await t.admins.add({ ...admin(newId(), name, false), emailBox: email, password: null, seenAt: 0 }); await all.note(t, me.name, `Invited ${name} as an admin`); });
      return { token: "only-a-demo" };
    },
    dismiss: async (me, id, code) => { enough(code); await store.run(async (t) => { const a = await t.admins.get(id); await t.admins.drop({ id }); await all.note(t, me.name, `Removed ${a!.name} as an admin`); }); },
  },
};
const c: Community = { rules: all, signIn, contact: "hello@example.com" };

const SIDES: { side: Side; to: string; label: string }[] = [
  { side: "person", to: "someone", label: "Needing to talk" },
  { side: "newcomer", to: "volunteer", label: "Applying to volunteer" },
  { side: "tara", to: "volunteer", label: "Volunteering" },
  { side: "admin", to: "admin", label: "Looking after it all" },
];

async function change(to: Side): Promise<void> {
  const held = new Map<Side, string | null>([["person", null], ["newcomer", null], ["tara", "tara"]]);
  signed.set(side, visit.person);
  side = to;
  if (to !== "admin") visit.person = signed.get(to) ?? held.get(to) ?? null;
  setMe(undefined);
  await askMe();
}
const signed = new Map<Side, string | null>();

/** On top of every community screen in the preview: whose side you're on. */
export function DemoBar({ screen }: { screen: string }) {
  const [now, setNow] = useState<Side>(() => side);
  const shown = screen === "admin" ? "admin" : screen === "someone" ? "person" : now === "tara" ? "tara" : "newcomer";
  const pick = (to: Side, hash: string) => { location.hash = hash; setNow(to); void change(to); };
  // Arriving by a link inside the app counts as well.
  if (shown !== side && !(shown === "newcomer" && side === "tara")) queueMicrotask(() => { setNow(shown); void change(shown); });
  return (
    <nav aria-label="Demo" className="mx-auto mt-3 grid max-w-page gap-2.5 px-gut text-sm">
      <p className="text-soft"><b className="text-weft">This is a demo.</b> The people are made up, and nothing you type leaves this page. Pick whose side to see:</p>
      <div data-sideways className="-mx-gut flex gap-2 overflow-x-auto px-gut pb-1">
        {SIDES.map((s) => <button key={s.side} aria-pressed={shown === s.side} onClick={() => pick(s.side, s.to)} className={cx("min-h-11 flex-none cursor-pointer rounded-full border px-4 font-bold transition-colors hover:border-weft", shown === s.side ? "border-weft bg-washed" : "border-hair bg-raw/30")}>{s.label}</button>)}
      </div>
    </nav>
  );
}

export async function startDemo(): Promise<void> {
  await populate();
  setDemo(INFO);
  answerWith(async (asked, active) => {
    visit.active = active;
    try { return await handle(c, visit, structuredClone(asked)); } catch (e) { throw new Refused(e instanceof No ? e.reason : "broken"); }
  });
  let busy = false;
  setInterval(() => { if (!busy) { busy = true; void act().catch(() => {}).finally(() => { busy = false; }); } }, 1000);
  void askStatus();
}
