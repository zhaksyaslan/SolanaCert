import { NextRequest, NextResponse } from "next/server";

import {
  GOLANG_EXAM_ID,
  GOLANG_EXAM_PASSING_SCORE,
  type IntegrityEvent,
  type IntegrityEventType,
  summarizeIntegrity,
} from "../../../lib/exam-config";
import { PaymentValidationError } from "../../../lib/payment-validation";
import { gradeGolangExam } from "../../../lib/server/exam-data";
import { evaluateIntegrity } from "../../../lib/server/integrity-policy";
import {
  completePaymentAttempt,
  getStoredPayment,
  type StoredAssessmentResult,
} from "../../../lib/server/payment-store";
import { verifyExamPayment } from "../../../lib/server/payment-verification";

export const runtime = "nodejs";

const INTEGRITY_EVENT_TYPES = new Set<IntegrityEventType>([
  "TAB_HIDDEN",
  "WINDOW_BLUR",
  "WINDOW_FOCUS",
  "FACE_MISSING",
  "HEAD_TURN",
]);

class SubmissionValidationError extends Error {}

function parseAnswers(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new SubmissionValidationError("Answers must be an object.");
  }

  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .filter((entry): entry is [string, string] => typeof entry[1] === "string"),
  );
}

function parseIntegrityEvents(value: unknown): IntegrityEvent[] {
  if (!value || typeof value !== "object") throw new SubmissionValidationError("Integrity report is required.");
  const events = (value as Record<string, unknown>).events;
  if (!Array.isArray(events) || events.length > 200) {
    throw new SubmissionValidationError("Integrity events are invalid.");
  }

  return events.map((event) => {
    if (!event || typeof event !== "object") throw new SubmissionValidationError("Integrity event is invalid.");
    const record = event as Record<string, unknown>;
    if (
      typeof record.type !== "string"
      || !INTEGRITY_EVENT_TYPES.has(record.type as IntegrityEventType)
      || typeof record.timestamp !== "number"
      || !Number.isFinite(record.timestamp)
    ) {
      throw new SubmissionValidationError("Integrity event is invalid.");
    }

    return { type: record.type as IntegrityEventType, timestamp: record.timestamp };
  });
}

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    const input = body && typeof body === "object" ? body as Record<string, unknown> : {};

    if (
      input.examId !== GOLANG_EXAM_ID
      || typeof input.walletAddress !== "string"
      || typeof input.paymentTransaction !== "string"
    ) {
      return NextResponse.json({ error: "Assessment submission is invalid." }, { status: 400 });
    }

    const answers = parseAnswers(input.answers);
    const events = parseIntegrityEvents(input.integrityReport);

    await verifyExamPayment({
      signature: input.paymentTransaction,
      walletAddress: input.walletAddress,
    });

    const previous = await getStoredPayment(input.paymentTransaction);
    if (previous?.result) return NextResponse.json(previous.result);

    const grade = gradeGolangExam(input.examId, answers);
    const integritySummary = summarizeIntegrity(events);
    const integrityPassed = evaluateIntegrity(integritySummary);
    const status: StoredAssessmentResult["status"] = !integrityPassed
      ? "INVALID"
      : grade.score >= GOLANG_EXAM_PASSING_SCORE
        ? "PASSED"
        : "NOT_PASSED";
    const result: StoredAssessmentResult = {
      integrityPassed,
      requiredScore: GOLANG_EXAM_PASSING_SCORE,
      score: grade.score,
      status,
    };

    const storedResult = await completePaymentAttempt(input.paymentTransaction, input.examId, result);
    return NextResponse.json(storedResult);
  } catch (error) {
    const status = error instanceof PaymentValidationError || error instanceof SubmissionValidationError ? 400 : 500;
    const message = error instanceof Error ? error.message : "Assessment submission failed.";
    return NextResponse.json({ error: message }, { status });
  }
}
