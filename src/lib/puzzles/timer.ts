export const HEARTBEAT_INTERVAL_MS = 5_000;
export const MAX_HEARTBEAT_DELTA_MS = 7_000;

export type TimerEvent = "claim" | "heartbeat" | "pause";

export interface ActiveTimerState {
  status: "not_started" | "in_progress" | "submitted";
  accumulatedMs: number;
  lastHeartbeatMs: number | null;
  firstStartedMs: number | null;
  activeSessionId: string | null;
  heartbeatCount?: number;
  ignoredGapMs?: number;
}

export interface ActiveTimerResult {
  accepted: boolean;
  isFrozen: boolean;
  accumulatedMs: number;
  solvingTimeMs: number;
  solvingTimeSeconds: number;
  lastHeartbeatMs: number | null;
  firstStartedMs: number;
  activeSessionId: string | null;
  deltaAddedMs: number;
  heartbeatCount: number;
  ignoredGapMs: number;
}

/**
 * Pure server-side active solving timer transition function.
 * - Counts ONLY while a puzzle page is open and visible (driven by server heartbeats).
 * - Each heartbeat adds min(max(serverNowMs - lastHeartbeatMs, 0), 7000 ms).
 * - Tracks heartbeatCount and ignoredGapMs (flag-only integrity metrics, never blocking).
 * - Only the newest visible tab (activeSessionId) counts; older tabs are ignored so two tabs never double count.
 * - Submitted puzzles are permanently frozen.
 * - Never reads or trusts any client-supplied time value.
 */
export function computeActiveTimerStep(params: {
  state: ActiveTimerState;
  event: TimerEvent;
  sessionId: string | null;
  serverNowMs: number;
  freeze?: boolean;
}): ActiveTimerResult {
  const { state, event, sessionId, serverNowMs, freeze = false } = params;
  const baseAccumulated = Math.max(0, Math.floor(state.accumulatedMs || 0));
  const firstStartedMs = state.firstStartedMs ?? serverNowMs;
  const baseHeartbeats = Math.max(0, Math.floor(state.heartbeatCount || 0));
  const baseIgnoredGapMs = Math.max(0, Math.floor(state.ignoredGapMs || 0));

  if (state.status === "submitted") {
    return {
      accepted: false,
      isFrozen: true,
      accumulatedMs: baseAccumulated,
      solvingTimeMs: baseAccumulated,
      solvingTimeSeconds: Math.floor(baseAccumulated / 1000),
      lastHeartbeatMs: null,
      firstStartedMs,
      activeSessionId: null,
      deltaAddedMs: 0,
      heartbeatCount: baseHeartbeats,
      ignoredGapMs: baseIgnoredGapMs,
    };
  }

  // Claiming focus (page load or tab becoming visible again):
  // Take over as the single active session WITHOUT adding the hidden/away gap,
  // and record any large gap since the previous heartbeat in ignoredGapMs.
  if (event === "claim") {
    const rawGapSinceLast =
      state.lastHeartbeatMs !== null
        ? Math.max(0, Math.floor(serverNowMs - state.lastHeartbeatMs))
        : 0;
    return {
      accepted: true,
      isFrozen: false,
      accumulatedMs: baseAccumulated,
      solvingTimeMs: baseAccumulated,
      solvingTimeSeconds: Math.floor(baseAccumulated / 1000),
      lastHeartbeatMs: serverNowMs,
      firstStartedMs,
      activeSessionId: sessionId || state.activeSessionId,
      deltaAddedMs: 0,
      heartbeatCount: baseHeartbeats,
      ignoredGapMs: baseIgnoredGapMs + rawGapSinceLast,
    };
  }

  // Two-tab protection: if another tab owns the active session, do NOT double count.
  if (
    state.activeSessionId &&
    sessionId &&
    state.activeSessionId !== sessionId
  ) {
    if (freeze) {
      return {
        accepted: true,
        isFrozen: true,
        accumulatedMs: baseAccumulated,
        solvingTimeMs: baseAccumulated,
        solvingTimeSeconds: Math.floor(baseAccumulated / 1000),
        lastHeartbeatMs: null,
        firstStartedMs,
        activeSessionId: null,
        deltaAddedMs: 0,
        heartbeatCount: baseHeartbeats,
        ignoredGapMs: baseIgnoredGapMs,
      };
    }
    return {
      accepted: false,
      isFrozen: false,
      accumulatedMs: baseAccumulated,
      solvingTimeMs: baseAccumulated,
      solvingTimeSeconds: Math.floor(baseAccumulated / 1000),
      lastHeartbeatMs: state.lastHeartbeatMs,
      firstStartedMs,
      activeSessionId: state.activeSessionId,
      deltaAddedMs: 0,
      heartbeatCount: baseHeartbeats,
      ignoredGapMs: baseIgnoredGapMs,
    };
  }

  // Compute bounded interval since last server heartbeat
  const rawDelta =
    state.lastHeartbeatMs !== null
      ? Math.max(0, Math.floor(serverNowMs - state.lastHeartbeatMs))
      : 0;
  const deltaAddedMs = Math.min(MAX_HEARTBEAT_DELTA_MS, rawDelta);
  const cappedOverflowMs = Math.max(0, rawDelta - MAX_HEARTBEAT_DELTA_MS);
  const nextAccumulated = baseAccumulated + deltaAddedMs;
  const nextHeartbeats = baseHeartbeats + 1;
  const nextIgnoredGapMs = baseIgnoredGapMs + cappedOverflowMs;

  if (freeze) {
    return {
      accepted: true,
      isFrozen: true,
      accumulatedMs: nextAccumulated,
      solvingTimeMs: nextAccumulated,
      solvingTimeSeconds: Math.floor(nextAccumulated / 1000),
      lastHeartbeatMs: null,
      firstStartedMs,
      activeSessionId: null,
      deltaAddedMs,
      heartbeatCount: nextHeartbeats,
      ignoredGapMs: nextIgnoredGapMs,
    };
  }

  if (event === "pause") {
    return {
      accepted: true,
      isFrozen: false,
      accumulatedMs: nextAccumulated,
      solvingTimeMs: nextAccumulated,
      solvingTimeSeconds: Math.floor(nextAccumulated / 1000),
      lastHeartbeatMs: null,
      firstStartedMs,
      activeSessionId: state.activeSessionId,
      deltaAddedMs,
      heartbeatCount: nextHeartbeats,
      ignoredGapMs: nextIgnoredGapMs,
    };
  }

  return {
    accepted: true,
    isFrozen: false,
    accumulatedMs: nextAccumulated,
    solvingTimeMs: nextAccumulated,
    solvingTimeSeconds: Math.floor(nextAccumulated / 1000),
    lastHeartbeatMs: serverNowMs,
    firstStartedMs,
    activeSessionId: sessionId || state.activeSessionId,
    deltaAddedMs,
    heartbeatCount: nextHeartbeats,
    ignoredGapMs: nextIgnoredGapMs,
  };
}

export interface TimingIntegrityEvaluation {
  flagged: boolean;
  reasons: string[];
}

/**
 * Evaluates flag-only timing integrity signals for admin review.
 * Never blocks or disqualifies a player automatically.
 */
export function evaluateTimingIntegrity(params: {
  status: string;
  solvingTimeMs: number;
  wallClockMs: number | null;
  heartbeatCount: number;
  ignoredGapMs: number;
  minReasonableSolveMs: number;
  timingGapMinIgnoredMs: number;
  timingGapRatioThreshold: number;
}): TimingIntegrityEvaluation {
  const reasons: string[] = [];
  const activeMs = Math.max(0, params.solvingTimeMs || 0);
  const wallMs = params.wallClockMs !== null ? Math.max(0, params.wallClockMs) : null;
  const ignoredMs = Math.max(0, params.ignoredGapMs || 0);

  if (params.status === "submitted" && activeMs < params.minReasonableSolveMs) {
    reasons.push(
      `Solve time (${formatDurationMs(activeMs)}) is below minimum threshold (${formatDurationMs(params.minReasonableSolveMs)})`
    );
  }

  if (
    wallMs !== null &&
    ignoredMs >= params.timingGapMinIgnoredMs &&
    wallMs >= Math.max(1, activeMs) * params.timingGapRatioThreshold
  ) {
    reasons.push(
      `Wall-clock (${formatDurationMs(wallMs)}) is much higher than active time (${formatDurationMs(activeMs)}) with ${formatDurationMs(ignoredMs)} in ignored/missing gaps (${params.heartbeatCount} heartbeats)`
    );
  }

  return {
    flagged: reasons.length > 0,
    reasons,
  };
}

/**
 * Formats millisecond duration as mm:ss (or h:mm:ss when >= 1 hour).
 */
export function formatDurationMs(totalMs: number): string {
  const safeSeconds = Math.max(0, Math.floor((totalMs || 0) / 1000));
  const hrs = Math.floor(safeSeconds / 3600);
  const mins = Math.floor((safeSeconds % 3600) / 60);
  const secs = safeSeconds % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
