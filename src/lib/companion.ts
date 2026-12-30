import type { ChatEvent } from "../../server/chat.ts";
import { native } from "./native.ts";
import { COMPANION_PROMPT, contextFor, type Context } from "./prompt.ts";
import type { ChatTurn } from "./store.ts";

export type Failure = "not_configured" | "busy" | "declined" | "unavailable" | "offline";
export interface Ask extends Context { messages: ChatTurn[]; signal: AbortSignal }
type Emit = (e: Exclude<ChatEvent, { type: "error" }>) => void;

export class CompanionError extends Error {
  constructor(readonly code: Failure) {
    super(code);
  }
}

type Sample = (
  input: ChatTurn[],
  opts: { onText: (t: { text: string }) => void; signal: AbortSignal; cache: false },
) => Promise<{ text: string }>;
interface Kept { drafts?: unknown }
declare global {
  interface Window {
    claude?: {
      use?: (name: string) => Promise<unknown>;
      /** Carries something from one version of a preview to the next. */
      hot?: { snapshot?: (take: () => Kept) => void; ready?: (start: (kept?: Kept) => void) => void; data?: Kept };
    };
  }
}

/** Inside a claude.ai preview there is no server, so ask Claude through the page. */
async function viaPreview(ask: Ask, emit: Emit): Promise<void> {
  const sample = (await window.claude!.use!("sample")) as Sample | null;
  if (!sample) throw new CompanionError("not_configured");
  const [first, ...rest] = ask.messages;
  const setup = `${COMPANION_PROMPT}\n\n${contextFor(ask)}\n\nReply only as Twine. Their first message:\n\n${first!.content}`;
  let sent = 0;
  try {
    const { text } = await sample([{ role: "user", content: setup }, ...rest], {
      signal: ask.signal,
      cache: false,
      onText: ({ text }) => {
        if (text.length > sent) emit({ type: "text", text: text.slice(sent) });
        sent = Math.max(sent, text.length);
      },
    });
    if (text.length > sent) emit({ type: "text", text: text.slice(sent) });
    emit({ type: "done" });
  } catch (err) {
    const code = (err as { code?: string }).code;
    throw new CompanionError(code === "rate_limited" ? "busy" : code === "not_granted" ? "not_configured" : "unavailable");
  }
}

/**
 * Phones lose their signal for a moment all the time, so there it tries three
 * times. The waits double, with some chance mixed in, so that phones coming
 * back from the same dead spot don't all knock at once.
 */
async function reach(body: string, signal: AbortSignal): Promise<Response> {
  const tries = native ? 3 : 1;
  for (let i = 1; ; i++) {
    try {
      return await fetch(native ? `${native.server}/api/v1/chat` : "/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
        signal,
      });
    } catch {
      if (i === tries || signal.aborted) throw new CompanionError("offline");
      await new Promise((done) => setTimeout(done, 400 * 2 ** i * (0.5 + Math.random())));
    }
  }
}

async function viaServer(ask: Ask, emit: Emit): Promise<void> {
  const { signal, ...body } = ask;
  const res = await reach(JSON.stringify(body), signal);
  if (res.status === 503) throw new CompanionError("not_configured");
  if (res.status === 429) throw new CompanionError("busy");
  if (!res.ok || !res.body) throw new CompanionError("unavailable");

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read().catch(() => {
      throw new CompanionError("offline");
    });
    if (done) throw new CompanionError("offline"); // ended without a "done" event
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop()!;
    for (const line of lines) {
      if (!line) continue;
      const e = JSON.parse(line) as ChatEvent;
      if (e.type === "error") throw new CompanionError(e.code);
      emit(e);
      if (e.type === "done") return;
    }
  }
}

export const inPreview = () => typeof window.claude?.use === "function";

export const askTwine = (ask: Ask, emit: Emit) => (inPreview() ? viaPreview : viaServer)(ask, emit);
