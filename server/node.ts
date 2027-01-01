import type { IncomingMessage, ServerResponse } from "node:http";
import { Readable } from "node:stream";
import { handleChat } from "./chat.ts";
import { handleCommunity } from "./community/index.ts";
import { phoneChat, phoneOptions, phoneStatus } from "./phones.ts";

const LIMIT = 500_000;

type Handler = (req: Request) => Promise<Response>;
const PHONES: Record<string, Record<string, Handler>> = {
  "/api/v1/chat": { POST: (r) => phoneChat(r), OPTIONS: phoneOptions },
  "/api/v1/status": { GET: phoneStatus, OPTIONS: phoneOptions },
};
/** Null if it isn't one of ours. On Vercel, the files in /api do this. */
export function handlerFor(path: string, method = "GET"): Handler | null {
  if (path === "/api/chat") return (r) => handleChat(r);
  if (path === "/api/community") return (r) => handleCommunity(r, r.headers.get("x-forwarded-for")!);
  const phone = PHONES[path];
  return phone ? (phone[method] ?? (async () => Response.json({ error: "method" }, { status: 405 }))) : null;
}

/** Lets Node's http server use the same web-standard handlers as Vercel. */
export async function nodeApi(req: IncomingMessage, res: ServerResponse, handle: Handler): Promise<void> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > LIMIT) {
      res.writeHead(413).end();
      return;
    }
    chunks.push(c as Buffer);
  }
  const headers = new Headers();
  // Anyone can claim to come from anywhere, so this header only counts when a proxy of ours wrote it.
  const fwd = process.env.STRINGS_PROXY === "on" ? String(req.headers["x-forwarded-for"] ?? "").split(",").at(-1)!.trim() : "";
  headers.set("x-forwarded-for", fwd || req.socket.remoteAddress || "local");
  for (const name of ["origin", "host", "cookie", "content-type", "x-active"]) {
    const value = req.headers[name];
    if (typeof value === "string") headers.set(name, value);
  }
  const method = req.method ?? "GET";
  const out = await handle(
    new Request("http://strings.local/api", {
      method,
      headers,
      body: method === "POST" ? Buffer.concat(chunks) : undefined,
    }),
  );
  for (const [name, value] of out.headers) if (name !== "set-cookie") res.setHeader(name, value);
  const cookies = out.headers.getSetCookie();
  if (cookies.length) res.setHeader("set-cookie", cookies);
  res.writeHead(out.status);
  if (!out.body) {
    res.end();
    return;
  }
  const body = Readable.fromWeb(out.body as Parameters<typeof Readable.fromWeb>[0]);
  res.on("close", () => body.destroy());
  body.on("error", () => res.end());
  body.pipe(res);
}
