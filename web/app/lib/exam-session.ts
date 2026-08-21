import type { IntegrityEvent, IntegrityEventType } from "./exam-config";

export type AssessmentResult = {
  integrityPassed: boolean;
  requiredScore: number;
  score: number;
  status: "PASSED" | "NOT_PASSED" | "INVALID";
};

export type StoredExamSession = {
  answers: Record<string, string>;
  currentQuestion: number;
  integrityEvents: IntegrityEvent[];
  paymentTransaction: string;
  result?: AssessmentResult;
  startedAt?: number;
  verifiedAt: number;
  walletAddress: string;
};

const EVENT_TYPES = new Set<IntegrityEventType>([
  "TAB_HIDDEN",
  "WINDOW_BLUR",
  "WINDOW_FOCUS",
  "FACE_MISSING",
  "HEAD_TURN",
]);

export function getExamSessionKey(walletAddress: string) {
  return `solanacert:exam:golang:${walletAddress}`;
}

export function parseExamSession(value: string | null): StoredExamSession | null {
  if (!value) return null;

  try {
    const parsed: unknown = JSON.parse(value);
    if (!parsed || typeof parsed !== "object") return null;
    const record = parsed as Record<string, unknown>;
    if (
      typeof record.walletAddress !== "string"
      || typeof record.paymentTransaction !== "string"
      || typeof record.verifiedAt !== "number"
    ) return null;

    const answers = record.answers && typeof record.answers === "object" && !Array.isArray(record.answers)
      ? Object.fromEntries(
        Object.entries(record.answers as Record<string, unknown>)
          .filter((entry): entry is [string, string] => typeof entry[1] === "string"),
      )
      : {};
    const integrityEvents = Array.isArray(record.integrityEvents)
      ? record.integrityEvents.filter((event): event is IntegrityEvent => {
        if (!event || typeof event !== "object") return false;
        const candidate = event as Record<string, unknown>;
        return typeof candidate.type === "string"
          && EVENT_TYPES.has(candidate.type as IntegrityEventType)
          && typeof candidate.timestamp === "number"
          && Number.isFinite(candidate.timestamp);
      })
      : [];

    return {
      answers,
      currentQuestion: typeof record.currentQuestion === "number"
        ? Math.max(0, Math.min(9, Math.floor(record.currentQuestion)))
        : 0,
      integrityEvents,
      paymentTransaction: record.paymentTransaction,
      result: isAssessmentResult(record.result) ? record.result : undefined,
      startedAt: typeof record.startedAt === "number" ? record.startedAt : undefined,
      verifiedAt: record.verifiedAt,
      walletAddress: record.walletAddress,
    };
  } catch {
    return null;
  }
}

function isAssessmentResult(value: unknown): value is AssessmentResult {
  if (!value || typeof value !== "object") return false;
  const result = value as Record<string, unknown>;
  return ["PASSED", "NOT_PASSED", "INVALID"].includes(String(result.status))
    && typeof result.score === "number"
    && typeof result.requiredScore === "number"
    && typeof result.integrityPassed === "boolean";
}

export function loadExamSession(walletAddress: string) {
  try {
    return parseExamSession(window.localStorage.getItem(getExamSessionKey(walletAddress)));
  } catch {
    return null;
  }
}

export function saveExamSession(session: StoredExamSession) {
  try {
    window.localStorage.setItem(getExamSessionKey(session.walletAddress), JSON.stringify(session));
    return true;
  } catch {
    return false;
  }
}
