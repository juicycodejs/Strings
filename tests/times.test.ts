import { afterEach, describe, expect, it, vi } from "vitest";
import { hour, hoursAhead } from "../src/community/live.ts";

describe("the hours an admin can stay open until", () => {
  afterEach(() => { vi.unstubAllEnvs(); });

  // Half and quarter hours from UTC are where counting in UTC goes wrong.
  for (const [zone, at] of [["Asia/Kolkata", "2026-12-24T20:20:00+05:30"], ["Asia/Kathmandu", "2026-12-24T20:20:00+05:45"], ["Europe/London", "2026-12-24T20:20:00Z"]] as const) {
    it(`are whole hours on a clock in ${zone}`, () => {
      vi.stubEnv("TZ", zone);
      expect(hoursAhead(5, Date.parse(at)).map((h) => hour(h))).toEqual(["9pm", "10pm", "11pm", "midnight", "1am"]);
    });
  }

  it("leave at least 15 minutes", () => {
    vi.stubEnv("TZ", "Asia/Kolkata");
    expect(hour(hoursAhead(1, Date.parse("2026-12-24T20:45:00+05:30"))[0]!)).toBe("9pm");
    expect(hour(hoursAhead(1, Date.parse("2026-12-24T20:46:00+05:30"))[0]!)).toBe("10pm");
  });
});
