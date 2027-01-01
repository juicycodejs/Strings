import pg from "pg";
import { afterAll, beforeAll, expect, test } from "vitest";
import { postgres, type PostgresStore } from "../server/community/postgres.ts";
import { suite } from "./community/suite.ts";
import { Someone, World } from "./community/world.ts";

/*
 * The same rules on a real database. Needs an empty one it can wipe:
 *   TEST_DATABASE_URL=postgres://localhost/strings_test npm test
 */
const url = process.env.TEST_DATABASE_URL;
if (!url) test.skipIf(!process.env.CI)("needs TEST_DATABASE_URL", () => { throw new Error("The automatic checks have to run this one."); });
else {
  let store: PostgresStore;
  const admin = new pg.Pool({ connectionString: url });
  const fresh = async () => {
    await admin.query("drop schema if exists community cascade");
    await store.setUp();
    return store;
  };
  beforeAll(() => { store = postgres(url); });
  afterAll(async () => { await store.close(); await admin.end(); });

  suite("the community, on Postgres", fresh);

  test("the database itself refuses to change the record, and a forced change shows", async () => {
    const w = await new World(await fresh()).start();
    const ravi = await w.admin();
    await ravi.ask("close");
    await ravi.ask("close");
    for (const sql of ["update community.record set what = 'nothing'", "delete from community.record", "truncate community.record"]) await expect(admin.query(sql), sql).rejects.toThrow(/cannot be changed/);
    await admin.query("alter table community.record disable trigger no_changes; update community.record set what = 'Nothing to see' where n = 2");
    expect(await ravi.ask("record")).toMatchObject({ whole: false });
  });

  test("the database refuses a volunteer who skipped a step, and a second conversation", async () => {
    const w = await new World(await fresh()).start();
    await w.applicant("Sana");
    await expect(admin.query("update community.volunteers set state = 'ready'")).rejects.toThrow(/check/);
    const p = await w.person();
    const a = await w.admin();
    await w.open(a);
    await p.ask("start");
    await expect(admin.query("insert into community.chats select 'copy', kind, state, \"madeAt\", account, nick, topics, \"seenAt\", volunteer, admin, missed, \"offeredAt\", \"startedAt\", \"endedAt\", \"endedBy\", \"lastAt\", heavy, forget from community.chats")).rejects.toThrow(/one_each/);
  });

  test("the tables can be set up again without losing anything, and are closed to everyone else", async () => {
    const w = await new World(await fresh()).start();
    await w.applicant("Sana");
    await store.setUp();
    expect((await admin.query("select count(*)::int as n from community.volunteers")).rows[0].n).toBe(1);
    const open = await admin.query("select tablename from pg_tables where schemaname = 'community' and not rowsecurity");
    expect(open.rows).toEqual([]);
  });

  test("words that look like database commands are only words", async () => {
    const w = await new World(await fresh()).start();
    const v = await new Someone(w, "sana@volunteer.test").signIn();
    await v.ask("apply", { name: "'; drop table x", why: "$1", topics: [], adult: true, healed: true });
    expect(await v.ask("volunteer")).toMatchObject({ name: "'; drop table x" });
    await expect(store.read((t) => t.accounts.find({ 'id" = id or "id': "x" } as never))).rejects.toThrow(/no such column/);
  });
}
