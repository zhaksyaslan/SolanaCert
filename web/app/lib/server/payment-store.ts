import "server-only";

import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export type StoredAssessmentResult = {
  integrityPassed: boolean;
  requiredScore: number;
  score: number;
  status: "PASSED" | "NOT_PASSED" | "INVALID";
};

export type StoredCertificateIssuance = {
  certificateAddress: string;
  transactionSignature: string | null;
};

export type StoredPayment = {
  amountLamports: number;
  receiver: string;
  sender: string;
  signature: string;
  verifiedAt: string;
  examId?: string;
  certificate?: StoredCertificateIssuance;
  result?: StoredAssessmentResult;
  usedAt?: string;
};

type PaymentStore = Record<string, StoredPayment>;

const dataDirectory = path.join(process.cwd(), ".data");
const storePath = path.join(dataDirectory, "verified-payments.json");
const temporaryStorePath = path.join(dataDirectory, "verified-payments.tmp.json");
let writeQueue = Promise.resolve();

async function readStore(): Promise<PaymentStore> {
  try {
    const content = await readFile(storePath, "utf8");
    const parsed: unknown = JSON.parse(content);
    return parsed && typeof parsed === "object" ? parsed as PaymentStore : {};
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw error;
  }
}

async function updateStore(update: (store: PaymentStore) => void) {
  const nextWrite = writeQueue.catch(() => undefined).then(async () => {
    await mkdir(dataDirectory, { recursive: true });
    const store = await readStore();
    update(store);
    await writeFile(temporaryStorePath, JSON.stringify(store, null, 2), "utf8");
    await rename(temporaryStorePath, storePath);
  });

  writeQueue = nextWrite;
  await nextWrite;
}

export async function storeVerifiedPayment(payment: Omit<StoredPayment, "verifiedAt">) {
  await updateStore((store) => {
    const previous = store[payment.signature];
    store[payment.signature] = {
      ...payment,
      certificate: previous?.certificate,
      examId: previous?.examId,
      result: previous?.result,
      usedAt: previous?.usedAt,
      verifiedAt: previous?.verifiedAt ?? new Date().toISOString(),
    };
  });
}

export async function storeCertificateIssuance(
  signature: string,
  certificate: StoredCertificateIssuance,
) {
  await updateStore((store) => {
    const payment = store[signature];
    if (!payment) throw new Error("Verified payment is not stored.");
    store[signature] = { ...payment, certificate };
  });
}

export async function getStoredPayment(signature: string) {
  await writeQueue;
  return (await readStore())[signature] ?? null;
}

export async function completePaymentAttempt(
  signature: string,
  examId: string,
  result: StoredAssessmentResult,
) {
  await updateStore((store) => {
    const payment = store[signature];
    if (!payment) throw new Error("Verified payment is not stored.");
    if (payment.result) return;

    store[signature] = {
      ...payment,
      examId,
      result,
      usedAt: new Date().toISOString(),
    };
  });

  return (await getStoredPayment(signature))?.result ?? result;
}
