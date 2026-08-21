import { GOLANG_EXAM_ID, GOLANG_EXAM_PASSING_SCORE } from "./exam-config";

export type CertificateEligiblePayment = {
  examId?: string;
  sender: string;
  signature: string;
  usedAt?: string;
  result?: {
    integrityPassed: boolean;
    score: number;
    status: "PASSED" | "NOT_PASSED" | "INVALID";
  };
};

export class CertificateEligibilityError extends Error {}

export function assertCertificateEligibility(
  payment: CertificateEligiblePayment | null,
  input: { candidateWallet: string; examResultId: string },
) {
  if (!payment || payment.signature !== input.examResultId) {
    throw new CertificateEligibilityError("Exam result was not found.");
  }
  if (payment.sender !== input.candidateWallet) {
    throw new CertificateEligibilityError("Exam result belongs to another wallet.");
  }
  if (
    payment.examId !== GOLANG_EXAM_ID
    || !payment.usedAt
    || !payment.result
    || payment.result.status !== "PASSED"
    || !payment.result.integrityPassed
    || payment.result.score < GOLANG_EXAM_PASSING_SCORE
    || payment.result.score > 100
  ) {
    throw new CertificateEligibilityError("Exam result is not eligible for certification.");
  }

  return {
    examId: payment.examId,
    score: payment.result.score,
    usedAt: payment.usedAt,
  };
}
