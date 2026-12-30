import { readFileSync } from "node:fs";
import { expect, test, vi } from "vitest";
import { keeper, type Trouble } from "../src/keeper.ts";
import { askServer, isOlder } from "../src/status.ts";

/** A phone that takes its time, so things can pile up behind it. */
function slow() {
  const did: string[] = [];
  const told: Trouble[] = [];
  let fail = false;
  const work = async (what: string) => {
    await new Promise((r) => setTimeout(r, 5));
    if (fail) throw new Error("full");
    did.push(what);
  };
  const k = keeper({ save: ({ text }) => work(text), erase: () => work("ERASED") }, (t) => told.push(t));
  return { ...k, did, told, break: (b: boolean) => { fail = b; }, rest: () => new Promise((r) => setTimeout(r, 60)) };
}

test("saves the first and the newest, and skips what's in between", async () => {
  const p = slow();
  for (const t of ["a", "ab", "abc", "abcd"]) p.save(t);
  await p.rest();
  expect(p.did).toEqual(["a", "abcd"]);
});

test("nothing written before erasing can come back after it", async () => {
  const p = slow();
  p.save("secret");
  p.save("secret, longer");
  p.erase();
  await p.rest();
  expect(p.did).toEqual(["secret", "ERASED"]);
});

test("erasing is never skipped, even by someone starting again at once", async () => {
  const p = slow();
  p.save("old");
  p.erase();
  p.save("new");
  await p.rest();
  expect(p.did).toEqual(["old", "ERASED", "new"]);
});

test("says when something couldn't be saved, and tries again when asked", async () => {
  const p = slow();
  p.break(true);
  p.save("letter");
  await p.rest();
  expect(p.told).toEqual(["saving"]);
  p.break(false);
  p.retry();
  await p.rest();
  expect(p.did).toEqual(["letter"]);
  expect(p.told.at(-1)).toBeNull();
  p.retry();
  await p.rest();
  expect(p.did).toEqual(["letter"]);
});

test("says when something couldn't be erased", async () => {
  const p = slow();
  p.break(true);
  p.erase();
  await p.rest();
  expect(p.told).toEqual(["erasing"]);
});

test("knows which version is older", () => {
  expect(isOlder("0.9.0", "0.10.0")).toBe(true);
  expect(isOlder("0.10.0", "0.9.9")).toBe(false);
  expect(isOlder("0.10.0", "0.10.0")).toBe(false);
  expect(isOlder("0.10.0", "1.0.0")).toBe(true);
  expect(isOlder("1.2.3", "0.0.0")).toBe(false);
});

test("asks the server whether Twine is there", async () => {
  const get = (body: unknown) => vi.fn(async () => Response.json(body)) as unknown as typeof fetch;
  expect(await askServer("", "0.10.0", get({ twine: true }))).toBe("off");
  expect(await askServer("https://x", "0.10.0", get({ twine: true, oldest: "0.10.0" }))).toBe("on");
  expect(await askServer("https://x", "0.10.0", get({ twine: false, oldest: "0.0.0" }))).toBe("off");
  expect(await askServer("https://x", "0.10.0", get({ twine: true, oldest: "0.10.1" }))).toBe("old");
  // No signal isn't the same as switched off.
  expect(await askServer("https://x", "0.10.0", (async () => { throw new TypeError("offline"); }) as unknown as typeof fetch)).toBe("on");
});

test("everything carries the same version", () => {
  const versionIn = (path: string) => (JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8")) as { version: string }).version;
  const version = versionIn("../../package.json");
  expect(versionIn("../package.json")).toBe(version);
  const [major, minor, patch] = version.split(".").map(Number) as [number, number, number];
  const project = readFileSync(new URL("../ios/App/App.xcodeproj/project.pbxproj", import.meta.url), "utf8");
  expect(new Set(project.match(/MARKETING_VERSION = [^;]+/g))).toEqual(new Set([`MARKETING_VERSION = ${version}`]));
  expect(new Set(project.match(/CURRENT_PROJECT_VERSION = [^;]+/g))).toEqual(new Set([`CURRENT_PROJECT_VERSION = ${major * 1_000_000 + minor * 1_000 + patch}`]));
});

test("Android and iPhone open exactly the same outside links", () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
  const sites = (code: string) => code.match(/sites[^\n]*(?:setOf\(|\[)([^\])]+)/i)![1];
  expect(sites(read("../android/app/src/main/java/io/github/juicycodejs/strings/Links.kt"))).toBe(sites(read("../ios/App/App/Links.swift")));
});
