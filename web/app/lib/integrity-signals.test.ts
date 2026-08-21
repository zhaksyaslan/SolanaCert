import { describe, expect, it } from "vitest";

import { INTEGRITY_SIGNAL_CONFIG } from "./exam-config";
import {
  EMPTY_SUSTAINED_SIGNAL_STATE,
  getHeadTurnRatio,
  shouldDeduplicateBrowserExit,
  updateSustainedSignal,
} from "./integrity-signals";

describe("browser integrity deduplication", () => {
  it("deduplicates blur immediately following a hidden-tab event", () => {
    expect(shouldDeduplicateBrowserExit(1_000, 1_500)).toBe(true);
    expect(shouldDeduplicateBrowserExit(1_000, 2_500)).toBe(false);
  });
});

describe("sustained integrity signals", () => {
  it("emits one face-missing event after two seconds and not repeatedly", () => {
    const first = updateSustainedSignal(EMPTY_SUSTAINED_SIGNAL_STATE, true, 1_000, 2_000);
    const early = updateSustainedSignal(first.state, true, 2_999, 2_000);
    const emitted = updateSustainedSignal(early.state, true, 3_000, 2_000);
    const continuous = updateSustainedSignal(emitted.state, true, 10_000, 2_000);

    expect(first.emit).toBe(false);
    expect(early.emit).toBe(false);
    expect(emitted.emit).toBe(true);
    expect(continuous.emit).toBe(false);
  });

  it("emits again only after the signal clears and cooldown passes", () => {
    const started = updateSustainedSignal(EMPTY_SUSTAINED_SIGNAL_STATE, true, 0, 2_000);
    const emitted = updateSustainedSignal(started.state, true, 2_000, 2_000);
    const cleared = updateSustainedSignal(emitted.state, false, 2_100, 2_000);
    const restarted = updateSustainedSignal(cleared.state, true, 7_100, 2_000);
    const emittedAgain = updateSustainedSignal(restarted.state, true, 9_100, 2_000);

    expect(emittedAgain.emit).toBe(true);
  });

  it("detects a meaningful horizontal head turn", () => {
    const centered = Array.from({ length: 264 }, () => ({ x: 0.5 }));
    centered[33] = { x: 0.3 };
    centered[263] = { x: 0.7 };
    centered[1] = { x: 0.5 };

    const turned = centered.map((point) => ({ ...point }));
    turned[1] = { x: 0.62 };

    expect(getHeadTurnRatio(centered)).toBe(0);
    expect(getHeadTurnRatio(turned)).toBeGreaterThan(INTEGRITY_SIGNAL_CONFIG.headTurnRatioThreshold);
  });

  it("emits a head-turn event on the first detected frame", () => {
    const detected = updateSustainedSignal(
      EMPTY_SUSTAINED_SIGNAL_STATE,
      true,
      1_000,
      INTEGRITY_SIGNAL_CONFIG.headTurnSustainMs,
    );

    expect(detected.emit).toBe(true);
  });

  it("emits every separate head turn without a cooldown", () => {
    const firstTurn = updateSustainedSignal(
      EMPTY_SUSTAINED_SIGNAL_STATE,
      true,
      1_000,
      0,
      0,
    );
    const centered = updateSustainedSignal(firstTurn.state, false, 1_010, 0, 0);
    const secondTurn = updateSustainedSignal(centered.state, true, 1_020, 0, 0);

    expect(firstTurn.emit).toBe(true);
    expect(secondTurn.emit).toBe(true);
  });

  it("emits face missing on the first frame and rearms when the face returns", () => {
    const missing = updateSustainedSignal(
      EMPTY_SUSTAINED_SIGNAL_STATE,
      true,
      1_000,
      INTEGRITY_SIGNAL_CONFIG.faceMissingSustainMs,
      0,
    );
    const visible = updateSustainedSignal(missing.state, false, 1_010, 0, 0);
    const missingAgain = updateSustainedSignal(visible.state, true, 1_020, 0, 0);

    expect(missing.emit).toBe(true);
    expect(missingAgain.emit).toBe(true);
  });
});
