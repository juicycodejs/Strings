import Anthropic from "@anthropic-ai/sdk";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, expect, test, vi } from "vitest";
import { handleChat, type ChatEvent } from "../server/chat.ts";
import { allow } from "../server/rate-limit.ts";

/** Stands in for the Claude API, so these tests need no key and cost nothing. */
let server: Server | undefined;
afterEach(() => server?.close());
type Seen = { model: string; stream?: boolean; fallbacks?: unknown; system: unknown; messages: unknown[] };

async function fake(opts: { risk?: string; safetyDown?: boolean; chatStatus?: number; stop?: string }) {
  const seen: Seen[] = [];
  server = createServer(async (req, res) => {
    let raw = "";
    for await (const c of req) raw += c;
    const body = JSON.parse(raw) as Seen;
    seen.push(body);
    const usage = { input_tokens: 1, output_tokens: 1 };
    if (!body.stream) {
      if (opts.safetyDown) return void res.writeHead(400, { "content-type": "application/json" }).end('{"type":"error","error":{"type":"invalid_request_error","message":"x"}}');
      return void res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({
        id: "m", type: "message", role: "assistant", model: body.model, stop_reason: "end_turn", stop_sequence: null, usage,
        content: [{ type: "text", text: JSON.stringify({ risk: opts.risk ?? "none" }) }],
      }));
    }
    if (opts.chatStatus) return void res.writeHead(opts.chatStatus, { "content-type": "application/json" }).end('{"type":"error","error":{"type":"overloaded_error","message":"x"}}');
    res.writeHead(200, { "content-type": "text/event-stream" });
    const ev = (e: { type: string }) => res.write(`event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`);
    ev({ type: "message_start", message: { id: "m", type: "message", role: "assistant", model: body.model, content: [], stop_reason: null, stop_sequence: null, usage } } as never);
    ev({ type: "content_block_start", index: 0, content_block: { type: "text", text: "" } } as never);
    for (const text of ["Hey. ", "What happened?"]) ev({ type: "content_block_delta", index: 0, delta: { type: "text_delta", text } } as never);
    ev({ type: "content_block_stop", index: 0 } as never);
    ev({ type: "message_delta", delta: { stop_reason: opts.stop ?? "end_turn", stop_sequence: null }, usage } as never);
    ev({ type: "message_stop" });
    res.end();
  });
  await new Promise<void>((r) => server!.listen(0, "127.0.0.1", r));
  const client = new Anthropic({ apiKey: "test", baseURL: `http://127.0.0.1:${(server!.address() as AddressInfo).port}`, maxRetries: 0 });
  return { client, seen };
}

let visitor = 0;
const post = (content: string, extra: object = {}) =>
  new Request("http://x/api/chat", {
    method: "POST",
    headers: { "x-forwarded-for": `10.0.0.${visitor++}` },
    body: JSON.stringify({ mode: "listen", day: 3, weights: ["job"], messages: [{ role: "user", content }], ...extra }),
  });
const events = async (r: Response) => (await r.text()).trim().split("\n").map((l) => JSON.parse(l) as ChatEvent);

test("streams a reply", async () => {
  const { client, seen } = await fake({});
  const got = await events(await handleChat(post("she left"), client));
  expect(got).toEqual([{ type: "text", text: "Hey. " }, { type: "text", text: "What happened?" }, { type: "done" }]);
  const chat = seen.find((s) => s.stream)!;
  expect(chat.fallbacks).toBe("default");
  expect(JSON.stringify(chat.system)).toContain("out of work");
  expect(JSON.stringify(chat.system)).not.toContain("middle of the night where");
});

test("tells the AI when it's late, without naming anyone", async () => {
  const { client, seen } = await fake({});
  await events(await handleChat(post("can't sleep", { late: true, hasPeople: true, since: "weeks", hard: ["night"], helps: ["people"] }), client));
  const system = JSON.stringify(seen.find((s) => s.stream)!.system);
  expect(system).toContain("middle of the night where");
  expect(system).toContain("people they trust");
  expect(system).toContain("last few weeks");
  expect(system).toContain("talking to people they love");
});

test("the AI hears that someone can't think of anyone, and never who anyone is", async () => {
  const { client, seen } = await fake({});
  await events(await handleChat(post("so lonely", { nobody: true, people: [{ name: "Riya", phone: "98765" }] }), client));
  await events(await handleChat(post("so lonely", { hasPeople: true }), client));
  const [alone, not] = seen.filter((s) => s.stream).map((s) => JSON.stringify(s));
  expect(alone).toContain("couldn't think of anyone right now");
  expect(alone).not.toMatch(/Riya|98765/);
  expect(not).not.toContain("couldn't think of anyone right now");
});

test("the AI hears that there's a plan, never what's in it", async () => {
  const { client, seen } = await fake({});
  await events(await handleChat(post("bad night", { hasPlan: true, plan: { line: "secret words", people: [{ name: "Riya", phone: "12345" }] } }), client));
  await events(await handleChat(post("bad night"), client));
  const [withPlan, without] = seen.filter((s) => s.stream).map((s) => JSON.stringify(s));
  expect(withPlan).toContain("made a plan for bad nights");
  expect(withPlan).not.toMatch(/secret words|Riya|12345/);
  expect(without).not.toContain("made a plan for bad nights");
});

test("shows help before the AI answers when the words are plain", async () => {
  const { client } = await fake({});
  expect((await events(await handleChat(post("I want to kill myself"), client)))[0]).toEqual({ type: "risk", risk: "self_harm" });
});

test("the AI check catches what patterns miss", async () => {
  const { client } = await fake({ risk: "self_harm" });
  const got = await events(await handleChat(post("tell my mom i love her ok"), client));
  expect(got).toContainEqual({ type: "risk", risk: "self_harm" });
});

test("the AI check can't talk the patterns out of it", async () => {
  const { client } = await fake({ risk: "none" });
  const got = await events(await handleChat(post("I want to die"), client));
  expect(got.filter((e) => e.type === "risk")).toEqual([{ type: "risk", risk: "self_harm" }]);
});

test("help still shows when the AI is down, and logs hold no message text", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const { client } = await fake({ safetyDown: true, chatStatus: 529 });
  const got = await events(await handleChat(post("I want to kill myself"), client));
  expect(got).toEqual([{ type: "risk", risk: "self_harm" }, { type: "error", code: "busy" }]);
  expect(JSON.stringify(log.mock.calls)).not.toContain("kill");
  log.mockRestore();
});

test("a refusal is reported, not shown as an answer", async () => {
  const { client } = await fake({ stop: "refusal" });
  expect((await events(await handleChat(post("hi"), client))).at(-1)).toEqual({ type: "error", code: "declined" });
});

test("turns away bad requests", async () => {
  const { client } = await fake({});
  expect((await handleChat(post("x", { mode: "nope" }), client)).status).toBe(400);
  expect((await handleChat(post("x".repeat(6001)), client)).status).toBe(400);
  expect((await handleChat(post("x", { messages: [{ role: "assistant", content: "hi" }] }), client)).status).toBe(400);
  expect((await handleChat(new Request("http://x/api/chat"), client)).status).toBe(405);
});

test("limits how fast one visitor can send", () => {
  for (let i = 0; i < 40; i++) expect(allow("a", 1000)).toBe(true);
  expect(allow("a", 1000)).toBe(false);
  expect(allow("b", 1000)).toBe(true);
  expect(allow("a", 1000 + 10 * 60_000)).toBe(true);
});
