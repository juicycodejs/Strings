import { useState } from "react";
import { Lines } from "../../src/components/Support.tsx";
import { Button, Column, Row } from "../../src/components/ui.tsx";
import { guessCountry, linesFor } from "../../src/lib/helplines.ts";
import { Shell } from "./shell.ts";

/** What they've written is there, but this phone can't unlock it. Never start afresh without asking. */
export function Trouble() {
  const [sure, setSure] = useState(false);
  const erase = () => Shell.erase().then(() => location.reload(), () => location.reload());
  return (
    <main className="phone-trouble">
      <Column>
        <h1>Strings can’t open your words.</h1>
        <p>They’re still on this phone, locked with a key only it has, and the key isn’t working. Turning the phone off and on again can fix it.</p>
        <Row>
          <Button onClick={() => location.reload()}>Try again</Button>
          {!sure && <Button look="quiet" onClick={() => setSure(true)}>Start again without them</Button>}
        </Row>
        {sure && (
          <>
            <p role="status">This deletes what’s on this phone for good. If you saved a backup, you can bring it back afterwards.</p>
            <Row>
              <Button look="quiet" onClick={erase}>Delete them and start again</Button>
              <Button look="quiet" onClick={() => setSure(false)}>Keep them</Button>
            </Row>
          </>
        )}
        <h2>If you need someone right now</h2>
        <Lines lines={linesFor(guessCountry(), "self_harm")} />
      </Column>
    </main>
  );
}
