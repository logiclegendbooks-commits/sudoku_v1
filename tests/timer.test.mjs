import test from "node:test";
import assert from "node:assert/strict";
import {
  computeActiveTimerStep,
  evaluateTimingIntegrity,
  formatDurationMs,
  MAX_HEARTBEAT_DELTA_MS,
} from "../src/lib/puzzles/timer.ts";

test("leave and return keeps accumulated time without adding hidden gap", () => {
  const t0 = 1_700_000_000_000;

  // Tab A claims focus
  const s1 = computeActiveTimerStep({
    state: {
      status: "in_progress",
      accumulatedMs: 12_000,
      lastHeartbeatMs: null,
      firstStartedMs: t0 - 60_000,
      activeSessionId: null,
    },
    event: "claim",
    sessionId: "tab-A-1234",
    serverNowMs: t0,
  });
  assert.equal(s1.accumulatedMs, 12_000);
  assert.equal(s1.activeSessionId, "tab-A-1234");

  // 5 seconds later, heartbeat adds 5000ms
  const s2 = computeActiveTimerStep({
    state: {
      status: "in_progress",
      accumulatedMs: s1.accumulatedMs,
      lastHeartbeatMs: s1.lastHeartbeatMs,
      firstStartedMs: s1.firstStartedMs,
      activeSessionId: s1.activeSessionId,
    },
    event: "heartbeat",
    sessionId: "tab-A-1234",
    serverNowMs: t0 + 5_000,
  });
  assert.equal(s2.accumulatedMs, 17_000);

  // Player leaves 2s later (pause beacon)
  const s3 = computeActiveTimerStep({
    state: {
      status: "in_progress",
      accumulatedMs: s2.accumulatedMs,
      lastHeartbeatMs: s2.lastHeartbeatMs,
      firstStartedMs: s2.firstStartedMs,
      activeSessionId: s2.activeSessionId,
    },
    event: "pause",
    sessionId: "tab-A-1234",
    serverNowMs: t0 + 7_000,
  });
  assert.equal(s3.accumulatedMs, 19_000);
  assert.equal(s3.lastHeartbeatMs, null);

  // Player returns 30 minutes later: time stays at 19_000 ms
  const s4 = computeActiveTimerStep({
    state: {
      status: "in_progress",
      accumulatedMs: s3.accumulatedMs,
      lastHeartbeatMs: s3.lastHeartbeatMs,
      firstStartedMs: s3.firstStartedMs,
      activeSessionId: s3.activeSessionId,
    },
    event: "claim",
    sessionId: "tab-A-1234",
    serverNowMs: t0 + 7_000 + 30 * 60 * 1000,
  });
  assert.equal(s4.accumulatedMs, 19_000);
  assert.equal(s4.deltaAddedMs, 0);
});

test("a 10 minute gap between heartbeats is capped at 7000 ms", () => {
  const t0 = 1_700_000_000_000;
  const res = computeActiveTimerStep({
    state: {
      status: "in_progress",
      accumulatedMs: 25_000,
      lastHeartbeatMs: t0,
      firstStartedMs: t0 - 25_000,
      activeSessionId: "tab-A-1234",
    },
    event: "heartbeat",
    sessionId: "tab-A-1234",
    serverNowMs: t0 + 10 * 60 * 1000,
  });
  assert.equal(res.deltaAddedMs, MAX_HEARTBEAT_DELTA_MS);
  assert.equal(res.accumulatedMs, 25_000 + MAX_HEARTBEAT_DELTA_MS);
});

test("two tabs on the same puzzle do not double count", () => {
  const t0 = 1_700_000_000_000;

  // Tab B becomes the newest visible tab
  const claimedB = computeActiveTimerStep({
    state: {
      status: "in_progress",
      accumulatedMs: 10_000,
      lastHeartbeatMs: t0,
      firstStartedMs: t0 - 10_000,
      activeSessionId: "tab-A-1234",
    },
    event: "claim",
    sessionId: "tab-B-5678",
    serverNowMs: t0 + 2_000,
  });
  assert.equal(claimedB.activeSessionId, "tab-B-5678");
  assert.equal(claimedB.accumulatedMs, 10_000);

  // Stale Tab A sends a heartbeat: must be rejected and NOT add time
  const staleA = computeActiveTimerStep({
    state: {
      status: "in_progress",
      accumulatedMs: claimedB.accumulatedMs,
      lastHeartbeatMs: claimedB.lastHeartbeatMs,
      firstStartedMs: claimedB.firstStartedMs,
      activeSessionId: claimedB.activeSessionId,
    },
    event: "heartbeat",
    sessionId: "tab-A-1234",
    serverNowMs: t0 + 7_000,
  });
  assert.equal(staleA.accepted, false);
  assert.equal(staleA.deltaAddedMs, 0);
  assert.equal(staleA.accumulatedMs, 10_000);
  assert.equal(staleA.activeSessionId, "tab-B-5678");

  // Active Tab B sends a heartbeat: adds 5000 ms once
  const activeB = computeActiveTimerStep({
    state: {
      status: "in_progress",
      accumulatedMs: staleA.accumulatedMs,
      lastHeartbeatMs: staleA.lastHeartbeatMs,
      firstStartedMs: staleA.firstStartedMs,
      activeSessionId: staleA.activeSessionId,
    },
    event: "heartbeat",
    sessionId: "tab-B-5678",
    serverNowMs: t0 + 7_000,
  });
  assert.equal(activeB.accepted, true);
  assert.equal(activeB.deltaAddedMs, 5_000);
  assert.equal(activeB.accumulatedMs, 15_000);
});

test("submitted puzzle time is frozen and cannot change", () => {
  const t0 = 1_700_000_000_000;
  const res = computeActiveTimerStep({
    state: {
      status: "submitted",
      accumulatedMs: 95_420,
      lastHeartbeatMs: null,
      firstStartedMs: t0 - 120_000,
      activeSessionId: null,
    },
    event: "heartbeat",
    sessionId: "tab-A-1234",
    serverNowMs: t0 + 60_000,
  });
  assert.equal(res.isFrozen, true);
  assert.equal(res.accepted, false);
  assert.equal(res.solvingTimeMs, 95_420);
  assert.equal(res.deltaAddedMs, 0);
});

test("formatDurationMs formats mm:ss and h:mm:ss properly", () => {
  assert.equal(formatDurationMs(0), "00:00");
  assert.equal(formatDurationMs(65_900), "01:05");
  assert.equal(formatDurationMs(3_661_000), "1:01:01");
});

test("heartbeatCount and ignoredGapMs track capped gaps accurately", () => {
  const t0 = 1_700_000_000_000;
  const res = computeActiveTimerStep({
    state: {
      status: "in_progress",
      accumulatedMs: 20_000,
      lastHeartbeatMs: t0,
      firstStartedMs: t0 - 20_000,
      activeSessionId: "tab-A-1234",
      heartbeatCount: 4,
      ignoredGapMs: 1_000,
    },
    event: "heartbeat",
    sessionId: "tab-A-1234",
    serverNowMs: t0 + 67_000,
  });
  assert.equal(res.heartbeatCount, 5);
  assert.equal(res.deltaAddedMs, MAX_HEARTBEAT_DELTA_MS);
  // 67s - 7s cap = 60s added to existing 1s ignored gap
  assert.equal(res.ignoredGapMs, 61_000);
});

test("evaluateTimingIntegrity flags ultra-fast solves and large missing-heartbeat gaps", () => {
  const fast = evaluateTimingIntegrity({
    status: "submitted",
    solvingTimeMs: 12_000,
    wallClockMs: 12_000,
    heartbeatCount: 2,
    ignoredGapMs: 0,
    minReasonableSolveMs: 30_000,
    timingGapMinIgnoredMs: 60_000,
    timingGapRatioThreshold: 3,
  });
  assert.equal(fast.flagged, true);
  assert.equal(fast.reasons.length, 1);

  const gap = evaluateTimingIntegrity({
    status: "submitted",
    solvingTimeMs: 120_000,
    wallClockMs: 900_000,
    heartbeatCount: 24,
    ignoredGapMs: 780_000,
    minReasonableSolveMs: 30_000,
    timingGapMinIgnoredMs: 60_000,
    timingGapRatioThreshold: 3,
  });
  assert.equal(gap.flagged, true);
  assert.equal(gap.reasons.length, 1);

  const clean = evaluateTimingIntegrity({
    status: "submitted",
    solvingTimeMs: 300_000,
    wallClockMs: 310_000,
    heartbeatCount: 60,
    ignoredGapMs: 10_000,
    minReasonableSolveMs: 30_000,
    timingGapMinIgnoredMs: 60_000,
    timingGapRatioThreshold: 3,
  });
  assert.equal(clean.flagged, false);
  assert.equal(clean.reasons.length, 0);
});
