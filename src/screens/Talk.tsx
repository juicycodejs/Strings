import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { Felt } from "../components/Felt.tsx";
import { Support } from "../components/Support.tsx";
import { Glyph, Mark } from "../components/Glyph.tsx";
import { Button, ButtonLink, Card, Column, LinkRow, Nudge, Row, TextButton } from "../components/ui.tsx";
import { askTwine, CompanionError, inPreview, type Failure } from "../lib/companion.ts";
import { native, useTwine } from "../lib/native.ts";
import { useDraft } from "../lib/nav.ts";
import { isNight } from "../lib/night.ts";
import { answersOf } from "../lib/personal.ts";
import { MODES, type Mode } from "../lib/prompt.ts";
import { checkRisk, moreSerious, type Risk } from "../lib/safety.ts";
import { journeyDay, update, useStore, type ChatTurn } from "../lib/store.ts";
import { needFor } from "./Home.tsx";

const FAILED: Record<Failure, string> = {
  not_configured: "Twine isn’t connected yet. Everything else in Strings works without it.",
  busy: "Twine is getting a lot of messages. Wait a minute, then send again.",
  declined: "Twine couldn’t answer that one. Try putting it another way, or talk to a person through Get help.",
  unavailable: "Twine didn’t answer. Your message is still here, so you can send it again.",
  offline: "The connection dropped. Check your internet, then send again.",
};

/** Twine speaks beside its mark. What the person says sits on the right. */
function Said({ by, children }: { by: "you" | "twine"; children: ReactNode }) {
  if (by === "you") return <p className="max-w-[min(85%,46ch)] animate-arrive justify-self-end rounded-3xl rounded-br-lg bg-washed px-5 py-3 wrap-anywhere whitespace-pre-wrap">{children}</p>;
  return (
    <div className="grid animate-arrive grid-cols-[2.25rem_1fr] gap-3.5 justify-self-start">
      <span className="grid size-9 place-items-center rounded-full border border-hair bg-raw/60" aria-hidden="true"><Mark className="w-5 stroke-[2.6]" /></span>
      <p className="pt-1 wrap-anywhere whitespace-pre-wrap">{children}</p>
    </div>
  );
}

/** Long chats are trimmed for the AI, never on screen. It must start with the person. */
export function recent(chat: ChatTurn[], max = 40): ChatTurn[] {
  const cut = chat.slice(-max);
  const start = cut.findIndex((t) => t.role === "user");
  return start < 0 ? [] : cut.slice(start);
}

export function Talk() {
  const { chat, profile, people, plan, agreed } = useStore();
  const twine = useTwine();
  // In the phone apps, nothing goes to an AI until they've said yes to it.
  const open = twine === "on" && (!native || agreed === true);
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
        { messages: recent(turns), mode, day: journeyDay(profile!), weights: profile!.weights, ...answersOf(profile!), late: isNight(), hasPeople: people.length > 0, nobody: profile!.nobody === true, hasPlan: plan !== null, signal: abort.signal },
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
      {open && <p className="text-sm text-soft">
        Twine is an AI, not a person or a therapist. What you type here, along with your survey answers, goes to {inPreview() ? "Claude through your own account" : "Anthropic, the company behind the AI, which may keep it for up to 30 days"}. Leave out full names and numbers.
      </p>}
      {twine !== "on" && <NotHere old={twine === "old"} nobody={profile!.nobody === true} />}
      {twine === "on" && !open && <Permission />}
      {open && <Row role="group" aria-label="What kind of talk">
        {(Object.keys(MODES) as Mode[]).map((m) => (
          <Button key={m} look="choice" aria-pressed={mode === m} onClick={() => setMode(m)}>{MODES[m].label}</Button>
        ))}
      </Row>}
      <div className="grid w-full gap-5 py-2" role="log" aria-label="Conversation">
        {open && chat.length === 0 && reply === null && <Said by="twine">{MODES[mode].opener}</Said>}
        {chat.map((t, i) => <Said key={i} by={t.role === "user" ? "you" : "twine"}>{t.content}</Said>)}
        {reply !== null && <Said by="twine">{reply || <span className="animate-wait text-soft">Twine is thinking</span>}</Said>}
      </div>
      <Support risk={risk} />
      {failed && (
        <div className="grid animate-arrive gap-1.5" role="status">
          <p>{FAILED[failed]}</p>
          {failed === "not_configured" && <p><a href="#write">Write it down instead</a></p>}
        </div>
      )}
      {closing && <Felt tool="talk" />}
      {open && <form
        className="sticky bottom-5 z-30 dock:bottom-[calc(var(--spacing-dock)+0.75rem)] flex w-full items-end gap-2 rounded-[1.75rem] border border-edge bg-raw/85 p-1.5 pl-5 shadow-float backdrop-blur-xl transition-colors focus-within:border-weft has-[textarea:focus-visible]:outline-3 has-[textarea:focus-visible]:outline-offset-3 has-[textarea:focus-visible]:outline-loose short:bottom-2"
        onSubmit={send}
      >
        <label htmlFor="say" className="sr-only">Your message</label>
        <textarea className="field-sizing-content max-h-40 min-h-11 flex-1 resize-none py-2.5 leading-[1.4] outline-none placeholder:text-soft short:max-h-11" id="say" rows={1} maxLength={4000} placeholder="Say it however it comes out" value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={onKey} />
        <button type="submit" aria-label="Send" title="Send" className="grid size-11 flex-none cursor-pointer place-items-center rounded-full bg-weft text-raw transition-opacity disabled:cursor-default disabled:opacity-35" disabled={reply !== null || !draft.trim()}>
          <Glyph of="send" className="size-5 stroke-2" />
        </button>
      </form>}
      {chat.length > 0 && reply === null && (
        <LinkRow>
          {!closing && <TextButton onClick={() => setClosing(true)}>I’m done for now</TextButton>}
          <TextButton onClick={() => { update((s) => ({ ...s, chat: [] })); setRisk("none"); setClosing(false); }}>Delete this chat</TextButton>
        </LinkRow>
      )}
      <div ref={end} />
    </Column>
  );
}

/** Said before they start typing. Nobody should find out after pouring it all out. */
function NotHere({ old, nobody }: { old: boolean; nobody: boolean }) {
  return (
    <>
      <Nudge role="status">{old ? "Twine, the AI you can talk to, needs a newer version of Strings. Update it from your app store." : "Twine, the AI you can talk to, isn’t connected in this version yet."} Everything else in Strings works without it.</Nudge>
      <Row>
        <ButtonLink href="#people">{needFor("people", nobody).title}</ButtonLink>
        <ButtonLink look="quiet" href="#write">Write it down instead</ButtonLink>
      </Row>
    </>
  );
}

function Permission() {
  return (
    <Card className="w-full">
      <h2>Is this okay with you?</h2>
      <p>Twine is an AI, not a person or a therapist. If you say yes, what you type here and your survey answers go to Anthropic, the company behind the AI. It may keep them for up to 30 days.</p>
      <p>Your letters, check-ins and plan are never sent, and nor are the names of your people. You can stop whenever you like, in your settings.</p>
      <Row>
        <Button onClick={() => update((s) => ({ ...s, agreed: true }))}>Yes, let’s talk</Button>
        <ButtonLink look="quiet" href="#home">Not now</ButtonLink>
      </Row>
    </Card>
  );
}
