import { readFileSync } from "node:fs";
import { beforeEach, expect, test, vi } from "vitest";
import { community, handleCommunity } from "../server/community/index.ts";
import { memory } from "../server/community/store.ts";
import { answer } from "../server/community/web.ts";
import { SAFE } from "../server/headers.ts";
import { World } from "./community/world.ts";

let w: World;
beforeEach(async () => { w = await new World(memory()).start(); });
const HOME = { origin: "https://strings.example", host: "strings.example", "content-type": "application/json" };
const ask = (body: unknown, headers: Record<string, string> = HOME, method = "POST") =>
  answer(w.c, new Request("https://strings.example/api/community", { method, headers, body: method === "GET" ? undefined : typeof body === "string" ? body : JSON.stringify(body) }), "1.2.3.4");
const no = async (res: Response) => ((await res.json()) as { no: string }).no;

test("signing in leaves a cookie that no script and no other site can use", async () => {
  await ask({ do: "code", email: "sam@person.test" });
  const res = await ask({ do: "enter", email: "sam@person.test", code: w.codeFor("sam@person.test") });
  const [cookie] = res.headers.getSetCookie();
  expect(cookie).toMatch(/^__Host-strings=[\w-]{43}; Path=\/; Secure; HttpOnly; SameSite=Strict; Max-Age=1209600$/);
  expect(await res.text(), "it isn't in the answer too").not.toContain(cookie!.slice(15, 58));
  const mine = { ...HOME, cookie: cookie!.split(";")[0]! };
  expect(await (await ask({ do: "me" }, mine)).json()).toMatchObject({ agreed: false });
  const out = await ask({ do: "leave" }, mine);
  expect(out.headers.getSetCookie()[0]).toContain("Max-Age=0");
  expect(await (await ask({ do: "me" }, mine)).json()).toBeNull();
  expect((await ask({ do: "past" }, mine)).status).toBe(401);
});

test("another site can't make someone's browser do anything", async () => {
  for (const origin of ["https://evil.example", "https://strings.example.evil.example", "http://strings.example:8080", "null", "", "nonsense"]) {
    const res = await ask({ do: "status" }, { ...HOME, origin });
    expect([res.status, await no(res)], origin).toEqual([403, "not_yours"]);
  }
  const { origin: _, ...without } = HOME;
  expect((await ask({ do: "status" }, without)).status).toBe(403);
  expect((await ask({ do: "status" }, { ...HOME, "content-type": "text/plain" })).status, "what a plain form can send").toBe(403);
  w.c.site = "https://real.example"; // Behind a proxy that changes the host.
  expect((await ask({ do: "status" })).status).toBe(403);
  expect((await ask({ do: "status" }, { ...HOME, origin: "https://real.example" })).status).toBe(200);
});

test("turns away anything that makes no sense", async () => {
  expect((await ask(null, HOME, "GET")).status).toBe(405);
  for (const body of ["", "{", "[]", "null", { do: "nothing" }, { do: "code" }, { do: "code", email: "no" }, { do: "enter", email: "a@b.co", code: "12345" }, "x".repeat(20_001)]) expect((await ask(body)).status, String(body).slice(0, 20)).toBe(400);
});

test("when something breaks, it doesn't say what", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  w.c.rules.status = async () => { throw new Error("password=hunter2 for sam@person.test"); };
  const res = await ask({ do: "status" });
  expect([res.status, await res.text()]).toEqual([500, '{"no":"broken"}']);
  expect(JSON.stringify(log.mock.calls)).not.toMatch(/hunter2|sam@/);
  log.mockRestore();
});

test("stays off until it's switched on and everything is filled in", async () => {
  const res = await handleCommunity(new Request("https://strings.example/api/community", { method: "POST" }), "x");
  expect(await res.json()).toEqual({ on: false });
  vi.resetModules();
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const again = (await import("../server/community/index.ts")) as { community: typeof community };
  expect(await again.community({ STRINGS_COMMUNITY: "on", DATABASE_URL: "x" } as never)).toBeNull();
  expect(log.mock.calls[0]![0]).toContain("STRINGS_KEY, STRINGS_MAIL, STRINGS_MAIL_FROM, STRINGS_CONTACT");
  log.mockRestore();
});

test("Vercel sends the same safety headers as our own server", () => {
  const { headers } = JSON.parse(readFileSync("vercel.json", "utf8")) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
  expect(headers[0]!.source).toBe("/(.*)");
  expect(Object.fromEntries(headers[0]!.headers.map((h) => [h.key, h.value]))).toEqual(SAFE);
});

test("no nonsense, however strange, ever breaks it", async () => {
  const { OPS } = await import("../server/community/web.ts");
  const admin = await w.admin();
  await w.open(admin);
  const v = await w.volunteer("Meera", admin);
  const cookie = `__Host-strings=${v.person}; __Host-strings-admin=${admin.admin}`;
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const odd = [null, undefined, true, -1, 1e308, 0.5, "", " ", "x", "\u0000", "💔".repeat(50), "'; drop table accounts; --", "../../etc/passwd", "__proto__", [], [[]], {}, { in: ["x"] }, { above: 0 }, { not: null }];
  const keys = ["id", "chat", "after", "text", "nick", "topics", "email", "code", "name", "why", "until", "next", "report", "verdict", "mood", "on", "block", "before", "token", "password", "well", "ready", "adult", "healed"];
  for (const what of Object.keys(OPS).filter((o) => !/leave|delete|quit|admin set up|admin enter/.test(o))) {
    for (let i = 0; i < 25; i++) {
      const body = Object.fromEntries(keys.map((k, j) => [k, odd[(i * 7 + j * 3) % odd.length]]));
      const res = await ask({ ...body, do: what }, { ...HOME, cookie });
      expect(res.status, `${what} ${i}`).not.toBe(500);
    }
  }
  expect(log).not.toHaveBeenCalled();
  log.mockRestore();
});
