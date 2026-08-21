import { NextResponse } from "next/server";

import { GOLANG_EXAM_ID } from "../../../lib/exam-config";
import { PUBLIC_GOLANG_EXAM_QUESTIONS } from "../../../lib/server/exam-data";

export function GET() {
  return NextResponse.json({
    examId: GOLANG_EXAM_ID,
    questions: PUBLIC_GOLANG_EXAM_QUESTIONS,
  });
}
