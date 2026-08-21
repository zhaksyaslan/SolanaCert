import "server-only";

import type { IntegritySummary } from "../exam-config";

export const INTEGRITY_ELIGIBILITY = Object.freeze({
  maxTabSwitches: 1,
  maxWindowBlurEvents: 1,
  maxSevereSignals: 2,
});

export function evaluateIntegrity(summary: IntegritySummary) {
  const severeSignals = summary.faceMissingEvents + summary.headTurnEvents;

  return summary.tabSwitches <= INTEGRITY_ELIGIBILITY.maxTabSwitches
    && summary.windowBlurEvents <= INTEGRITY_ELIGIBILITY.maxWindowBlurEvents
    && severeSignals <= INTEGRITY_ELIGIBILITY.maxSevereSignals;
}
