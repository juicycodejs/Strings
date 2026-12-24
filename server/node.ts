import type { IncomingMessage, ServerResponse } from "node:http";
import { Readable } from "node:stream";
import { handleChat } from "./chat.ts";

const LIMIT = 500_000;

/** Lets Node's http server use the same web-standard handler as Vercel. */
export async function nodeChat(req: IncomingMessage, res: ServerResponse): Promise<void> {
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
  const method = req.method ?? "GET";
  const out = await handleChat(
    new Request("http://strings.local/api/chat", {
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
