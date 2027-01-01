/*
 * Who may do what, and when. Everything the community promises people is kept
 * here, on the server, so that no screen can get round it.
 */
import { LESSONS } from "../../src/community/lessons.ts";
import type { Topic } from "../../src/community/topics.ts";
import { checkRisk } from "../../src/lib/safety.ts";
import { clean, neverAllowed } from "./clean.ts";
import type { Lock } from "./crypt.ts";
import type { Account, Admin, Alert, AlertKind, By, Chat, Desk, EndedBy, Mood, Report, Store, Tables, Volunteer } from "./store.ts";

const SECOND = 1000, MIN = 60 * SECOND, DAY = 24 * 60 * MIN;
export const TIMES = {
  /** A volunteer has this long to say they're there. */
  offer: 45 * SECOND,
  practice: 5 * MIN,
  /** Someone who closed the page while waiting. */
  left: 60 * SECOND,
  /** A volunteer who closed the page. Browsers slow hidden pages to once a minute. */
  away: 90 * SECOND,
  /** With no admin for this long, nobody new can start. */
  admin: 150 * SECOND,
  quiet: 25 * MIN,
  rest: 15 * MIN,
  look: 30 * MIN,
  keep: 30 * DAY,
  forgotten: 365 * DAY,
};
const MOST = { chats: 6, messages: 30, length: 2000 };

export type Reason = "signed_out" | "blocked" | "not_yours" | "held" | "closed" | "gone" | "busy" | "too_many" | "not_ready" | "away" | "stopped" | "invalid" | "wrong" | "expired";
/** Saying no, with the reason. The screens put it into words. */
export class No extends Error {
  constructor(readonly reason: Reason) { super(reason); }
}

export interface Kit { store: Store; lock: Lock; now: () => number; newId: () => string }
export interface Line { n: number; by: By; text: string; at: number }
export const WHY: Record<AlertKind | "report", string> = {
  handover: "a volunteer asked for help",
  danger: "the danger check noticed something",
  filter: "the filter stopped a message",
  dropped: "a volunteer lost their connection",
  report: "someone reported it",
};
export type Why = keyof typeof WHY;

export type Rules = ReturnType<typeof rules>;
export function rules({ store, lock, now, newId }: Kit) {
  const desk = async (t: Tables): Promise<Desk> => (await t.desk.get("desk"))!;
  const must = async <T>(row: Promise<T | null>, why: Reason = "gone"): Promise<T> => (await row) ?? Promise.reject(new No(why));

  /* ---- Is anyone here? ---- */

  /** Never open without an admin actually there. */
  async function isOpen(t: Tables, d: Desk): Promise<boolean> {
    return d.openUntil > now() && (await t.admins.count({ seenAt: { above: now() - TIMES.admin } })) > 0;
  }
  const held = async (t: Tables, who: { volunteer: string } | { account: string }) =>
    (await t.reports.count({ ...who, against: "volunteer" in who ? "volunteer" : "person", doneAt: null })) > 0;
  /** What a volunteer is in the middle of. Once an admin has taken over, it's no longer theirs. */
  async function holding(t: Tables, volunteer: string): Promise<Chat | null> {
    const mine = await t.chats.find({ volunteer, state: { in: ["offered", "talking"] } });
    return mine.find((c) => c.kind === "practice" || !c.admin) ?? null;
  }
  async function freeVolunteers(t: Tables): Promise<Volunteer[]> {
    const here = await t.volunteers.find({ state: "ready", onDuty: true, asked: false, seenAt: { above: now() - TIMES.away }, breakUntil: { below: now() + 1 } });
    const free: Volunteer[] = [];
    for (const v of here) if (!(await holding(t, v.id)) && !(await held(t, { volunteer: v.id }))) free.push(v);
    return free;
  }

  /* ---- Keeping things moving. Runs when someone looks, so nothing has to run by itself. ---- */

  async function match(t: Tables): Promise<void> {
    const waiting = await t.chats.find({ state: "waiting" }, { by: "madeAt" });
    if (!waiting.length || !(await isOpen(t, await desk(t)))) return;
    let free = await freeVolunteers(t);
    for (const c of waiting) {
      const blocked = (await t.blocks.find({ account: c.account! })).map((b) => b.volunteer);
      const shared = (v: Volunteer) => v.topics.filter((x) => c.topics.includes(x)).length;
      const [best] = free
        .filter((v) => v.id !== c.account && !blocked.includes(v.id) && !c.missed.includes(v.id))
        .sort((a, b) => shared(b) - shared(a) || a.lastAt - b.lastAt);
      if (!best) continue;
      free = free.filter((v) => v !== best);
      await t.chats.set(c.id, { state: "offered", volunteer: best.id, offeredAt: now() });
    }
  }

  async function end(t: Tables, c: Chat, endedBy: EndedBy): Promise<void> {
    await t.chats.set(c.id, { state: "ended", endedAt: now(), endedBy });
    for (const a of await t.alerts.find({ chat: c.id, kind: "dropped", doneAt: null })) await t.alerts.set(a.id, { doneAt: now() });
    if (c.kind === "talk" && c.startedAt && c.volunteer && !c.admin) await release(t, c);
  }
  /** One conversation at a time, a break after a hard one, and someone asks how they are. */
  const release = (t: Tables, c: Chat) => t.volunteers.set(c.volunteer!, { asked: true, mood: null, lastAt: now(), ...(c.heavy && { breakUntil: now() + TIMES.rest }) });

  async function tidy(t: Tables): Promise<void> {
    const open = await isOpen(t, await desk(t));
    for (const c of await t.chats.find({ state: { not: "ended" } })) {
      if (c.state === "offered" && c.offeredAt! < now() - (c.kind === "practice" ? TIMES.practice : TIMES.offer)) {
        if (c.kind === "practice") await end(t, c, "missed");
        else await pass(t, c, { onDuty: false });
      } else if (c.state === "waiting" && c.seenAt < now() - TIMES.left) await end(t, c, "left");
      else if (c.state === "waiting" && !open) await end(t, c, "closed");
      else if (c.state === "talking" && c.lastAt < now() - TIMES.quiet) await end(t, c, "quiet");
      else if (c.state === "talking" && c.kind === "talk") {
        const other = c.admin ? await t.admins.get(c.admin) : await t.volunteers.get(c.volunteer!);
        const gone = !other || other.seenAt < now() - (c.admin ? TIMES.admin : TIMES.away);
        if (gone && (await alert(t, c, "dropped"))) await put(t, c, "note", `${other?.name ?? "Your volunteer"} seems to have lost their connection. ${c.admin ? "If you need someone right now, tap Get help." : "An admin has been told."}`);
      }
    }
    await match(t);
    await t.desk.set("desk", { tidiedAt: now() });
  }
  /** Back in the queue, where they were. */
  async function pass(t: Tables, c: Chat, volunteer: Partial<Volunteer>): Promise<void> {
    await t.chats.set(c.id, { state: "waiting", volunteer: null, offeredAt: null, missed: [...c.missed, c.volunteer!] });
    await t.volunteers.set(c.volunteer!, volunteer);
  }

  /** Most looks change nothing. When something's due, that happens first. */
  async function look<T>(beat: (t: Tables) => Promise<null | (() => Promise<void>)>, view: (t: Tables) => Promise<T>): Promise<T> {
    const due = async (t: Tables) => (await desk(t)).tidiedAt < now() - 3 * SECOND;
    if (await store.read(async (t) => (await beat(t)) !== null || (await due(t)))) {
      await store.run(async (t) => {
        await (await beat(t))?.();
        if (await due(t)) await tidy(t);
      });
    }
    return store.read(view);
  }
  const stale = (seenAt: number, ms = 15 * SECOND) => seenAt < now() - ms;

  /* ---- Messages ---- */

  async function put(t: Tables, c: Chat, by: By, text: string): Promise<void> {
    const id = newId();
    const n = ((await t.messages.find({ chat: c.id }, { by: "n", last: true, limit: 1 }))[0]?.n ?? 0) + 1;
    await t.messages.add({ id, chat: c.id, n, by, box: await lock.seal(text, `message:${id}`), at: now() });
    if (by !== "note") await t.chats.set(c.id, { lastAt: now() });
  }
  const lines = async (t: Tables, chat: string, after = 0): Promise<Line[]> =>
    Promise.all((await t.messages.find({ chat, n: { above: after } }, { by: "n" })).map(async (m) => ({ n: m.n, by: m.by, text: await lock.open(m.box, `message:${m.id}`), at: m.at })));

  /** True if this is news. One of each kind at a time is enough. */
  async function alert(t: Tables, c: Chat, kind: AlertKind): Promise<boolean> {
    if (await t.alerts.count({ chat: c.id, kind, doneAt: null })) return false;
    await t.alerts.add({ id: newId(), chat: c.id, kind, at: now(), doneAt: null });
    return true;
  }
  const settle = async (t: Tables, chat: string) => {
    for (const a of await t.alerts.find({ chat, doneAt: null })) await t.alerts.set(a.id, { doneAt: now() });
  };

  /** Checks a message before anyone sees it. Returns what will be shown. */
  async function check(t: Tables, c: Chat, by: "person" | "volunteer", text: string): Promise<string> {
    if (c.state !== "talking") throw new No("gone");
    if (neverAllowed(text)) return "";
    if (by === "person" && c.kind === "talk" && checkRisk(text) !== "none") {
      await t.chats.set(c.id, { heavy: true });
      await alert(t, c, "danger");
    }
    return clean(text);
  }
  async function say(chat: (t: Tables) => Promise<Chat>, by: "person" | "volunteer", text: string, who: string): Promise<void> {
    if ((await store.hit(`say:${who}`, now(), MIN)) > MOST.messages) throw new No("too_many");
    const sent = await store.run(async (t) => {
      const c = await chat(t);
      const shown = await check(t, c, by, text.trim().slice(0, MOST.length));
      if (shown) await put(t, c, by, shown);
      return Boolean(shown);
    });
    if (sent) return;
    // A volunteer who tries is a worry straight away. Someone upset gets a second chance.
    if (by === "volunteer" || (await store.hit(`stopped:${who}`, now(), DAY)) > 1) {
      await store.run(async (t) => { const c = await chat(t); if (c.kind === "talk") await alert(t, c, "filter"); });
    }
    throw new No("stopped");
  }

  /* ---- Deleting ---- */

  async function erase(t: Tables, c: Chat): Promise<void> {
    for (const r of await t.reports.find({ chat: c.id })) await t.reports.set(r.id, { chat: null, whyBox: null });
    await t.alerts.drop({ chat: c.id });
    await t.looks.drop({ chat: c.id });
    await t.messages.drop({ chat: c.id });
    await t.chats.drop({ id: c.id });
  }
  const reported = async (t: Tables, chat: string) => (await t.reports.count({ chat, doneAt: null })) > 0;
  /** Gone now, or as soon as the report about it has been dealt with. */
  async function forget(t: Tables, c: Chat): Promise<"now" | "later"> {
    if (c.state !== "ended") await end(t, c, "person");
    if (await reported(t, c.id)) { await t.chats.set(c.id, { forget: true }); return "later"; }
    await erase(t, c);
    return "now";
  }

  /** The last of someone who left, once nothing about them is still being looked at. */
  async function vanish(t: Tables, id: string): Promise<void> {
    const a = await t.accounts.get(id);
    if (!a || a.emailBox || (await t.reports.count({ volunteer: id, doneAt: null })) || (await t.reports.count({ account: id, doneAt: null }))) return;
    await t.volunteers.drop({ id });
    if (a.blockedAt === null) await t.accounts.drop({ id });
  }

  async function report(t: Tables, c: Chat, against: Report["against"], why: string): Promise<void> {
    if (c.kind !== "talk" || !c.volunteer || !c.startedAt) throw new No("gone");
    if (await t.reports.count({ chat: c.id, against })) return; // Already told.
    const id = newId();
    const whyBox = why.trim() ? await lock.seal(why.trim().slice(0, MOST.length), `report:${id}`) : null;
    await t.reports.add({ id, chat: c.id, against, volunteer: c.volunteer, account: c.account!, whyBox, at: now(), doneAt: null, verdict: null });
    if (c.state !== "ended") await end(t, c, "report");
  }

  /* ---- The record of what admins did ---- */

  async function note(t: Tables, who: string, what: string): Promise<void> {
    const last = (await t.record.find({}, { by: "n", last: true, limit: 1 }))[0];
    const n = (last?.n ?? 0) + 1;
    const at = now();
    await t.record.add({ id: newId(), n, at, who, what, hash: await lock.sign([last?.hash ?? "", n, at, who, what].join("|")) });
  }

  /* ================= Someone who needs to talk ================= */

  const person = {
    async me(a: Account) {
      return store.read(async (t) => {
        const v = await t.volunteers.get(a.id);
        return {
          agreed: a.agreedAt !== null,
          held: await held(t, { account: a.id }),
          chat: (await t.chats.find({ account: a.id, state: { not: "ended" } }))[0]?.id ?? null,
          past: await t.chats.count({ account: a.id, state: "ended", startedAt: { not: null }, forget: false }),
          volunteer: v?.state ?? null,
        };
      });
    },
    agree: (a: Account) => store.run((t) => t.accounts.set(a.id, { agreedAt: now() })),

    async start(a: Account, { nick, topics }: { nick: string; topics: Topic[] }): Promise<{ id: string }> {
      if (a.agreedAt === null) throw new No("not_ready");
      /** The one they're already in, if there is one. */
      const ready = async (t: Tables) => {
        const [going] = await t.chats.find({ account: a.id, state: { not: "ended" } });
        if (going) return { id: going.id };
        if (await held(t, { account: a.id })) throw new No("held");
        if (!(await isOpen(t, await desk(t)))) throw new No("closed");
        return null;
      };
      const going = await store.read(ready);
      if (going) return going;
      if ((await store.hit(`start:${a.id}`, now(), DAY)) > MOST.chats) throw new No("too_many");
      return store.run(async (t) => {
        const since = await ready(t);
        if (since) return since;
        const id = newId();
        await t.chats.add({
          id, kind: "talk", state: "waiting", madeAt: now(), account: a.id, nick: clean(nick.trim()).slice(0, 20) || "Someone", topics, seenAt: now(),
          volunteer: null, admin: null, missed: [], offeredAt: null, startedAt: null, endedAt: null, endedBy: null, lastAt: now(), heavy: false, forget: false,
        });
        await match(t);
        return { id };
      });
    },

    async chat(a: Account, { id, after }: { id: string; after: number }) {
      const mine = async (t: Tables) => must(t.chats.find({ id, account: a.id }).then(([c]) => c ?? null));
      return look(
        async (t) => { const c = await mine(t); return c.state !== "ended" && stale(c.seenAt) ? () => t.chats.set(id, { seenAt: now() }) : null; },
        async (t) => {
          const c = await mine(t);
          const v = c.volunteer && c.startedAt ? await t.volunteers.get(c.volunteer) : null;
          const admin = c.admin ? await t.admins.get(c.admin) : null;
          return {
            id, state: c.state === "offered" ? "waiting" as const : c.state,
            /** Their first name, and what they've been through. That's all anyone gets. */
            with: admin ? { name: admin.name, topics: [] as Topic[], admin: true } : v && { name: v.name, topics: v.topics, admin: false },
            lines: await lines(t, id, after),
            ahead: c.state === "waiting" ? await t.chats.count({ state: "waiting", madeAt: { below: c.madeAt } }) : 0,
            endedBy: c.endedBy,
            reported: (await t.reports.count({ chat: id, against: "volunteer" })) > 0,
          };
        },
      );
    },
    say: (a: Account, { id, text }: { id: string; text: string }) => say(async (t) => must(t.chats.find({ id, account: a.id }).then(([c]) => c ?? null)), "person", text, a.id),

    /** They never have to say why. */
    stop: (a: Account, { id, block }: { id: string; block: boolean }) => store.run(async (t) => {
      const [c] = await t.chats.find({ id, account: a.id });
      if (!c) throw new No("gone");
      if (block && c.volunteer && !(await t.blocks.count({ account: a.id, volunteer: c.volunteer }))) await t.blocks.add({ id: newId(), account: a.id, volunteer: c.volunteer, at: now() });
      if (c.state !== "ended") await end(t, c, "person");
    }),
    report: (a: Account, { id, why }: { id: string; why: string }) => store.run(async (t) => {
      const [c] = await t.chats.find({ id, account: a.id });
      if (!c) throw new No("gone");
      await report(t, c, "volunteer", why);
    }),

    past: (a: Account) => store.read(async (t) => {
      const all = await t.chats.find({ account: a.id, state: "ended", startedAt: { not: null }, forget: false }, { by: "madeAt", last: true });
      return Promise.all(all.map(async (c) => ({ id: c.id, at: c.startedAt!, name: (await t.volunteers.get(c.volunteer!))?.name ?? "A volunteer", until: c.endedAt! + TIMES.keep })));
    }),
    forget: (a: Account, { id }: { id: string }) => store.run(async (t) => {
      const [c] = await t.chats.find({ id, account: a.id });
      if (!c) throw new No("gone");
      return { gone: await forget(t, c) };
    }),
    /** Deletes everything about them. If they were blocked or removed, only a fingerprint of that email stays. */
    leave: (a: Account) => store.run(async (t) => {
      let later = false;
      const removed = (await t.volunteers.get(a.id))?.state === "removed";
      for (const c of await t.chats.find({ account: a.id })) if ((await forget(t, c)) === "later") later = true;
      await t.blocks.drop({ account: a.id });
      await t.sessions.drop({ kind: "person", owner: a.id });
      await quit(t, a.id);
      // With a report still open, an empty shell stays until it's decided.
      await t.accounts.set(a.id, { emailBox: "", agreedAt: null, ...(removed && a.blockedAt === null && { blockedAt: now() }) });
      if (!later) await vanish(t, a.id);
    }),
  };

  /* ================= Volunteers ================= */

  async function quit(t: Tables, id: string): Promise<void> {
    const c = await holding(t, id);
    if (c) await end(t, c, "volunteer");
    if (await t.reports.count({ volunteer: id, doneAt: null })) await t.volunteers.set(id, { onDuty: false, state: "removed", whyBox: "", feedbackBox: null });
    else await t.volunteers.drop({ id });
  }
  const isMe = (t: Tables, a: Account) => must(t.volunteers.get(a.id), "not_yours");
  const trained = (v: Volunteer) => LESSONS.every((l) => v.lessons.includes(l.id)) && v.agreedAt !== null;
  const theirs = (id: string) => async (t: Tables) => {
    const c = await holding(t, id);
    if (c?.state !== "talking") throw new No("gone");
    return c;
  };

  const volunteer = {
    apply: (a: Account, { name, why, topics }: { name: string; why: string; topics: Topic[] }) => store.run(async (t) => {
      const before = await t.volunteers.get(a.id);
      if (before) throw new No(before.state === "removed" || before.state === "turned_down" ? "not_yours" : "not_ready");
      await t.volunteers.add({
        id: a.id, name: name.trim(), whyBox: await lock.seal(why.trim(), `why:${a.id}`), topics, state: "applied", madeAt: now(), metAt: null, lessons: [], agreedAt: null, practisedAt: null, feedbackBox: null,
        onDuty: false, seenAt: now(), breakUntil: 0, lastAt: 0, asked: false, mood: null,
      });
    }),
    async view(a: Account, { chat, after }: { chat: string | null; after: number }) {
      return look(
        async (t) => { const v = await isMe(t, a); return stale(v.seenAt) ? () => t.volunteers.set(a.id, { seenAt: now() }) : null; },
        async (t) => {
          const v = await isMe(t, a);
          const c = await holding(t, a.id);
          const partner = c?.kind === "practice" ? (await t.admins.get(c.admin!))!.name : null;
          const feedback = v.feedbackBox ? (JSON.parse(await lock.open(v.feedbackBox, `feedback:${a.id}`)) as { well: string; next: string }) : null;
          return {
            state: v.state, name: v.name, topics: v.topics, met: v.metAt !== null, lessons: v.lessons, agreed: v.agreedAt !== null, practised: v.practisedAt !== null, feedback,
            open: await isOpen(t, await desk(t)), until: (await desk(t)).openUntil, next: (await desk(t)).nextOpen,
            onDuty: v.onDuty, breakUntil: v.breakUntil > now() ? v.breakUntil : null, asked: v.asked, held: await held(t, { volunteer: a.id }),
            chat: c && {
              id: c.id, practice: partner, state: c.state as "offered" | "talking", nick: c.nick, topics: c.topics, answerBy: c.offeredAt! + (partner ? TIMES.practice : TIMES.offer),
              lines: c.state === "talking" ? await lines(t, c.id, c.id === chat ? after : 0) : [], heavy: c.heavy, here: !stale(c.seenAt, TIMES.left) || partner !== null,
              handed: (await t.alerts.count({ chat: c.id, kind: "handover", doneAt: null })) > 0,
            },
          };
        },
      );
    },
    lesson: (a: Account, { id }: { id: string }) => store.run(async (t) => {
      const v = await isMe(t, a);
      if (LESSONS.some((l) => l.id === id) && !v.lessons.includes(id)) await t.volunteers.set(a.id, { lessons: [...v.lessons, id] });
    }),
    agree: (a: Account) => store.run(async (t) => { await isMe(t, a); await t.volunteers.set(a.id, { agreedAt: now() }); }),

    duty: (a: Account, { on }: { on: boolean }) => store.run(async (t) => {
      const v = await isMe(t, a);
      if (on && v.state !== "ready") throw new No("not_ready");
      if (on && (await held(t, { volunteer: a.id }))) throw new No("held");
      await t.volunteers.set(a.id, { onDuty: on, seenAt: now() });
      if (on) await match(t);
    }),
    accept: (a: Account) => store.run(async (t) => {
      const c = await holding(t, a.id);
      if (c?.state !== "offered") throw new No("gone");
      await t.chats.set(c.id, { state: "talking", startedAt: now(), lastAt: now() });
      if (c.kind === "talk") await put(t, c, "note", `${(await isMe(t, a)).name} is here.`);
    }),
    /** "I need a minute." Nobody has to say why, and the person is offered to someone else at once. */
    pass: (a: Account) => store.run(async (t) => {
      const c = await holding(t, a.id);
      if (c?.state !== "offered") return;
      if (c.kind === "practice") return end(t, c, "volunteer");
      await pass(t, c, { breakUntil: now() + 5 * MIN });
      await match(t);
    }),
    say: (a: Account, { text }: { text: string }) => say(theirs(a.id), "volunteer", text, a.id),
    /** They stay until an admin arrives, so nobody is left on their own. */
    handOver: (a: Account) => store.run(async (t) => {
      const c = await theirs(a.id)(t);
      if (c.kind === "practice") return put(t, c, "note", "You handed over. In a real conversation, an admin would step in now.");
      await t.chats.set(c.id, { heavy: true });
      await alert(t, c, "handover");
    }),
    end: (a: Account) => store.run(async (t) => end(t, await theirs(a.id)(t), "volunteer")),
    /** During a conversation, or for a day after it. */
    report: (a: Account, { why }: { why: string }) => store.run(async (t) => {
      const c = (await holding(t, a.id)) ?? (await t.chats.find({ volunteer: a.id, kind: "talk", state: "ended", endedAt: { above: now() - DAY } }, { by: "endedAt", last: true, limit: 1 }))[0];
      if (!c) throw new No("gone");
      await report(t, c, "person", why);
    }),
    feel: (a: Account, { mood }: { mood: Mood }) => store.run(async (t) => {
      const v = await isMe(t, a);
      const rest = mood === "fine" ? {} : { breakUntil: Math.max(v.breakUntil, now() + TIMES.rest) };
      await t.volunteers.set(a.id, { asked: false, mood, ...rest, ...(mood === "not_ok" && { onDuty: false }) });
      await match(t);
    }),
    quit: (a: Account) => store.run((t) => quit(t, a.id)),
  };

  /* ================= Admins ================= */

  /** Reading needs a reason that's true, and runs out. */
  const mayRead = async (t: Tables, me: Admin, c: Chat) =>
    (c.admin === me.id && (c.kind === "practice" || c.state === "talking")) || (c.kind === "talk" && (await t.looks.count({ chat: c.id, admin: me.id, until: { above: now() } })) > 0) || Promise.reject(new No("not_yours"));
  const nameOf = async (t: Tables, volunteer: string) => (await t.volunteers.get(volunteer))?.name ?? "A volunteer who left";
  async function change(me: Admin, id: string, what: (name: string) => string, to: (t: Tables, v: Volunteer) => Promise<Partial<Volunteer>> | Partial<Volunteer>): Promise<void> {
    await store.run(async (t) => {
      const v = await must(t.volunteers.get(id));
      await t.volunteers.set(id, await to(t, v));
      await note(t, me.name, what(v.name));
    });
  }

  const admin = {
    /** Everything the dashboard shows. Never a word of what anyone said. */
    async now(me: Admin) {
      return look(
        async (t) => (stale((await t.admins.get(me.id))!.seenAt) ? () => t.admins.set(me.id, { seenAt: now() }) : null),
        async (t) => {
          const d = await desk(t);
          const live = await t.chats.find({ state: { not: "ended" } }, { by: "madeAt" });
          const waiting = live.filter((c) => c.kind === "talk" && (c.state === "waiting" || c.state === "offered"));
          const alerts = await t.alerts.find({ doneAt: null }, { by: "at" });
          const volunteers = await t.volunteers.find({}, { by: "madeAt" });
          const email = async (id: string) => lock.open((await t.accounts.get(id))!.emailBox, `email:${id}`).catch(() => "");
          const people = await Promise.all(volunteers.filter((v) => ["applied", "ready", "paused"].includes(v.state)).map(async (v) => ({
            id: v.id, name: v.name, state: v.state, email: await email(v.id), topics: v.topics, madeAt: v.madeAt, here: !stale(v.seenAt, TIMES.away),
            why: v.whyBox ? await lock.open(v.whyBox, `why:${v.id}`) : "", met: v.metAt !== null, lessons: v.lessons.length, of: LESSONS.length, agreed: v.agreedAt !== null, practised: v.practisedAt !== null,
            onDuty: v.onDuty && !stale(v.seenAt, TIMES.away), talking: (await holding(t, v.id))?.state === "talking", breakUntil: v.breakUntil > now() ? v.breakUntil : null, mood: v.mood, held: await held(t, { volunteer: v.id }),
          })));
          const needs = await Promise.all(alerts.map(async (a: Alert) => {
            const c = (await t.chats.get(a.chat))!;
            return { id: a.id, chat: a.chat, kind: a.kind, at: a.at, volunteer: await nameOf(t, c.volunteer!), ended: c.state === "ended", open: (await t.looks.count({ chat: c.id, admin: me.id, until: { above: now() } })) > 0 };
          }));
          const reports = await Promise.all((await t.reports.find({ doneAt: null }, { by: "at" })).map(async (r) => ({
            id: r.id, chat: r.chat, at: r.at, against: r.against, name: r.against === "volunteer" ? await nameOf(t, r.volunteer) : ((await t.chats.get(r.chat ?? ""))?.nick ?? "Someone"),
            volunteer: await nameOf(t, r.volunteer), why: r.whyBox ? await lock.open(r.whyBox, `report:${r.id}`) : "", before: await t.reports.count({ [r.against === "volunteer" ? "volunteer" : "account"]: r.against === "volunteer" ? r.volunteer : r.account, against: r.against, doneAt: { not: null } }),
          })));
          return {
            name: me.name, owner: me.owner, open: await isOpen(t, d), until: d.openUntil, next: d.nextOpen, at: now(),
            talking: live.filter((c) => c.kind === "talk" && c.state === "talking").length, waiting: waiting.length, longest: waiting[0]?.madeAt ?? null,
            on: people.filter((v) => v.onDuty).length,
            needs, reports, people,
            /** Conversations this admin is part of. */
            mine: live.filter((c) => c.admin === me.id).map((c) => ({ id: c.id, practice: c.kind === "practice", volunteer: c.volunteer!, state: c.state })),
          };
        },
      );
    },
    open: (me: Admin, { until }: { until: number }) => store.run(async (t) => {
      if (until <= now() || until > now() + DAY) throw new No("invalid");
      await t.desk.set("desk", { openUntil: until, nextOpen: null });
      await t.admins.set(me.id, { seenAt: now() });
      await note(t, me.name, "Opened Strings");
      await tidy(t);
    }),
    /** Nobody new can start. Conversations already going can finish. */
    close: (me: Admin, { next }: { next: number | null }) => store.run(async (t) => {
      const was = (await desk(t)).openUntil > now();
      await t.desk.set("desk", { openUntil: 0, nextOpen: next !== null && next > now() ? next : null });
      await note(t, me.name, was ? "Closed Strings" : "Changed when Strings opens next");
      await tidy(t);
    }),

    /** The reason has to be true: there has to be an alert or a report of that kind. Every time is recorded. */
    look: (me: Admin, { chat, why }: { chat: string; why: Why }) => store.run(async (t) => {
      const c = await must(t.chats.get(chat));
      const real = why === "report" ? await reported(t, chat) : (await t.alerts.count({ chat, kind: why, doneAt: null })) > 0;
      if (!real || c.kind !== "talk") throw new No("not_yours");
      await t.looks.add({ id: newId(), chat, admin: me.id, until: now() + TIMES.look });
      await note(t, me.name, `Opened ${await nameOf(t, c.volunteer!)}’s conversation, because ${WHY[why]}`);
    }),
    async chat(me: Admin, { id, after }: { id: string; after: number }) {
      return store.read(async (t) => {
        const c = await must(t.chats.get(id));
        await mayRead(t, me, c);
        return {
          id, state: c.state, practice: c.kind === "practice", nick: c.nick, topics: c.topics, volunteer: await nameOf(t, c.volunteer!), volunteerId: c.volunteer!, mine: c.admin === me.id, taken: c.admin !== null && c.admin !== me.id,
          here: !stale(c.seenAt, TIMES.left) || c.kind === "practice", endedBy: c.endedBy, lines: await lines(t, id, after),
        };
      });
    },
    /** The volunteer can step away, and the person is told who's here now. */
    take: (me: Admin, { chat }: { chat: string }) => store.run(async (t) => {
      const c = await must(t.chats.get(chat));
      await mayRead(t, me, c);
      if (c.state !== "talking" || c.kind !== "talk" || c.admin) throw new No("gone");
      const taken = { ...c, heavy: true };
      await t.chats.set(chat, { admin: me.id, heavy: true, lastAt: now() });
      await release(t, taken);
      await settle(t, chat);
      await put(t, taken, "note", `${me.name} is taking over. They look after Strings tonight.`);
      await note(t, me.name, `Took over ${await nameOf(t, c.volunteer!)}’s conversation`);
    }),
    say: (me: Admin, { chat, text }: { chat: string; text: string }) => store.run(async (t) => {
      const c = await must(t.chats.get(chat));
      if (c.admin !== me.id) throw new No("not_yours");
      if (c.state !== "talking") throw new No("gone");
      await put(t, c, c.kind === "practice" ? "person" : "admin", text.trim().slice(0, MOST.length));
    }),
    finish: (me: Admin, { chat }: { chat: string }) => store.run(async (t) => {
      const c = await must(t.chats.get(chat));
      if (c.admin !== me.id) throw new No("not_yours");
      if (c.state !== "ended") await end(t, c, "admin");
    }),
    /** They've read it, and the volunteer can carry on. */
    settle: (me: Admin, { chat }: { chat: string }) => store.run(async (t) => {
      const c = await must(t.chats.get(chat));
      await mayRead(t, me, c);
      await settle(t, chat);
      await note(t, me.name, `Left ${await nameOf(t, c.volunteer!)}’s conversation as it was`);
    }),
    judge: (me: Admin, { report: id, verdict }: { report: string; verdict: "carry_on" | "stop" }) => store.run(async (t) => {
      const r = await must(t.reports.get(id));
      if (r.doneAt) throw new No("gone");
      await t.reports.set(id, { doneAt: now(), verdict });
      const who = await nameOf(t, r.volunteer);
      if (r.against === "volunteer") {
        if (verdict === "stop" && (await t.volunteers.get(r.volunteer))) await t.volunteers.set(r.volunteer, { state: "removed", onDuty: false });
        await note(t, me.name, verdict === "stop" ? `Removed ${who} after a report` : `Let ${who} carry on after a report`);
      } else {
        if (verdict === "stop") {
          await t.accounts.set(r.account, { blockedAt: now() });
          await t.sessions.drop({ kind: "person", owner: r.account });
          for (const c of await t.chats.find({ account: r.account, state: { not: "ended" } })) await end(t, c, "admin");
        }
        await note(t, me.name, verdict === "stop" ? `Blocked someone ${who} reported` : `Let someone carry on after ${who} reported them`);
      }
      const c = r.chat ? await t.chats.get(r.chat) : null;
      if (c?.forget && !(await reported(t, c.id))) await erase(t, c);
      for (const id of [r.account, r.volunteer]) {
        // Someone who left and was then found to have done wrong can't just come back.
        if (verdict === "stop" && id === (r.against === "volunteer" ? r.volunteer : r.account) && (await t.accounts.get(id))?.emailBox === "") await t.accounts.set(id, { blockedAt: now() });
        await vanish(t, id);
      }
    }),

    met: (me: Admin, { id }: { id: string }) => change(me, id, (n) => `Met ${n} on a call, and saw their ID`, () => ({ metAt: now() })),
    /** Their practice chat, with the admin playing someone who needs to talk. */
    practise: (me: Admin, { id }: { id: string }) => store.run(async (t) => {
      const v = await must(t.volunteers.get(id));
      if (!trained(v) || (await holding(t, id))) throw new No("not_ready");
      if (stale(v.seenAt, TIMES.away)) throw new No("away");
      for (const c of await t.chats.find({ kind: "practice", admin: me.id, state: { not: "ended" } })) await end(t, c, "admin");
      const chat = newId();
      await t.chats.add({
        id: chat, kind: "practice", state: "offered", madeAt: now(), account: null, nick: "Practice", topics: [], seenAt: now(),
        volunteer: id, admin: me.id, missed: [], offeredAt: now(), startedAt: null, endedAt: null, endedBy: null, lastAt: now(), heavy: false, forget: false,
      });
      return { chat };
    }),
    feedback: (me: Admin, { id, well, next, ready }: { id: string; well: string; next: string; ready: boolean }) =>
      change(me, id, (n) => `Practised with ${n}: ${ready ? "ready" : "to practise again"}`, async (t, v) => {
        if (!(await t.chats.count({ kind: "practice", volunteer: id, startedAt: { not: null } }))) throw new No("not_ready");
        return { feedbackBox: await lock.seal(JSON.stringify({ well, next }), `feedback:${id}`), practisedAt: ready ? now() : v.practisedAt };
      }),
    approve: (me: Admin, { id }: { id: string }) => change(me, id, (n) => `Approved ${n}`, (_, v) => {
      if (v.state !== "applied" || v.metAt === null || !trained(v) || v.practisedAt === null) throw new No("not_ready");
      return { state: "ready" };
    }),
    turnDown: (me: Admin, { id }: { id: string }) => change(me, id, (n) => `Turned down ${n}`, (_, v) => {
      if (v.state !== "applied") throw new No("not_ready");
      return { state: "turned_down", whyBox: "", feedbackBox: null };
    }),
    pause: (me: Admin, { id }: { id: string }) => change(me, id, (n) => `Paused ${n}`, (_, v) => {
      if (v.state !== "ready") throw new No("not_ready");
      return { state: "paused", onDuty: false };
    }),
    bringBack: (me: Admin, { id }: { id: string }) => change(me, id, (n) => `Brought back ${n}`, (_, v) => {
      if (v.state !== "paused") throw new No("not_ready");
      return { state: "ready" };
    }),

    async record(_: Admin, { before }: { before: number | null }) {
      return store.read(async (t) => {
        const found = await t.record.find(before ? { n: { below: before } } : {}, { by: "n", last: true, limit: 51 });
        // Each line is signed together with the one before it, so a change or a gap shows.
        let whole = true;
        for (const [i, e] of found.entries()) {
          const prior = found[i + 1]?.hash ?? "";
          if (i === 50) break;
          if (e.hash !== (await lock.sign([prior, e.n, e.at, e.who, e.what].join("|")))) whole = false;
        }
        return { entries: found.slice(0, 50).map(({ n, at, who, what }) => ({ n, at, who, what })), more: found.length > 50, whole };
      });
    },
  };

  /* ================= For anyone, and for nobody ================= */

  /** What the door says. Nothing about anyone. */
  const status = () => look(async () => null, async (t) => {
    const d = await desk(t);
    const open = await isOpen(t, d);
    return { open, until: open ? d.openUntil : null, free: open ? (await freeVolunteers(t)).length : 0, next: d.nextOpen !== null && d.nextOpen > now() ? d.nextOpen : null };
  });

  /** Deletes what has had its time. Runs at most once an hour, whenever someone looks. */
  const sweep = async () => {
    await store.clear(now());
    await store.run(outOfTime);
  };
  const outOfTime = async (t: Tables) => {
    if ((await desk(t)).sweptAt > now() - 60 * MIN) return;
    for (const c of await t.chats.find({ state: "ended", endedAt: { below: now() - TIMES.keep } })) if (!(await reported(t, c.id))) await erase(t, c);
    for (const c of await t.chats.find({ state: "ended", startedAt: null, endedAt: { below: now() - 60 * MIN } })) await erase(t, c);
    for (const gone of ["sessions", "codes", "invites", "looks"] as const) await t[gone].drop({ until: { below: now() } });
    for (const v of await t.volunteers.find({ state: "turned_down", madeAt: { below: now() - TIMES.keep } })) await quit(t, v.id);
    for (const a of await t.accounts.find({ seenAt: { below: now() - TIMES.forgotten }, blockedAt: null })) {
      if ((await t.chats.count({ account: a.id })) || (await t.volunteers.get(a.id)) || (await t.reports.count({ account: a.id, doneAt: null }))) continue;
      await t.blocks.drop({ account: a.id });
      await t.accounts.drop({ id: a.id });
    }
    await t.desk.set("desk", { sweptAt: now() });
  };

  return { status, sweep, person, volunteer, admin, note };
}
