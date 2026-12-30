import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { CLASSIFIER_PROMPT, COMPANION_PROMPT, contextFor } from "../src/lib/prompt.ts";
import { checkRisk, moreSerious, type Risk } from "../src/lib/safety.ts";
import { allow } from "./rate-limit.ts";

const CHAT_MODEL = process.env.STRINGS_CHAT_MODEL || "claude-opus-5-6";
const SAFETY_MODEL = process.env.STRINGS_SAFETY_MODEL || "claude-opus-5-6";

const Body = z.object({
  mode: z.enum(["listen", "think", "laugh"]),
  day: z.number().int().min(1).max(10_000),
  weights: z.array(z.enum(["job", "home", "friends", "afraid", "family"])).max(5),
  since: z.enum(["days", "weeks", "months", "longer"]).nullable().default(null),
  hard: z.array(z.enum(["morning", "day", "evening", "night"])).max(4).default([]),
  triggers: z.array(z.enum(["couples", "songs", "profile", "alone", "work"])).max(5).default([]),
  helps: z.array(z.enum(["people", "writing", "busy", "quiet", "laughing"])).max(5).default([]),
  late: z.boolean().default(false),
  hasPeople: z.boolean().default(false),
  nobody: z.boolean().default(false),
  hasPlan: z.boolean().default(false),
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(6000) }))
    .min(1)
    .max(60)
    .refine((m) => m[0]!.role === "user" && m.at(-1)!.role === "user", "must start and end with the person"),
});
type Turn = z.infer<typeof Body>["messages"][number];

/** One JSON object per line. */
export type ChatEvent =
  | { type: "text"; text: string }
  | { type: "risk"; risk: Risk }
  | { type: "done" }
  | { type: "error"; code: "declined" | "busy" | "unavailable" };

const Verdict = z.object({ risk: z.enum(["none", "self_harm", "abuse", "harm_others"]) });

/** Second opinion on the latest message. Throws if no verdict could be reached. */
export async function classify(client: Anthropic, messages: Turn[]): Promise<Risk> {
  const transcript = messages
    .slice(-6)
    .map((m) => `${m.role === "user" ? "Person" : "App"}: ${m.content}`)
    .join("\n\n");
  const res = await client.messages.parse({
    model: SAFETY_MODEL,
    max_tokens: 4000,
    system: CLASSIFIER_PROMPT,
    messages: [{ role: "user", content: `<conversation>\n${transcript}\n</conversation>` }],
    output_config: { effort: "low", format: zodOutputFormat(Verdict) },
  });
  if (res.stop_reason !== "end_turn" || !res.parsed_output) throw new Error(`no verdict: ${res.stop_reason}`);
  return res.parsed_output.risk;
}

const json = (status: number, body: unknown) => Response.json(body, { status });

export async function handleChat(req: Request, client?: Anthropic): Promise<Response> {
  if (req.method !== "POST") return json(405, { error: "method" });
  if ((!client && !process.env.ANTHROPIC_API_KEY) || process.env.STRINGS_TWINE === "off") return json(503, { error: "not_configured" });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!allow(ip)) return json(429, { error: "busy" });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json(400, { error: "invalid" });
  const { messages, ...context } = parsed.data;
  const api = client ?? new Anthropic();

  const known = checkRisk(messages.at(-1)!.content);
  const abort = new AbortController();
  const enc = new TextEncoder();

  const body = new ReadableStream<Uint8Array>({
    async start(ctrl) {
      let open = true;
      const send = (e: ChatEvent) => {
        if (open) ctrl.enqueue(enc.encode(JSON.stringify(e) + "\n"));
      };
      if (known !== "none") send({ type: "risk", risk: known });

      const second = classify(api, messages)
        .then((r) => {
          const risk = moreSerious(known, r);
          if (risk !== known) send({ type: "risk", risk });
        })
        .catch((err: unknown) => {
          // The pattern check has already run and help stays one tap away.
          // Log the kind of failure only, never what anyone wrote.
          console.error("safety check failed:", err instanceof Error ? err.name : "unknown");
        });

      try {
        const stream = api.beta.messages.stream(
          {
            model: CHAT_MODEL,
            max_tokens: 8000,
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default",
            output_config: { effort: "low" },
            system: [
              { type: "text", text: COMPANION_PROMPT, cache_control: { type: "ephemeral" } },
              { type: "text", text: contextFor(context) },
            ],
            messages,
          },
          { signal: abort.signal },
        );
        stream.on("text", (text) => send({ type: "text", text }));
        const final = await stream.finalMessage();
        await second;
        send(final.stop_reason === "refusal" ? { type: "error", code: "declined" } : { type: "done" });
      } catch (err) {
        await second;
        const busy = err instanceof Anthropic.RateLimitError || err instanceof Anthropic.InternalServerError;
        if (!abort.signal.aborted) console.error("chat failed:", err instanceof Error ? err.name : "unknown");
        send({ type: "error", code: busy ? "busy" : "unavailable" });
      } finally {
        if (open) ctrl.close();
        open = false;
      }
    },
    cancel() {
      abort.abort();
    },
  });

  return new Response(body, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
  });
}
