export const GOLANG_EXAM_ID = "golang-backend-v1";
export const GOLANG_EXAM_DURATION_SECONDS = 10 * 60;
export const GOLANG_EXAM_QUESTION_COUNT = 10;
export const GOLANG_EXAM_PASSING_SCORE = 80;

export const EXAM_FEE_SOL = "0.01";
export const EXAM_FEE_LAMPORTS = 10_000_000;

export const INTEGRITY_SIGNAL_CONFIG = Object.freeze({
  browserEventDedupMs: 1_200,
  faceMissingSustainMs: 0,
  headTurnSustainMs: 0,
  headTurnRatioThreshold: 0.2,
  signalCooldownMs: 5_000,
});

export type IntegrityEventType =
  | "TAB_HIDDEN"
  | "WINDOW_BLUR"
  | "WINDOW_FOCUS"
  | "FACE_MISSING"
  | "HEAD_TURN";

export type IntegrityEvent = {
  type: IntegrityEventType;
  timestamp: number;
};

export type IntegritySummary = {
  tabSwitches: number;
  windowBlurEvents: number;
  faceMissingEvents: number;
  headTurnEvents: number;
};

export type PublicExamQuestion = {
  id: string;
  question: string;
  options: readonly { id: string; label: string }[];
};

export function summarizeIntegrity(events: readonly IntegrityEvent[]): IntegritySummary {
  return events.reduce<IntegritySummary>((summary, event) => {
    if (event.type === "TAB_HIDDEN") summary.tabSwitches += 1;
    if (event.type === "WINDOW_BLUR") summary.windowBlurEvents += 1;
    if (event.type === "FACE_MISSING") summary.faceMissingEvents += 1;
    if (event.type === "HEAD_TURN") summary.headTurnEvents += 1;
    return summary;
  }, {
    tabSwitches: 0,
    windowBlurEvents: 0,
    faceMissingEvents: 0,
    headTurnEvents: 0,
  });
}
