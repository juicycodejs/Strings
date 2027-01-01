/*
 * For whoever runs the server:
 *   npm run community -- key                          a new random key for STRINGS_KEY
 *   npm run community -- setup                        makes the tables, or adds what's new
 *   npm run community -- owner you@example.com Name   a link to set up the first admin
 */
import { inviteAdmin } from "./signin.ts";
import { lockFrom } from "./crypt.ts";
import { postgres } from "./postgres.ts";

const [what, email, ...name] = process.argv.slice(2);
const need = (key: string): string => process.env[key] || (console.error(`Set ${key} first. See .env.example.`), process.exit(1));

if (what === "key") console.log(Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url"));
else if (what === "setup" || (what === "owner" && email?.includes("@") && name.length)) {
  const store = postgres(need("DATABASE_URL"));
  try {
    await store.setUp();
    if (what === "setup") console.log("The tables are ready.");
    else {
      const lock = await lockFrom(need("STRINGS_KEY"));
      const { token } = await store.run(async (t) => {
        const made = await inviteAdmin(t, { lock, now: Date.now }, name.join(" "), email!, true);
        const [me] = await t.admins.find({ emailKey: await lock.find(email!.trim().toLowerCase()) });
        await t.admins.set(me!.id, { owner: true });
        return made;
      });
      console.log(`Open this within a day, and don't send it to anyone. It works once:\n${process.env.STRINGS_SITE || "http://localhost:3000"}/#admin/${token}`);
    }
  } finally {
    await store.close();
  }
} else {
  console.error("Use one of:  key  |  setup  |  owner you@example.com Your Name");
  process.exit(1);
}
