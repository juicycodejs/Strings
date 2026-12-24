import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Felt } from "../components/Felt.tsx";
import { Support } from "../components/Support.tsx";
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
    <section className="column chat">
      <h1>Talk to Twine</h1>
      <p className="small">
        Twine is an AI, not a person or a therapist. What you type here, along with your survey answers, goes to {inPreview() ? "Claude through your own account" : "Anthropic, the company behind the AI, which may keep it for up to 30 days"}. Leave out full names and numbers.
      </p>
      <div className="row" role="group" aria-label="What kind of talk">
        {(Object.keys(MODES) as Mode[]).map((m) => (
          <button key={m} className="choice" aria-pressed={mode === m} onClick={() => setMode(m)}>{MODES[m].label}</button>
        ))}
      </div>
      <div className="log" role="log" aria-label="Conversation">
        {chat.length === 0 && reply === null && <p className="twine">{MODES[mode].opener}</p>}
        {chat.map((t, i) => <p key={i} className={t.role === "user" ? "you" : "twine"}>{t.content}</p>)}
        {reply !== null && <p className="twine">{reply || <span className="waiting">Twine is thinking</span>}</p>}
      </div>
      <Support risk={risk} />
      {failed && (
        <div className="failed" role="status">
          <p>{FAILED[failed]}</p>
          {failed === "not_configured" && <p><a href="#write">Write it down instead</a></p>}
        </div>
      )}
      {closing && <Felt tool="talk" />}
      <form className="say" onSubmit={send}>
        <label htmlFor="say" className="hidden">Your message</label>
        <textarea id="say" rows={2} maxLength={4000} placeholder="Say it however it comes out" value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={onKey} />
        <button type="submit" disabled={reply !== null || !draft.trim()}>Send</button>
      </form>
      {chat.length > 0 && reply === null && (
        <p className="row while">
          {!closing && <button className="plain" onClick={() => setClosing(true)}>I'm done for now</button>}
          <button className="plain" onClick={() => { update((s) => ({ ...s, chat: [] })); setRisk("none"); setClosing(false); }}>Delete this chat</button>
        </p>
      )}
      <div ref={end} />
    </section>
  );
}
