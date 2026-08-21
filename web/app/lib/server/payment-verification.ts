import "server-only";

import { EXAM_FEE_LAMPORTS } from "../exam-config";
import {
  type ParsedPaymentTransaction,
  PaymentValidationError,
  validateParsedPaymentTransaction,
} from "../payment-validation";
import { assertDevnetRpc, getDevnetRpcUrl, rpcRequest } from "./devnet-rpc";
import { storeVerifiedPayment } from "./payment-store";

const BASE58_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const BASE58_SIGNATURE = /^[1-9A-HJ-NP-Za-km-z]{64,88}$/;

export function getExamFeeReceiver() {
  const receiver = process.env.NEXT_PUBLIC_EXAM_FEE_RECEIVER;
  if (!receiver || !BASE58_ADDRESS.test(receiver)) {
    throw new Error("NEXT_PUBLIC_EXAM_FEE_RECEIVER is not configured with a valid Solana address.");
  }
  return receiver;
}

export async function verifyExamPayment(input: { signature: string; walletAddress: string }) {
  if (!BASE58_ADDRESS.test(input.walletAddress)) {
    throw new PaymentValidationError("Invalid sender wallet address.", "WRONG_SENDER");
  }
  if (!BASE58_SIGNATURE.test(input.signature)) {
    throw new PaymentValidationError("Invalid transaction signature.", "NOT_FOUND");
  }

  const receiver = getExamFeeReceiver();
  const rpcUrl = getDevnetRpcUrl();
  await assertDevnetRpc(rpcUrl);

  const transaction = await rpcRequest<ParsedPaymentTransaction | null>(rpcUrl, "getTransaction", [
    input.signature,
    {
      commitment: "confirmed",
      encoding: "jsonParsed",
      maxSupportedTransactionVersion: 0,
    },
  ]);

  const verified = validateParsedPaymentTransaction(transaction, {
    expectedLamports: EXAM_FEE_LAMPORTS,
    receiver,
    signature: input.signature,
    walletAddress: input.walletAddress,
  });

  await storeVerifiedPayment(verified);
  return verified;
}
