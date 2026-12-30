import type { Country } from "./helplines.ts";

/** Something a phone can dial, or null if it isn't a number yet. */
export function dial(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 3 ? `tel:${phone.trim().startsWith("+") ? "+" : ""}${digits}` : null;
}

/** Country code, and how many digits follow it. */
const CODES: Record<Country, [string, number] | null> = { IN: ["91", 10], US: ["1", 10], GB: ["44", 10], IE: ["353", 9], OTHER: null };

/**
 * The number the way WhatsApp wants it, country code first. Null when we can't
 * be sure, so a private message never opens to a stranger.
 */
export function whatsapp(phone: string, country: Country): string | null {
  const digits = phone.replace(/\D/g, "");
  if (phone.trim().startsWith("+")) return digits.length >= 8 ? digits : null;
  if (digits.startsWith("00")) return digits.length >= 10 ? digits.slice(2) : null;
  const home = CODES[country];
  if (!home) return null;
  const [code, length] = home;
  if (digits.length === code.length + length && digits.startsWith(code)) return digits;
  const local = digits.replace(/^0/, "");
  return local.length === length ? code + local : null;
}
