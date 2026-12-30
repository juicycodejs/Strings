import type Anthropic from "@anthropic-ai/sdk";
import { handleChat } from "./chat.ts";

/*
 * The address the phone apps use. People put off updates, so it has a version
 * in it: whatever changes later, /api/v1 keeps working for the apps already out
 * there. The web app always matches its own server, and uses /api/chat.
 */

/** Where the pages inside each app say they come from. It's no proof: anything can claim to be one. */
const APPS = ["https://localhost", "capacitor://localhost"];
const LIMIT = 500_000;

function withAccess(req: Request, res: Response): Response {
  const out = new Response(res.body, res);
  const from = req.headers.get("origin") ?? "";
  out.headers.append("vary", "origin");
  if (APPS.includes(from)) out.headers.set("access-control-allow-origin", from);
  return out;
}

export async function phoneOptions(req: Request): Promise<Response> {
  return withAccess(req, new Response(null, {
    status: 204,
    headers: { "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type", "access-control-max-age": "86400" },
  }));
}

export async function phoneChat(req: Request, client?: Anthropic): Promise<Response> {
  const text = Number(req.headers.get("content-length") ?? 0) > LIMIT ? null : await req.text();
  if (text === null || text.length > LIMIT) return withAccess(req, Response.json({ error: "too_long" }, { status: 413 }));
  return withAccess(req, await handleChat(new Request(req.url, { method: "POST", headers: req.headers, body: text }), client));
}

/**
 * Asked each time a phone opens Strings. Set STRINGS_TWINE=off to switch Twine
 * off everywhere, or STRINGS_OLDEST_APP=0.11.0 to keep anything older away from
 * it. Both work within minutes, with no app store involved.
 */
export async function phoneStatus(req: Request): Promise<Response> {
  const twine = Boolean(process.env.ANTHROPIC_API_KEY) && process.env.STRINGS_TWINE !== "off";
  return withAccess(req, Response.json({ twine, oldest: process.env.STRINGS_OLDEST_APP || "0.0.0" }, { headers: { "cache-control": "no-store" } }));
}
