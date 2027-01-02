import { useEffect, useRef, useState } from "react";
import type { Get } from "../../server/community/web.ts";
import { Composer } from "../components/Chat.tsx";
import { Felt } from "../components/Felt.tsx";
import { Mark } from "../components/Glyph.tsx";
import { Lines as Helplines, Support } from "../components/Support.tsx";
import { Button, ButtonLink, Card, Column, Disclosure, Field, Input, LinkRow, Nudge, Row, TextButton } from "../components/ui.tsx";
import { guessCountry, linesFor } from "../lib/helplines.ts";
import { hand, type Saved } from "../lib/backup.ts";
import { native } from "../lib/native.ts";
import { goBack, placeNow, returnTo, useArrival, useStep } from "../lib/nav.ts";
import { checkRisk, moreSerious, type Risk } from "../lib/safety.ts";
import { useStore, type Weight } from "../lib/store.ts";
import { ask, SAY } from "./api.ts";
import { Lines, ReportBox, SignIn, Trouble, useDo } from "./bits.tsx";
import { askMe, askStatus, hour, setMe, useLines, useLive, useMe, useStatus, when } from "./live.ts";
import { ALL_TOPICS, named, TOPICS, type Topic } from "./topics.ts";

/** What they told the survey, as a head start. */
const KNOWN: Partial<Record<Weight, Topic>> = { job: "work", family: "family" };

/** Helplines that are open whatever time it is. */
function Meanwhile() {
  const { profile } = useStore();
  return <Helplines lines={linesFor(profile?.country ?? guessCountry(), "self_harm")} />;
}

export function Someone() {
  const status = useStatus();
  const me = useMe();
  const { profile } = useStore();
  const [step, go] = useStep("start");
  const [nick, setNick] = useState("");
  const [topics, setTopics] = useState<Topic[]>(() => ["breakup", ...(profile?.weights ?? []).flatMap((w) => KNOWN[w] ?? [])]);
  const { busy, said, run } = useDo();
  useEffect(() => { void askStatus(); }, []);
  // Once they're talking, the questions on the way in are finished with. Back leaves, and afterwards they're at the door.
  const door = useRef(0);
  useEffect(() => { if (step === "start") door.current = placeNow(); }, [step]);
  useArrival(me?.chat ?? "door");

  if (!status) return <Column><h1>Nobody’s here right now.</h1><p>Volunteers aren’t part of this copy of Strings. These people will pick up:</p><Meanwhile /></Column>;
  if (me?.chat) return <Conversation key={me.chat} id={me.chat} />;

  if (step === "past" && me) return <Past />;
  if (step === "trained") {
    return (
      <Column>
        <h1>These people are trained for this.</h1>
        <p>They answer this kind of call all day, every day. You don’t need the right words, and you don’t need to be sure.</p>
        <Meanwhile />
        <p>If you’re hurt, or in danger this minute, <a href="#help">call an emergency number</a>.</p>
        <p>Is there someone you’d want beside you tonight? <a href="#people">Ask them to come over</a>.</p>
      </Column>
    );
  }
  if (step === "safe") {
    return (
      <Column>
        <h1>One question first.</h1>
        <p className="text-lg">Is any of this about hurting yourself, or not being safe right now?</p>
        <Row><Button size="answer" look="quiet" onClick={() => go("trained")}>Yes</Button><Button size="answer" look="quiet" onClick={() => go(me?.agreed ? "name" : "words")}>No</Button></Row>
        <p className="text-sm text-soft">If it is, you deserve someone trained for it. They’re there day and night.</p>
      </Column>
    );
  }
  if (step === "words") {
    return (
      <Column>
        <h1>Where your words go</h1>
        <p>Your letters, notes and check-ins stay in this browser. This is different, because someone has to be able to read it.</p>
        <ul className="grid gap-3">
          <li><b>They’re kept on our server for 30 days,</b> locked, and then deleted. You can delete them sooner.</li>
          <li><b>Your volunteer sees the name you choose</b> and what you write. Never your email.</li>
          <li><b>An admin only opens a conversation</b> if someone asks for help with it, someone reports it, or our danger check notices something.</li>
        </ul>
        <Small contact={status.contact} />
        <Trouble said={said} />
        <Button disabled={busy} onClick={() => (me ? void run(async () => { await ask("agree", { adult: true }); await askMe(); go("name"); }) : go("signin"))}>That’s OK with me, and I’m 18 or older</Button>
      </Column>
    );
  }
  if (step === "signin" && !me) {
    return <Column><SignIn why="Only to sign you in, and so that someone who’s been blocked can’t walk straight back in. Your volunteer never sees it." onDone={async () => { await ask("agree", { adult: true }); await askMe(); go("name", { replace: true }); }} /></Column>;
  }
  if ((step === "name" || step === "signin") && me) {
    return (
      <Column>
        <h1>What should they call you?</h1>
        <Field className="max-w-90">Any name you like<Input id="nick" maxLength={20} autoComplete="off" value={nick} onChange={(e) => setNick(e.target.value)} placeholder="Or leave it empty" /></Field>
        <fieldset className="grid gap-4">
          <legend className="float-left mb-4">What’s it about? We’ll look for someone who’s been through it too.</legend>
          <Row>{ALL_TOPICS.map((t) => <Button key={t} look="choice" aria-pressed={topics.includes(t)} onClick={() => setTopics((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t]))}>{cap(TOPICS[t].replace(/^a /, ""))}</Button>)}</Row>
        </fieldset>
        <Trouble said={said} />
        <Button size="big" disabled={busy || !status.open} onClick={() => void run(async () => { const { id } = await ask("start", { nick, topics }); setMe({ ...me, chat: id }); returnTo(door.current); })}>Find someone</Button>
        {!status.open && <p className="text-soft">{SAY.closed}</p>}
      </Column>
    );
  }

  return (
    <Column>
      {status.open ? (
        <>
          <h1>Someone’s here.</h1>
          <p>Volunteers have been through hard times too. They’re trained to listen. They aren’t therapists, and they can’t fix it, but you won’t be sitting with it alone.</p>
          <Card className="w-full max-w-120">
            <p><b className="font-display text-lg font-normal">{status.free > 1 ? `${status.free} volunteers are free` : status.free === 1 ? "One volunteer is free" : "Everyone’s with someone right now"}</b><br /><span className="text-soft">{status.free ? `Open until ${hour(status.until!)}` : `You can wait. Open until ${hour(status.until!)}.`}</span></p>
            {me?.held ? <p>{SAY.held}</p> : <Button size="big" onClick={() => go("safe")}>Talk to someone</Button>}
          </Card>
          <p className="text-soft">It’s text only, and they only see the name you choose.</p>
        </>
      ) : (
        <>
          <h1>Nobody’s here right now.</h1>
          <p>{status.next ? <>Volunteers are next here <b>{when(status.next)}</b>.</> : "Volunteers are here on some evenings."} Until then, these people will pick up:</p>
          <Meanwhile />
        </>
      )}
      <LinkRow>
        {me && <TextButton onClick={() => go("past")}>Your past conversations</TextButton>}
        <a data-tap className="inline-flex min-h-11 items-center text-control" href="#volunteer">{me?.volunteer ? "Your volunteer page" : "Would you like to be the one who listens?"}</a>
      </LinkRow>
    </Column>
  );
}
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);

/** What the law asks us to say, in words anyone can follow. */
function Small({ contact }: { contact: string }) {
  return (
    <Disclosure className="border-y border-hair" title="The details">
      <div className="grid gap-3 text-sm text-soft">
        <p>We keep your email, the name you choose, what it’s about, what you both write, and when. We use them to run these conversations and keep people safe, and for nothing else. We don’t sell them, show ads or train AI with them.</p>
        <p>If a conversation is reported, it’s kept until an admin has dealt with the report. If you’re blocked, we keep a scrambled fingerprint of your email so you can’t sign up again, and nothing else.</p>
        <p>Volunteers promise not to copy or share what you write. We can’t stop someone photographing a screen, so leave out full names and addresses. Locked backups of our server may take a little longer to clear.</p>
        <p>You can read, save or delete your conversations, or delete your whole account, whenever you like. To ask about your data, take back your permission or complain, write to <a href={`mailto:${contact}`}>{contact}</a>.</p>
      </div>
    </Disclosure>
  );
}

const ENDED: Record<NonNullable<Get<"chat">["endedBy"]>, (name: string) => string> = {
  person: () => "You ended it. That’s always okay.",
  volunteer: (n) => `${n} has ended the conversation. They can’t see it any more.`,
  admin: (n) => `${n} has ended the conversation.`,
  report: () => "It’s over, and an admin will look at what happened.",
  quiet: () => "It was quiet for a while, so it ended by itself.",
  closed: () => "Strings closed before anyone was free. These people will pick up now:",
  left: () => "You were away for a minute, so you lost your place. You can join again.",
  missed: () => "Nobody could take it. You can try again.",
};

function Conversation({ id }: { id: string }) {
  const { after, take } = useLines();
  const [lines, setLines] = useState<Get<"chat">["lines"]>([]);
  const { now, failed, again } = useLive(async () => {
    const c = await ask("chat", { id, after: after(id) });
    setLines(take(id, c.lines));
    return c;
  }, 2500, id);
  const [draft, setDraft] = useState("");
  const [risk, setRisk] = useState<Risk>("none");
  const [reporting, setReporting] = useState(false);
  const { busy, said, run } = useDo();
  const over = useRef<HTMLHeadingElement>(null);
  // When help appears, keep it on the screen instead of following the conversation past it.
  const holding = useRef(false);
  useEffect(() => {
    if (risk === "none") return;
    holding.current = true;
    document.getElementById("support")?.scrollIntoView({ block: "start" });
  }, [risk]);
  const ended = now?.state === "ended" || failed === "gone";
  useEffect(() => { if (ended) over.current?.scrollIntoView({ block: "center" }); }, [ended]);

  const leave = () => { void askMe(); };
  const name = now?.with?.name ?? "Your volunteer";
  const send = () => run(async () => {
    const text = draft.trim();
    if (!text) return;
    const r = checkRisk(text);
    if (r !== "none") setRisk((x) => moreSerious(x, r));
    else holding.current = false;
    await ask("say", { id, text });
    setDraft("");
    await again();
  });

  if (!now && !ended) return <Column><p className="animate-wait text-soft">{failed ? SAY[failed] : "One moment"}</p></Column>;

  if (now?.state === "waiting") {
    return (
      <Column>
        <h1>Finding someone for you.</h1>
        <Mark className="w-24 animate-wait stroke-[1.6]" />
        <p role="status">{now.ahead === 0 ? "You’re next." : now.ahead === 1 ? "One person is before you." : `${now.ahead} people are before you.`} Keep this page open.</p>
        <p className="text-soft">While you wait, let your shoulders drop. Breathe in, then let it out more slowly than it came.</p>
        <Trouble said={said} />
        <Button look="quiet" disabled={busy} onClick={() => void run(async () => { await ask("stop", { id }); leave(); })}>Stop waiting</Button>
      </Column>
    );
  }

  return (
    <Column>
      {now?.with && !ended && (
        <div className="grid gap-1">
          <h1>{name}</h1>
          <p className="text-soft">{now.with.admin ? "Looks after Strings tonight" : now.with.topics.length ? `A volunteer. They’ve been through ${named(now.with.topics)}.` : "A volunteer"}</p>
        </div>
      )}
      <Lines lines={lines} hold={holding} mine="person" other={(by) => (by === "admin" ? name : now?.with?.admin ? "Volunteer" : name)} />
      <Support risk={risk} />
      {failed && !ended && <Trouble said={failed} />}
      {ended ? (
        <div className="grid w-full animate-arrive gap-6 border-t border-hair pt-6">
          <h2 ref={over}>{now?.endedBy ? ENDED[now.endedBy](name) : SAY.gone}</h2>
          {now?.endedBy === "closed" && <Meanwhile />}
          {reporting && now?.with ? <ReportBox about={name} onSend={async (why) => { await ask("report", { id, why }); setReporting(false); await again(); }} onStop={() => setReporting(false)} /> : (
            <>
              {now?.with && <Felt tool="someone" />}
              <Trouble said={said} />
              <LinkRow>
                <TextButton onClick={leave}>{now?.with ? "Done" : "Back"}</TextButton>
                {now?.with && !now.reported && <TextButton onClick={() => setReporting(true)}>Report what happened</TextButton>}
                {now?.with && !now.with.admin && <Never id={id} name={name} />}
                {now?.with && <TextButton disabled={busy} onClick={() => void run(async () => { await ask("forget", { id }); leave(); })}>Delete this conversation</TextButton>}
              </LinkRow>
            </>
          )}
        </div>
      ) : reporting ? <ReportBox about={name} onSend={async (why) => { await ask("report", { id, why }); setReporting(false); await again(); }} onStop={() => setReporting(false)} /> : (
        <>
          <Trouble said={said} />
          <Composer id="say-someone" label={`Write to ${name}`} placeholder={`Write to ${name}`} max={2000} value={draft} onChange={setDraft} onSend={() => void send()} busy={busy} />
          <LinkRow>
            <TextButton disabled={busy} onClick={() => void run(async () => { await ask("stop", { id }); await again(); })}>Stop</TextButton>
            <TextButton onClick={() => setReporting(true)}>Report</TextButton>
          </LinkRow>
          <p className="text-sm text-soft">You never have to say why. Phone numbers and links are taken out, to keep you both safe.</p>
        </>
      )}
    </Column>
  );
}

function Never({ id, name }: { id: string; name: string }) {
  const [done, setDone] = useState(false);
  const { busy, run } = useDo();
  if (done) return <span className="inline-flex min-h-11 items-center text-soft" role="status">You won’t be matched with {name} again.</span>;
  return <TextButton disabled={busy} onClick={() => void run(() => ask("stop", { id, block: true })).then(setDone)}>Don’t match me with {name} again</TextButton>;
}

function Past() {
  const { now, failed, again } = useLive(() => ask("past"), 60_000);
  const [open, setOpen] = useState<{ id: string; lines: Get<"chat">["lines"]; name: string } | null>(null);
  const [sure, setSure] = useState(false);
  const [kept, setKept] = useState<Saved | null>(null);
  const { busy, said, run } = useDo();
  /** Theirs to keep, in plain text anyone can open. */
  const save = async () => {
    const all = [];
    for (const c of now ?? []) {
      const { lines } = await ask("chat", { id: c.id });
      all.push(`${new Date(c.at).toLocaleString("en-GB")}, with ${c.name}\n\n${lines.map((l) => `${l.by === "person" ? "You" : l.by === "note" ? "Strings" : l.by === "admin" ? "Admin" : c.name}: ${l.text}`).join("\n")}`);
    }
    setKept(await hand("strings-conversations.txt", all.join("\n\n----------\n\n")));
  };
  const read = (id: string, name: string) => run(async () => setOpen({ id, name, lines: (await ask("chat", { id })).lines }));
  return (
    <Column>
      <h1>Your past conversations</h1>
      <Nudge>Can someone else open this {native ? "phone" : "phone or computer"}? Delete these and sign out. You’re signed out after a day anyway.</Nudge>
      {(failed || said) && <Trouble said={failed ?? said} />}
      {now?.length === 0 && <p>There’s nothing here. Conversations are deleted after 30 days, or when you delete them.</p>}
      <ul className="w-full border-t border-hair empty:hidden">
        {now?.map((c) => (
          <li key={c.id} className="grid gap-4 border-b border-hair py-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p><b>{c.name}</b>, {when(c.at)}<br /><span className="text-sm text-soft">Deleted by itself {when(c.until).replace(/ at .*/, "")}</span></p>
              <Row>
                <Button look="quiet" disabled={busy} aria-expanded={open?.id === c.id} onClick={() => (open?.id === c.id ? setOpen(null) : void read(c.id, c.name))}>{open?.id === c.id ? "Close" : "Read"}</Button>
                <Button look="quiet" disabled={busy} onClick={() => void run(async () => { await ask("forget", { id: c.id }); await again(); })}>Delete</Button>
              </Row>
            </div>
            {open?.id === c.id && <ol className="grid gap-2 border-l-2 border-hair pl-4">{open.lines.map((l) => <li key={l.n} className={l.by === "note" ? "text-sm text-soft" : "wrap-anywhere whitespace-pre-wrap"}>{l.by !== "note" && <b>{l.by === "person" ? "You" : l.by === "admin" ? "Admin" : open.name}: </b>}{l.text}</li>)}</ol>}
          </li>
        ))}
      </ul>
      <h2>Your account</h2>
      <p className="empty:hidden" role="status">{kept === "saved" ? "Saved. Anyone who can open that file can read it." : kept === "blocked" ? "This browser didn’t allow saving a file. You can still read them here." : null}</p>
      {sure ? (
        <>
          <Nudge>This deletes your email, your conversations and{" "}your volunteer page, if you have one. It can’t be undone.</Nudge>
          <Row>
            <Button disabled={busy} onClick={() => void run(async () => { await ask("delete account"); setMe(null); goBack(); })}>Delete my account</Button>
            <Button look="quiet" onClick={() => setSure(false)}>Keep it</Button>
          </Row>
        </>
      ) : (
        <LinkRow>
          <TextButton disabled={busy} onClick={() => void run(async () => { await ask("leave"); setMe(null); goBack(); })}>Sign out</TextButton>
          {Boolean(now?.length) && <TextButton disabled={busy} onClick={() => void run(save)}>Save a copy of everything</TextButton>}
          <TextButton onClick={() => setSure(true)}>Delete my account</TextButton>
        </LinkRow>
      )}
    </Column>
  );
}

/** On any other screen, a way back to a conversation that's still going. It also keeps their place. */
export function StillTalking() {
  const me = useMe();
  return me?.chat ? <Going id={me.chat} /> : null;
}
function Going({ id }: { id: string }) {
  const { now, failed } = useLive(() => ask("chat", { id, after: 1_000_000 }), 10_000, id);
  useEffect(() => { if (now?.state === "ended" || failed === "gone") void askMe(); }, [now?.state, failed]);
  if (!now || now.state === "ended") return null;
  return (
    <ButtonLink href="#someone" className="fixed right-gut bottom-5 z-30 animate-arrive shadow-float dock:bottom-[calc(var(--spacing-dock)+0.75rem)]">
      {now.state === "waiting" ? "You’re still in the queue" : `Back to ${now.with?.name ?? "your conversation"}`}
    </ButtonLink>
  );
}
