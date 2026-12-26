import { useState } from "react";
import { Button, ButtonLink, Row } from "./ui.tsx";
import { update, type Felt as Feeling, type Tool } from "../lib/store.ts";

const REPLY: Record<Feeling, string> = {
  lighter: "Good. That was you doing that.",
  same: "Fair enough. Sometimes holding steady is the win.",
  heavier: "That happens, and it’s worth knowing. Try something different, or talk to a person.",
};

/** One question after each tool. This is how we learn whether Strings helps. */
export function Felt({ tool }: { tool: Tool }) {
  const [felt, setFelt] = useState<Feeling | null>(null);
  if (felt) {
    return (
      <div className="grid animate-arrive gap-5" role="status">
        <p>{REPLY[felt]}</p>
        <Row>
          <ButtonLink href="#home">Back to now</ButtonLink>
          {felt === "heavier" && <ButtonLink look="quiet" href="#help">Talk to a person</ButtonLink>}
        </Row>
      </div>
    );
  }
  const pick = (f: Feeling) => {
    update((s) => ({ ...s, outcomes: [...s.outcomes, { tool, felt: f, at: Date.now() }] }));
    setFelt(f);
  };
  return (
    <fieldset className="grid w-full animate-arrive gap-4 border-t border-hair pt-6">
      <legend className="float-left mb-4 w-full">How is it now, compared with before?</legend>
      <Row>
        <Button look="quiet" onClick={() => pick("lighter")}>Lighter</Button>
        <Button look="quiet" onClick={() => pick("same")}>About the same</Button>
        <Button look="quiet" onClick={() => pick("heavier")}>Heavier</Button>
      </Row>
    </fieldset>
  );
}
