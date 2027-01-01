import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

/** Slow on purpose, and hungry for memory, so that a stolen list of passwords stays useless. */
const COST = { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 2 ** 20 };
const LENGTH = 32;

// One at a time, or a flood of sign-ins could use up the server's memory.
let line: Promise<unknown> = Promise.resolve();
function slow(password: string, salt: Buffer): Promise<Buffer> {
  const turn = line.then(() => new Promise<Buffer>((ok, no) => scrypt(password.normalize("NFKC"), salt, LENGTH, COST, (e, key) => (e ? no(e) : ok(key)))));
  line = turn.catch(() => {});
  return turn;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `scrypt.17.${salt.toString("base64url")}.${(await slow(password, salt)).toString("base64url")}`;
}

/** With nobody to check against, it does the same work and says no, so the wait gives nothing away. */
export async function checkPassword(password: string, stored: string | null): Promise<boolean> {
  const [, , salt, key] = (stored ?? "scrypt.17.AAAAAAAAAAAAAAAAAAAAAA.AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA").split(".");
  const given = await slow(password, Buffer.from(salt!, "base64url"));
  return timingSafeEqual(given, Buffer.from(key!, "base64url")) && stored !== null;
}
