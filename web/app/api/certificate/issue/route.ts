import { NextRequest, NextResponse } from "next/server";

import { GOLANG_CERTIFICATION_ID } from "../../../lib/certificate-config";
import { PaymentValidationError } from "../../../lib/payment-validation";
import {
  CertificateIssueError,
  issueCertificateForExam,
} from "../../../lib/server/certificate-issuer";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    const input = body && typeof body === "object" ? body as Record<string, unknown> : {};
    if (
      typeof input.candidateWallet !== "string"
      || typeof input.examResultId !== "string"
      || input.certificationId !== GOLANG_CERTIFICATION_ID
    ) {
      return NextResponse.json({ error: "Certificate request is invalid." }, { status: 400 });
    }

    return NextResponse.json(await issueCertificateForExam({
      candidateWallet: input.candidateWallet,
      examResultId: input.examResultId,
    }));
  } catch (error) {
    const status = error instanceof CertificateIssueError
      ? error.status
      : error instanceof PaymentValidationError
        ? 400
        : 500;
    const message = error instanceof Error ? error.message : "Certificate issuance failed.";
    return NextResponse.json({ error: message }, { status });
  }
}
