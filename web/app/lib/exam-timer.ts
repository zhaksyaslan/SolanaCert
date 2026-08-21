import { GOLANG_EXAM_DURATION_SECONDS } from "./exam-config";

export function getRemainingExamSeconds(startedAt: number, now = Date.now()) {
  const elapsedSeconds = Math.floor(Math.max(0, now - startedAt) / 1_000);
  return Math.max(0, GOLANG_EXAM_DURATION_SECONDS - elapsedSeconds);
}

export function formatExamTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}
