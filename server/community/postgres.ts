import { readFileSync } from "node:fs";
import pg from "pg";
import { isTest, type Name, type Rows, type Store, type Table, type Tables, type Where } from "./store.ts";

/*
 * The store for real use. Every name that reaches the database comes from the
 * lists below, and every value goes separately, so nothing anyone types can
 * ever be read as an instruction.
 */
const COLUMNS: { [K in Name]: (keyof Rows[K] & string)[] } = {
  accounts: ["id", "emailKey", "emailBox", "madeAt", "seenAt", "agreedAt", "blockedAt"],
  sessions: ["id", "kind", "owner", "usedAt", "until"],
  codes: ["id", "hash", "tries", "until"],
  volunteers: ["id", "name", "whyBox", "topics", "state", "madeAt", "metAt", "lessons", "agreedAt", "practisedAt", "feedbackBox", "onDuty", "seenAt", "breakUntil", "lastAt", "asked", "mood"],
  admins: ["id", "emailKey", "emailBox", "name", "owner", "madeAt", "seenAt", "password", "secretBox", "lastStep", "tries", "lockedUntil"],
  invites: ["id", "admin", "secretBox", "until"],
  chats: ["id", "kind", "state", "madeAt", "account", "nick", "topics", "seenAt", "volunteer", "admin", "missed", "offeredAt", "startedAt", "endedAt", "endedBy", "lastAt", "heavy", "forget"],
  messages: ["id", "chat", "n", "by", "box", "at"],
  alerts: ["id", "chat", "kind", "at", "doneAt"],
  reports: ["id", "chat", "against", "volunteer", "account", "whyBox", "at", "doneAt", "verdict"],
  looks: ["id", "chat", "admin", "until"],
  blocks: ["id", "account", "volunteer", "at"],
  desk: ["id", "openUntil", "nextOpen", "tidiedAt", "sweptAt"],
  record: ["id", "n", "at", "who", "what", "hash"],
};
const NAMES = Object.keys(COLUMNS) as Name[];
/** Held while something changes, so changes happen one at a time. Any number would do. */
const TURN = 727_001;

type Query = <R extends pg.QueryResultRow>(text: string, values?: unknown[]) => Promise<pg.QueryResult<R>>;
/** A connection answers one question at a time, so they wait their turn. */
function inTurn(c: pg.PoolClient): Query {
  let last: Promise<unknown> = Promise.resolve();
  return <R extends pg.QueryResultRow>(text: string, values?: unknown[]) => {
    const next = last.then(() => c.query<R>(text, values));
    last = next.catch(() => {});
    return next;
  };
}

function table<R extends { id: string }>(query: Query, name: Name): Table<R> {
  const columns = COLUMNS[name] as string[];
  const col = (k: string) => {
    if (!columns.includes(k)) throw new Error(`no such column: ${name}.${k}`);
    return `"${k}"`;
  };
  // Lists are kept as JSON.
  const give = (v: unknown) => (Array.isArray(v) ? JSON.stringify(v) : v);
  const match = (where: Where<R> = {}, values: unknown[] = []) => {
    const put = (v: unknown) => `$${values.push(give(v))}`;
    const parts = Object.entries(where).map(([k, want]) => {
      if (!isTest(want)) return want === null ? `${col(k)} is null` : `${col(k)} = ${put(want)}`;
      if (want.in) return want.in.length ? `${col(k)} in (${want.in.map(put).join(", ")})` : "false";
      if (want.below !== undefined) return `${col(k)} < ${put(want.below)}`;
      if (want.above !== undefined) return `${col(k)} > ${put(want.above)}`;
      return want.not === null ? `${col(k)} is not null` : `${col(k)} is distinct from ${put(want.not)}`;
    });
    return { text: parts.length ? ` where ${parts.join(" and ")}` : "", values };
  };
  const from = `community."${name}"`;
  const find: Table<R>["find"] = async (where, { by, last, limit } = {}) => {
    const w = match(where);
    const order = by ? ` order by ${col(by)}${last ? " desc" : ""}` : "";
    return (await query<R>(`select * from ${from}${w.text}${order}${limit ? ` limit ${Math.trunc(limit)}` : ""}`, w.values)).rows;
  };
  return {
    find,
    get: async (id) => (await find({ id } as Where<R>))[0] ?? null,
    count: async (where) => {
      const w = match(where);
      return Number((await query<{ n: string }>(`select count(*) as n from ${from}${w.text}`, w.values)).rows[0]!.n);
    },
    add: async (row) => {
      const keys = Object.keys(row);
      await query(`insert into ${from} (${keys.map(col).join(", ")}) values (${keys.map((_, i) => `$${i + 1}`).join(", ")})`, Object.values(row).map(give));
      return row;
    },
    set: async (id, change) => {
      const keys = Object.keys(change);
      if (keys.length) await query(`update ${from} set ${keys.map((k, i) => `${col(k)} = $${i + 2}`).join(", ")} where id = $1`, [id, ...Object.values(change).map(give)]);
    },
    drop: async (where) => {
      const w = match(where);
      if (!w.text) throw new Error("drop needs to say which"); // Never the whole table by accident.
      return (await query(`delete from ${from}${w.text}`, w.values)).rowCount ?? 0;
    },
  };
}

export interface PostgresStore extends Store { setUp(): Promise<void>; close(): Promise<void> }

export function postgres(url: string): PostgresStore {
  const types = { getTypeParser: ((id: number, format: "text") => (id === pg.types.builtins.INT8 ? Number : pg.types.getTypeParser(id, format))) as typeof pg.types.getTypeParser };
  const pool = new pg.Pool({ connectionString: url, max: 8, types, connectionTimeoutMillis: 10_000 });
  pool.on("error", (e) => console.error("database connection lost:", e.name)); // The next piece of work gets a new one.

  // Set inside each piece of work, because the connection poolers that hosts use refuse them anywhere else.
  const LIMITS = "set local statement_timeout = '10s'; set local idle_in_transaction_session_timeout = '15s'";
  async function within<T>(start: string, work: (c: pg.PoolClient) => Promise<T>): Promise<T> {
    const c = await pool.connect();
    let broken = false;
    try {
      await c.query(start);
      const out = await work(c);
      await c.query("commit");
      return out;
    } catch (e) {
      await c.query("rollback").catch(() => { broken = true; });
      throw e;
    } finally {
      c.release(broken);
    }
  }
  const tables = (c: pg.PoolClient) => { const query = inTurn(c); return Object.fromEntries(NAMES.map((n) => [n, table(query, n)])) as unknown as Tables; };

  return {
    run: (work) => within(`begin; ${LIMITS}; select pg_advisory_xact_lock(${TURN})`, (c) => work(tables(c))),
    read: (work) => within(`begin isolation level repeatable read read only; ${LIMITS}`, (c) => work(tables(c))),
    hit: async (key, now, ms) => {
      const { rows } = await pool.query<{ n: number }>(
        `insert into community.limits as l values ($1, 1, $2) on conflict (id) do update
         set n = case when l.until <= $3 then 1 else l.n + 1 end, until = case when l.until <= $3 then $2 else l.until end returning n`,
        [key, now + ms, now],
      );
      return rows[0]!.n;
    },
    clear: async (now) => { await pool.query("delete from community.limits where until <= $1", [now]); },
    setUp: () => within(`begin; select pg_advisory_xact_lock(${TURN})`, async (c) => { await c.query(readFileSync(new URL("schema.sql", import.meta.url), "utf8")); }),
    close: () => pool.end(),
  };
}
