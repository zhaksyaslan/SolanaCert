import { NextRequest, NextResponse } from "next/server";

import { PaymentValidationError } from "../../../lib/payment-validation";
import { verifyExamPayment } from "../../../lib/server/payment-verification";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    const input = body && typeof body === "object" ? body as Record<string, unknown> : {};
    if (typeof input.signature !== "string" || typeof input.walletAddress !== "string") {
      return NextResponse.json({ error: "walletAddress and signature are required." }, { status: 400 });
    }

    const payment = await verifyExamPayment({
      signature: input.signature,
      walletAddress: input.walletAddress,
    });

    return NextResponse.json({
      amountLamports: payment.amountLamports,
      ok: true,
      signature: payment.signature,
    });
  } catch (error) {
    const status = error instanceof PaymentValidationError ? 400 : 500;
    const message = error instanceof Error ? error.message : "Payment verification failed.";
    return NextResponse.json({ error: message }, { status });
  }
}
