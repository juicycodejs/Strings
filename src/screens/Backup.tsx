import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Button, ButtonLink, Card, Column, Field, Nudge, Row, TextArea, TextButton } from "../components/ui.tsx";
import { contents, fileName, hand, inWords, makeBackup, merge, onApplePhone, onHomeScreen, previewDownloads, readBackup, type Backup as Found, type Saved } from "../lib/backup.ts";
import { inPreview } from "../lib/companion.ts";
import { copy as copyText, native } from "../lib/native.ts";
import { useArrival } from "../lib/nav.ts";
import { update, useStore } from "../lib/store.ts";

export const dated = (at: number): string => new Date(at).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });

export function Backup() {
  const s = useStore();
  const [saved, setSaved] = useState<Saved | null>(null);
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const [back, setBack] = useState(false);
  useArrival(back ? "back" : "choosing");
  const has = contents(s);
  useEffect(() => { void previewDownloads(); }, []);

  const save = async () => {
    const result = await hand(fileName(), makeBackup(s));
    if (result === "saved") update((x) => ({ ...x, savedAt: Date.now() }));
    setSaved(result);
  };
  const copy = () => copyText(makeBackup(s)).then(
    () => { setCopied("yes"); update((x) => ({ ...x, savedAt: Date.now() })); },
    () => setCopied("no"),
  );

  if (back) {
    return (
      <Column>
        <h1>They’re back.</h1>
        <p role="status">Everything from the file is here again, alongside anything you’d already written.</p>
        <ButtonLink href="#home">Open Strings</ButtonLink>
      </Column>
    );
  }
  return (
    <Column className="gap-8">
      <h1>{s.profile ? "Keep your words safe." : "Bring your words back."}</h1>
      <p>
        {native
          ? "Your letters, check-ins and plan are locked on this phone and nowhere else. They’re left out of the phone’s own backups, so if you lose the phone or delete the app, they’re gone."
          : "Your letters, check-ins and plan are saved in this browser and nowhere else. If the browser clears them, they’re gone. On an iPhone, that can happen after a week without opening Strings."}
      </p>

      {s.profile && (
        <Card className="w-full">
          <h2>Save a backup</h2>
          <p>{has.length ? `One file with ${inWords(has)}.` : "There’s nothing to lose yet. Come back once you’ve written something."}</p>
          <Row>
            <Button disabled={!has.length} onClick={save}>Save a backup</Button>
            {has.length > 0 && <TextButton onClick={copy}>Copy it instead</TextButton>}
          </Row>
          <p className="text-sm text-soft" role="status">
            {saved === "blocked" ? `${native ? "The file couldn’t be saved" : "This browser didn’t allow a file"}. Copy it instead, and paste it into a note or an email to yourself.`
              : copied === "no" ? (native ? "Copying didn’t work." : "This browser didn’t allow copying.")
              : copied === "yes" ? "Copied. Paste it into a private note or an email to yourself."
              : s.savedAt ? `Last saved on ${dated(s.savedAt)}.` : "Not saved yet."}
          </p>
          <p className="text-sm text-soft">The file isn’t locked. Anyone who opens it can read it{s.people.some((p) => p.phone) && ", phone numbers included"}, so keep it somewhere private.</p>
        </Card>
      )}

      <BringBack onDone={() => setBack(true)} />

      {!native && onApplePhone() && !onHomeScreen() && !inPreview() && (
        <div className="grid gap-4">
          <h2>Or keep Strings on your Home Screen</h2>
          <p>Opened from there, it isn’t cleared after a week. That copy starts empty, so save a backup first.</p>
          <ol className="grid list-decimal gap-2 pl-6 marker:text-soft">
            <li>Save a backup.</li>
            <li>In Safari, tap Share, then Add to Home Screen.</li>
            <li>Open Strings from your Home Screen, and bring your backup back there.</li>
          </ol>
        </div>
      )}
    </Column>
  );
}

function BringBack({ onDone }: { onDone: () => void }) {
  const { profile } = useStore();
  const [found, setFound] = useState<Found | "wrong" | null>(null);
  const [pasting, setPasting] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const open = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = ""; // So the same file can be picked twice.
    if (!f) return;
    // Ten million characters is years of writing. Anything bigger isn't ours.
    setFound(f.size > 10_000_000 ? "wrong" : (readBackup(await f.text().catch(() => "")) ?? "wrong"));
  };

  if (found && found !== "wrong") {
    const has = contents(found.state);
    return (
      <Card className="w-full">
        <h2>Is this the one?</h2>
        <p role="status">
          {found.savedAt ? `Saved on ${dated(found.savedAt)}. ` : ""}
          {has.length ? `It has ${inWords(has)}.` : "It has your answers and your place in the thirty days."}
        </p>
        <Row>
          <Button onClick={() => { update((s) => merge(s, found.state)); onDone(); }}>Bring it back</Button>
          <Button look="quiet" onClick={() => setFound(null)}>Not this one</Button>
        </Row>
        {profile && <p className="text-sm text-soft">Nothing you’ve written here will be lost. Where both have the same day, the one here stays.</p>}
      </Card>
    );
  }
  return (
    <Card className="w-full">
      <h2>{profile ? "Bring one back" : "Choose your backup"}</h2>
      <p>{profile ? (native ? "After a new phone, or if you’ve used Strings in a browser." : "After a new phone, a cleared browser, or moving to your Home Screen.") : "It’s a file called strings-backup, with the date you saved it."}</p>
      <input ref={file} id="backup-file" type="file" accept=".json,application/json,text/plain" className="sr-only" tabIndex={-1} aria-label="Backup file" onChange={open} />
      <Row>
        <Button look={profile ? "quiet" : "solid"} onClick={() => file.current!.click()}>Choose the file</Button>
        {!pasting && <TextButton onClick={() => setPasting(true)}>Paste a copy instead</TextButton>}
      </Row>
      {pasting && (
        <Field>
          Paste everything you copied
          <TextArea id="backup-text" rows={3} className="max-h-60" onChange={(e) => setFound(e.target.value.trim() ? (readBackup(e.target.value) ?? "wrong") : null)} />
        </Field>
      )}
      {found === "wrong" && <Nudge role="status">That doesn’t look like a Strings backup. Try another file, or check that you copied all of it.</Nudge>}
      {!profile && <p className="text-sm text-soft">No backup? <a href="#survey">Start fresh</a>. It takes a minute.</p>}
    </Card>
  );
}
