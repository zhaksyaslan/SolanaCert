import { describe, expect, it } from "vitest";

import { formatExamTime, getRemainingExamSeconds } from "./exam-timer";

describe("exam timer", () => {
  it("counts down from ten minutes and never becomes negative", () => {
    expect(getRemainingExamSeconds(1_000, 1_000)).toBe(600);
    expect(getRemainingExamSeconds(1_000, 40_000)).toBe(561);
    expect(getRemainingExamSeconds(1_000, 700_000)).toBe(0);
  });

  it("formats the timer", () => {
    expect(formatExamTime(561)).toBe("09:21");
  });
});
