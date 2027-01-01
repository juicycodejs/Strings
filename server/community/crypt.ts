/*
 * Locks what people write before it reaches the database, so a copy of the
 * database is no use without the key, which only the server has. Built on Web
 * Crypto, which Node and browsers share.
 */
const enc = new TextEncoder();
type Bytes = Uint8Array<ArrayBuffer>;

const b64 = (b: Uint8Array): string => btoa(String.fromCharCode(...b)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
const unb64 = (s: string): Bytes => Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));
const random = (n: number): Bytes => crypto.getRandomValues(new Uint8Array(n));

export const newId = (): string => b64(random(12));
/** For sessions and invitations: far too long to guess. Only its hash is stored. */
export const newToken = (): string => b64(random(32));
export const hash = async (text: string): Promise<string> => b64(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(text))));
/** Six digits, each as likely as the next. */
export function newCode(): string {
  for (;;) {
    const n = crypto.getRandomValues(new Uint32Array(1))[0]!;
    if (n < 4_294_000_000) return String(n % 1_000_000).padStart(6, "0");
  }
}

/** Compares without giving away, by how long it takes, how much of it was right. */
export function same(a: string, b: string): boolean {
  let off = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) off |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1));
  return off === 0;
}

export interface Lock {
  /** `about` says what the text belongs to. Moved anywhere else, it won't open. */
  seal(text: string, about: string): Promise<string>;
  open(box: string, about: string): Promise<string>;
  /** Always the same for the same text, and can't be turned back. For finding an email without storing it in the open. */
  find(text: string): Promise<string>;
  /** Signs a line of the record, so a changed one shows. */
  sign(text: string): Promise<string>;
}

/** `secret` is 32 random bytes, from STRINGS_KEY. Each job gets a key of its own. */
export async function lockFrom(secret: string): Promise<Lock> {
  const raw = unb64(secret);
  if (raw.length !== 32) throw new Error("STRINGS_KEY must be 32 random bytes. Make one with: npm run community -- key");
  const root = await crypto.subtle.importKey("raw", raw, "HKDF", false, ["deriveKey"]);
  const how = (info: string) => ({ name: "HKDF", hash: "SHA-256", salt: enc.encode("strings community"), info: enc.encode(info) });
  const box = await crypto.subtle.deriveKey(how("box"), root, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  const signer = async (info: string) => {
    const key = await crypto.subtle.deriveKey(how(info), root, { name: "HMAC", hash: "SHA-256", length: 256 }, false, ["sign"]);
    return async (text: string) => b64(new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(text))));
  };
  return {
    seal: async (text, about) => {
      const iv = random(12);
      const out = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(about) }, box, enc.encode(text));
      return `1.${b64(iv)}.${b64(new Uint8Array(out))}`;
    },
    open: async (sealed, about) => {
      const [, iv, text] = sealed.split(".") as [string, string, string];
      return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv), additionalData: enc.encode(about) }, box, unb64(text)));
    },
    find: await signer("find"),
    sign: await signer("record"),
  };
}

/* ---- Codes from an authenticator app (RFC 6238) ---- */

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function newSecret(): string {
  return [...random(32)].map((b) => LETTERS[b % 32]).join("");
}
function unbase32(text: string): Bytes {
  let bits = 0, held = 0;
  const out: number[] = [];
  for (const c of text) {
    held = (held << 5) | LETTERS.indexOf(c);
    bits += 5;
    if (bits >= 8) { bits -= 8; out.push((held >> bits) & 255); held &= (1 << bits) - 1; }
  }
  return Uint8Array.from(out);
}
const STEP = 30_000;
export async function codeAt(secret: string, step: number): Promise<string> {
  const key = await crypto.subtle.importKey("raw", unbase32(secret), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const count = new DataView(new ArrayBuffer(8));
  count.setBigUint64(0, BigInt(step));
  const sum = new DataView(await crypto.subtle.sign("HMAC", key, count.buffer));
  const at = sum.getUint8(19) & 15;
  return String((sum.getUint32(at) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
/**
 * The moment this code belongs to, or null if it's wrong. Allows a clock to be
 * half a minute out. A code that was already used, or an older one, is refused,
 * so reading one over somebody's shoulder is no help.
 */
export async function stepOf(secret: string, code: string, now: number, last: number): Promise<number | null> {
  const here = Math.floor(now / STEP);
  for (const step of [here, here - 1, here + 1]) if (step > last && same(await codeAt(secret, step), code)) return step;
  return null;
}
export const authenticatorLink = (secret: string, email: string): string =>
  `otpauth://totp/${encodeURIComponent(`Strings:${email}`)}?secret=${secret}&issuer=Strings`;
