export function getPaymentErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  const normalized = message.toLowerCase();

  if (normalized.includes("insufficient") || normalized.includes("0x1")) {
    return "Insufficient Devnet SOL for the 0.01 SOL fee and network cost.";
  }
  if (
    normalized.includes("reject")
    || normalized.includes("denied")
    || normalized.includes("cancel")
    || normalized.includes("declined")
  ) {
    return "The wallet rejected the payment transaction.";
  }
  if (normalized.includes("blockhash") || normalized.includes("expired")) {
    return "The transaction expired before confirmation. Try again.";
  }

  return message || "Payment failed.";
}
