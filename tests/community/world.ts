import { codeAt, lockFrom, newId, type Lock } from "../../server/community/crypt.ts";
import { build } from "../../server/community/index.ts";
import { No, type Reason } from "../../server/community/rules.ts";
import { inviteAdmin } from "../../server/community/signin.ts";
import type { Store } from "../../server/community/store.ts";
import { handle, type Community, type Do, type Get, type Give, type Visit } from "../../server/community/web.ts";
import { LESSONS } from "../../src/community/lessons.ts";

const KEY = Buffer.from(Array.from({ length: 32 }, (_, i) => i)).toString("base64url");
export const PASSWORD = "lamp river seventeen";
export const SECOND = 1000, MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;

/** Someone at a keyboard, with the cookies their browser would hold. */
export class Someone {
  person: string | null = null;
  admin: string | null = null;
  secret = "";
  constructor(readonly world: World, readonly email: string, readonly from = `ip-${email}`) {}
  async ask<K extends Do>(what: K, input = {} as Give<K>, active = true): Promise<Get<K>> {
    const visit: Visit = { from: this.from, person: this.person, admin: this.admin, active, keep: (kind, token) => { this[kind] = token; } };
    return (await handle(this.world.c, visit, { do: what, ...input })) as Get<K>;
  }
  /** What it says when it says no. */
  async no<K extends Do>(what: K, input = {} as Give<K>): Promise<Reason | "YES"> {
    try { await this.ask(what, input); return "YES"; } catch (e) { if (e instanceof No) return e.reason; throw e; }
  }
  async signIn() {
    await this.ask("code", { email: this.email });
    await this.ask("enter", { email: this.email, code: this.world.codeFor(this.email) });
    return this;
  }
  code = async () => codeAt(this.secret, Math.floor(this.world.time / 30_000));
}

export class World {
  time = Date.UTC(2027, 0, 8, 15, 30);
  mail: { to: string; text: string }[] = [];
  c!: Community;
  lock!: Lock;
  constructor(readonly store: Store) {}
  async start() {
    this.lock = await lockFrom(KEY);
    this.c = await build({ store: this.store, lock: this.lock, now: () => this.time, newId }, async (to, _, text) => { this.mail.push({ to, text }); }, "hello@example.com");
    return this;
  }
  codeFor = (email: string) => this.mail.findLast((m) => m.to === email)!.text.match(/\d{6}/)![0];

  async admin(name = "Ravi", owner = true): Promise<Someone> {
    const email = `${name.toLowerCase()}@example.com`;
    const a = new Someone(this, email);
    const { token } = await this.store.run((t) => inviteAdmin(t, { lock: this.lock, now: () => this.time }, name, email, owner));
    a.secret = (await a.ask("admin hello", { token })).secret;
    await a.ask("admin set up", { token, password: PASSWORD, code: await a.code() });
    return a;
  }
  async open(admin: Someone, ms = 4 * HOUR) { await admin.ask("open", { until: this.time + ms }); }

  async applicant(name: string, topics: Give<"apply">["topics"] = ["breakup"]): Promise<Someone> {
    const v = await new Someone(this, `${name.toLowerCase()}@volunteer.test`).signIn();
    await v.ask("apply", { name, why: "One friend picked up every night.", topics, adult: true, healed: true });
    return v;
  }
  async idOf(name: string): Promise<string> { return this.store.read(async (t) => (await t.volunteers.find({ name }))[0]!.id); }
  async learn(v: Someone) { for (const l of LESSONS) await v.ask("lesson", { id: l.id }); await v.ask("promise"); }
  async practise(v: Someone, admin: Someone, id: string, ready = true) {
    const { chat } = await admin.ask("practise", { id });
    await v.ask("accept");
    await admin.ask("finish", { chat });
    await admin.ask("feedback", { id, well: "You let me finish.", next: "Ask more open questions.", ready });
  }
  /** Through every step, the way it really happens. */
  async volunteer(name: string, admin: Someone, topics: Give<"apply">["topics"] = ["breakup"]): Promise<Someone> {
    const v = await this.applicant(name, topics);
    const id = await this.idOf(name);
    await admin.ask("met", { id });
    await this.learn(v);
    await this.practise(v, admin, id);
    await admin.ask("approve", { id });
    await v.ask("duty", { on: true });
    return v;
  }
  async person(name = "sam"): Promise<Someone> {
    const p = await new Someone(this, `${name}@person.test`).signIn();
    await p.ask("agree", { adult: true });
    return p;
  }
  /** Everyone's pages check in, the way open pages do. */
  async pass(ms: number, ...here: (readonly [Someone, "admin" | "volunteer" | string])[]) {
    const end = this.time + ms;
    while (this.time < end) {
      this.time = Math.min(end, this.time + 20 * SECOND);
      for (const [who, as] of here) await (as === "admin" ? who.ask("now") : as === "volunteer" ? who.ask("volunteer") : who.ask("chat", { id: as }));
    }
  }
}
