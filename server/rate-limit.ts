/**
 * Keeps one visitor from running up the AI bill. Held in memory, so on a
 * serverless host each instance counts separately. Set a spend limit on the
 * API key as well, and move this to a shared store before a public launch.
 */
const WINDOW_MS = 10 * 60_000;
const MAX = 40;
const seen = new Map<string, number[]>();

export function allow(who: string, now = Date.now(), max = MAX, ms = WINDOW_MS): boolean {
  const recent = (seen.get(who) ?? []).filter((t) => now - t < ms);
  if (recent.length >= max) {
    seen.set(who, recent);
    return false;
  }
  recent.push(now);
  seen.set(who, recent);
  if (seen.size > 5000) {
    for (const [k, v] of seen) if (now - v.at(-1)! > WINDOW_MS) seen.delete(k);
  }
  return true;
}
