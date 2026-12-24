import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Felt } from "../components/Felt.tsx";
import { Support } from "../components/Support.tsx";
import { Button, Column, LinkRow, Row, TextArea, TextButton } from "../components/ui.tsx";
import { askTwine, CompanionError, inPreview, type Failure } from "../lib/companion.ts";
import { useDraft } from "../lib/nav.ts";
import { isNight } from "../lib/night.ts";
import { answersOf } from "../lib/personal.ts";
import { MODES, type Mode } from "../lib/prompt.ts";
import { checkRisk, moreSerious, type Risk } from "../lib/safety.ts";
import { journeyDay, update, useStore, type ChatTurn } from "../lib/store.ts";

const FAILED: Record<Failure, string> = {
  not_configured: "Twine isn't connected yet. Everything else in Strings works without it.",
  busy: "Twine is getting a lot of messages. Wait a minute, then send again.",
  declined: "Twine couldn't answer that one. Try putting it another way, or talk to a person through Get help.",
  unavailable: "Twine didn't answer. Your message is still here, so you can send it again.",
  offline: "The connection dropped. Check your internet, then send again.",
};

const SAID = "animate-arrive wrap-anywhere whitespace-pre-wrap";
const TWINE = `${SAID} justify-self-start border-l-4 border-thread pl-4`;
const YOU = `${SAID} max-w-[min(85%,46ch)] justify-self-end rounded-2xl bg-washed px-4 py-3`;

/** Long chats are trimmed for the AI, never on screen. It must start with the person. */
export function recent(chat: ChatTurn[], max = 40): ChatTurn[] {
  const cut = chat.slice(-max);
  const start = cut.findIndex((t) => t.role === "user");
  return start < 0 ? [] : cut.slice(start);
}

export function Talk() {
  const { chat, profile, people } = useStore();
  const [mode, setMode] = useState<Mode>(answersOf(profile!).helps.includes("laughing") ? "laugh" : "listen");
  const [draft, setDraft] = useDraft("say");
  const [reply, setReply] = useState<string | null>(null);
  const [failed, setFailed] = useState<Failure | null>(null);
  const [risk, setRisk] = useState<Risk>("none");
  const [closing, setClosing] = useState(false);
  const running = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => () => running.current?.abort(), []);
  // When help appears, keep it on screen instead of following the reply past it.
  const holding = useRef(false);
  useEffect(() => {
    if (risk === "none") return;
    holding.current = true;
    document.getElementById("support")?.scrollIntoView({ block: "start" });
  }, [risk]);
  useEffect(() => {
    if (!holding.current && (chat.length || reply)) end.current?.scrollIntoView({ block: "end" });
  }, [chat.length, reply, failed]);

  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    const text = draft.trim();
    if (!text || reply !== null) return;
    const turns: ChatTurn[] = [...chat, { role: "user", content: text }];
    const here = checkRisk(text);
    if (here !== "none") setRisk((r) => moreSerious(r, here));
    if (here === "none" || here === risk) holding.current = false;
    setDraft("");
    setFailed(null);
    setClosing(false);
    setReply("");
    update((s) => ({ ...s, chat: turns }));

    const abort = new AbortController();
    running.current = abort;
    let got = "";
    try {
      await askTwine(
        { messages: recent(turns), mode, day: journeyDay(profile!), weights: profile!.weights, ...answersOf(profile!), late: isNight(), hasPeople: people.length > 0, signal: abort.signal },
        (ev) => {
          if (ev.type === "text") setReply((got += ev.text));
          if (ev.type === "risk") setRisk((r) => moreSerious(r, ev.risk));
        },
      );
      if (got.trim()) update((s) => ({ ...s, chat: [...turns, { role: "assistant", content: got.trim() }] }));
      else throw new CompanionError("unavailable");
    } catch (err) {
      if (abort.signal.aborted) return;
      // Put the message back in the box, so nothing they wrote is lost.
      update((s) => ({ ...s, chat }));
      setDraft(text);
      setFailed(err instanceof CompanionError ? err.code : "unavailable");
    } finally {
      if (!abort.signal.aborted) setReply(null);
    }
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void send();
    }
  };

  return (
    <Column>
      <h1>Talk to Twine</h1>
      <p className="text-sm text-soft">
        Twine is an AI, not a person or a therapist. What you type here, along with your survey answers, goes to {inPreview() ? "Claude through your own account" : "Anthropic, the company behind the AI, which may keep it for up to 30 days"}. Leave out full names and numbers.
      </p>
      <Row role="group" aria-label="What kind of talk">
        {(Object.keys(MODES) as Mode[]).map((m) => (
          <Button key={m} look="choice" aria-pressed={mode === m} onClick={() => setMode(m)}>{MODES[m].label}</Button>
        ))}
      </Row>
      <div className="grid w-full gap-3.5" role="log" aria-label="Conversation">
        {chat.length === 0 && reply === null && <p className={TWINE}>{MODES[mode].opener}</p>}
        {chat.map((t, i) => <p key={i} className={t.role === "user" ? YOU : TWINE}>{t.content}</p>)}
        {reply !== null && <p className={TWINE}>{reply || <span className="animate-wait text-soft">Twine is thinking</span>}</p>}
      </div>
      <Support risk={risk} />
      {failed && (
        <div className="grid animate-arrive gap-1.5" role="status">
          <p>{FAILED[failed]}</p>
          {failed === "not_configured" && <p><a href="#write">Write it down instead</a></p>}
        </div>
      )}
      {closing && <Felt tool="talk" />}
      <form className="sticky bottom-0 grid w-full grid-cols-[1fr_auto] items-end gap-2.5 bg-low/90 py-3 backdrop-blur-[10px]" onSubmit={send}>
        <label htmlFor="say" className="sr-only">Your message</label>
        <TextArea className="short:h-12 short:resize-none" id="say" rows={2} maxLength={4000} placeholder="Say it however it comes out" value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={onKey} />
        <Button type="submit" disabled={reply !== null || !draft.trim()}>Send</Button>
      </form>
      {chat.length > 0 && reply === null && (
        <LinkRow>
          {!closing && <TextButton onClick={() => setClosing(true)}>I'm done for now</TextButton>}
          <TextButton onClick={() => { update((s) => ({ ...s, chat: [] })); setRisk("none"); setClosing(false); }}>Delete this chat</TextButton>
        </LinkRow>
      )}
      <div ref={end} />
    </Column>
  );
}
