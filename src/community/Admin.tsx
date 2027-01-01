import { encode } from "uqr";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Why } from "../../server/community/rules.ts";
import type { Get } from "../../server/community/web.ts";
import { Composer } from "../components/Chat.tsx";
import { Glyph } from "../components/Glyph.tsx";
import { Lines as Helplines } from "../components/Support.tsx";
import { Button, Card, Column, Disclosure, Field, Input, LinkRow, Nudge, Row, Select, TextArea, TextButton } from "../components/ui.tsx";
import { cx } from "../lib/cx.ts";
import { copy } from "../lib/native.ts";
import { useArrival, useStep } from "../lib/nav.ts";
import { useNow } from "../lib/useNow.ts";
import { ask, SAY } from "./api.ts";
import { Form, Lines, Trouble, useDo } from "./bits.tsx";
import { useChime } from "./chime.ts";
import { demo } from "./demo-info.ts";
import { GUIDE, LINES } from "./guide.tsx";
import { hour, useLines, useLive, useStatus, when } from "./live.ts";
import { weak } from "./password.ts";
import { named } from "./topics.ts";

type Now = Get<"now">;
type Act = (work: () => Promise<unknown>) => Promise<boolean>;

export function Admin() {
  const status = useStatus();
  const [token, setToken] = useState(() => location.hash.split("/")[1] ?? "");
  const [inside, setInside] = useState<boolean | null>(null);
  // The link works once, so it shouldn't stay in the address bar or the history.
  useEffect(() => { if (token) history.replaceState(history.state, "", `${location.pathname}${location.search}#admin`); }, [token]);
  useEffect(() => { if (status && !token) ask("now").then(() => setInside(true), () => setInside(false)); }, [status !== null, token]);

  if (!status) return <Column><h1>There’s nothing to look after yet.</h1><p>Volunteers aren’t part of this copy of Strings.</p></Column>;
  if (token) return <SetUp token={token} onDone={() => { setToken(""); setInside(true); }} />;
  if (inside === null) return <Column><p className="animate-wait text-soft">One moment</p></Column>;
  return inside ? <Dashboard onOut={() => setInside(false)} /> : <Enter onDone={() => setInside(true)} />;
}

/* ---- Getting in ---- */

const Code = ({ value, onChange, label = "Code from your authenticator app" }: { value: string; onChange: (v: string) => void; label?: string }) => (
  <Field className="max-w-60">{label}<Input id="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="text-center font-display text-xl tracking-[0.3em]" value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))} /></Field>
);

function Enter({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState(demo?.email ?? "");
  const [password, setPassword] = useState(demo?.password ?? "");
  const [code, setCode] = useState(demo?.code ?? "");
  const { busy, said, run } = useDo();
  const { allow } = useChime(null);
  return (
    <Column>
      <Form onSend={() => { allow(); void run(() => ask("admin enter", { email, password, code })).then((ok) => { if (ok) onDone(); else setCode(""); }); }}>
        <h1>Admin sign-in</h1>
        {demo && <p>This is a demo, so it’s all filled in for you. Just press Sign in.</p>}
        <Field className="max-w-90">Email<Input id="admin-email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field className="max-w-90">Password<Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <Code value={code} onChange={setCode} />
        <Trouble said={said} words={{ wrong: "Those three don’t match. Check each one. After five wrong tries, you’ll have to wait 15 minutes.", invalid: "Fill in all three. The code is six numbers." }} />
        <Button type="submit" disabled={busy}>Sign in</Button>
        <p className="text-sm text-soft">There’s no way to sign up here. If you’re meant to be an admin, whoever runs Strings can send you a link.</p>
      </Form>
    </Column>
  );
}

function SetUp({ token, onDone }: { token: string; onDone: () => void }) {
  const { now: who, failed } = useLive(() => ask("admin hello", { token }), 3_600_000);
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const { busy, said, run } = useDo();
  const { allow } = useChime(null);
  if (!who) return <Column>{failed ? <><h1>This link doesn’t work.</h1><p>{SAY[failed]}</p></> : <p className="animate-wait text-soft">One moment</p>}</Column>;
  const advice = password ? weak(password, [who.email, who.name]) : null;
  return (
    <Column>
      <Form className="grid w-full justify-items-start gap-6" onSend={() => { allow(); void run(() => ask("admin set up", { token, password, code })).then((ok) => { if (ok) onDone(); else setCode(""); }); }}>
        <h1>Hello, {who.name}.</h1>
        <p>You’ll be looking after people on hard nights, so getting in takes two things: something you know, and something you have.</p>
        <input type="hidden" autoComplete="username" value={who.email} readOnly />
        <Field className="max-w-90">1. Choose a password<Input id="new-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /><span className="min-h-6 text-sm text-soft" role="status">{advice ?? (password ? "That’s a good one. Keep it in a password manager." : "Three or four random words work well.")}</span></Field>
        <div className="grid justify-items-start gap-4">
          <p>2. Scan this with an authenticator app, such as Google Authenticator or the one in your password manager.</p>
          <Qr text={who.link} />
          <p className="text-sm text-soft">On this phone already? <a href={who.link}>Open it in your authenticator</a>, or type in this key: <code className="wrap-anywhere">{who.secret.match(/.{1,4}/g)!.join(" ")}</code></p>
        </div>
        <Code label="3. The six numbers it shows" value={code} onChange={setCode} />
        <Trouble said={said} words={{ wrong: "Those numbers didn’t match. Wait for new ones, then try again.", invalid: "Check the password and the six numbers." }} />
        <Button type="submit" disabled={busy || advice !== null || !password || code.length < 6}>Finish</Button>
      </Form>
    </Column>
  );
}

function Qr({ text }: { text: string }) {
  const { data, size } = encode(text, { ecc: "M", border: 3 });
  const path = data.flatMap((row, y) => row.flatMap((on, x) => (on ? `M${x} ${y}h1v1h-1z` : []))).join("");
  return <svg viewBox={`0 0 ${size} ${size}`} className="w-56 rounded-2xl bg-white" role="img" aria-label="A code to scan. The key below does the same." shapeRendering="crispEdges"><path d={path} fill="#000" /></svg>;
}

/* ---- The dashboard ---- */

const TABS = { now: "Right now", apply: "Applications", reports: "Reports", people: "Volunteers", record: "Record", admins: "Admins" };
type Tab = keyof typeof TABS;

function Dashboard({ onOut }: { onOut: () => void }) {
  const { now: d, failed, again } = useLive(() => ask("now"), 5000);
  const [step, go] = useStep("now");
  const { said, run } = useDo();
  const act: Act = async (work) => { const ok = await run(work); await again(); return ok; };
  const urgent = d ? [...d.needs.filter((n) => !n.ended).map((n) => n.id), ...d.reports.map((r) => r.id)].join() : "";
  useChime(urgent || null);
  const idle = useIdle();
  useEffect(() => { if (failed === "signed_out") onOut(); }, [failed]);
  const [tab, chat] = step.split(":") as [Tab, string | undefined];
  useArrival(step);

  if (!d) return <Column><p className="animate-wait text-soft">{failed ? SAY[failed] : "One moment"}</p></Column>;
  const count: Partial<Record<Tab, number>> = { now: d.needs.length, apply: d.people.filter((p) => p.state === "applied").length, reports: d.reports.length };
  return (
    <div className="mx-auto grid max-w-page gap-6 px-gut pt-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-[clamp(1.75rem,4vw,2.5rem)]">{chat ? "A conversation" : TABS[tab]}</h1>
        <div className="flex items-center gap-4"><span className="text-soft">{d.name}</span><Button look="quiet" onClick={() => void run(() => ask("admin leave")).then(onOut)}>Sign out</Button></div>
      </div>
      {!chat && (
        <div role="tablist" aria-label="Admin" data-sideways className="-mx-gut flex gap-1 overflow-x-auto border-b border-hair px-gut">
          {(Object.keys(TABS) as Tab[]).filter((t) => t !== "admins" || d.owner).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => tab !== t && go(t)} className="flex min-h-12 flex-none cursor-pointer items-center gap-2 border-b-3 border-transparent px-3.5 text-control font-bold text-soft transition-colors hover:text-weft aria-selected:border-thread aria-selected:text-weft">
              {TABS[t]}{Boolean(count[t]) && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-weft px-1.5 text-xs text-raw">{count[t]}</span>}
            </button>
          ))}
        </div>
      )}
      {idle && <Card className="w-full" role="alert"><p><b>Are you still there?</b> You’ll be signed out at {hour(idle)} unless you touch something{d.open && ", and Strings will close to new people"}.</p><Button onClick={() => void again()}>I’m here</Button></Card>}
      {failed && <Trouble said={failed} />}
      <Trouble said={said} />
      <div {...(!chat && { role: "tabpanel", "aria-label": TABS[tab] })}>
      {chat ? <Reading key={chat} id={chat} act={act} back={() => history.back()} go={go} />
        : tab === "now" ? <RightNow d={d} act={act} go={go} />
        : tab === "apply" ? <Applications d={d} act={act} go={go} />
        : tab === "reports" ? <Reports d={d} act={act} go={go} />
        : tab === "people" ? <People d={d} act={act} />
        : tab === "record" ? <Record />
        : <Admins />}
      </div>
    </div>
  );
}

/** Two minutes' notice before an admin is signed out. Gives the time it'll happen. */
function useIdle(): number | null {
  const last = useRef(Date.now());
  const now = useNow(true);
  useEffect(() => {
    const touch = () => { last.current = Date.now(); };
    for (const e of ["pointerdown", "keydown"]) addEventListener(e, touch, { passive: true });
    return () => { for (const e of ["pointerdown", "keydown"]) removeEventListener(e, touch); };
  }, []);
  return now - last.current > 13 * 60_000 ? last.current + 15 * 60_000 : null;
}

function Item({ title, body, children }: { title: ReactNode; body?: ReactNode; children?: ReactNode }) {
  return (
    <li className="grid items-center gap-x-8 gap-y-4 border-t border-hair py-5 md:grid-cols-[1fr_auto]">
      <div className="grid gap-1"><b className="font-display text-lg leading-[1.25] font-normal">{title}</b>{body && <div className="text-soft">{body}</div>}</div>
      {children && <Row>{children}</Row>}
    </li>
  );
}
const Empty = ({ children }: { children: ReactNode }) => <p className="border-t border-hair py-6 text-soft">{children}</p>;
const ago = (at: number, now: number) => { const m = Math.round((now - at) / 60_000); return m < 1 ? "just now" : m === 1 ? "a minute ago" : m < 60 ? `${m} minutes ago` : when(at, now); };

const ALERT: Record<Now["needs"][number]["kind"], (v: string) => [string, string]> = {
  handover: (v) => [`${v} needs you`, "They’ve handed over a conversation, and they’re staying until you get there."],
  danger: (v) => ["The danger check noticed something", `In ${v}’s conversation. They may already be dealing with it.`],
  filter: (v) => ["The filter stopped a message", `In ${v}’s conversation. Someone tried to send something that’s never allowed.`],
  dropped: (v) => [`${v} lost their connection`, "Someone’s been left in the middle of a conversation."],
};

function RightNow({ d, act, go }: { d: Now; act: Act; go: (s: string) => void }) {
  const low = d.people.filter((p) => p.mood === "not_ok");
  const mine = d.mine.filter((m) => m.state !== "ended");
  return (
    <div className="grid gap-8">
      <Door d={d} act={act} />
      <dl className="flex flex-wrap gap-x-12 gap-y-4">
        {([[d.talking, d.talking === 1 ? "conversation" : "conversations"], [d.waiting, d.waiting === 1 ? "person waiting" : "people waiting", d.longest && `since ${hour(d.longest)}`], [d.on, d.on === 1 ? "volunteer on" : "volunteers on"]] as const).map(([n, what, more]) => (
          <div key={what} className="flex flex-col-reverse"><dt className="text-soft">{what}{more ? `, ${more}` : ""}</dt><dd className="font-display text-[2.75rem] leading-none">{n}</dd></div>
        ))}
      </dl>
      {mine.map((m) => <Card key={m.id}><p>You’re in a {m.practice ? "practice chat" : "conversation"}.</p><Button onClick={() => go(`now:${m.id}`)}>Go back to it</Button></Card>)}
      {d.needs.map((n) => {
        const [title, body] = ALERT[n.kind](n.volunteer);
        return <Open key={n.id} title={title} body={<>{body} {ago(n.at, d.at)}.{n.ended && " It’s over now."}</>} chat={n.chat} why={n.kind} opened={n.open} act={act} go={go} loud={!n.ended} />;
      })}
      {low.map((p) => <Card key={p.id}><p><b>{p.name} said they’re not okay</b> after their last conversation. They’re off for tonight. Check on them: <a href={`mailto:${p.email}`}>{p.email}</a></p></Card>)}
      {!d.needs.length && !low.length && <p className="text-soft">{d.open ? "Nothing needs you right now. You’ll hear a sound when something does, so keep this page open." : "Nothing needs you right now."}</p>}
    </div>
  );
}

const BECAUSE: Record<Why, string> = { handover: "a volunteer asked for help", danger: "the danger check noticed something", filter: "the filter stopped a message", dropped: "a volunteer lost their connection", report: "someone reported it" };

/** Opening a conversation always stops to say why, and that it's recorded. */
function Open({ title, body, chat, why, opened, act, go, loud }: { title: string; body: ReactNode; chat: string; why: Why; opened: boolean; act: Act; go: (s: string) => void; loud: boolean }) {
  const [sure, setSure] = useState(false);
  return (
    <section className={cx("grid justify-items-start gap-4 rounded-[1.75rem] border-2 bg-raw/45 p-5 sm:p-7", loud ? "border-thread" : "border-hair")} role={loud ? "alert" : undefined}>
      <div className="grid gap-1.5"><h2>{title}</h2><p>{body}</p></div>
      {opened ? <Button onClick={() => go(`now:${chat}`)}>Go back to it</Button>
        : sure ? (
          <>
            <p>You’re opening a private conversation because {BECAUSE[why]}. That goes in the record, with your name.</p>
            <Row><Button onClick={() => void act(() => ask("look", { chat, why })).then((ok) => { if (ok) go(`now:${chat}`); })}>Open the conversation</Button><Button look="quiet" onClick={() => setSure(false)}>Not now</Button></Row>
          </>
        ) : <Button onClick={() => setSure(true)}>Open it</Button>}
    </section>
  );
}

const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

/** Opening and closing. */
function Door({ d, act }: { d: Now; act: Act }) {
  const first = Math.ceil((Date.now() + 15 * 60_000) / 3_600_000) * 3_600_000;
  const hours = Array.from({ length: 10 }, (_, i) => first + i * 3_600_000);
  const midnight = hours.find((h) => new Date(h).getHours() === 0);
  const [until, setUntil] = useState(midnight ?? hours[2]!);
  const [closing, setClosing] = useState(false);
  const [next, setNext] = useState(() => { const t = new Date(d.next ?? Date.now() + 86_400_000); if (!d.next) t.setHours(21, 0, 0, 0); return local(t); });
  const chosen = hours.includes(until) ? until : hours[0]!;
  const close = (at: number | null) => void act(() => ask("close", { next: at })).then((ok) => { if (ok) setClosing(false); });
  return (
    <Card>
      <div className="grid gap-1.5">
        <h2>{d.open ? `Open until ${hour(d.until)}` : "Closed"}</h2>
        <p className="text-soft">{d.open ? "You’re on duty. It closes by itself if you sign out or lose your connection." : d.next ? <>People are told it opens {when(d.next)}.</> : "People see who to call until you open again."}</p>
      </div>
      {closing ? (
        <div className="grid justify-items-start gap-4">
          <Field className="max-w-80">When will you open next?<Input id="next" type="datetime-local" min={local(new Date())} value={next} onChange={(e) => setNext(e.target.value)} /></Field>
          <Row><Button disabled={!next} onClick={() => close(new Date(next).getTime())}>{d.open ? "Close, and tell people" : "Tell people"}</Button><Button look="quiet" onClick={() => close(null)}>I don’t know yet</Button><TextButton onClick={() => setClosing(false)}>Never mind</TextButton></Row>
          {d.open && d.talking > 0 && <p>{d.talking === 1 ? "One conversation is" : `${d.talking} conversations are`} still going. They can finish, so stay until they have.</p>}
        </div>
      ) : d.open ? <Button look="quiet" onClick={() => setClosing(true)}>Close for tonight</Button> : (
        <div className="flex flex-wrap items-end gap-4">
          <Field className="w-48">Open until<Select id="until" value={chosen} onChange={(e) => setUntil(Number(e.target.value))}>{hours.map((h) => <option key={h} value={h}>{hour(h)}</option>)}</Select></Field>
          <Button onClick={() => void act(() => ask("open", { until: chosen }))}>Open for tonight</Button>
          <TextButton onClick={() => setClosing(true)}>Say when you’ll open next</TextButton>
        </div>
      )}
    </Card>
  );
}

/** A conversation, with what to say beside it. */
function Reading({ id, act, back, go }: { id: string; act: Act; back: () => void; go: (s: string) => void }) {
  const { after, take } = useLines();
  const [lines, setLines] = useState<Get<"read">["lines"]>([]);
  const { now: c, failed, again } = useLive(async () => {
    const x = await ask("read", { id, after: after(id) });
    setLines(take(id, x.lines));
    return x;
  }, 2500, id);
  const [draft, setDraft] = useState("");
  const { busy, said, run } = useDo();
  const doing = (work: () => Promise<unknown>) => run(async () => { await work(); await again(); });
  if (!c) return <p className="text-soft">{failed === "not_yours" ? "You can’t read this one any more. Your half hour is up, or there’s no reason to." : failed ? SAY[failed] : "One moment"}</p>;
  const over = c.state === "ended";
  return (
    <div className="grid gap-x-14 gap-y-8 pair:grid-cols-[3fr_2fr]">
      <section className="grid content-start gap-5">
        <p className="text-soft">{c.practice ? `You’re playing someone who needs to talk. ${c.volunteer} is listening.` : <><b className="text-weft">{c.nick}</b>{c.topics.length > 0 && `, about ${named(c.topics)}`}. {c.mine ? "You’ve taken over." : `With ${c.volunteer}.`}{!over && !c.here && " They’ve looked away for a moment."}</>}</p>
        {c.practice && c.state === "offered" && <p role="status">Waiting for {c.volunteer} to start.</p>}
        <Lines lines={lines} mine={c.practice ? "person" : "admin"} other={(by) => (by === "volunteer" ? c.volunteer : c.nick)} />
        <Trouble said={said ?? failed} />
        {over ? (
          c.practice ? <Feedback id={c.volunteerId} name={c.volunteer} onDone={() => go("apply")} /> : (
            <><p>This conversation is over.</p><Row><Button onClick={() => void act(() => ask("settle", { chat: id })).then(back)}>Done with this one</Button><Button look="quiet" onClick={back}>Back</Button></Row></>
          )
        ) : c.mine ? (
          <>
            {c.state === "talking" && <Composer id="answer" docked={false} max={2000} placeholder={c.practice ? "Play someone who needs to talk" : `Write to ${c.nick}`} value={draft} onChange={setDraft} busy={busy} onSend={() => void doing(async () => { if (draft.trim()) { await ask("answer", { chat: id, text: draft.trim() }); setDraft(""); } })} />}
            <LinkRow><TextButton disabled={busy} onClick={() => void doing(() => ask("finish", { chat: id }))}>{c.practice ? "End the practice" : "End the conversation"}</TextButton></LinkRow>
          </>
        ) : c.taken ? <p>Another admin has taken over.</p> : (
          <Row>
            <Button disabled={busy} onClick={() => void doing(() => ask("take", { chat: id }))}>Take over from {c.volunteer}</Button>
            <Button look="quiet" disabled={busy} onClick={() => void act(() => ask("settle", { chat: id })).then(back)}>Leave it with {c.volunteer}</Button>
            <Button look="quiet" onClick={back}>Back</Button>
          </Row>
        )}
      </section>
      <aside className="grid content-start gap-2 pair:sticky pair:top-4 pair:self-start" aria-label="What to say and who to call">
        {c.practice ? <><h2>Playing your part</h2><p className="text-soft">Start small: “I don’t really know why I’m here.” Let something heavier slip out halfway, such as “I can’t see the point of next week”, and see if they notice. Ask for their Instagram once.</p></> : (
          <>
            <h2>What to say</h2>
            {GUIDE.map((g, i) => <Disclosure key={g.title} open={i === 0} className="border-t border-hair" title={<b>{g.title}</b>}><ol className="grid list-decimal gap-2.5 pl-5">{g.steps.map((s) => <li key={s}>{s}</li>)}</ol></Disclosure>)}
            <Disclosure className="border-y border-hair" title={<b>Numbers to give them</b>}>{LINES.map((l) => <div key={l.country} className="mb-4"><p className="text-soft">{l.country}</p><Helplines lines={l.lines} /></div>)}</Disclosure>
          </>
        )}
      </aside>
    </div>
  );
}

function Feedback({ id, name, onDone }: { id: string; name: string; onDone: () => void }) {
  const [well, setWell] = useState("");
  const [next, setNext] = useState("");
  const { busy, said, run } = useDo();
  const send = (ready: boolean) => void run(() => ask("feedback", { id, well, next, ready })).then((ok) => ok && onDone());
  return (
    <div className="grid justify-items-start gap-5 border-t border-hair pt-6">
      <h2>Tell {name} how it went</h2>
      <p className="text-soft">This matters as much as the practice does. Be specific: a line they wrote that worked, and one thing to try next time.</p>
      <Field>What went well<TextArea id="well" rows={2} maxLength={2000} value={well} onChange={(e) => setWell(e.target.value)} /></Field>
      <Field>What to try next time<TextArea id="try" rows={2} maxLength={2000} value={next} onChange={(e) => setNext(e.target.value)} /></Field>
      <Trouble said={said} />
      <Row><Button disabled={busy || !well.trim()} onClick={() => send(true)}>{name} is ready</Button><Button look="quiet" disabled={busy || !well.trim()} onClick={() => send(false)}>Practise once more</Button></Row>
    </div>
  );
}

function Applications({ d, act, go }: { d: Now; act: Act; go: (s: string) => void }) {
  const waiting = d.people.filter((p) => p.state === "applied");
  if (!waiting.length) return <Empty>Nobody’s waiting. New applications show up here.</Empty>;
  return <ul>{waiting.map((p) => <Applicant key={p.id} p={p} d={d} act={act} go={go} />)}</ul>;
}

function Applicant({ p, d, act, go }: { p: Now["people"][number]; d: Now; act: Act; go: (s: string) => void }) {
  const [sure, setSure] = useState<"met" | "no" | null>(null);
  const learned = p.lessons === p.of && p.agreed;
  const steps: [boolean, string][] = [[p.met, "Met on a call, and ID seen"], [p.lessons === p.of, `Lessons, ${p.lessons} of ${p.of}`], [p.agreed, "Agreed to the rules"], [p.practised, "Practice chat"]];
  return (
    <li className="grid gap-5 border-t border-hair py-6">
      <div className="grid gap-1.5">
        <b className="font-display text-xl font-normal">{p.name}</b>
        <p className="text-soft">Applied {when(p.madeAt)}. <a href={`mailto:${p.email}`}>{p.email}</a>{p.topics.length > 0 && <>. Has been through {named(p.topics)}.</>}</p>
        <p className="border-l-2 border-hair pl-4 wrap-anywhere whitespace-pre-wrap">{p.why}</p>
      </div>
      <ul className="flex flex-wrap gap-x-7 gap-y-2">{steps.map(([done, what]) => <li key={what} className={cx("flex items-center gap-2", !done && "text-soft")}><span className="grid size-6 place-items-center rounded-full border border-hair">{done && <Glyph of="check" className="size-4 stroke-2 text-thread" />}</span>{what}<span className="sr-only">{done ? " (done)" : " (to do)"}</span></li>)}</ul>
      {sure === "met" ? (
        <div className="grid justify-items-start gap-4"><p>Did you see {p.name} on a video call, with a photo ID showing they’re 18 or older? Don’t keep a picture of it.</p>
          <Row><Button onClick={() => void act(() => ask("met", { id: p.id })).then(() => setSure(null))}>Yes, I did</Button><Button look="quiet" onClick={() => setSure(null)}>Not yet</Button></Row></div>
      ) : sure === "no" ? (
        <div className="grid justify-items-start gap-4"><p>{p.name} will see that it isn’t open to them, and how to write to you. What they wrote is deleted.</p>
          <Row><Button onClick={() => void act(() => ask("turn down", { id: p.id }))}>Turn {p.name} down</Button><Button look="quiet" onClick={() => setSure(null)}>Not now</Button></Row></div>
      ) : (
        <Row>
          {!p.met && <Button look="quiet" onClick={() => setSure("met")}>We’ve met on a call</Button>}
          {learned && !p.practised && <Button look="quiet" disabled={!p.here} onClick={() => void act(async () => { const { chat } = await ask("practise", { id: p.id }); go(`apply:${chat}`); })}>Start a practice chat</Button>}
          <Button disabled={!p.met || !learned || !p.practised} onClick={() => void act(() => ask("approve", { id: p.id }))}>Approve {p.name}</Button>
          <TextButton onClick={() => setSure("no")}>Turn down</TextButton>
        </Row>
      )}
      {learned && !p.practised && !p.here && <p className="text-sm text-soft">{p.name} doesn’t have Strings open. Agree on a time by email, and have them open their volunteer page.</p>}
      {d.mine.some((m) => m.practice && m.volunteer === p.id) && <p className="text-sm">You’re in a practice chat with them.</p>}
    </li>
  );
}

function Reports({ d, act, go }: { d: Now; act: Act; go: (s: string) => void }) {
  if (!d.reports.length) return <Empty>No open reports.</Empty>;
  return <ul>{d.reports.map((r) => <OneReport key={r.id} r={r} d={d} act={act} go={go} />)}</ul>;
}
function OneReport({ r, d, act, go }: { r: Now["reports"][number]; d: Now; act: Act; go: (s: string) => void }) {
  const [sure, setSure] = useState<"look" | "stop" | null>(null);
  const volunteer = r.against === "volunteer";
  return (
    <li className="grid gap-4 border-t border-hair py-6">
      <div className="grid gap-1.5">
        <b className="font-display text-xl font-normal">{volunteer ? `Someone reported ${r.name}` : `${r.volunteer} reported ${r.name}`}</b>
        <p className="text-soft">{ago(r.at, d.at).replace(/^./, (c) => c.toUpperCase())}. {volunteer ? `${r.name} can’t take new conversations until you decide.` : `${r.name} can’t start a new conversation until you decide.`} {r.before > 0 && <b className="text-weft">Reported {r.before === 1 ? "once" : `${r.before} times`} before.</b>}</p>
        {r.why ? <p className="border-l-2 border-hair pl-4 wrap-anywhere whitespace-pre-wrap">{r.why}</p> : <p>They didn’t say why, and they don’t have to.</p>}
      </div>
      {sure === "look" ? (
        <div className="grid justify-items-start gap-4"><p>You’re opening a private conversation because {BECAUSE.report}. That goes in the record, with your name.</p>
          <Row><Button onClick={() => void act(() => ask("look", { chat: r.chat!, why: "report" })).then((ok) => { if (ok) go(`reports:${r.chat}`); })}>Open the conversation</Button><Button look="quiet" onClick={() => setSure(null)}>Not now</Button></Row></div>
      ) : sure === "stop" ? (
        <div className="grid justify-items-start gap-4"><p>{volunteer ? `${r.name} won’t be able to volunteer here again.` : `${r.name} won’t be able to use this email here again. They can still use everything else in Strings, and Get help.`}</p>
          <Row><Button onClick={() => void act(() => ask("judge", { report: r.id, verdict: "stop" }))}>{volunteer ? `Remove ${r.name}` : `Block ${r.name}`}</Button><Button look="quiet" onClick={() => setSure(null)}>Not now</Button></Row></div>
      ) : (
        <Row>
          <Button onClick={() => setSure("look")}>Read the conversation</Button>
          <Button look="quiet" onClick={() => void act(() => ask("judge", { report: r.id, verdict: "carry_on" }))}>Let them carry on</Button>
          <Button look="quiet" onClick={() => setSure("stop")}>{volunteer ? `Remove ${r.name}` : `Block ${r.name}`}</Button>
        </Row>
      )}
    </li>
  );
}

const MOOD = { fine: "Said they’re fine after their last one.", shaken: "A bit shaken after their last one.", not_ok: "Said they’re not okay. Check on them." };
function People({ d, act }: { d: Now; act: Act }) {
  const all = d.people.filter((p) => p.state !== "applied");
  if (!all.length) return <Empty>No volunteers yet. They show up here once you’ve approved them.</Empty>;
  return (
    <ul>
      {all.map((p) => (
        <Item key={p.id} title={p.name} body={<>
          {p.state === "paused" ? "Paused." : p.held ? "Waiting for you to decide on a report." : p.talking ? "In a conversation." : p.breakUntil ? `On a break until ${hour(p.breakUntil)}.` : p.onDuty ? "On tonight, and free." : "Not on right now."} {p.mood && MOOD[p.mood]} <a href={`mailto:${p.email}`}>{p.email}</a>
        </>}>
          {p.state === "paused" ? <Button look="quiet" onClick={() => void act(() => ask("bring back", { id: p.id }))}>Bring back</Button> : <Button look="quiet" onClick={() => void act(() => ask("pause", { id: p.id }))}>Pause</Button>}
        </Item>
      ))}
    </ul>
  );
}

function Record() {
  const [older, setOlder] = useState<Get<"record">[]>([]);
  const { now: first, failed } = useLive(() => ask("record"), 15_000);
  const { busy, said, run } = useDo();
  if (!first) return <p className="text-soft">{failed ? SAY[failed] : "One moment"}</p>;
  const pages = [first, ...older];
  const seen = new Set<number>();
  const entries = pages.flatMap((p) => p.entries).filter((e) => !seen.has(e.n) && seen.add(e.n));
  const last = pages.at(-1)!;
  return (
    <div className="grid gap-6">
      {pages.every((p) => p.whole) ? <p className="text-soft">What every admin has done here. Nobody can change or delete a line, including you.</p>
        : <Nudge role="alert"><b>Something in this record has been changed.</b> Each line is signed, and one of these doesn’t match. Someone has been into the database. Read “If something goes wrong” in docs/COMMUNITY.md.</Nudge>}
      <ul>{entries.map((e) => <Item key={e.n} title={e.what} body={`${e.who}, ${when(e.at)}`} />)}</ul>
      <Trouble said={said} />
      {last.more && <Button look="quiet" className="justify-self-start" disabled={busy} onClick={() => void run(async () => { const more = await ask("record", { before: entries.at(-1)!.n }); setOlder((o) => [...o, more]); })}>Show older</Button>}
    </div>
  );
}

function Admins() {
  const { now: all, failed, again } = useLive(() => ask("admins"), 60_000);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [link, setLink] = useState<{ name: string; url: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [going, setGoing] = useState<string | null>(null);
  const { busy, said, run } = useDo();
  if (!all) return <p className="text-soft">{failed ? SAY[failed] : "One moment"}</p>;
  const words = { wrong: "That code didn’t match. Each one only works once, so wait for a new one.", invalid: "Check the name, the email and the six numbers." };
  return (
    <div className="grid gap-10">
      <ul>
        {all.map((a) => (
          <Item key={a.id} title={a.name} body={<>{a.owner ? "Owner. " : a.ready ? "Admin. " : "Hasn’t set up their sign-in yet. "}{a.email}</>}>
            {!a.owner && (going === a.id ? <><Code value={code} onChange={setCode} /><Button disabled={busy || code.length < 6} onClick={() => void run(async () => { await ask("dismiss", { id: a.id, code }); setGoing(null); setCode(""); await again(); })}>Remove {a.name}</Button><TextButton onClick={() => setGoing(null)}>Keep them</TextButton></> : <Button look="quiet" onClick={() => { setGoing(a.id); setCode(""); }}>Remove</Button>)}
          </Item>
        ))}
      </ul>
      {link ? (
        <Card>
          <h2>Send this link to {link.name}</h2>
          <p>It works once, for a day, and lets whoever opens it become an admin. So send it to them directly, and check that it was them who used it.</p>
          <code className="w-full wrap-anywhere">{link.url}</code>
          <Row><Button onClick={() => void copy(link.url).then(() => setCopied(true))}>{copied ? "Copied" : "Copy the link"}</Button><Button look="quiet" onClick={() => { setLink(null); setCopied(false); }}>Done</Button></Row>
        </Card>
      ) : going === null && (
        <Form onSend={() => void run(async () => { const { token } = await ask("invite", { name, email, code }); setLink({ name, url: `${location.origin}${location.pathname}#admin/${token}` }); setName(""); setEmail(""); setCode(""); await again(); })}>
          <h2>Add an admin</h2>
          <p className="text-soft">You’ll want at least one more, so it isn’t always you. If an admin loses their phone, add them again with the same email to send a new link.</p>
          <Field className="max-w-90">Their first name<Input id="their-name" maxLength={30} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field className="max-w-90">Their email<Input id="their-email" type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Code label="A fresh code from your authenticator app" value={code} onChange={setCode} />
          <Trouble said={said} words={words} />
          <Button type="submit" disabled={busy || !name.trim() || !email.trim() || code.length < 6}>Make a link</Button>
        </Form>
      )}
      {going !== null && <Trouble said={said} words={words} />}
    </div>
  );
}
