import { INTEGRITY_SIGNAL_CONFIG } from "./exam-config";

export type SustainedSignalState = {
  activeSince: number | null;
  emitted: boolean;
  lastEventAt: number | null;
};

export const EMPTY_SUSTAINED_SIGNAL_STATE: SustainedSignalState = {
  activeSince: null,
  emitted: false,
  lastEventAt: null,
};

export function shouldDeduplicateBrowserExit(lastExitAt: number | null, now: number) {
  return lastExitAt !== null && now - lastExitAt < INTEGRITY_SIGNAL_CONFIG.browserEventDedupMs;
}

export function updateSustainedSignal(
  state: SustainedSignalState,
  active: boolean,
  now: number,
  sustainMs: number,
  cooldownMs: number = INTEGRITY_SIGNAL_CONFIG.signalCooldownMs,
): { state: SustainedSignalState; emit: boolean } {
  if (!active) {
    return {
      emit: false,
      state: { ...state, activeSince: null, emitted: false },
    };
  }

  const activeSince = state.activeSince ?? now;
  const cooldownElapsed = state.lastEventAt === null
    || now - state.lastEventAt >= cooldownMs;
  const emit = !state.emitted && cooldownElapsed && now - activeSince >= sustainMs;

  return {
    emit,
    state: {
      activeSince,
      emitted: state.emitted || emit,
      lastEventAt: emit ? now : state.lastEventAt,
    },
  };
}

export function getHeadTurnRatio(landmarks: readonly { x: number }[]) {
  const nose = landmarks[1];
  const leftEyeOuter = landmarks[33];
  const rightEyeOuter = landmarks[263];

  if (!nose || !leftEyeOuter || !rightEyeOuter) return 0;

  const eyeDistance = Math.abs(rightEyeOuter.x - leftEyeOuter.x);
  if (eyeDistance < 0.01) return 0;

  const eyeMidpoint = (leftEyeOuter.x + rightEyeOuter.x) / 2;
  return Math.abs(nose.x - eyeMidpoint) / eyeDistance;
}
