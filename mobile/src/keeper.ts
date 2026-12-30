export interface Drawer { save(o: { text: string }): Promise<void>; erase(): Promise<void> }
export type Trouble = "saving" | "erasing" | null;

/**
 * Saves one thing at a time, and always the newest: while the phone is busy
 * writing, anything older that's still waiting is skipped. Erasing never is.
 */
export function keeper(drawer: Drawer, tell: (t: Trouble) => void) {
  let words: string | null = null;
  let stuck: string | null = null; // Couldn't be saved, so it's waiting for another try.
  let erasing = false;
  let busy = false;
  const run = async () => {
    busy = true;
    while (erasing || words !== null) {
      if (erasing) {
        erasing = false;
        await drawer.erase().then(() => tell(null), () => tell("erasing"));
      } else {
        const text = words!;
        words = null;
        await drawer.save({ text }).then(() => tell(null), () => { stuck = text; tell("saving"); });
      }
    }
    busy = false;
  };
  const go = () => { if (!busy) void run(); };
  return {
    save(text: string) { words = text; stuck = null; go(); },
    erase() { words = stuck = null; erasing = true; go(); },
    /** For when they come back, perhaps after making some room on the phone. */
    retry() {
      if (stuck === null) return;
      words ??= stuck;
      stuck = null;
      go();
    },
  };
}
