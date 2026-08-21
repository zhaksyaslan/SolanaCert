export type ParsedAccountKey = {
  pubkey: string;
  signer: boolean;
};

export type ParsedInstruction = {
  program?: string;
  parsed?: {
    type?: string;
    info?: {
      destination?: string;
      lamports?: number | string;
      source?: string;
    };
  };
};

export type ParsedPaymentTransaction = {
  meta: {
    err: unknown;
    innerInstructions?: readonly { instructions: readonly ParsedInstruction[] }[] | null;
  } | null;
  transaction: {
    message: {
      accountKeys: readonly (ParsedAccountKey | string)[];
      instructions: readonly ParsedInstruction[];
    };
    signatures: readonly string[];
  };
};

export class PaymentValidationError extends Error {
  constructor(
    message: string,
    readonly code:
      | "NOT_FOUND"
      | "FAILED"
      | "WRONG_SENDER"
      | "WRONG_RECEIVER"
      | "INSUFFICIENT_AMOUNT",
  ) {
    super(message);
    this.name = "PaymentValidationError";
  }
}

function toLamports(value: number | string | undefined) {
  if (value === undefined) return 0;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : 0;
}

export function validateParsedPaymentTransaction(
  transaction: ParsedPaymentTransaction | null,
  input: {
    expectedLamports: number;
    receiver: string;
    signature: string;
    walletAddress: string;
  },
) {
  if (!transaction || !transaction.meta) {
    throw new PaymentValidationError("Payment transaction was not found on Devnet.", "NOT_FOUND");
  }

  if (transaction.meta.err !== null) {
    throw new PaymentValidationError("Payment transaction failed on Devnet.", "FAILED");
  }

  if (transaction.transaction.signatures[0] !== input.signature) {
    throw new PaymentValidationError("Transaction signature does not match.", "NOT_FOUND");
  }

  const senderSigned = transaction.transaction.message.accountKeys.some((account) => (
    typeof account !== "string"
      && account.pubkey === input.walletAddress
      && account.signer
  ));

  if (!senderSigned) {
    throw new PaymentValidationError("Connected wallet did not sign this transaction.", "WRONG_SENDER");
  }

  const instructions = [
    ...transaction.transaction.message.instructions,
    ...(transaction.meta.innerInstructions ?? []).flatMap((entry) => entry.instructions),
  ];

  const matchingTransfers = instructions.filter((instruction) => {
    const info = instruction.parsed?.info;
    return instruction.program === "system"
      && instruction.parsed?.type === "transfer"
      && info?.source === input.walletAddress
      && info.destination === input.receiver;
  });

  if (matchingTransfers.length === 0) {
    const sentToReceiver = instructions.some((instruction) => (
      instruction.program === "system"
      && instruction.parsed?.type === "transfer"
      && instruction.parsed.info?.destination === input.receiver
    ));

    throw new PaymentValidationError(
      sentToReceiver
        ? "Payment was not sent by the connected wallet."
        : "Payment receiver does not match.",
      sentToReceiver ? "WRONG_SENDER" : "WRONG_RECEIVER",
    );
  }

  const amountLamports = matchingTransfers.reduce(
    (total, instruction) => total + toLamports(instruction.parsed?.info?.lamports),
    0,
  );

  if (amountLamports < input.expectedLamports) {
    throw new PaymentValidationError("Payment amount is below 0.01 SOL.", "INSUFFICIENT_AMOUNT");
  }

  return {
    amountLamports,
    receiver: input.receiver,
    sender: input.walletAddress,
    signature: input.signature,
  };
}
