import { beforeEach, describe, expect, test } from "vitest";
import { handle, OPS, type Do, type Visit } from "../../server/community/web.ts";
import type { Store } from "../../server/community/store.ts";
import { DAY, HOUR, MIN, PASSWORD, SECOND, Someone, World } from "./world.ts";

export function suite(name: string, fresh: () => Promise<Store>) {
  describe(name, () => {
    let w: World;
    beforeEach(async () => { w = await new World(await fresh()).start(); });

    /** One person talking to one volunteer, with an admin on duty. */
    async function talking() {
      const admin = await w.admin();
      await w.open(admin);
      const meera = await w.volunteer("Meera", admin);
      const sam = await w.person();
      const { id } = await sam.ask("start", { nick: "Blue", topics: ["breakup"] });
      await meera.ask("accept");
      return { admin, meera, sam, id };
    }

    /* ---- Signing in ---- */

    test("a code from an email lets someone in, once, for ten minutes", async () => {
      const p = new Someone(w, "sam@person.test");
      await p.ask("code", { email: " SAM@person.test " });
      const code = w.codeFor("sam@person.test");
      w.time += 11 * MIN;
      expect(await p.no("enter", { email: p.email, code })).toBe("wrong");
      await p.signIn();
      expect(await p.ask("me")).toMatchObject({ agreed: false, chat: null, volunteer: null });
      expect(await new Someone(w, p.email).no("enter", { email: p.email, code: w.codeFor(p.email) })).toBe("wrong");
      expect(w.mail[0]!.text).not.toMatch(/breakup|volunteer|talk/i); // Someone else may see the email.
      await p.ask("leave");
      expect(await p.ask("me")).toBeNull();
      expect(await p.no("past")).toBe("signed_out");
    });

    test("guessing a code stops after five tries, and so does asking for more", async () => {
      const p = new Someone(w, "sam@person.test");
      await p.ask("code", { email: p.email });
      const right = w.codeFor(p.email);
      const wrong = right === "000000" ? "111111" : "000000";
      for (let i = 0; i < 5; i++) expect(await p.no("enter", { email: p.email, code: wrong })).toBe("wrong");
      expect(await p.no("enter", { email: p.email, code: right })).toBe("wrong");
      for (let i = 0; i < 3; i++) await p.ask("code", { email: p.email });
      expect(await p.no("code", { email: p.email })).toBe("too_many");
      // Someone else asking in their name can't use up their tries.
      const elsewhere = new Someone(w, p.email, "another place");
      expect(await elsewhere.no("code", { email: p.email })).toBe("YES");
      w.time += HOUR + 1;
      await p.signIn();
    });

    test("a person is signed out after a day away, and a volunteer after two weeks", async () => {
      const { meera, sam } = await talking();
      for (let i = 0; i < 3; i++) { w.time += 20 * HOUR; expect(await sam.ask("me"), "each visit counts").not.toBeNull(); }
      w.time += 25 * HOUR;
      expect(await sam.ask("me")).toBeNull();
      await meera.signIn();
      w.time += 13 * DAY;
      expect(await meera.ask("me")).not.toBeNull();
      w.time += 15 * DAY;
      expect(await meera.ask("me")).toBeNull();
    });

    test("nothing opens without signing in first, whatever it is", async () => {
      const visit = (person: string | null, admin: string | null): Visit => ({ from: "x", person, admin, active: true, keep: () => {} });
      const says = (v: Visit, what: string) => handle(w.c, v, { do: what }).then(() => "YES", (e: { reason: string }) => e.reason);
      const p = await w.person();
      const second = await w.admin("Tara", false);
      for (const [what, { who }] of Object.entries(OPS) as [Do, { who: string }][]) {
        if (who === "anyone") continue;
        expect(await says(visit(null, null), what), what).toBe("signed_out");
        expect(await says(visit("x".repeat(43), "x".repeat(43)), what), what).toBe("signed_out");
        // A person's key doesn't open the admin door, in either pocket.
        if (who !== "person") expect(await says(visit(p.person, p.person), what), what).toBe("signed_out");
        if (who === "person") expect(await says(visit(second.admin, second.admin), what), what).toBe("signed_out");
        if (who === "owner") expect(await says(visit(null, second.admin), what), what).toBe("not_yours");
      }
      for (const odd of [null, 1, {}, { do: "constructor" }, { do: "__proto__" }, { do: ["me"] }]) expect(await handle(w.c, visit(null, null), odd).catch((e: { reason: string }) => e.reason)).toBe("invalid");
    });

    test("an admin needs the right email, password and code, all at once", async () => {
      const a = await w.admin();
      await a.ask("admin leave");
      expect(await a.no("now")).toBe("signed_out");
      w.time += MIN;
      const good = { email: a.email, password: PASSWORD, code: await a.code() };
      expect(await a.no("admin enter", { ...good, password: "lamp river eighteen" })).toBe("wrong");
      expect(await a.no("admin enter", { ...good, code: "000000" })).toBe("wrong");
      expect(await a.no("admin enter", { ...good, email: "nobody@example.com" })).toBe("wrong");
      await a.ask("admin enter", good);
      expect(await a.ask("now")).toMatchObject({ name: "Ravi", owner: true });
      expect(await new Someone(w, a.email).no("admin enter", good), "the same code twice").toBe("wrong");
    });

    test("five wrong tries lock an admin out for fifteen minutes, even with the right answer", async () => {
      const a = await w.admin();
      w.time += MIN;
      for (let i = 0; i < 5; i++) await a.no("admin enter", { email: a.email, password: PASSWORD, code: "000000" });
      const enter = async () => a.no("admin enter", { email: a.email, password: PASSWORD, code: await a.code() });
      expect(await enter()).toBe("wrong");
      w.time += 16 * MIN;
      expect(await enter()).toBe("YES");
      expect((await a.ask("record")).entries.map((e) => e.what)).toContain("Sign-in locked for 15 minutes after 5 wrong tries");
    });

    test("an admin is signed out after fifteen minutes without touching anything", async () => {
      const a = await w.admin();
      for (let i = 0; i < 20; i++) { w.time += MIN; await a.ask("now", {}, true); }
      for (let i = 0; i < 14; i++) { w.time += MIN; await a.ask("now", {}, false); } // The page checking by itself doesn't count.
      w.time += 2 * MIN;
      expect(await a.no("now")).toBe("signed_out");
    });

    test("only the owner lets admins in, with a fresh code, and a link works once", async () => {
      const ravi = await w.admin();
      const tara = new Someone(w, "tara@example.com");
      w.time += MIN;
      expect(await ravi.no("invite", { name: "Tara", email: tara.email, code: "000000" })).toBe("wrong");
      const { token } = await ravi.ask("invite", { name: "Tara", email: tara.email, code: await ravi.code() });
      const { secret } = await tara.ask("admin hello", { token });
      tara.secret = secret;
      expect((await tara.ask("admin hello", { token })).secret, "opening it twice shows the same code").toBe(secret);
      expect(await tara.no("admin set up", { token, password: "tara tara tara", code: await tara.code() })).toBe("invalid");
      expect(await tara.no("admin set up", { token, password: PASSWORD, code: "000000" })).toBe("wrong");
      await tara.ask("admin set up", { token, password: PASSWORD, code: await tara.code() });
      expect(await tara.no("admin hello", { token })).toBe("expired");
      expect(await tara.no("admins")).toBe("not_yours");
      w.time += MIN;
      const all = await ravi.ask("admins");
      expect(all.map((x) => [x.name, x.owner, x.ready])).toEqual([["Ravi", true, true], ["Tara", false, true]]);
      await ravi.ask("dismiss", { id: all[1]!.id, code: await ravi.code() });
      expect(await tara.no("now")).toBe("signed_out");
      w.time += MIN;
      expect(await ravi.no("dismiss", { id: all[0]!.id, code: await ravi.code() }), "the owner can't be removed").toBe("not_yours");
      w.time += MIN;
      const late = await ravi.ask("invite", { name: "Tara", email: tara.email, code: await ravi.code() });
      w.time += DAY + 1;
      expect(await tara.no("admin hello", { token: late.token })).toBe("expired");
    });

    /* ---- Becoming a volunteer ---- */

    test("nobody can volunteer until every step is done, in any order", async () => {
      const admin = await w.admin();
      await w.open(admin);
      const v = await w.applicant("Sana");
      const id = await w.idOf("Sana");
      const stuck = async () => {
        expect(await admin.no("approve", { id })).toBe("not_ready");
        expect(await v.no("duty", { on: true })).toBe("not_ready");
      };
      await stuck();
      expect(await admin.no("practise", { id }), "before the lessons").toBe("not_ready");
      await w.learn(v);
      await stuck();
      expect(await admin.no("feedback", { id, well: "x", next: "", ready: true }), "without a practice chat").toBe("not_ready");
      await w.practise(v, admin, id, false);
      await stuck();
      await w.practise(v, admin, id);
      await stuck(); // Nobody has met them yet.
      await admin.ask("met", { id });
      await admin.ask("approve", { id });
      expect(await v.ask("volunteer")).toMatchObject({ state: "ready", feedback: { well: "You let me finish." } });
      await v.ask("duty", { on: true });
      expect(await v.no("apply", { name: "Sana", why: "again", adult: true, healed: true })).toBe("not_ready");
    });

    test("a practice chat is between the admin and the learner, and sets off no alarms", async () => {
      const admin = await w.admin();
      const v = await w.applicant("Sana");
      const id = await w.idOf("Sana");
      await w.learn(v);
      const { chat } = await admin.ask("practise", { id });
      expect((await v.ask("volunteer")).chat).toMatchObject({ practice: "Ravi", state: "offered" });
      await v.ask("accept");
      await admin.ask("answer", { chat, text: "i want to end it all" });
      await v.ask("reply", { text: "Are you thinking about ending your life?" });
      await v.ask("hand over");
      expect((await admin.ask("read", { id: chat })).lines.map((l) => l.by)).toEqual(["person", "volunteer", "note"]);
      expect((await admin.ask("now")).needs).toEqual([]);
      const other = await w.admin("Tara", false);
      expect(await other.no("read", { id: chat })).toBe("not_yours");
      w.time += 3 * MIN;
      expect(await admin.no("practise", { id }), "while they're still in one").toBe("not_ready");
      await admin.ask("finish", { chat });
      expect(await admin.no("practise", { id }), "their page is closed").toBe("away");
    });

    /* ---- Opening and matching ---- */

    test("it's only open while an admin is really there", async () => {
      const admin = await w.admin();
      const p = await w.person();
      expect(await p.ask("status")).toMatchObject({ open: false });
      expect(await p.no("start")).toBe("closed");
      await w.open(admin, HOUR);
      expect(await p.ask("status")).toMatchObject({ open: true, free: 0 });
      w.time += 3 * MIN; // The admin's laptop goes to sleep.
      expect(await p.ask("status")).toMatchObject({ open: false });
      await admin.ask("now");
      expect(await p.ask("status")).toMatchObject({ open: true });
      await admin.ask("admin leave");
      expect(await p.ask("status"), "signing out closes it at once").toMatchObject({ open: false });
      const again = await w.admin("Tara", false);
      await w.open(again, HOUR);
      await w.pass(61 * MIN, [again, "admin"]);
      expect(await p.ask("status"), "and so does the time").toMatchObject({ open: false });
      await again.ask("close", { next: w.time + 2 * DAY });
      expect(await p.ask("status")).toMatchObject({ open: false, next: w.time + 2 * DAY });
      expect(await again.no("open", { until: w.time + 2 * DAY }), "never for days at a time").toBe("invalid");
    });

    test("finds someone who's been through the same, and never the person themselves", async () => {
      const admin = await w.admin();
      await w.open(admin);
      const meera = await w.volunteer("Meera", admin, ["breakup"]);
      const arjun = await w.volunteer("Arjun", admin, ["breakup", "work"]);
      const sam = await w.person();
      const { id } = await sam.ask("start", { nick: "Blue", topics: ["work", "breakup"] });
      expect((await meera.ask("volunteer")).chat).toBeNull();
      expect((await arjun.ask("volunteer")).chat).toMatchObject({ state: "offered", nick: "Blue", lines: [] });
      expect(await sam.ask("start", { nick: "Blue" }), "asking twice is the same conversation").toEqual({ id });
      await arjun.ask("accept");
      expect(await sam.ask("chat", { id })).toMatchObject({ state: "talking", with: { name: "Arjun", topics: ["breakup", "work"], admin: false } });
      // Meera needs to talk tonight, and is the only one free.
      await meera.ask("agree", { adult: true });
      const own = await meera.ask("start");
      await w.pass(30 * SECOND, [meera, own.id], [meera, "volunteer"], [admin, "admin"]);
      expect(await meera.ask("chat", { id: own.id })).toMatchObject({ state: "waiting" });
    });

    test("a volunteer who doesn't answer is passed over, and one who needs a minute gets it", async () => {
      const admin = await w.admin();
      await w.open(admin);
      const meera = await w.volunteer("Meera", admin);
      const arjun = await w.volunteer("Arjun", admin);
      const sam = await w.person();
      const { id } = await sam.ask("start");
      const first = (await meera.ask("volunteer")).chat ? meera : arjun;
      const second = first === meera ? arjun : meera;
      await w.pass(60 * SECOND, [sam, id], [second, "volunteer"], [admin, "admin"]);
      expect(await first.ask("volunteer")).toMatchObject({ onDuty: false, chat: null });
      expect((await second.ask("volunteer")).chat).toMatchObject({ state: "offered" });
      await second.ask("pass");
      expect(await second.ask("volunteer")).toMatchObject({ onDuty: true, chat: null, breakUntil: w.time + 5 * MIN });
      expect(await sam.ask("chat", { id })).toMatchObject({ state: "waiting" });
      expect(await second.no("accept")).toBe("gone");
    });

    test("closing the page while waiting leaves the queue", async () => {
      const admin = await w.admin();
      await w.open(admin);
      const sam = await w.person();
      const { id } = await sam.ask("start");
      await w.pass(90 * SECOND, [admin, "admin"]);
      expect(await sam.ask("chat", { id })).toMatchObject({ state: "ended", endedBy: "left" });
    });

    test("many people arriving at once never share a volunteer", async () => {
      const admin = await w.admin();
      await w.open(admin);
      const volunteers = [];
      for (const name of ["Meera", "Arjun", "Dev"]) volunteers.push(await w.volunteer(name, admin));
      const people = [];
      for (const name of ["a", "b", "c", "d", "e"]) people.push(await w.person(name));
      const made = await Promise.all([...people, ...people].map((p) => p.ask("start")));
      expect(new Set(made.map((m) => m.id)).size).toBe(5);
      const taken = await Promise.all(volunteers.map(async (v) => {
        expect((await Promise.all([v.no("accept"), v.no("accept")])).sort(), "two taps at once").toEqual(["YES", "gone"]);
        return (await v.ask("volunteer")).chat!.id;
      }));
      expect(new Set(taken).size).toBe(3);
      const states = await Promise.all(people.map(async (p, i) => (await p.ask("chat", { id: made[i]!.id })).state));
      expect(states.sort()).toEqual(["talking", "talking", "talking", "waiting", "waiting"]);
    });

    /* ---- Talking ---- */

    test("words go both ways, without numbers, links or anything that says who they are", async () => {
      const { meera, sam, id } = await talking();
      await sam.ask("say", { id, text: "  call me on 98765 43210  " });
      await meera.ask("reply", { text: "I'm here. Look at www.meera.example" });
      expect((await sam.ask("chat", { id })).lines.map((l) => [l.by, l.text])).toEqual([["note", "Meera is here."], ["person", "call me on [taken out]"], ["volunteer", "I'm here. Look at [taken out]"]]);
      expect((await sam.ask("chat", { id, after: 2 })).lines).toHaveLength(1);
      const seen = JSON.stringify(await meera.ask("volunteer"));
      expect(seen).toContain("Blue");
      expect(seen).not.toMatch(/person\.test/);
      const account = await w.store.read(async (t) => (await t.accounts.find({})).map((a) => a.id));
      for (const a of account) expect(seen).not.toContain(a);
      const sly = await w.person("sly");
      await sly.ask("start", { nick: "call 9876543210" });
      expect(await w.store.read(async (t) => (await t.chats.find({ state: "waiting" }))[0]!.nick)).not.toMatch(/\d/);
    });

    test("nobody can reach into a conversation that isn't theirs", async () => {
      const { admin, id } = await talking();
      const other = await w.person("other");
      for (const what of ["chat", "stop", "report", "forget"] as const) expect(await other.no(what, { id }), what).toBe("gone");
      expect(await other.no("say", { id, text: "hi" })).toBe("gone");
      const arjun = await w.volunteer("Arjun", admin);
      for (const what of ["reply", "hand over", "end"] as const) expect(await arjun.no(what, { text: "hi" } as never), what).toBe("gone");
      expect(await admin.no("answer", { chat: id, text: "hi" })).toBe("not_yours");
      expect(await admin.no("finish", { chat: id })).toBe("not_yours");
      expect(await other.no("volunteer")).toBe("not_yours");
    });

    test("once it's over, the volunteer sees nothing, and the person can read it or delete it", async () => {
      const { meera, sam, id } = await talking();
      await sam.ask("say", { id, text: "thank you" });
      await sam.ask("stop", { id });
      expect(await meera.ask("volunteer")).toMatchObject({ chat: null, asked: true });
      expect(await meera.no("reply", { text: "wait" })).toBe("gone");
      expect(await sam.ask("past")).toMatchObject([{ id, name: "Meera" }]);
      expect((await sam.ask("chat", { id })).lines.at(-1)!.text).toBe("thank you");
      expect(await sam.ask("forget", { id })).toEqual({ gone: "now" });
      expect(await sam.no("chat", { id })).toBe("gone");
      expect(await w.store.read((t) => t.messages.count())).toBe(0);
    });

    test("blocking someone means never meeting them again", async () => {
      const { admin, meera, sam, id } = await talking();
      await sam.ask("stop", { id, block: true });
      await meera.ask("feel", { mood: "fine" });
      const next = await sam.ask("start");
      await w.pass(MIN, [sam, next.id], [meera, "volunteer"], [admin, "admin"]);
      expect(await sam.ask("chat", { id: next.id })).toMatchObject({ state: "waiting" });
    });

    test("what should never be sent isn't, and a volunteer who tries is noticed straight away", async () => {
      const { admin, meera, sam, id } = await talking();
      expect(await sam.no("say", { id, text: "are you single" })).toBe("stopped");
      expect((await admin.ask("now")).needs).toEqual([]);
      expect(await sam.no("say", { id, text: "send me a pic" })).toBe("stopped");
      expect((await admin.ask("now")).needs).toMatchObject([{ kind: "filter", volunteer: "Meera" }]);
      await admin.ask("look", { chat: id, why: "filter" });
      await admin.ask("settle", { chat: id });
      expect(await meera.no("reply", { text: "are you single" })).toBe("stopped");
      expect((await admin.ask("now")).needs).toHaveLength(1);
      expect((await sam.ask("chat", { id })).lines).toHaveLength(1);
      for (let i = 0; i < 40; i++) await sam.no("say", { id, text: `${i}` });
      expect(await sam.no("say", { id, text: "flood" })).toBe("too_many");
    });

    /* ---- When it turns serious ---- */

    test("the danger check tells the admin, and the volunteer gets a break afterwards", async () => {
      const { admin, meera, sam, id } = await talking();
      await sam.ask("say", { id, text: "i want to kill myself" });
      await sam.ask("say", { id, text: "i really want to die" });
      expect((await sam.ask("chat", { id })).lines, "the words still arrive").toHaveLength(3);
      expect((await meera.ask("volunteer")).chat).toMatchObject({ heavy: true });
      expect((await admin.ask("now")).needs, "one alert is enough").toMatchObject([{ kind: "danger" }]);
      await meera.ask("end");
      expect(await meera.ask("volunteer")).toMatchObject({ asked: true, breakUntil: w.time + 15 * MIN });
      await meera.ask("feel", { mood: "not_ok" });
      expect((await admin.ask("now")).people).toMatchObject([{ name: "Meera", mood: "not_ok", onDuty: false }]);
    });

    test("handing over: the volunteer stays until the admin arrives, then is free", async () => {
      const { admin, meera, sam, id } = await talking();
      await sam.ask("say", { id, text: "i don't feel safe at home tonight" });
      await meera.ask("hand over");
      expect((await meera.ask("volunteer")).chat).toMatchObject({ handed: true, state: "talking" });
      await meera.ask("reply", { text: "I'm still here." });
      expect((await admin.ask("now")).needs).toMatchObject([{ kind: "handover", volunteer: "Meera", ended: false }]);
      expect(await admin.no("take", { chat: id }), "not before opening it").toBe("not_yours");
      await admin.ask("look", { chat: id, why: "handover" });
      await admin.ask("take", { chat: id });
      expect(await meera.ask("volunteer")).toMatchObject({ chat: null, asked: true, breakUntil: w.time + 15 * MIN });
      expect(await meera.no("reply", { text: "hello?" })).toBe("gone");
      await admin.ask("answer", { chat: id, text: "Hi, I'm Ravi. Call 112 if you're in danger now: https://findahelpline.com" });
      const seen = await sam.ask("chat", { id });
      expect(seen.with).toMatchObject({ name: "Ravi", admin: true });
      expect(seen.lines.at(-2)!.text).toBe("Ravi is taking over. They look after Strings tonight.");
      expect(seen.lines.at(-1)!.text, "an admin may send a link").toContain("https://findahelpline.com");
      await w.pass(40 * MIN, [admin, "admin"], [sam, id]);
      expect(await admin.no("read", { id }), "quiet for too long").toBe("not_yours");
      expect((await sam.ask("chat", { id })).endedBy).toBe("quiet");
    });

    test("an admin can only read a conversation for a reason that's true, for half an hour, and it's recorded", async () => {
      const { admin, meera, sam, id } = await talking();
      const other = await w.admin("Tara", false);
      expect(await admin.no("read", { id })).toBe("not_yours");
      for (const why of ["handover", "danger", "filter", "dropped", "report"] as const) expect(await admin.no("look", { chat: id, why }), why).toBe("not_yours");
      await meera.ask("hand over");
      expect(await admin.no("look", { chat: id, why: "danger" })).toBe("not_yours");
      await admin.ask("look", { chat: id, why: "handover" });
      expect((await admin.ask("read", { id })).lines).toHaveLength(1);
      expect(await other.no("read", { id }), "someone else's reason").toBe("not_yours");
      expect(JSON.stringify(await admin.ask("now")), "the dashboard never shows words").not.toContain("is here.");
      await w.pass(20 * MIN, [admin, "admin"], [sam, id], [meera, "volunteer"]);
      await sam.ask("say", { id, text: "still here" });
      await w.pass(11 * MIN, [admin, "admin"], [sam, id], [meera, "volunteer"]);
      expect(await admin.no("read", { id })).toBe("not_yours");
      expect((await admin.ask("record")).entries.map((e) => [e.who, e.what])).toContainEqual(["Ravi", "Opened Meera’s conversation, because a volunteer asked for help"]);
    });

    test("when a connection drops, the other side is told and an admin can step in", async () => {
      const { admin, meera, sam, id } = await talking();
      await w.pass(2 * MIN, [admin, "admin"], [sam, id]);
      expect((await sam.ask("chat", { id })).lines.at(-1)!.text).toBe("Meera seems to have lost their connection. An admin has been told.");
      expect((await admin.ask("now")).needs).toMatchObject([{ kind: "dropped" }]);
      await admin.ask("look", { chat: id, why: "dropped" });
      await admin.ask("take", { chat: id });
      expect((await meera.ask("volunteer")).chat).toBeNull();
      w.time += 3 * MIN;
      expect((await sam.ask("chat", { id })).lines.at(-1)!.text).toContain("Ravi seems to have lost their connection. If you need someone right now, tap Get help.");
    });

    /* ---- Reports ---- */

    test("reporting a volunteer ends it, and they wait until an admin decides", async () => {
      const { admin, meera, sam, id } = await talking();
      await sam.ask("report", { id, why: "they asked for my instagram" });
      await sam.ask("report", { id }); // Twice is the same report.
      expect(await sam.ask("chat", { id })).toMatchObject({ state: "ended", endedBy: "report", reported: true });
      await meera.ask("feel", { mood: "fine" });
      expect(await meera.ask("volunteer")).toMatchObject({ held: true });
      expect(await meera.no("duty", { on: true })).toBe("held");
      const [r] = (await admin.ask("now")).reports;
      expect(r).toMatchObject({ against: "volunteer", name: "Meera", why: "they asked for my instagram", before: 0 });
      await admin.ask("look", { chat: id, why: "report" });
      await admin.ask("judge", { report: r!.id, verdict: "stop" });
      expect(await admin.no("judge", { report: r!.id, verdict: "carry_on" })).toBe("gone");
      expect(await meera.no("duty", { on: true })).toBe("not_ready");
      // Deleting the account and coming back doesn't wash it off.
      await meera.ask("delete account");
      await meera.ask("code", { email: meera.email });
      expect(await meera.no("enter", { email: meera.email, code: w.codeFor(meera.email) })).toBe("blocked");
      expect(JSON.stringify(await w.store.read((t) => t.accounts.find({ blockedAt: { not: null } })))).not.toContain("volunteer.test");
    });

    test("a volunteer can report someone for a day after, and a blocked person can't come back", async () => {
      const { admin, meera, sam, id } = await talking();
      await sam.ask("stop", { id });
      w.time += HOUR;
      await meera.ask("report them", { why: "they scared me" });
      await admin.ask("now").catch(() => {});
      const a = await w.admin("Tara", false);
      await w.open(a);
      expect(await sam.no("start")).toBe("held");
      const [r] = (await a.ask("now")).reports;
      expect(r).toMatchObject({ against: "person", name: "Blue", volunteer: "Meera" });
      await a.ask("judge", { report: r!.id, verdict: "stop" });
      expect(await sam.ask("me")).toBeNull();
      expect(await sam.no("past")).toBe("signed_out");
      await sam.ask("code", { email: sam.email });
      expect(await sam.no("enter", { email: sam.email, code: w.codeFor(sam.email) })).toBe("blocked");
      expect(await new Someone(w, "sam@person.test").no("enter", { email: "SAM@person.test", code: "000000" })).toBe("wrong");
    });

    /* ---- Deleting ---- */

    test("a reported conversation is kept until it's decided, even if they delete everything", async () => {
      const { admin, sam, id } = await talking();
      await sam.ask("report", { id });
      expect(await sam.ask("forget", { id })).toEqual({ gone: "later" });
      expect(await sam.ask("past")).toEqual([]);
      await sam.ask("delete account");
      expect(await sam.ask("me")).toBeNull();
      expect(await sam.no("past")).toBe("signed_out");
      const [r] = (await admin.ask("now")).reports;
      await admin.ask("look", { chat: id, why: "report" });
      await admin.ask("judge", { report: r!.id, verdict: "carry_on" });
      const left = await w.store.read(async (t) => [await t.chats.count({ kind: "talk" }), await t.accounts.count(), (await t.reports.find())[0]]);
      expect(left).toMatchObject([0, 1, { chat: null, whyBox: null, verdict: "carry_on" }]); // The account left is Meera's.
    });

    test("everything goes after thirty days, and nothing goes early", async () => {
      const { sam, id } = await talking();
      await sam.ask("say", { id, text: "hello" });
      await sam.ask("stop", { id });
      w.time += 29 * DAY;
      await w.c.rules.sweep();
      await sam.signIn();
      expect((await sam.ask("chat", { id })).lines).toHaveLength(2);
      w.time += 2 * DAY;
      await w.c.rules.sweep();
      expect(await w.store.read(async (t) => [await t.chats.count(), await t.messages.count(), await t.looks.count(), await t.codes.count()])).toEqual([0, 0, 0, 0]);
      w.time += 366 * DAY;
      await w.c.rules.sweep();
      expect(await w.store.read((t) => t.accounts.find())).toHaveLength(1); // Only the volunteer's.
    });

    test("deleting an account leaves nothing behind", async () => {
      const { meera, sam, id } = await talking();
      await sam.ask("say", { id, text: "hello" });
      await sam.ask("delete account");
      expect((await meera.ask("volunteer")).chat).toBeNull();
      await meera.ask("delete account");
      expect(await w.store.read(async (t) => [await t.accounts.count(), await t.volunteers.count(), await t.chats.count({ kind: "talk" }), await t.sessions.count({ kind: "person" })])).toEqual([0, 0, 0, 0]);
    });

    test("nothing anyone writes is stored in the open", async () => {
      const { sam, id } = await talking();
      await sam.ask("say", { id, text: "the kettle still makes me think of you" });
      await sam.ask("report", { id, why: "a quiet reason" });
      const everything = await w.store.read(async (t) => JSON.stringify(await Promise.all(Object.entries(t).map(([, x]) => x.find()))));
      for (const secret of ["kettle", "quiet reason", "sam@person", "meera@volunteer", "ravi@example", "friend picked up", "let me finish", PASSWORD, w.mail.at(-1)!.text.match(/\d{6}/)![0]]) expect(everything, secret).not.toContain(secret);
    });

    /* ---- The record ---- */

    test("the record keeps every step, a page at a time, and shows if it was touched", async () => {
      const admin = await w.admin();
      for (let i = 0; i < 60; i++) { w.time += SECOND; await admin.ask("close"); }
      const first = await admin.ask("record");
      expect(first).toMatchObject({ more: true, whole: true });
      expect(first.entries).toHaveLength(50);
      const rest = await admin.ask("record", { before: first.entries.at(-1)!.n });
      expect(rest).toMatchObject({ more: false, whole: true });
      expect(rest.entries.at(-1)).toMatchObject({ n: 1, who: "Ravi", what: "Set up their sign-in" });
    });
  });
}
