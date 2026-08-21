import { describe, expect, it } from "vitest";

import { getPaymentErrorMessage } from "./payment-errors";

describe("payment errors", () => {
  it("recognizes insufficient SOL", () => {
    expect(getPaymentErrorMessage(new Error("insufficient funds for fee"))).toContain("Insufficient Devnet SOL");
  });

  it("recognizes a rejected wallet request", () => {
    expect(getPaymentErrorMessage(new Error("User rejected the request"))).toContain("rejected");
  });
});
