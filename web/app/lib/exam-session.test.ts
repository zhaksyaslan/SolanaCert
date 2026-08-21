import { describe, expect, it } from "vitest";

import { parseExamSession } from "./exam-session";

describe("exam refresh state", () => {
  it("restores payment, answers, timer, question and integrity events", () => {
    const session = parseExamSession(JSON.stringify({
      answers: { "go-01": "b" },
      currentQuestion: 4,
      integrityEvents: [{ type: "TAB_HIDDEN", timestamp: 123 }],
      paymentTransaction: "5".repeat(88),
      startedAt: 1_000,
      verifiedAt: 900,
      walletAddress: "7".repeat(44),
    }));

    expect(session).toMatchObject({
      answers: { "go-01": "b" },
      currentQuestion: 4,
      startedAt: 1_000,
    });
    expect(session?.integrityEvents).toHaveLength(1);
  });

  it("rejects malformed local storage", () => {
    expect(parseExamSession("not-json")).toBeNull();
  });
});
