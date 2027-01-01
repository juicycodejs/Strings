import { useEffect, useRef, useState } from "react";
import type { Get } from "../../server/community/web.ts";
import { Composer } from "../components/Chat.tsx";
import { Glyph, Mark } from "../components/Glyph.tsx";
import { Button, Card, Column, Field, Input, LinkRow, Nudge, Row, TextArea, TextButton } from "../components/ui.tsx";
import { placeNow, returnTo, useArrival, useStep } from "../lib/nav.ts";
import { useNow } from "../lib/useNow.ts";
import { ask, SAY, type Said } from "./api.ts";
import { Lines, ReportBox, SignIn, Trouble, useDo } from "./bits.tsx";
import { useChime } from "./chime.ts";
import { LESSONS, PROMISES, type Lesson } from "./lessons.ts";
import { askMe, hour, setMe, useLines, useLive, useMe, useStatus, when } from "./live.ts";
import { ALL_TOPICS, named, TOPICS, type Topic } from "./topics.ts";

type View = Get<"volunteer">;

/** The side for people who listen: applying, learning, and being there. */
export function Volunteer() {
  const status = useStatus();
  const me = useMe();
  if (!status) return <Column><h1>There’s nothing to join yet.</h1><p>Volunteers aren’t part of this copy of Strings.</p></Column>;
  if (me === undefined) return <Column><p className="animate-wait text-soft">One moment</p></Column>;
  return me?.volunteer ? <Mine contact={status.contact} /> : <Joining />;
}

function Joining() {
  const me = useMe();
  const [step, go] = useStep("why");
  const door = useRef(0);
  useEffect(() => { if (step === "why") door.current = placeNow(); }, [step]);
  const [name, setName] = useState("");
  const [why, setWhy] = useState("");
  const [topics, setTopics] = useState<Topic[]>([]);
  const [sure, setSure] = useState([false, false]);
  const { busy, said, run } = useDo();

  if (step === "signin" && !me) return <Column><SignIn why="So that you can come back to your page, and an admin can write to you about a call. People you talk to never see it." onDone={() => go("form", { replace: true })} /></Column>;
  if ((step === "form" || step === "signin") && me) {
    return (
      <Column>
        <h1>Tell us a little.</h1>
        <Field className="max-w-90">Your first name<Input id="name" autoComplete="given-name" maxLength={30} value={name} onChange={(e) => setName(e.target.value)} /><span className="text-sm text-soft">People you talk to will see this.</span></Field>
        <fieldset className="grid gap-4">
          <legend className="float-left mb-4">What have you been through? People you talk to will see this too, so only what you’re happy to share.</legend>
          <Row>{ALL_TOPICS.map((t) => <Button key={t} look="choice" aria-pressed={topics.includes(t)} onClick={() => setTopics((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t]))}>{cap(TOPICS[t].replace(/^a /, ""))}</Button>)}</Row>
        </fieldset>
        <Field>Why would you like to do this?<TextArea id="why" rows={3} maxLength={2000} value={why} onChange={(e) => setWhy(e.target.value)} /><span className="text-sm text-soft">Only the admins read this.</span></Field>
        <div className="grid gap-1">
          {["I’m 18 or older.", "If I’ve had a breakup of my own, it was at least six months ago."].map((t, i) => (
            <label key={t} className="flex min-h-11 cursor-pointer items-center gap-3"><input type="checkbox" className="size-5 flex-none accent-thread" checked={sure[i]} onChange={(e) => setSure((s) => s.map((x, j) => (j === i ? e.target.checked : x)))} />{t}</label>
          ))}
        </div>
        <Trouble said={said} />
        <Button disabled={busy || !name.trim() || !why.trim() || !sure.every(Boolean)} onClick={() => void run(async () => { await ask("apply", { name, why, topics, adult: true, healed: true }); returnTo(door.current); await askMe(); })}>Apply</Button>
      </Column>
    );
  }
  return (
    <Column>
      <h1>Would you listen to someone?</h1>
      <p>On a bad night, the best thing is often one person who stays. You don’t need training to begin with. You need to be kind, and able to sit with someone without fixing them.</p>
      <ol className="grid gap-3">
        <li><b>Apply.</b> You need to be 18 or older, and at least six months past a breakup of your own.</li>
        <li><b>Meet an admin</b> on a video call. They’ll ask to see your ID, and won’t keep a copy.</li>
        <li><b>Learn.</b> Four short lessons, then a practice chat with an admin.</li>
        <li><b>Be there</b> on the evenings that suit you. One person at a time, by text. An admin is always on duty with you.</li>
      </ol>
      <Button size="big" onClick={() => go(me ? "form" : "signin")}>I’d like to</Button>
      <p><a href="#someone">I need someone to talk to myself</a></p>
    </Column>
  );
}
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);

function Mine({ contact }: { contact: string }) {
  const { after, take } = useLines();
  const [chat, setChat] = useState<string | null>(null);
  const [lines, setLines] = useState<NonNullable<View["chat"]>["lines"]>([]);
  const { now: v, failed, again } = useLive(async () => {
    const view = await ask("volunteer", { chat, after: after(chat) });
    const id = view.chat?.state === "talking" ? view.chat.id : null;
    setLines(take(id, view.chat?.lines ?? []));
    setChat(id);
    return view;
  }, chat ? 2500 : 4000);
  const [step, go] = useStep("page");
  useArrival(v?.chat ? `${v.chat.id} ${v.chat.state}` : v?.asked ? "asked" : "page");
  useEffect(() => { if (failed === "signed_out") setMe(null); if (failed === "not_yours") void askMe(); }, [failed]);

  if (!v) return <Column><p className="animate-wait text-soft">{failed ? SAY[failed] : "One moment"}</p></Column>;
  const lesson = LESSONS.find((l) => step === l.id);
  if (v.chat?.state === "offered") return <Offer v={v} chat={v.chat} again={again} />;
  if (v.chat) return <Listening chat={v.chat} lines={lines} open={v.open} again={again} failed={failed} />;
  if (v.asked) return <HowAreYou v={v} again={again} />;
  if (v.state === "turned_down" || v.state === "removed") return <Column><h1>This isn’t open to you right now.</h1><p>If you’d like to know why, write to <a href={`mailto:${contact}`}>{contact}</a>. Thank you for offering.</p></Column>;
  if (lesson) return <OneLesson key={lesson.id} lesson={lesson} done={v.lessons.includes(lesson.id)} onDone={async () => { await ask("lesson", { id: lesson.id }); await again(); const next = LESSONS[LESSONS.indexOf(lesson) + 1]; go(next && !v.lessons.includes(next.id) ? next.id : "page", { replace: true }); }} />;
  return v.state === "applied" ? <Learning v={v} go={go} again={again} /> : <Duty v={v} go={go} again={again} contact={contact} />;
}

/* ---- Learning ---- */

function Step({ done, title, children }: { done: boolean; title: string; children?: React.ReactNode }) {
  return (
    <li className="grid grid-cols-[1.75rem_1fr] gap-3 border-t border-hair py-4">
      <span className="mt-0.5 grid size-7 place-items-center rounded-full border border-hair">{done && <Glyph of="check" className="size-4.5 stroke-2 text-thread" />}</span>
      <div className="grid justify-items-start gap-2"><b>{title}<span className="sr-only">{done ? ", done" : ", to do"}</span></b>{children}</div>
    </li>
  );
}

function Learning({ v, go, again }: { v: View; go: (step: string) => void; again: () => Promise<void> }) {
  const { busy, said, run } = useDo();
  const learned = LESSONS.every((l) => v.lessons.includes(l.id));
  return (
    <Column>
      <h1>Thank you, {v.name}.</h1>
      <p>You can do these in any order, except the last two.</p>
      <ol className="w-full border-b border-hair">
        <Step done={v.met} title="Meet an admin on a video call">{!v.met && <p className="text-soft">They’ll email you to find a time. Have a photo ID with you. They’ll look at it, and won’t keep a copy.</p>}</Step>
        {LESSONS.map((l) => <Step key={l.id} done={v.lessons.includes(l.id)} title={l.title}><Button look="quiet" onClick={() => go(l.id)}>{v.lessons.includes(l.id) ? "Read it again" : "Start, about two minutes"}</Button></Step>)}
        <Step done={v.agreed} title="Agree to five things">
          {!v.agreed && learned && (
            <>
              <ul className="grid list-disc gap-1.5 pl-5">{PROMISES.map((p) => <li key={p}>{p}</li>)}</ul>
              <Trouble said={said} />
              <Button disabled={busy} onClick={() => void run(async () => { await ask("promise"); await again(); })}>I agree to all five</Button>
            </>
          )}
          {!learned && <p className="text-soft">After the lessons.</p>}
        </Step>
        <Step done={v.practised} title="A practice chat with an admin">
          {v.feedback && <div className="grid gap-2 border-l-2 border-thread pl-4"><p><b>What went well:</b> {v.feedback.well}</p>{v.feedback.next && <p><b>What to try:</b> {v.feedback.next}</p>}</div>}
          {!v.practised && <p className="text-soft">{learned && v.agreed ? "Your admin will say when. Have this page open then, and it’ll start here." : "They’ll play someone who needs to talk, then tell you what went well and what to try."}</p>}
        </Step>
        <Step done={false} title="An admin gives the go-ahead" />
      </ol>
      <Leave v={v} />
    </Column>
  );
}

function OneLesson({ lesson, done, onDone }: { lesson: Lesson; done: boolean; onDone: () => Promise<void> }) {
  const [picked, setPicked] = useState<number | null>(null);
  const { busy, said, run } = useDo();
  const answer = picked === null ? null : lesson.answers[picked]!;
  return (
    <Column>
      <h1>{lesson.title}</h1>
      <ul className="grid gap-3.5">{lesson.points.map((p) => <li key={p} className="grid grid-cols-[1rem_1fr] gap-3"><span className="mt-[0.7em] h-0.5 w-4 rounded-full bg-thread" aria-hidden="true" />{p}</li>)}</ul>
      <h2 className="mt-4">{lesson.ask}</h2>
      <div className="grid w-full gap-3" role="group" aria-label="Pick what you’d say">
        {lesson.answers.map((a, i) => (
          <button key={a.text} aria-pressed={picked === i} onClick={() => setPicked(i)} className="cursor-pointer rounded-3xl border border-edge bg-raw/25 px-5 py-4 text-left transition-colors hover:border-weft aria-pressed:border-weft aria-pressed:bg-washed">{a.text}</button>
        ))}
      </div>
      <div className="w-full" role="status">{answer && <Nudge key={picked}><b>{answer.right ? "Yes. " : "Not quite. "}</b>{answer.why}</Nudge>}</div>
      <Trouble said={said} />
      {(answer?.right || done) && <Button disabled={busy} onClick={() => void run(onDone)}>{done ? "Back to your page" : "Carry on"}</Button>}
    </Column>
  );
}

/* ---- Being there ---- */

function Duty({ v, go, again, contact }: { v: View; go: (step: string) => void; again: () => Promise<void>; contact: string }) {
  const { busy, said, run } = useDo();
  const { allow } = useChime(null);
  useAwake(v.onDuty);
  const turn = (on: boolean) => run(async () => { if (on) allow(); await ask("duty", { on }); await again(); });
  if (v.state === "paused") return <Column><h1>You’re on a pause, {v.name}.</h1><p>An admin has paused your page. Write to <a href={`mailto:${contact}`}>{contact}</a> if you’d like to talk about it.</p></Column>;
  return (
    <Column>
      <h1>{v.onDuty ? `You’re here, ${v.name}.` : `Hello, ${v.name}.`}</h1>
      <Trouble said={said} />
      {v.held ? <Card className="w-full max-w-120"><p>An admin is looking at your last conversation. You can take new ones once they’ve finished. This happens to everyone now and then.</p></Card>
        : v.onDuty ? (
          <Card className="w-full max-w-120">
            <Mark className={`w-16 stroke-[1.8] ${v.open && !v.breakUntil ? "animate-wait" : "opacity-50"}`} />
            <p role="status">{v.breakUntil ? <>Take a break until <b>{hour(v.breakUntil)}</b>. Drink some water, and look at something far away. Nobody will be sent to you.</>
              : v.open ? "Nobody needs you yet. Keep this page open, and it’ll make a sound when someone does."
              : <>Strings isn’t open yet.{v.next && <> It opens {when(v.next)}.</>} Keep this page open, and you’ll be ready when it does.</>}</p>
            <Button look="quiet" disabled={busy} onClick={() => void turn(false)}>I’m done for today</Button>
          </Card>
        ) : (
          <Card className="w-full max-w-120">
            <p>{v.open ? <>Strings is open until <b>{hour(v.until)}</b>.</> : v.next ? <>Strings opens next <b>{when(v.next)}</b>.</> : "Strings is closed right now."}</p>
            <Button size="big" disabled={busy} onClick={() => void turn(true)}>I’m here</Button>
            <p className="text-sm text-soft">Only if you’ve got the evening for it. If you’ve had a hard day yourself, let someone else take this one.</p>
          </Card>
        )}
      <h2 className="mt-4">The lessons</h2>
      <LinkRow>{LESSONS.map((l) => <TextButton key={l.id} onClick={() => go(l.id)}>{l.title}</TextButton>)}</LinkRow>
      <Leave v={v} />
    </Column>
  );
}

function Offer({ v, chat, again }: { v: View; chat: NonNullable<View["chat"]>; again: () => Promise<void> }) {
  const now = useNow(true);
  const { busy, said, run } = useDo();
  useChime(chat.id);
  const left = Math.max(0, Math.ceil((chat.answerBy - now) / 1000));
  return (
    <Column>
      <h1>{chat.practice ? `${chat.practice} is ready to practise with you.` : `${chat.nick} would like to talk.`}</h1>
      <p>{chat.practice ? "They’ll play someone who needs to talk. Answer the way you would if it were real. You can’t get it wrong, and you can stop whenever you like."
        : chat.topics.length ? <>It’s about {named(chat.topics)}.{chat.topics.some((t) => v.topics.includes(t)) && " You know what that’s like."}</> : "They didn’t say what it’s about."}</p>
      <Trouble said={said} />
      <Row>
        <Button size="big" disabled={busy} onClick={() => void run(async () => { await ask("accept"); await again(); })}>{chat.practice ? "Start" : "I’m here"}</Button>
        <Button size="big" look="quiet" disabled={busy} onClick={() => void run(async () => { await ask("pass"); await again(); })}>{chat.practice ? "Not now" : "I need a minute"}</Button>
      </Row>
      <p className="text-soft" aria-hidden="true">{chat.practice ? "" : left ? `They’ll be offered to someone else in ${left} seconds.` : "Finding them someone else."}</p>
    </Column>
  );
}

function Listening({ chat, lines, open, again, failed }: { chat: NonNullable<View["chat"]>; lines: NonNullable<View["chat"]>["lines"]; open: boolean; again: () => Promise<void>; failed: Said | null }) {
  const [draft, setDraft] = useState("");
  const [panel, setPanel] = useState<"end" | "report" | "hand" | null>(null);
  const { busy, said, run } = useDo();
  const act = (work: () => Promise<unknown>) => run(async () => { await work(); setPanel(null); await again(); });
  const send = () => run(async () => { if (!draft.trim()) return; await ask("reply", { text: draft.trim() }); setDraft(""); await again(); });
  useAwake(true);
  return (
    <Column>
      <div className="grid gap-1">
        <h1>{chat.practice ? "Practising" : chat.nick}</h1>
        <p className="text-soft">{chat.practice ? `${chat.practice} is playing someone who needs to talk.` : <>{chat.topics.length > 0 && <>{cap(named(chat.topics))}. </>}{!chat.here && "They’ve looked away for a moment. "}{!open && "Strings has closed to new people, so this is your last one tonight."}</>}</p>
      </div>
      <Lines lines={lines} mine="volunteer" other={() => (chat.practice ? "Practice" : chat.nick)} />
      {chat.handed ? <Nudge role="status"><b>An admin is on the way.</b> Stay with them until they get here. You don’t have to fix anything.</Nudge>
        : chat.heavy && <Nudge role="status"><b>This may be more than one volunteer should hold.</b> Ask them, kindly and straight out, if they’re safe. Hand it over if you’re not sure.</Nudge>}
      <Trouble said={failed ?? said} words={{ stopped: "That wasn’t sent. Messages like that aren’t allowed here, and an admin has been told." }} />
      {panel === "report" ? <ReportBox about={chat.nick} onSend={(why) => act(() => ask("report them", { why }))} onStop={() => setPanel(null)} />
        : panel === "hand" ? (
          <Card className="w-full animate-arrive">
            <h2>Hand it over?</h2>
            <p>An admin will read the conversation and take your place. Then you can step away. That’s always the right call if you’re wondering.</p>
            <p>Tell {chat.nick} first: “I’d like to bring in someone who can help more than I can.”</p>
            <Row><Button disabled={busy} onClick={() => void act(() => ask("hand over"))}>Hand it over</Button><Button look="quiet" onClick={() => setPanel(null)}>Not yet</Button></Row>
          </Card>
        ) : panel === "end" ? (
          <Card className="w-full animate-arrive">
            <h2>End the conversation?</h2>
            <p>Say goodbye first if you can. You won’t be able to see it again.</p>
            <Row><Button disabled={busy} onClick={() => void act(() => ask("end"))}>End it</Button><Button look="quiet" onClick={() => setPanel(null)}>Stay</Button></Row>
          </Card>
        ) : (
          <>
            <Composer id="reply" label={`Write to ${chat.nick}`} placeholder={chat.practice ? "Say what you’d say" : `Write to ${chat.nick}`} max={2000} docked={false} value={draft} onChange={setDraft} onSend={() => void send()} busy={busy} />
            <Row>
              {!chat.handed && <Button look="quiet" onClick={() => setPanel("hand")}>Hand it over</Button>}
              <TextButton onClick={() => setPanel("end")}>End</TextButton>
              {!chat.practice && <TextButton onClick={() => setPanel("report")}>Report</TextButton>}
            </Row>
          </>
        )}
    </Column>
  );
}

/** Someone always asks. */
function HowAreYou({ v, again }: { v: View; again: () => Promise<void> }) {
  const [reporting, setReporting] = useState(false);
  const [reported, setReported] = useState(false);
  const { busy, said, run } = useDo();
  const feel = (mood: "fine" | "shaken" | "not_ok") => run(async () => { await ask("feel", { mood }); await again(); });
  return (
    <Column>
      <h1>And how are you?</h1>
      <p>That conversation is over, and you can’t see it any more. Thank you for being there.</p>
      {v.breakUntil && <p>It was a hard one, so you’ve got a break until <b>{hour(v.breakUntil)}</b>.</p>}
      <Trouble said={said} />
      <Row>
        <Button look="quiet" disabled={busy} onClick={() => void feel("fine")}>I’m fine</Button>
        <Button look="quiet" disabled={busy} onClick={() => void feel("shaken")}>A bit shaken</Button>
        <Button look="quiet" disabled={busy} onClick={() => void feel("not_ok")}>Not okay</Button>
      </Row>
      <p className="text-sm text-soft">If you’re shaken, you’ll get a break. If you’re not okay, you’re done for tonight and your admin will see it, so they can check on you. <a href="#help">Get help</a> is for you as well.</p>
      {reporting ? <ReportBox about="them" onSend={async (why) => { await ask("report them", { why }); setReporting(false); setReported(true); }} onStop={() => setReporting(false)} />
        : reported ? <p role="status">An admin will look at it.</p> : <TextButton onClick={() => setReporting(true)}>Something they did wasn’t okay</TextButton>}
    </Column>
  );
}

function Leave({ v }: { v: View }) {
  const [sure, setSure] = useState(false);
  const { busy, said, run } = useDo();
  if (!sure) return <TextButton onClick={() => setSure(true)}>{v.state === "applied" ? "I’ve changed my mind" : "Stop being a volunteer"}</TextButton>;
  return (
    <div className="grid justify-items-start gap-4">
      <p>This deletes your volunteer page and everything on it. You can apply again one day.</p>
      <Trouble said={said} />
      <Row><Button disabled={busy} onClick={() => void run(async () => { await ask("quit"); await askMe(); })}>Delete my volunteer page</Button><Button look="quiet" onClick={() => setSure(false)}>Keep it</Button></Row>
    </div>
  );
}

/** Keeps the phone's screen on, because a phone that's asleep can't tell them someone needs them. */
function useAwake(on: boolean): void {
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null, here = true;
    const hold = () => { if (!document.hidden) navigator.wakeLock.request("screen").then((l) => { if (here) lock = l; else void l.release(); }, () => {}); };
    hold();
    document.addEventListener("visibilitychange", hold);
    return () => { here = false; document.removeEventListener("visibilitychange", hold); void lock?.release(); };
  }, [on]);
}
