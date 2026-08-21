import "server-only";

import { createHash } from "node:crypto";
import path from "node:path";

import { address, createClient } from "@solana/kit";
import { solanaRpc } from "@solana/kit-plugin-rpc";
import { signerFromFile } from "@solana/kit-plugin-signer";

import { getIssueCertificateAttemptInstructionAsync } from "../../generated/solana_mvp";
import {
  assertCertificateEligibility,
  CertificateEligibilityError,
} from "../certificate-eligibility";
import {
  CERTIFICATE_ISSUER_ADDRESS,
  GOLANG_CERTIFICATION_ID_BYTES,
  SOLANACERT_PROGRAM_ADDRESS,
} from "../certificate-config";
import { assertDevnetRpc, getDevnetRpcUrl } from "./devnet-rpc";
import { findGolangCertificateAttempt } from "./certificate-reader";
import {
  getStoredPayment,
  storeCertificateIssuance,
  type StoredPayment,
} from "./payment-store";
import { verifyExamPayment } from "./payment-verification";

export class CertificateIssueError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "CertificateIssueError";
  }
}

export function calculateExamResultHash(
  payment: StoredPayment,
  eligible: { examId: string; score: number; usedAt: string },
) {
  const canonicalResult = [
    "solanacert-exam-result-v1",
    payment.sender,
    eligible.examId,
    payment.signature,
    String(eligible.score),
    "integrity-passed",
    eligible.usedAt,
  ].join("|");
  return Uint8Array.from(createHash("sha256").update(canonicalResult).digest());
}

async function getIssuerClient() {
  const issuerPath = process.env.ISSUER_KEYPAIR_PATH;
  if (!issuerPath || !path.isAbsolute(issuerPath)) {
    throw new CertificateIssueError("ISSUER_KEYPAIR_PATH must be an absolute server-side path.", 503);
  }

  const rpcUrl = getDevnetRpcUrl();
  await assertDevnetRpc(rpcUrl);
  const client = await createClient()
    .use(signerFromFile(issuerPath))
    .use(solanaRpc({ rpcUrl, skipPreflight: false }));

  if (client.identity.address !== CERTIFICATE_ISSUER_ADDRESS) {
    throw new CertificateIssueError("Configured issuer does not match the on-chain authority.", 503);
  }
  return client;
}

export async function issueCertificateForExam(input: {
  candidateWallet: string;
  examResultId: string;
}) {
  try {
    address(input.candidateWallet);
  } catch {
    throw new CertificateIssueError("Candidate wallet is invalid.", 400);
  }

  await verifyExamPayment({
    signature: input.examResultId,
    walletAddress: input.candidateWallet,
  });
  const payment = await getStoredPayment(input.examResultId);

  let eligible;
  try {
    eligible = assertCertificateEligibility(payment, input);
  } catch (error) {
    if (error instanceof CertificateEligibilityError) {
      throw new CertificateIssueError(error.message, 403);
    }
    throw error;
  }

  const examResultHash = calculateExamResultHash(payment!, eligible);
  const existing = await findGolangCertificateAttempt(input.candidateWallet, examResultHash);
  if (existing) {
    await storeCertificateIssuance(input.examResultId, {
      certificateAddress: existing.certificateAddress,
      transactionSignature: existing.transactionSignature,
    });
    return {
      certificateAddress: existing.certificateAddress,
      transactionSignature: existing.transactionSignature,
    };
  }

  const client = await getIssuerClient();
  const instruction = await getIssueCertificateAttemptInstructionAsync({
    candidateWallet: address(input.candidateWallet),
    certificationId: GOLANG_CERTIFICATION_ID_BYTES,
    examResultHash,
    issuer: client.identity,
    score: eligible.score,
  }, { programAddress: SOLANACERT_PROGRAM_ADDRESS });

  try {
    const sent = await client.sendTransaction([instruction]);
    const issued = await findGolangCertificateAttempt(input.candidateWallet, examResultHash);
    if (!issued) throw new Error("Certificate transaction confirmed but the PDA was not found.");

    const transactionSignature = String(sent.context.signature);
    await storeCertificateIssuance(input.examResultId, {
      certificateAddress: issued.certificateAddress,
      transactionSignature,
    });
    return { certificateAddress: issued.certificateAddress, transactionSignature };
  } catch (error) {
    const racedCertificate = await findGolangCertificateAttempt(input.candidateWallet, examResultHash);
    if (racedCertificate) {
      await storeCertificateIssuance(input.examResultId, {
        certificateAddress: racedCertificate.certificateAddress,
        transactionSignature: racedCertificate.transactionSignature,
      });
      return {
        certificateAddress: racedCertificate.certificateAddress,
        transactionSignature: racedCertificate.transactionSignature,
      };
    }
    throw error;
  }
}
