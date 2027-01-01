/*
 * Everything the community's screens can ask for. Each request says what it
 * wants in `do`, and who may ask is decided here, before anything else runs.
 */
import { z } from "zod";
import { ALL_TOPICS } from "../../src/community/topics.ts";
import { No, WHY, type Reason, type Rules, type Why } from "./rules.ts";
import type { SignIn } from "./signin.ts";
import type { Account, Admin } from "./store.ts";

/** Who's asking, and how to remember them next time. */
export interface Visit {
  from: string;
  person: string | null;
  admin: string | null;
  /** They've touched the page since it last asked. */
  active: boolean;
  keep(kind: "person" | "admin", token: string | null): void;
}
/** `site` is the public address, for when a proxy hides it from the server. */
export interface Community { rules: Rules; signIn: SignIn; contact: string; site?: string }
interface Asking { c: Community; visit: Visit; me: Account; admin: Admin }

type Who = "anyone" | "person" | "admin" | "owner";
const op = <S extends z.ZodType, R>(who: Who, input: S, run: (a: Asking, input: z.infer<S>) => Promise<R>) => ({ who, input, run });

const none = z.object({});
const id = z.string().min(1).max(40);
const token = z.string().min(20).max(80);
const text = z.string().trim().min(1).max(2000);
const maybe = z.string().max(2000).default("");
const email = z.string().trim().max(254).pipe(z.email()); // Phone keyboards like to add a space.
const code = z.string().regex(/^\d{6}$/);
const name = z.string().trim().min(1).max(30);
const topics = z.array(z.enum(ALL_TOPICS)).max(6).default([]).transform((t) => [...new Set(t)]);
const after = z.number().int().min(0).default(0);
const time = z.number().int().positive();

export const OPS = {
  status: op("anyone", none, async ({ c }) => ({ on: true as const, contact: c.contact, ...(await c.rules.status()) })),

  /* Signing in */
  code: op("anyone", z.object({ email }), async ({ c, visit }, i) => c.signIn.send(i.email, visit.from)),
  enter: op("anyone", z.object({ email, code }), async ({ c, visit }, i) => {
    const { who, token } = await c.signIn.enter(i.email, i.code);
    visit.keep("person", token);
    return c.rules.person.me(who);
  }),
  leave: op("person", none, async ({ c, visit }) => { await c.signIn.leave(visit.person!); visit.keep("person", null); }),

  /* Someone who needs to talk */
  /** Null for someone who isn't signed in, which is most people. */
  me: op("anyone", none, async ({ c, visit }) => {
    const who = visit.person ? await c.signIn.person(visit.person) : null;
    return who ? c.rules.person.me(who) : null;
  }),
  agree: op("person", z.object({ adult: z.literal(true) }), ({ c, me }) => c.rules.person.agree(me)),
  start: op("person", z.object({ nick: z.string().max(40).default(""), topics }), ({ c, me }, i) => c.rules.person.start(me, i)),
  chat: op("person", z.object({ id, after }), ({ c, me }, i) => c.rules.person.chat(me, i)),
  say: op("person", z.object({ id, text }), ({ c, me }, i) => c.rules.person.say(me, i)),
  stop: op("person", z.object({ id, block: z.boolean().default(false) }), ({ c, me }, i) => c.rules.person.stop(me, i)),
  report: op("person", z.object({ id, why: maybe }), ({ c, me }, i) => c.rules.person.report(me, i)),
  past: op("person", none, ({ c, me }) => c.rules.person.past(me)),
  forget: op("person", z.object({ id }), ({ c, me }, i) => c.rules.person.forget(me, i)),
  "delete account": op("person", none, async ({ c, me, visit }) => { await c.rules.person.leave(me); visit.keep("person", null); }),

  /* Volunteers */
  apply: op("person", z.object({ name, why: text, topics, adult: z.literal(true), healed: z.literal(true) }), ({ c, me }, i) => c.rules.volunteer.apply(me, i)),
  volunteer: op("person", z.object({ chat: id.nullable().default(null), after }), ({ c, me }, i) => c.rules.volunteer.view(me, i)),
  lesson: op("person", z.object({ id }), ({ c, me }, i) => c.rules.volunteer.lesson(me, i)),
  promise: op("person", none, ({ c, me }) => c.rules.volunteer.agree(me)),
  duty: op("person", z.object({ on: z.boolean() }), ({ c, me }, i) => c.rules.volunteer.duty(me, i)),
  accept: op("person", none, ({ c, me }) => c.rules.volunteer.accept(me)),
  pass: op("person", none, ({ c, me }) => c.rules.volunteer.pass(me)),
  reply: op("person", z.object({ text }), ({ c, me }, i) => c.rules.volunteer.say(me, i)),
  "hand over": op("person", none, ({ c, me }) => c.rules.volunteer.handOver(me)),
  end: op("person", none, ({ c, me }) => c.rules.volunteer.end(me)),
  "report them": op("person", z.object({ why: maybe }), ({ c, me }, i) => c.rules.volunteer.report(me, i)),
  feel: op("person", z.object({ mood: z.enum(["fine", "shaken", "not_ok"]) }), ({ c, me }, i) => c.rules.volunteer.feel(me, i)),
  quit: op("person", none, ({ c, me }) => c.rules.volunteer.quit(me)),

  /* Admins */
  "admin enter": op("anyone", z.object({ email, password: z.string().min(1).max(200), code }), async ({ c, visit }, i) => {
    visit.keep("admin", (await c.signIn.admin.enter(i.email, i.password, i.code, visit.from)).token);
  }),
  "admin hello": op("anyone", z.object({ token }), ({ c }, i) => c.signIn.admin.hello(i.token)),
  "admin set up": op("anyone", z.object({ token, password: z.string().min(1).max(200), code }), async ({ c, visit }, i) => {
    visit.keep("admin", (await c.signIn.admin.setUp(i.token, i.password, i.code)).token);
  }),
  "admin leave": op("admin", none, async ({ c, admin, visit }) => { await c.signIn.admin.leave(visit.admin!, admin); visit.keep("admin", null); }),
  now: op("admin", none, ({ c, admin }) => c.rules.admin.now(admin)),
  open: op("admin", z.object({ until: time }), ({ c, admin }, i) => c.rules.admin.open(admin, i)),
  close: op("admin", z.object({ next: time.nullable().default(null) }), ({ c, admin }, i) => c.rules.admin.close(admin, i)),
  look: op("admin", z.object({ chat: id, why: z.enum(Object.keys(WHY) as [Why, ...Why[]]) }), ({ c, admin }, i) => c.rules.admin.look(admin, i)),
  read: op("admin", z.object({ id, after }), ({ c, admin }, i) => c.rules.admin.chat(admin, i)),
  take: op("admin", z.object({ chat: id }), ({ c, admin }, i) => c.rules.admin.take(admin, i)),
  answer: op("admin", z.object({ chat: id, text }), ({ c, admin }, i) => c.rules.admin.say(admin, i)),
  finish: op("admin", z.object({ chat: id }), ({ c, admin }, i) => c.rules.admin.finish(admin, i)),
  settle: op("admin", z.object({ chat: id }), ({ c, admin }, i) => c.rules.admin.settle(admin, i)),
  judge: op("admin", z.object({ report: id, verdict: z.enum(["carry_on", "stop"]) }), ({ c, admin }, i) => c.rules.admin.judge(admin, i)),
  met: op("admin", z.object({ id }), ({ c, admin }, i) => c.rules.admin.met(admin, i)),
  practise: op("admin", z.object({ id }), ({ c, admin }, i) => c.rules.admin.practise(admin, i)),
  feedback: op("admin", z.object({ id, well: text, next: maybe, ready: z.boolean() }), ({ c, admin }, i) => c.rules.admin.feedback(admin, i)),
  approve: op("admin", z.object({ id }), ({ c, admin }, i) => c.rules.admin.approve(admin, i)),
  "turn down": op("admin", z.object({ id }), ({ c, admin }, i) => c.rules.admin.turnDown(admin, i)),
  pause: op("admin", z.object({ id }), ({ c, admin }, i) => c.rules.admin.pause(admin, i)),
  "bring back": op("admin", z.object({ id }), ({ c, admin }, i) => c.rules.admin.bringBack(admin, i)),
  record: op("admin", z.object({ before: time.nullable().default(null) }), ({ c, admin }, i) => c.rules.admin.record(admin, i)),
  admins: op("owner", none, ({ c }) => c.signIn.admin.all()),
  invite: op("owner", z.object({ name, email, code }), ({ c, admin }, i) => c.signIn.admin.invite(admin, i.name, i.email, i.code)),
  dismiss: op("owner", z.object({ id, code }), ({ c, admin }, i) => c.signIn.admin.dismiss(admin, i.id, i.code)),
};
export type Ops = typeof OPS;
export type Do = keyof Ops;
export type Give<K extends Do> = z.input<Ops[K]["input"]>;
export type Get<K extends Do> = Awaited<ReturnType<Ops[K]["run"]>>;

/** Decides who's asking, checks what they sent, then does it. */
export async function handle(c: Community, visit: Visit, asked: unknown): Promise<unknown> {
  const what = (asked as { do?: unknown } | null)?.do;
  if (typeof what !== "string" || !Object.hasOwn(OPS, what)) throw new No("invalid");
  const { who, input, run } = OPS[what as Do];

  let me: Account | null = null, admin: Admin | null = null;
  if (who === "person") {
    me = visit.person ? await c.signIn.person(visit.person) : null;
    if (!me) throw new No("signed_out");
  }
  if (who === "admin" || who === "owner") {
    admin = visit.admin ? await c.signIn.admin.who(visit.admin, visit.active) : null;
    if (!admin) throw new No("signed_out");
    if (who === "owner" && !admin.owner) throw new No("not_yours");
  }
  const given = input.safeParse(asked);
  if (!given.success) throw new No("invalid");
  return (run as (a: Asking, i: unknown) => Promise<unknown>)({ c, visit, me: me!, admin: admin! }, given.data);
}

const STATUS: Record<Reason, number> = {
  signed_out: 401, wrong: 401, blocked: 403, not_yours: 403, held: 403, gone: 404, expired: 410, stopped: 422, invalid: 400, closed: 409, busy: 409, not_ready: 409, away: 409, too_many: 429,
};
const HEADERS = { "cache-control": "no-store", "x-content-type-options": "nosniff" };
/** The __Host- prefix means no other site, and no other part of this one, can set or read them. */
const COOKIES = { person: "__Host-strings", admin: "__Host-strings-admin" };
const LIMIT = 20_000;

export async function answer(c: Community, req: Request, from: string): Promise<Response> {
  const no = (reason: Reason) => Response.json({ no: reason }, { status: STATUS[reason], headers: HEADERS });
  if (req.method !== "POST") return Response.json({ no: "invalid" }, { status: 405, headers: HEADERS });
  // Another site could make someone's browser send a request, but not one that passes both of these.
  const origin = req.headers.get("origin") ?? "";
  const host = c.site ? new URL(c.site).host : req.headers.get("host");
  if (!URL.canParse(origin) || new URL(origin).host !== host || !req.headers.get("content-type")?.startsWith("application/json")) return no("not_yours");

  const jar = new Map((req.headers.get("cookie") ?? "").split(/;\s*/).map((x) => { const i = x.indexOf("="); return [x.slice(0, i), x.slice(i + 1)] as const; }));
  const headers = new Headers(HEADERS);
  const visit: Visit = {
    from, person: jar.get(COOKIES.person) ?? null, admin: jar.get(COOKIES.admin) ?? null, active: req.headers.get("x-active") === "1",
    keep: (kind, token) => headers.append("set-cookie", `${COOKIES[kind]}=${token ?? ""}; Path=/; Secure; HttpOnly; SameSite=Strict${token === null ? "; Max-Age=0" : kind === "person" ? "; Max-Age=2592000" : ""}`),
  };
  try {
    const body = await req.text();
    if (body.length > LIMIT) return no("invalid");
    let asked: unknown;
    try { asked = JSON.parse(body); } catch { return no("invalid"); }
    const out = await handle(c, visit, asked);
    return Response.json(out === undefined ? {} : out, { headers });
  } catch (e) {
    if (e instanceof No) return no(e.reason);
    console.error("community:", e instanceof Error ? `${e.name} ${(e as { code?: string }).code ?? ""}` : "unknown"); // Never what anyone wrote.
    return Response.json({ no: "broken" }, { status: 500, headers: HEADERS });
  }
}
