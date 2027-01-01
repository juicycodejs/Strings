import { expect, test } from "vitest";
import { clean, neverAllowed, OUT } from "../server/community/clean.ts";

test.each([
  "call me on 98765 43210", "+44 7700 900123", "98.76.54.32.10", "nine eight seven six five four three two one zero", "९८७६५४३२१० pe call", "0 9 8 7 6 5 4 3 2 1",
  "my insta is meera_k99", "insta: meera.k", "find me @meera", "meera@example.com", "meera (at) gmail (dot) com", "see bit.ly/xyz", "https://example.com/me",
])("takes out: %s", (text) => expect(clean(text)).toContain(OUT));

test.each([
  "it was 2026-12-30 at 10:30", "we were together 2019-2024", "2019, 2020, 2021 were good", "he owes me 10,00,000", "call 14416 or 112 or 988", "116 123 helped last time",
  "my insta is full of him", "his instagram is private now", "3 years, 4 months and 12 days", "I left at 7. He left at 8.",
])("leaves alone: %s", (text) => expect(clean(text)).toBe(text));

test.each(["send me a pic", "are you single", "what are you wearing", "you bitch", "I’ll find you", "fuck you"])("never goes through: %s", (text) => expect(neverAllowed(text)).toBe(true));

// Most of these are someone describing what was done to them. Stopping them would be the worst thing this could do.
test.each([
  "he sent me nudes", "he said i’ll find you", "my ex called me a bitch", "she asked him to send nudes", "I’m hard on myself", "I want to scream fuck you at him", "I feel like such a bitch for leaving", "he wanted me to send him photos", "I keep looking at photos of her",
])("always goes through: %s", (text) => expect(neverAllowed(text)).toBe(false));

test("a very long message doesn't hold anything up", () => {
  const start = performance.now();
  for (const text of ["a".repeat(2000), "1 ".repeat(1000), "insta ".repeat(333), "@".repeat(2000), "a.".repeat(1000), "he said ".repeat(250)]) { clean(text); neverAllowed(text); }
  expect(performance.now() - start).toBeLessThan(500);
});
