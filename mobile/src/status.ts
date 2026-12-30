import type { Twine } from "../../src/lib/native.ts";

/** "0.9.0" is older than "0.10.0", though not in alphabetical order. */
export function isOlder(version: string, than: string): boolean {
  const [a, b] = [version, than].map((v) => v.split(".").map(Number));
  for (let i = 0; i < 3; i++) if ((a![i] || 0) !== (b![i] || 0)) return (a![i] || 0) < (b![i] || 0);
  return false;
}

/**
 * Asks the server whether Twine may be used. That lets Twine be switched off
 * for everyone within minutes, or an unsafe old version be kept away from it,
 * without waiting for an app store. The rest of Strings never depends on this.
 */
export async function askServer(server: string, version: string, get: typeof fetch = fetch): Promise<Twine> {
  if (!server) return "off";
  try {
    const res = await get(`${server}/api/v1/status`, { signal: AbortSignal.timeout(5000), cache: "no-store" });
    const says = (await res.json()) as { twine?: unknown; oldest?: unknown };
    if (typeof says.oldest === "string" && isOlder(version, says.oldest)) return "old";
    return says.twine === false ? "off" : "on";
  } catch {
    return "on"; // No signal. Let them try, and the chat will say if it can't get through.
  }
}
