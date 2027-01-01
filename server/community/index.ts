import nodemailer from "nodemailer";
import { allow } from "../rate-limit.ts";
import { lockFrom, newId } from "./crypt.ts";
import { postgres, type PostgresStore } from "./postgres.ts";
import { rules, type Kit } from "./rules.ts";
import { signIn, type Send } from "./signin.ts";
import { answer, type Community } from "./web.ts";

/** Everything the community needs. With any of it missing, it stays off. */
const NEEDS = ["DATABASE_URL", "STRINGS_KEY", "STRINGS_MAIL", "STRINGS_MAIL_FROM", "STRINGS_CONTACT"] as const;

export async function build(kit: Kit, send: Send, contact: string): Promise<Community> {
  const all = rules(kit);
  return { rules: all, signIn: signIn(kit, all, send), contact };
}

let made: Promise<(Community & { store: PostgresStore }) | null> | undefined;
export function community(env = process.env): NonNullable<typeof made> {
  return (made ??= (async () => {
    if (env.STRINGS_COMMUNITY !== "on") return null;
    const missing = NEEDS.filter((n) => !env[n]);
    if (missing.length) {
      console.error(`The community is switched on, but can't start without ${missing.join(", ")}.`);
      return null;
    }
    const store = postgres(env.DATABASE_URL!);
    const post = nodemailer.createTransport(env.STRINGS_MAIL!);
    const send: Send = async (to, subject, text) => { await post.sendMail({ from: env.STRINGS_MAIL_FROM!, to, subject, text }); };
    return { ...(await build({ store, lock: await lockFrom(env.STRINGS_KEY!), now: Date.now, newId }, send, env.STRINGS_CONTACT!)), site: env.STRINGS_SITE || undefined, store };
  })());
}

export async function handleCommunity(req: Request, from: string): Promise<Response> {
  const c = await community().catch((e: unknown) => { console.error("community:", e instanceof Error ? e.message : "unknown"); return null; });
  if (!c) return Response.json({ on: false }, { headers: { "cache-control": "no-store" } });
  // Deleting what's had its time. A host's daily job asks with GET, and busy days don't need it. It can't run more than once an hour.
  if (req.method === "GET" || Math.random() < 0.02) await c.rules.sweep().catch(() => console.error("community: sweep failed"));
  if (req.method === "GET") return new Response(null, { status: 204 });
  // Room for thirty people on one shared mobile address, and not for a flood.
  if (!allow(`community ${from}`, Date.now(), 1200, 60_000)) return Response.json({ no: "busy" }, { status: 429, headers: { "cache-control": "no-store" } });
  return answer(c, req, from);
}
