import { describe, expect, it } from "vitest";

import {
  assertCertificateEligibility,
  CertificateEligibilityError,
  type CertificateEligiblePayment,
} from "./certificate-eligibility";
import { GOLANG_EXAM_ID } from "./exam-config";

const candidateWallet = "738Q2sRD2Tf7cVFfhFRueoPCsLF7wTGcbivdgpVEYVmK";
const examResultId = "4".repeat(64);

function payment(overrides: Partial<CertificateEligiblePayment> = {}): CertificateEligiblePayment {
  return {
    examId: GOLANG_EXAM_ID,
    sender: candidateWallet,
    signature: examResultId,
    usedAt: "2026-08-21T00:00:00.000Z",
    result: {
      integrityPassed: true,
      score: 90,
      status: "PASSED",
    },
    ...overrides,
  };
}

describe("certificate eligibility", () => {
  it("accepts a server-stored passing result", () => {
    expect(assertCertificateEligibility(payment(), { candidateWallet, examResultId })).toEqual({
      examId: GOLANG_EXAM_ID,
      score: 90,
      usedAt: "2026-08-21T00:00:00.000Z",
    });
  });

  it("rejects a failed assessment", () => {
    expect(() => assertCertificateEligibility(payment({
      result: { integrityPassed: true, score: 70, status: "NOT_PASSED" },
    }), { candidateWallet, examResultId })).toThrow(CertificateEligibilityError);
  });

  it("rejects failed integrity", () => {
    expect(() => assertCertificateEligibility(payment({
      result: { integrityPassed: false, score: 100, status: "INVALID" },
    }), { candidateWallet, examResultId })).toThrow(CertificateEligibilityError);
  });

  it("rejects another candidate wallet", () => {
    expect(() => assertCertificateEligibility(payment(), {
      candidateWallet: "11111111111111111111111111111111",
      examResultId,
    })).toThrow(CertificateEligibilityError);
  });
});
