/// <reference types="jest" />
import {
  applyResetCurrentMala,
  applyTapIncrement,
  applyUndo,
  calculateCountsPerMinute,
  deriveProgress,
} from '../utils/counting';
import { addLocalDays, calculateStreaks, formatLocalDate } from '../utils/date';

describe('Japa Counting Logic', () => {
  test('deriveProgress computes bead, malas, and remaining from totalCount', () => {
    const p0 = deriveProgress(0, 108);
    expect(p0.currentBead).toBe(0);
    expect(p0.malasCompleted).toBe(0);
    expect(p0.remainingInMala).toBe(108);

    const p57 = deriveProgress(57, 108);
    expect(p57.currentBead).toBe(57);
    expect(p57.malasCompleted).toBe(0);
    expect(p57.remainingInMala).toBe(51);

    const p250 = deriveProgress(250, 108);
    expect(p250.currentBead).toBe(34);
    expect(p250.malasCompleted).toBe(2);
    expect(p250.remainingInMala).toBe(74);
  });

  test('wrap-around at beadsPerMala increments malasCompleted and wraps bead to 0', () => {
    const res = applyTapIncrement({
      totalCount: 107,
      beadsPerMala: 108,
      stepSize: 1,
      stopAtTarget: false,
      isPausedAtMala: false,
      dailyLogCount: 107,
      dailyLogMalas: 0,
      milestones: [1, 11, 21, 51, 108],
    });

    expect(res.blocked).toBe(false);
    expect(res.newTotalCount).toBe(108);
    expect(res.malaCompletedNow).toBe(true);
    expect(res.malasDelta).toBe(1);
    expect(res.milestoneHit).toBe(1);
    expect(res.progress.currentBead).toBe(0);
    expect(res.progress.malasCompleted).toBe(1);
    expect(res.newDailyLogCount).toBe(108);
    expect(res.newDailyLogMalas).toBe(1);
  });

  test('undo reverts last tap across a mala boundary and never drops below zero', () => {
    const afterUndo = applyUndo({
      totalCount: 108,
      beadsPerMala: 108,
      lastDelta: 1,
      dailyLogCount: 108,
      dailyLogMalas: 1,
    });

    expect(afterUndo.newTotalCount).toBe(107);
    expect(afterUndo.malasRemoved).toBe(1);
    expect(afterUndo.progress.currentBead).toBe(107);
    expect(afterUndo.progress.malasCompleted).toBe(0);
    expect(afterUndo.newDailyLogCount).toBe(107);
    expect(afterUndo.newDailyLogMalas).toBe(0);

    const clampZero = applyUndo({
      totalCount: 2,
      beadsPerMala: 108,
      lastDelta: 10,
      dailyLogCount: 1,
      dailyLogMalas: 0,
    });

    expect(clampZero.newTotalCount).toBe(0);
    expect(clampZero.actualRemoved).toBe(2);
    expect(clampZero.newDailyLogCount).toBe(0);
  });

  test('custom stepSize handles multiple mala completions and milestones', () => {
    const res = applyTapIncrement({
      totalCount: 20,
      beadsPerMala: 27,
      stepSize: 10,
      stopAtTarget: false,
      isPausedAtMala: false,
      dailyLogCount: 20,
      dailyLogMalas: 0,
      milestones: [1, 11],
    });

    expect(res.newTotalCount).toBe(30);
    expect(res.progress.malasCompleted).toBe(1);
    expect(res.progress.currentBead).toBe(3);
    expect(res.malaCompletedNow).toBe(true);
    expect(res.milestoneHit).toBe(1);

    const bigStep = applyTapIncrement({
      totalCount: 0,
      beadsPerMala: 9,
      stepSize: 100,
      stopAtTarget: false,
      isPausedAtMala: false,
      dailyLogCount: 0,
      dailyLogMalas: 0,
      milestones: [1, 11, 21],
    });

    expect(bigStep.malasDelta).toBe(11);
    expect(bigStep.milestoneHit).toBe(11);
  });

  test('stopAtTarget caps at the mala boundary and blocks further taps while paused', () => {
    const hitTarget = applyTapIncrement({
      totalCount: 105,
      beadsPerMala: 108,
      stepSize: 5,
      stopAtTarget: true,
      isPausedAtMala: false,
      dailyLogCount: 105,
      dailyLogMalas: 0,
      milestones: [1],
    });

    expect(hitTarget.newTotalCount).toBe(108);
    expect(hitTarget.actualDelta).toBe(3);
    expect(hitTarget.malaCompletedNow).toBe(true);
    expect(hitTarget.stoppedAtTarget).toBe(true);

    const blockedTap = applyTapIncrement({
      totalCount: 108,
      beadsPerMala: 108,
      stepSize: 5,
      stopAtTarget: true,
      isPausedAtMala: true,
      dailyLogCount: 108,
      dailyLogMalas: 1,
      milestones: [1],
    });

    expect(blockedTap.blocked).toBe(true);
    expect(blockedTap.newTotalCount).toBe(108);
  });

  test('target change re-derives bead and malas from totalCount as single source of truth', () => {
    const before = deriveProgress(108, 108);
    expect(before.malasCompleted).toBe(1);
    expect(before.currentBead).toBe(0);

    const after = deriveProgress(108, 54);
    expect(after.malasCompleted).toBe(2);
    expect(after.currentBead).toBe(0);

    const after27 = deriveProgress(115, 27);
    expect(after27.malasCompleted).toBe(4);
    expect(after27.currentBead).toBe(7);
  });

  test('resetCurrentMala clears only partial beads while preserving completed malas', () => {
    const res = applyResetCurrentMala(250, 108, 50);
    expect(res.removed).toBe(34);
    expect(res.newTotalCount).toBe(216);
    expect(res.newDailyLogCount).toBe(16);
  });

  test('counts-per-minute calculates cleanly after initial warm-up seconds', () => {
    expect(calculateCountsPerMinute(5, 2)).toBe(0);
    expect(calculateCountsPerMinute(30, 60)).toBe(30);
    expect(calculateCountsPerMinute(108, 120)).toBe(54);
  });
});

describe('Daily Log Midnight Rollover & Streaks', () => {
  test('formatLocalDate formats local calendar date without UTC shift', () => {
    const lateNight = new Date(2026, 11, 2, 23, 59, 50);
    const afterMidnight = new Date(2026, 11, 3, 0, 0, 5);
    expect(formatLocalDate(lateNight)).toBe('2026-12-02');
    expect(formatLocalDate(afterMidnight)).toBe('2026-12-03');
  });

  test('addLocalDays handles month and year boundaries', () => {
    expect(addLocalDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addLocalDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  test('calculateStreaks tracks current and best streaks accurately', () => {
    const { currentStreak, bestStreak } = calculateStreaks(
      ['2026-11-20', '2026-11-21', '2026-11-22', '2026-11-23', '2026-11-30', '2026-12-01'],
      '2026-12-02'
    );
    // Yesterday (2026-12-01) and 2026-11-30 form an active 2-day streak; best was 4 days
    expect(currentStreak).toBe(2);
    expect(bestStreak).toBe(4);

    const broken = calculateStreaks(['2026-11-28', '2026-11-29'], '2026-12-02');
    expect(broken.currentStreak).toBe(0);
    expect(broken.bestStreak).toBe(2);
  });
});
