import { describe, expect, it } from "vitest";

import {
  type ParsedPaymentTransaction,
  PaymentValidationError,
  validateParsedPaymentTransaction,
} from "./payment-validation";

const signature = "5".repeat(88);
const sender = "7".repeat(44);
const receiver = "8".repeat(44);

function paymentTransaction(overrides?: {
  amount?: number;
  destination?: string;
  error?: unknown;
  signer?: boolean;
  source?: string;
}): ParsedPaymentTransaction {
  return {
    meta: { err: overrides?.error ?? null, innerInstructions: [] },
    transaction: {
      message: {
        accountKeys: [{ pubkey: sender, signer: overrides?.signer ?? true }],
        instructions: [{
          program: "system",
          parsed: {
            type: "transfer",
            info: {
              destination: overrides?.destination ?? receiver,
              lamports: overrides?.amount ?? 10_000_000,
              source: overrides?.source ?? sender,
            },
          },
        }],
      },
      signatures: [signature],
    },
  };
}

function validate(transaction: ParsedPaymentTransaction | null) {
  return validateParsedPaymentTransaction(transaction, {
    expectedLamports: 10_000_000,
    receiver,
    signature,
    walletAddress: sender,
  });
}

describe("payment validation", () => {
  it("accepts a successful 0.01 SOL transfer", () => {
    expect(validate(paymentTransaction()).amountLamports).toBe(10_000_000);
  });

  it("rejects an insufficient transfer", () => {
    expect(() => validate(paymentTransaction({ amount: 9_999_999 })))
      .toThrowError(expect.objectContaining<Partial<PaymentValidationError>>({ code: "INSUFFICIENT_AMOUNT" }));
  });

  it("rejects a failed transaction", () => {
    expect(() => validate(paymentTransaction({ error: { InstructionError: [0, "Custom"] } })))
      .toThrowError(expect.objectContaining<Partial<PaymentValidationError>>({ code: "FAILED" }));
  });

  it("rejects a wrong receiver", () => {
    expect(() => validate(paymentTransaction({ destination: "9".repeat(44) })))
      .toThrowError(expect.objectContaining<Partial<PaymentValidationError>>({ code: "WRONG_RECEIVER" }));
  });

  it("rejects a transfer not signed by the connected wallet", () => {
    expect(() => validate(paymentTransaction({ signer: false })))
      .toThrowError(expect.objectContaining<Partial<PaymentValidationError>>({ code: "WRONG_SENDER" }));
  });
});
