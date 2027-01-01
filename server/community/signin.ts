/*
 * Two ways in. People and volunteers get a code by email. Admins need a
 * password and a code from an authenticator app, and there's no way to sign up
 * as one: the owner has to send a link.
 */
import { authenticatorLink, hash, newCode, newId, newSecret, newToken, same, stepOf, type Lock } from "./crypt.ts";
import { weak } from "../../src/community/password.ts";
import { checkPassword, hashPassword } from "./password.ts";
import { No, type Kit, type Rules } from "./rules.ts";
import type { Account, Admin, Store, Tables } from "./store.ts";

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
/**
 * Only a day for someone who needs to talk. What they say here may be about
 * someone who can pick up their phone. Volunteers come back over weeks.
 */
export const SIGNED_IN = { person: DAY, volunteer: 14 * DAY, admin: 12 * HOUR, idle: 15 * MIN };
/** `mine` is how many codes one place can ask for, for one email. Nobody can use up someone else's. */
const CODE = { lasts: 10 * MIN, tries: 5, mine: 4, anyone: 12, perAddress: 30 };
const ADMIN = { tries: 5, wait: 15 * MIN, link: DAY };

export type Send = (to: string, subject: string, text: string) => Promise<void>;
export interface Found<T> { who: T; token: string }
/** What the web address needs. The demo has its own, where everybody gets in. */
export interface SignIn {
  send(email: string, from: string): Promise<void>;
  enter(email: string, code: string): Promise<Found<Account>>;
  person(token: string): Promise<Account | null>;
  leave(token: string): Promise<void>;
  admin: {
    enter(email: string, password: string, code: string, from: string): Promise<Found<Admin>>;
    /** `active` is true when they've touched the page, not when it only checks for news. */
    who(token: string, active: boolean): Promise<Admin | null>;
    leave(token: string, me: Admin): Promise<void>;
    hello(token: string): Promise<{ name: string; email: string; secret: string; link: string }>;
    setUp(token: string, password: string, code: string): Promise<Found<Admin>>;
    all(): Promise<{ id: string; name: string; email: string; owner: boolean; ready: boolean }[]>;
    /** Letting someone in, or putting them out, takes a fresh code. A borrowed laptop isn't enough. */
    invite(me: Admin, name: string, email: string, code: string): Promise<{ token: string }>;
    dismiss(me: Admin, id: string, code: string): Promise<void>;
  };
}

const tidyEmail = (email: string) => email.normalize("NFKC").trim().toLowerCase();

export async function inviteAdmin(t: Tables, { lock, now }: Pick<Kit, "lock" | "now">, name: string, email: string, owner: boolean): Promise<{ token: string; again: boolean }> {
  const emailKey = await lock.find(tidyEmail(email));
  let [who] = await t.admins.find({ emailKey });
  const again = Boolean(who);
  if (!who) {
    const id = newId();
    who = await t.admins.add({ id, emailKey, emailBox: await lock.seal(tidyEmail(email), `email:${id}`), name: name.trim(), owner, madeAt: now(), seenAt: 0, password: null, secretBox: null, lastStep: 0, tries: 0, lockedUntil: 0 });
  }
  await t.invites.drop({ admin: who.id }); // Only the newest link works.
  const token = newToken();
  await t.invites.add({ id: await hash(token), admin: who.id, secretBox: null, until: now() + ADMIN.link });
  return { token, again };
}

export function signIn({ store, lock, now }: Kit & { store: Store; lock: Lock }, rules: Rules, send: Send): SignIn {
  const open = async (t: Tables, kind: "person" | "admin", owner: string, ms: number): Promise<string> => {
    const token = newToken();
    await t.sessions.add({ id: await hash(token), kind, owner, usedAt: now(), until: now() + ms });
    return token;
  };
  /** Where a request came from, scrambled. We only need to tell places apart, not know them. */
  const place = (from: string) => lock.find(`place:${from}`);
  const admin = async (t: Tables, id: string) => (await t.admins.get(id))!;
  const emailOf = (a: Admin) => lock.open(a.emailBox, `email:${a.id}`);
  async function confirm(me: Admin, code: string): Promise<void> {
    if ((await store.hit(`confirm:${me.id}`, now(), ADMIN.wait)) > ADMIN.tries) throw new No("too_many");
    const right = await store.run(async (t) => {
      const a = await admin(t, me.id);
      const step = await stepOf(await lock.open(a.secretBox!, `secret:${a.id}`), code, now(), a.lastStep);
      if (step !== null) await t.admins.set(a.id, { lastStep: step });
      return step !== null;
    });
    if (!right) throw new No("wrong");
  }

  return {
    async send(email, from) {
      const to = tidyEmail(email);
      const id = await lock.find(to);
      const where = await place(from);
      if ((await store.hit(`code:${id}:${where}`, now(), HOUR)) > CODE.mine || (await store.hit(`code:${id}`, now(), HOUR)) > CODE.anyone || (await store.hit(`code:${where}`, now(), 10 * MIN)) > CODE.perAddress) throw new No("too_many");
      const code = newCode();
      await store.run(async (t) => {
        await t.codes.drop({ id });
        await t.codes.add({ id, hash: await lock.find(`${id}:${code}`), tries: 0, until: now() + CODE.lasts });
      });
      // Says nothing about what Strings is, in case someone else sees it.
      await send(to, "Your Strings code", `Your code is ${code}\n\nIt works for 10 minutes. If you didn’t ask for it, you can ignore this email.`);
    },
    async enter(email, code) {
      const key = await lock.find(tidyEmail(email));
      const right = await store.run(async (t) => {
        const c = await t.codes.get(key);
        if (!c || c.until < now() || c.tries >= CODE.tries) return false;
        if (same(c.hash, await lock.find(`${key}:${code}`))) { await t.codes.drop({ id: key }); return true; }
        await t.codes.set(key, { tries: c.tries + 1 });
        return false;
      });
      if (!right) throw new No("wrong");
      return store.run(async (t) => {
        let [who] = await t.accounts.find({ emailKey: key });
        if (who?.blockedAt) throw new No("blocked"); // Only the owner of the email gets this far, so only they find out.
        if (!who) {
          const id = newId();
          who = await t.accounts.add({ id, emailKey: key, emailBox: await lock.seal(tidyEmail(email), `email:${id}`), madeAt: now(), seenAt: now(), agreedAt: null, blockedAt: null });
        } else if (!who.emailBox) await t.accounts.set(who.id, { emailBox: await lock.seal(tidyEmail(email), `email:${who.id}`) });
        return { who, token: await open(t, "person", who.id, (await t.volunteers.get(who.id)) ? SIGNED_IN.volunteer : SIGNED_IN.person) };
      });
    },
    async person(token) {
      const id = await hash(token);
      const found = await store.read(async (t) => {
        const s = await t.sessions.get(id);
        const who = s?.kind === "person" && s.until > now() ? await t.accounts.get(s.owner) : null;
        return who && !who.blockedAt ? { who, late: s!.usedAt < now() - HOUR } : null;
      });
      if (found?.late) {
        await store.run(async (t) => {
          await t.accounts.set(found.who.id, { seenAt: now() });
          await t.sessions.set(id, { usedAt: now(), until: now() + ((await t.volunteers.get(found.who.id)) ? SIGNED_IN.volunteer : SIGNED_IN.person) });
        });
      }
      return found?.who ?? null;
    },
    leave: async (token) => { const id = await hash(token); await store.run((t) => t.sessions.drop({ id })); },

    admin: {
      async enter(email, password, code, from) {
        if ((await store.hit(`admin:${await place(from)}`, now(), ADMIN.wait)) > 20) throw new No("too_many");
        const key = await lock.find(tidyEmail(email));
        const found = await store.read(async (t) => (await t.admins.find({ emailKey: key }))[0] ?? null);
        const knows = await checkPassword(password, found?.password ?? null);
        if (!found) { await store.run(async () => {}); throw new No("wrong"); } // As long as it takes for a real one.
        const token = await store.run(async (t) => {
          const a = await admin(t, found.id);
          if (a.lockedUntil > now()) return null;
          const step = knows && a.password === found.password && a.secretBox ? await stepOf(await lock.open(a.secretBox, `secret:${a.id}`), code, now(), a.lastStep) : null;
          if (step === null) {
            const tries = a.tries + 1;
            await t.admins.set(a.id, tries < ADMIN.tries ? { tries } : { tries: 0, lockedUntil: now() + ADMIN.wait });
            if (tries === ADMIN.tries) await rules.note(t, a.name, `Sign-in locked for 15 minutes after ${tries} wrong tries`);
            return null;
          }
          await t.admins.set(a.id, { tries: 0, lastStep: step, seenAt: now() });
          await rules.note(t, a.name, "Signed in");
          return open(t, "admin", a.id, SIGNED_IN.admin);
        });
        if (!token) throw new No("wrong"); // The same answer whichever part was wrong, and while it's locked.
        return { who: found, token };
      },
      async who(token, active) {
        const id = await hash(token);
        const found = await store.read(async (t) => {
          const s = await t.sessions.get(id);
          return s?.kind === "admin" && s.until > now() && s.usedAt > now() - SIGNED_IN.idle ? { a: await t.admins.get(s.owner), usedAt: s.usedAt } : null;
        });
        if (found?.a && active && found.usedAt < now() - 20_000) await store.run((t) => t.sessions.set(id, { usedAt: now() }));
        return found?.a ?? null;
      },
      async leave(token, me) {
        const id = await hash(token);
        await store.run(async (t) => {
          await t.sessions.drop({ id });
          if (!(await t.sessions.count({ kind: "admin", owner: me.id }))) await t.admins.set(me.id, { seenAt: 0 }); // Strings closes at once if nobody else is there.
          await rules.note(t, me.name, "Signed out");
        });
      },

      async hello(token) {
        const id = await hash(token);
        return store.run(async (t) => {
          const i = await t.invites.get(id);
          if (!i || i.until < now()) throw new No("expired");
          const a = await admin(t, i.admin);
          const email = await emailOf(a);
          const secret = i.secretBox ? await lock.open(i.secretBox, `secret:${a.id}`) : newSecret();
          if (!i.secretBox) await t.invites.set(id, { secretBox: await lock.seal(secret, `secret:${a.id}`) });
          return { name: a.name, email, secret, link: authenticatorLink(secret, email) };
        });
      },
      async setUp(token, password, code) {
        const id = await hash(token);
        if ((await store.hit(`setup:${id}`, now(), HOUR)) > 20) throw new No("too_many");
        const found = await store.read(async (t) => {
          const i = await t.invites.get(id);
          if (!i?.secretBox || i.until < now()) throw new No("expired");
          const a = await admin(t, i.admin);
          return { a, box: i.secretBox, email: await emailOf(a) };
        });
        if (weak(password, [found.email, found.a.name])) throw new No("invalid");
        const step = await stepOf(await lock.open(found.box, `secret:${found.a.id}`), code, now(), 0);
        if (step === null) throw new No("wrong");
        const hashed = await hashPassword(password);
        return store.run(async (t) => {
          if (!(await t.invites.drop({ id }))) throw new No("expired"); // Used in the meantime.
          await t.sessions.drop({ kind: "admin", owner: found.a.id });
          await t.admins.set(found.a.id, { password: hashed, secretBox: found.box, lastStep: step, tries: 0, lockedUntil: 0, seenAt: now() });
          await rules.note(t, found.a.name, "Set up their sign-in");
          return { who: found.a, token: await open(t, "admin", found.a.id, SIGNED_IN.admin) };
        });
      },

      all: () => store.read(async (t) => Promise.all((await t.admins.find({}, { by: "madeAt" })).map(async (a) => ({ id: a.id, name: a.name, email: await emailOf(a), owner: a.owner, ready: a.password !== null })))),
      async invite(me, name, email, code) {
        await confirm(me, code);
        return store.run(async (t) => {
          const { token, again } = await inviteAdmin(t, { lock, now }, name, email, false);
          await rules.note(t, me.name, again ? `Sent ${name.trim()} a new link to set up their sign-in` : `Invited ${name.trim()} as an admin`);
          return { token };
        });
      },
      async dismiss(me, id, code) {
        await confirm(me, code);
        await store.run(async (t) => {
          const a = await t.admins.get(id);
          if (!a || a.owner) throw new No("not_yours");
          await t.sessions.drop({ kind: "admin", owner: id });
          await t.invites.drop({ admin: id });
          await t.admins.drop({ id });
          await rules.note(t, me.name, `Removed ${a.name} as an admin`);
        });
      },
    },
  };
}
