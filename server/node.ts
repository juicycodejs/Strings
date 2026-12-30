import type { IncomingMessage, ServerResponse } from "node:http";
import { Readable } from "node:stream";
import { handleChat } from "./chat.ts";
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
  const fwd = req.headers["x-forwarded-for"];
  headers.set("x-forwarded-for", (Array.isArray(fwd) ? fwd[0] : fwd) ?? req.socket.remoteAddress ?? "local");
  if (req.headers.origin) headers.set("origin", req.headers.origin);
  const method = req.method ?? "GET";
  const out = await handle(
    new Request("http://strings.local/api", {
      method,
      headers,
      body: method === "POST" ? Buffer.concat(chunks) : undefined,
    }),
  );
  res.writeHead(out.status, Object.fromEntries(out.headers));
  if (!out.body) {
    res.end();
    return;
  }
  const body = Readable.fromWeb(out.body as Parameters<typeof Readable.fromWeb>[0]);
  res.on("close", () => body.destroy());
  body.on("error", () => res.end());
  body.pipe(res);
}
