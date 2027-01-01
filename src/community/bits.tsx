import { useEffect, useRef, useState, type FormEvent, type ReactNode, type RefObject } from "react";
import type { Line } from "../../server/community/rules.ts";
import { Mine, Theirs } from "../components/Chat.tsx";
import { Button, Field, Input, Nudge, Row, TextArea, TextButton } from "../components/ui.tsx";
import { ask, SAY, whyNot, type Said } from "./api.ts";
import { demo } from "./demo-info.ts";
import { setMe, type Me } from "./live.ts";

/** Does one thing at a time, and says why if it didn't work. */
export function useDo(): { busy: boolean; said: Said | null; run: (work: () => Promise<unknown>) => Promise<boolean>; clear: () => void } {
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<Said | null>(null);
  const run = async (work: () => Promise<unknown>) => {
    if (busy) return false;
    setBusy(true);
    setSaid(null);
    try {
      await work();
      return true;
    } catch (e) {
      setSaid(whyNot(e));
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, said, run, clear: () => setSaid(null) };
}

export const Trouble = ({ said, words }: { said: Said | null; words?: Partial<Record<Said, string>> }) =>
  <div className="w-full empty:hidden" role="status">{said && <Nudge>{words?.[said] ?? SAY[said]}</Nudge>}</div>;

export function Form({ onSend, className = "grid w-full justify-items-start gap-5", children }: { onSend: () => void; className?: string; children: ReactNode }) {
  return <form className={className} noValidate onSubmit={(e: FormEvent) => { e.preventDefault(); onSend(); }}>{children}</form>;
}

/** An email, then the code we sent to it. There's no password to forget. */
export function SignIn({ why, onDone }: { why: string; onDone: (me: Me) => void }) {
  const [email, setEmail] = useState(demo?.email ?? "");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const { busy, said, run, clear } = useDo();
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => { if (sent) box.current?.focus(); }, [sent]);

  const post = () => run(() => ask("code", { email })).then((ok) => { if (ok) { setSent(true); setCode(""); } });
  const enter = (digits: string) => run(async () => {
    const me = await ask("enter", { email, code: digits });
    setMe(me);
    onDone(me);
  }).then((ok) => { if (!ok) setCode(""); });

  if (!sent) {
    return (
      <Form onSend={() => void post()}>
        <h1>Where should we send a code?</h1>
        <p>{why}</p>
        <Field className="max-w-90">Your email<Input id="email" type="email" autoComplete="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Trouble said={said} words={{ invalid: "That doesn’t look like an email address." }} />
        <Button type="submit" disabled={busy || !email.trim()}>Send me a code</Button>
      </Form>
    );
  }
  return (
    <Form onSend={() => void enter(code)}>
      <h1>Type in the code.</h1>
      <p>{demo ? <>This is a demo, so no email was sent. The code is <b>{demo.code}</b>.</> : <>We’ve sent six numbers to <b className="wrap-anywhere">{email.trim()}</b>. They work for ten minutes. If they don’t arrive, look in your spam.</>}</p>
      <Field className="max-w-60">Six numbers<Input ref={box} id="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="text-center font-display text-xl tracking-[0.3em]" value={code}
        onChange={(e) => { const digits = e.target.value.replace(/\D/g, ""); setCode(digits); if (digits.length === 6) void enter(digits); }} /></Field>
      <Trouble said={said} words={{ wrong: "That code didn’t work. Check it, or ask for a new one.", invalid: "The code is six numbers." }} />
      <Row>
        <Button type="submit" disabled={busy || code.length < 6}>Carry on</Button>
        <TextButton disabled={busy} onClick={() => { setSent(false); clear(); }}>Use another email, or send a new code</TextButton>
      </Row>
    </Form>
  );
}

/** A first letter stands in for a face. There are no photos. */
export const Initial = ({ of }: { of: string }) => <span className="font-display text-sm">{[...of][0]?.toUpperCase()}</span>;

/** The conversation. `mine` says which lines this person wrote. */
/** `hold` keeps it from scrolling on, while something more important is showing. */
export function Lines({ lines, mine, other, hold }: { lines: Line[]; mine: Line["by"]; other: (by: Line["by"]) => string; hold?: RefObject<boolean> }) {
  const end = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (hold?.current) return;
    end.current?.scrollIntoView({ block: "end", behavior: first.current ? "instant" : "smooth" });
    first.current = false;
  }, [lines.length]);
  return (
    <>
      <div className="grid w-full gap-5 py-2" role="log" aria-label="Conversation">
        {lines.map((l) => l.by === "note" ? <p key={l.n} className="animate-arrive text-center text-sm text-soft">{l.text}</p>
          : l.by === mine ? <Mine key={l.n}>{l.text}</Mine>
          : <Theirs key={l.n} mark={<Initial of={other(l.by)} />}><span className="sr-only">{other(l.by)}: </span>{l.text}</Theirs>)}
      </div>
      <div ref={end} className="scroll-mb-44" />
    </>
  );
}

/** Nobody has to say why. */
export function ReportBox({ about, onSend, onStop }: { about: string; onSend: (why: string) => Promise<unknown>; onStop: () => void }) {
  const [why, setWhy] = useState("");
  const { busy, said, run } = useDo();
  return (
    <Form onSend={() => void run(() => onSend(why))} className="grid w-full animate-arrive justify-items-start gap-5 border-t border-hair pt-6">
      <h2>Report {about}</h2>
      <p>An admin will read the conversation and decide what happens. {about} isn’t told who reported them, but they may guess.</p>
      <Field>What happened? You don’t have to say.<TextArea id="why" rows={2} maxLength={2000} value={why} onChange={(e) => setWhy(e.target.value)} /></Field>
      <Trouble said={said} />
      <Row><Button type="submit" disabled={busy}>Send the report</Button><Button look="quiet" onClick={onStop} type="button">Never mind</Button></Row>
    </Form>
  );
}
