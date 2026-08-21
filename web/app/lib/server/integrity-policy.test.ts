import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

let evaluateIntegrity: typeof import("./integrity-policy")["evaluateIntegrity"];

beforeAll(async () => {
  evaluateIntegrity = (await import("./integrity-policy")).evaluateIntegrity;
});

describe("server integrity eligibility", () => {
  it("allows a single tab switch", () => {
    expect(evaluateIntegrity({
      faceMissingEvents: 0,
      headTurnEvents: 0,
      tabSwitches: 1,
      windowBlurEvents: 0,
    })).toBe(true);
  });

  it("invalidates excessive tab switches or severe signals", () => {
    expect(evaluateIntegrity({
      faceMissingEvents: 0,
      headTurnEvents: 0,
      tabSwitches: 2,
      windowBlurEvents: 0,
    })).toBe(false);
    expect(evaluateIntegrity({
      faceMissingEvents: 2,
      headTurnEvents: 1,
      tabSwitches: 0,
      windowBlurEvents: 0,
    })).toBe(false);
  });
});
