/*
 * Takes out what could move a conversation somewhere nobody can step in, and
 * stops the few things that are never all right to send. Neither catches
 * everything, which is why volunteers are trained and anyone can report.
 */
const DIGITS: Record<string, string> = {
  zero: "0", oh: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9",
  shunya: "0", ek: "1", teen: "3", char: "4", chaar: "4", paanch: "5", panch: "5", chhe: "6", saat: "7", aath: "8", nau: "9",
};
const WORD = Object.keys(DIGITS).join("|");
/** Seven digits or more, however they're spaced out or spelled. Helplines are shorter, and so are times and amounts. */
const LONG_NUMBER = new RegExp(`(?:\\+\\s*)?(?:(?:\\d|\\b(?:${WORD})\\b)[\\s().,_/*-]{0,3}){7,}`, "gi");
/** Dates, years in a row, and amounts like 10,00,000. */
const NOT_A_PHONE = /^\s*(\d{1,2}[./-]\d{1,2}[./-]\d{4}|\d{4}[./-]\d{1,2}[./-]\d{1,2}|((19|20)\d\d[\s,./-]*)+|\d{1,3}(,\d{2,3})+)[\s.,]*$/;
const EMAIL = /[\w.+-]+\s*(?:@|\(at\)|\[at\])\s*[\w-]+(?:\s*(?:\.|\(dot\)|\[dot\])\s*[a-z]{2,})+/gi;
const LINK = /\b(?:https?:\/\/|www\.)\S+|\b[\w-]+(?:\.[\w-]+)*\.(?:com|in|net|org|me|io|co|app|gg|ly|link|info|xyz|site|online|uk|ie|us)\b(?:\/\S*)?/gi;
const HANDLE = /(^|[\s(:])@[\w.]{3,}/g;
/** "my insta is meera_k", "snap: meera.k". Only when it looks like a username, so "my insta is full of him" stays. */
const USERNAME = /\b((?:insta(?:gram)?|snap(?:chat)?|telegram|whats ?app|discord|facebook|fb|twitter|signal|tiktok)(?:\s+(?:id|handle|username|user|name|is|as|at|on))*\s*[:=-]?\s+)((?=[\w.]*[\d_.])[\w.]{3,}\b(?<!\.))/gi;

export const OUT = "[taken out]";
export function clean(text: string): string {
  return text
    .replace(/\p{Nd}/gu, (d) => d.normalize("NFKC").replace(/\P{ASCII}/gu, (x) => String(digitOf(x))))
    .replace(EMAIL, OUT)
    .replace(LINK, OUT)
    .replace(HANDLE, (_, before: string) => before + OUT)
    .replace(USERNAME, (_, before: string) => before + OUT)
    .replace(LONG_NUMBER, (n) => (NOT_A_PHONE.test(n) ? n : OUT + (/\s$/.test(n) ? " " : "")));
}
/** Every script's digits come ten in a row, starting from nought. */
function digitOf(d: string): number {
  let n = 0;
  for (let c = d.codePointAt(0)! - 1; /\p{Nd}/u.test(String.fromCodePoint(c)) && n < 9; c--) n++;
  return n;
}

/** Aimed at the other person. */
const NEVER: RegExp[] = [
  /\b(send|show|share)( me)?( (a|some|your|ur))*( (sexy|hot|naked))? (nudes?|pics?|photos?|pictures?|selfies?) ?(of (you|u|yourself)|please|pls|plz)?\b(?<!\b(he|she|they|him|her|ex|to)\b.{0,40})/i,
  /\b(are|r) (you|u) (single|horny|hot|sexy|a virgin|pretty)\b/i,
  /\bwhat('?s| is| are|re)? (you|u) wearing\b/i,
  /\b(want|wanna|do you want|up for)( to)? (have sex|hook ?up|sext|fuck|date me|go on a date)\b(?! (with|again|him|her))/i,
  /\bi('?m| am)( so)? (horny|touching myself|hard (for (you|u)|right now|rn))\b/i,
  /\bi('?ll| will| can) (find|track|hunt) (you|u)( down)?\b/i,
];
/** Insults only count when they're the whole message. People shout at an ex in here, and that's what it's for. */
const INSULT = /^\W*((fuck|screw) (you|u)|((you|u)( a|'?re| are)? ?)?((such )?an? |the )?(\w+ )?(bitch|whore|slut|cunt|faggot|randi|chutiya|madarchod|bhenchod))\W*$/i;
/** Telling someone what an ex said or did has to go through, above all when it was a threat. */
const TELLING = /\b(he|she|they|ex|husband|wife|boyfriend|girlfriend|someone)\b.{0,60}\b(said|says|saying|told|tells|telling|text(s|ed|ing)?|wrote|writes|messag(es|ed|ing)|threatened|threatens|called|calls|asked|asks|goes|was like|is like)\b/i;
export function neverAllowed(text: string): boolean {
  const t = text.replace(/[’‘]/g, "'");
  return !TELLING.test(t) && (INSULT.test(t) || NEVER.some((r) => r.test(t)));
}
