import { useEffect, useRef, useState } from "react";
import { Felt } from "../components/Felt.tsx";
import { Support } from "../components/Support.tsx";
import { AfterUnsaid, Unsaid, UNSAID } from "../components/Unsaid.tsx";
import { Button, Column, Disclosure, Field, Nudge, Row, TextArea, TextButton } from "../components/ui.tsx";
import { here, place } from "../lib/native.ts";
import { useDraft, useStep } from "../lib/nav.ts";
import { checkRisk, type Risk } from "../lib/safety.ts";
import { shouldSuggestFacts, update, useStore, type Page } from "../lib/store.ts";

const KINDS: Record<Page["kind"], { label: string; prompt: string; saved: string }> = {
  them: { label: "To them", prompt: "Say what you’d never send.", saved: "Letter to them" },
  me: { label: "To me", prompt: "What would you say to a friend who felt like this?", saved: "Letter to me" },
  facts: { label: "Just today", prompt: "Only what happened today. What you ate, where you went, who you saw. No feelings needed.", saved: "A day" },
  dream: { label: "A dream", prompt: "", saved: "A dream with a new ending" },
};
type Kind = Page["kind"] | "unsaid";

export function Write({ start = "them" }: { start?: Kind }) {
  const { pages, savedAt } = useStore();
  const [kind, setKind] = useState<Kind>(start);
  // Two drafts, so what's said on one never turns up on the other, next to "Keep it".
  const page = useDraft("page");
  const secret = useDraft("unsaid");
  const [text, setText] = kind === "unsaid" ? secret : page;
  const [feeling, setFeeling] = useState<number | null>(null);
  /** What was let go: whether it was in their own words, and what the check made of it. */
  const [gone, setGone] = useState<{ own: boolean; risk: Risk }>({ own: false, risk: "none" });
  const [going, setGoing] = useState<string | null>(null);
  const [step, setStep] = useStep("writing");

  // Leaving mid-animation must not add a step to whatever screen comes next.
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const keep = () => {
    if (kind === "unsaid") return;
    update((s) => ({ ...s, pages: [...s.pages, { id: crypto.randomUUID(), kind, text: text.trim(), at: Date.now() }] }));
    setText("");
    setStep("kept");
  };
  const release = () => {
    const own = text.trim();
    setGone({ own: own !== "", risk: checkRisk(own) });
    setText("");
    setGoing(own || (feeling === null ? "" : UNSAID[feeling]!.says));
    timer.current = setTimeout(() => {
      setGoing(null);
      setStep("gone");
    }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 600 : 3200);
  };

  if (going !== null) {
    const words = going.split(/\s+/).slice(0, 160);
    return (
      <Column>
        <h1 className="sr-only">Letting it go</h1>
        <p className="text-[1.5rem] leading-[1.6]" aria-hidden="true">
          {words.map((w, i) => <span key={i} className="inline-block animate-pull whitespace-pre" style={{ animationDelay: `${(i / words.length) * 1.8}s` }}>{w} </span>)}
        </p>
        <p role="status" className="sr-only">Letting it go</p>
      </Column>
    );
  }
  if (step === "kept" || step === "gone") {
    return (
      <Column>
        <h1>{step === "gone" ? "Gone. Nobody has it now, not even us." : "Kept, just for you."}</h1>
        {step === "gone" && kind === "unsaid"
          ? <AfterUnsaid angry={feeling === 0} asks={gone.own} found={gone.risk} />
          : <>{step === "gone" && <Support risk={gone.risk} />}<Felt tool="write" /></>}
        {step === "kept" && (savedAt ?? 0) < Date.now() - 7 * 86_400_000 && (
          <p className="text-sm text-soft">It’s only {here()}. <a href="#backup">Save a backup</a>, so it can’t get lost.</p>
        )}
        <TextButton onClick={() => history.back()}>Write something else</TextButton>
      </Column>
    );
  }

  return (
    <Column>
      <h1>Get it out of your head.</h1>
      <Row role="group" aria-label="What to write">
        {(["them", "me", "facts", "unsaid"] as const).map((k) => (
          <Button key={k} look="choice" aria-pressed={kind === k} onClick={() => setKind(k)}>{k === "unsaid" ? "Not out loud" : KINDS[k].label}</Button>
        ))}
      </Row>
      {kind === "unsaid" ? <Unsaid text={text} onText={setText} feeling={feeling} onFeeling={setFeeling} onLetGo={release} /> : <>
        {kind === "them" && shouldSuggestFacts(pages) && (
          <Nudge>
            You’ve written to them a few times this week. For some people, going over it again keeps it raw, and plain notes about the day help more.{" "}
            <TextButton inline onClick={() => setKind("facts")}>Write about today instead</TextButton>
          </Nudge>
        )}
        <Field>
          {KINDS[kind].prompt}
          <TextArea id="page" rows={9} value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        <Support risk={checkRisk(text)} />
        <Row>
          <Button disabled={!text.trim()} onClick={keep}>Keep it</Button>
          <Button look="quiet" disabled={!text.trim()} onClick={release}>Let it unravel</Button>
        </Row>
        <p className="text-sm text-soft">Kept pages stay {here()}. Anyone who can open {place()} can read them. Unravelled pages are never saved.</p>
        {pages.length > 0 && (
          <>
            <h2>Kept</h2>
            <ul className="w-full border-t border-hair">
              {[...pages].reverse().map((p) => (
                <li key={p.id} className="border-b border-hair">
                  <Disclosure title={<span><b>{KINDS[p.kind].saved}</b> <span className="text-soft">{new Date(p.at).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</span></span>}>
                    <p className="wrap-anywhere whitespace-pre-wrap">{p.text}</p>
                    <TextButton onClick={() => update((s) => ({ ...s, pages: s.pages.filter((x) => x.id !== p.id) }))}>Delete this page</TextButton>
                  </Disclosure>
                </li>
              ))}
            </ul>
          </>
        )}
      </>}
    </Column>
  );
}
