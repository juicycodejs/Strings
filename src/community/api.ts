import type { Reason } from "../../server/community/rules.ts";
import type { Do, Get, Give } from "../../server/community/web.ts";

/** Why something didn't happen. The server's reasons, and two of our own. */
export type Said = Reason | "offline" | "broken";
export class Refused extends Error {
  constructor(readonly why: Said) { super(why); }
}
export const whyNot = (e: unknown): Said => (e instanceof Refused ? e.why : "broken");

type Send = (asked: object, active: boolean) => Promise<unknown>;

const viaServer: Send = async (asked, active) => {
  const res = await fetch("/api/community", { method: "POST", headers: { "content-type": "application/json", ...(active && { "x-active": "1" }) }, body: JSON.stringify(asked) }).catch(() => {
    throw new Refused("offline");
  });
  const out = (await res.json().catch(() => ({ no: "broken" }))) as { no?: Said } | null;
  if (out?.no) throw new Refused(out.no);
  return out;
};
let send: Send = viaServer;
/** The demo answers for itself. */
export const answerWith = (demo: Send): void => { send = demo; };

// An admin is signed out after a while without touching anything. A page that only checks for news doesn't count.
let touched = true;
const touch = () => { touched = true; };
if (typeof addEventListener === "function") for (const e of ["pointerdown", "keydown"]) addEventListener(e, touch, { passive: true });

export function ask<K extends Do>(what: K, ...[input]: {} extends Give<K> ? [Give<K>?] : [Give<K>]): Promise<Get<K>> {
  const active = touched;
  touched = false;
  return send({ do: what, ...input }, active) as Promise<Get<K>>;
}

export const SAY: Record<Said, string> = {
  signed_out: "You’ve been signed out. Sign in again to carry on.",
  blocked: "This email can’t be used here. If you think that’s a mistake, write to us.",
  not_yours: "That isn’t open to you.",
  held: "An admin is looking at your last conversation. You can start a new one once they’ve finished. Get help is always open.",
  closed: "Strings has just closed for now. There are people who’ll still pick up in Get help.",
  gone: "That conversation is over.",
  busy: "Strings is busy. Try again in a minute.",
  too_many: "That’s a lot in a short time. Wait a while, then try again.",
  not_ready: "Something has to happen first.",
  away: "They don’t have Strings open right now. Ask them to open it, then try again.",
  stopped: "That wasn’t sent. Messages like that aren’t allowed here.",
  invalid: "Something’s missing or doesn’t look right.",
  wrong: "That didn’t match. Check it and try again.",
  expired: "This link has run out. Ask for a new one.",
  offline: "The connection dropped. Check your internet, then try again.",
  broken: "Something went wrong on our side. Try again in a minute.",
};
