import { afterEach, expect, test, vi } from "vitest";
import { handlerFor } from "../server/node.ts";
import { phoneChat, phoneOptions, phoneStatus } from "../server/phones.ts";
import { handleChat } from "../server/chat.ts";

afterEach(() => vi.unstubAllEnvs());
const ask = (path: string, init: RequestInit = {}, origin = "capacitor://localhost") =>
  new Request(`https://x/api/v1/${path}`, { ...init, headers: { origin, "x-forwarded-for": "10.9.9.9" } });
const says = async () => (await phoneStatus(ask("status"))).json();

test("says whether Twine can be used", async () => {
  vi.stubEnv("ANTHROPIC_API_KEY", "");
  expect(await says()).toEqual({ twine: false, oldest: "0.0.0" });
  vi.stubEnv("ANTHROPIC_API_KEY", "test");
  expect(await says()).toEqual({ twine: true, oldest: "0.0.0" });
  vi.stubEnv("STRINGS_OLDEST_APP", "0.11.0");
  expect(await says()).toEqual({ twine: true, oldest: "0.11.0" });
});

test("one switch turns Twine off for the phone apps and the web app", async () => {
  vi.stubEnv("ANTHROPIC_API_KEY", "test");
  vi.stubEnv("STRINGS_TWINE", "off");
  expect(await says()).toMatchObject({ twine: false });
  const body = JSON.stringify({ mode: "listen", day: 1, weights: [], messages: [{ role: "user", content: "hi" }] });
  expect((await phoneChat(ask("chat", { method: "POST", body }))).status).toBe(503);
  expect((await handleChat(new Request("https://x/api/chat", { method: "POST", body }))).status).toBe(503);
});

test("answers the apps, and no other site's pages", async () => {
  for (const origin of ["https://localhost", "capacitor://localhost"]) {
    expect((await phoneOptions(ask("chat", { method: "OPTIONS" }, origin))).headers.get("access-control-allow-origin")).toBe(origin);
    expect((await phoneStatus(ask("status", {}, origin))).headers.get("access-control-allow-origin")).toBe(origin);
  }
  for (const origin of ["https://evil.com", "https://localhost.evil.com", "http://localhost", "null", ""]) {
    expect((await phoneOptions(ask("chat", { method: "OPTIONS" }, origin))).headers.get("access-control-allow-origin"), origin).toBeNull();
  }
});

test("turns away anything too long, or that makes no sense, without asking the AI", async () => {
  vi.stubEnv("ANTHROPIC_API_KEY", "test");
  expect((await phoneChat(ask("chat", { method: "POST", body: "x".repeat(500_001) }))).status).toBe(413);
  expect((await phoneChat(ask("chat", { method: "POST", body: "{}" }))).status).toBe(400);
});

test("finds the right part of the server", async () => {
  expect(handlerFor("/")).toBeNull();
  expect(handlerFor("/api/v2/chat")).toBeNull();
  expect(handlerFor("/api/chat", "POST")).not.toBeNull();
  expect(await (await handlerFor("/api/v1/status", "GET")!(ask("status"))).json()).toHaveProperty("twine");
  expect((await handlerFor("/api/v1/chat", "DELETE")!(ask("chat"))).status).toBe(405);
});
