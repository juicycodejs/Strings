import type { Risk } from "./safety.ts";

export type Country = "IN" | "US" | "GB" | "IE" | "OTHER";

export interface Helpline {
  name: string;
  /** What to show. */
  contact: string;
  /** What to open. */
  href: string;
  note: string;
}

export interface CountryHelp {
  label: string;
  /** Every number that works. Empty when we can't know it. */
  emergency: string[];
  crisis: Helpline[];
  abuse: Helpline[];
}

/** Checked 24 December 2026. Re-check every three months: see docs/SAFETY.md. */
export const HELP: Record<Country, CountryHelp> = {
  IN: {
    label: "India",
    emergency: ["112"],
    crisis: [
      { name: "Tele-MANAS", contact: "14416", href: "tel:14416", note: "Free, day and night, in 20 Indian languages" },
    ],
    abuse: [
      { name: "Women Helpline", contact: "181", href: "tel:181", note: "Day and night, for women facing violence" },
    ],
  },
  US: {
    label: "United States",
    emergency: ["911"],
    crisis: [
      { name: "988 Suicide & Crisis Lifeline", contact: "Call or text 988", href: "tel:988", note: "Free and confidential, day and night" },
    ],
    abuse: [
      { name: "National Domestic Violence Hotline", contact: "1-800-799-7233", href: "tel:18007997233", note: "Day and night, or text START to 88788" },
    ],
  },
  GB: {
    label: "United Kingdom",
    emergency: ["999"],
    crisis: [
      { name: "Samaritans", contact: "116 123", href: "tel:116123", note: "Free, day and night" },
      { name: "Shout", contact: "Text 85258", href: "sms:85258", note: "If you’d rather text, day and night" },
    ],
    abuse: [
      { name: "National Domestic Abuse Helpline", contact: "0808 2000 247", href: "tel:08082000247", note: "Free and confidential, day and night" },
    ],
  },
  IE: {
    label: "Ireland",
    emergency: ["112", "999"],
    crisis: [{ name: "Samaritans", contact: "116 123", href: "tel:116123", note: "Free, day and night" }],
    abuse: [],
  },
  OTHER: { label: "Somewhere else", emergency: [], crisis: [], abuse: [] },
};

export const DIRECTORY: Helpline = {
  name: "Find A Helpline",
  contact: "findahelpline.com",
  href: "https://findahelpline.com",
  note: "Helplines listed by country and topic",
};

export function linesFor(country: Country, risk: Risk): Helpline[] {
  const c = HELP[country];
  const lines = risk === "abuse" ? [...c.abuse, ...c.crisis] : c.crisis;
  return [...lines, DIRECTORY];
}

export function guessCountry(): Country {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
  if (/Kolkata|Calcutta/.test(tz)) return "IN";
  if (tz === "Europe/London") return "GB";
  if (tz === "Europe/Dublin") return "IE";
  if (/^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Detroit|Anchorage)|Honolulu/.test(tz)) return "US";
  return "OTHER";
}
