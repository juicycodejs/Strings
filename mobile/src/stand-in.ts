import type { ShellPlugin } from "./shell.ts";

/**
 * Plays the phone's part in an ordinary browser, for tests and for trying
 * things out. Nothing is locked here. `--mode check` is the only build with it.
 */
interface Log { calls: [string, unknown][]; fail: Partial<Record<keyof ShellPlugin, boolean>>; answer: { saved: boolean }; text?: number }
declare global { interface Window { shell: Log } }
window.shell ??= { calls: [], fail: {}, answer: { saved: true } };

const did = async <T>(name: keyof ShellPlugin, with_: unknown, result: () => T): Promise<T> => {
  window.shell.calls.push([name, with_]);
  await new Promise((done) => setTimeout(done, 5));
  if (window.shell.fail[name]) throw new Error(name);
  return result();
};
const KEY = "stand-in";
export const standIn: ShellPlugin = {
  open: () => did("open", null, () => ({ text: sessionStorage.getItem(KEY) })),
  save: ({ text }) => did("save", text, () => sessionStorage.setItem(KEY, text)),
  erase: () => did("erase", null, () => sessionStorage.removeItem(KEY)),
  screen: (o) => did("screen", o, () => undefined),
  sky: (o) => did("sky", o, () => undefined),
  textSize: () => did("textSize", null, () => ({ scale: window.shell.text ?? 1 })),
  copy: ({ text }) => did("copy", text, () => undefined),
  hand: (o) => did("hand", o, () => window.shell.answer),
};
