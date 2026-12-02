export interface MalaProgress {
  totalCount: number;
  beadsPerMala: number;
  currentBead: number;
  malasCompleted: number;
  progressFraction: number;
  remainingInMala: number;
}

export interface TapIncrementInput {
  totalCount: number;
  beadsPerMala: number;
  stepSize: number;
  stopAtTarget: boolean;
  isPausedAtMala: boolean;
  dailyLogCount: number;
  dailyLogMalas: number;
  milestones: number[];
}

export interface TapIncrementResult {
  blocked: boolean;
  newTotalCount: number;
  actualDelta: number;
  malasDelta: number;
  malaCompletedNow: boolean;
  stoppedAtTarget: boolean;
  milestoneHit: number | null;
  newDailyLogCount: number;
  newDailyLogMalas: number;
  progress: MalaProgress;
}

export interface UndoInput {
  totalCount: number;
  beadsPerMala: number;
  lastDelta: number;
  dailyLogCount: number;
  dailyLogMalas: number;
}

export interface UndoResult {
  newTotalCount: number;
  actualRemoved: number;
  malasRemoved: number;
  newDailyLogCount: number;
  newDailyLogMalas: number;
  progress: MalaProgress;
}

/**
 * Normalizes beadsPerMala to a positive integer >= 1.
 */
export function normalizeBeadsPerMala(beadsPerMala: number): number {
  if (!Number.isFinite(beadsPerMala) || beadsPerMala < 1) {
    return 108;
  }
  return Math.max(1, Math.floor(beadsPerMala));
}

/**
 * Normalizes stepSize to a positive integer >= 1.
 */
export function normalizeStepSize(stepSize: number): number {
  if (!Number.isFinite(stepSize) || stepSize < 1) {
    return 1;
  }
  return Math.max(1, Math.floor(stepSize));
}

/**
 * Derives current bead position and completed malas from totalCount as single source of truth.
 */
export function deriveProgress(totalCount: number, beadsPerMala: number): MalaProgress {
  const safeBeads = normalizeBeadsPerMala(beadsPerMala);
  const safeTotal = Number.isFinite(totalCount) ? Math.max(0, Math.floor(totalCount)) : 0;
  const currentBead = safeTotal % safeBeads;
  const malasCompleted = Math.floor(safeTotal / safeBeads);
  const progressFraction = currentBead / safeBeads;
  const remainingInMala = safeBeads - currentBead;

  return {
    totalCount: safeTotal,
    beadsPerMala: safeBeads,
    currentBead,
    malasCompleted,
    progressFraction,
    remainingInMala,
  };
}

/**
 * Pure tap/increment transition supporting wrap-around, custom step sizes, stopAtTarget, and milestones.
 */
export function applyTapIncrement(input: TapIncrementInput): TapIncrementResult {
  const safeBeads = normalizeBeadsPerMala(input.beadsPerMala);
  const safeStep = normalizeStepSize(input.stepSize);
  const safeTotal = Math.max(0, Math.floor(input.totalCount));
  const safeDailyCount = Math.max(0, Math.floor(input.dailyLogCount));
  const safeDailyMalas = Math.max(0, Math.floor(input.dailyLogMalas));

  if (input.isPausedAtMala) {
    return {
      blocked: true,
      newTotalCount: safeTotal,
      actualDelta: 0,
      malasDelta: 0,
      malaCompletedNow: false,
      stoppedAtTarget: true,
      milestoneHit: null,
      newDailyLogCount: safeDailyCount,
      newDailyLogMalas: safeDailyMalas,
      progress: deriveProgress(safeTotal, safeBeads),
    };
  }

  const prevMalas = Math.floor(safeTotal / safeBeads);
  const nextBoundary = (prevMalas + 1) * safeBeads;

  let newTotal = safeTotal + safeStep;
  let stoppedAtTarget = false;

  if (input.stopAtTarget && newTotal >= nextBoundary) {
    newTotal = nextBoundary;
    stoppedAtTarget = true;
  }

  const actualDelta = newTotal - safeTotal;
  const newMalas = Math.floor(newTotal / safeBeads);
  const malasDelta = newMalas - prevMalas;
  const malaCompletedNow = malasDelta > 0;

  let milestoneHit: number | null = null;
  if (malaCompletedNow && input.milestones.length > 0) {
    const crossed = input.milestones
      .filter((m) => m > prevMalas && m <= newMalas)
      .sort((a, b) => b - a);
    if (crossed.length > 0) {
      milestoneHit = crossed[0];
    }
  }

  return {
    blocked: false,
    newTotalCount: newTotal,
    actualDelta,
    malasDelta,
    malaCompletedNow,
    stoppedAtTarget,
    milestoneHit,
    newDailyLogCount: safeDailyCount + actualDelta,
    newDailyLogMalas: safeDailyMalas + malasDelta,
    progress: deriveProgress(newTotal, safeBeads),
  };
}

/**
 * Pure undo transition reverting the last delta safely without dropping below zero.
 */
export function applyUndo(input: UndoInput): UndoResult {
  const safeBeads = normalizeBeadsPerMala(input.beadsPerMala);
  const safeTotal = Math.max(0, Math.floor(input.totalCount));
  const delta = Math.max(0, Math.floor(input.lastDelta));

  const newTotalCount = Math.max(0, safeTotal - delta);
  const actualRemoved = safeTotal - newTotalCount;
  const prevMalas = Math.floor(safeTotal / safeBeads);
  const newMalas = Math.floor(newTotalCount / safeBeads);
  const malasRemoved = Math.max(0, prevMalas - newMalas);

  return {
    newTotalCount,
    actualRemoved,
    malasRemoved,
    newDailyLogCount: Math.max(0, Math.floor(input.dailyLogCount) - actualRemoved),
    newDailyLogMalas: Math.max(0, Math.floor(input.dailyLogMalas) - malasRemoved),
    progress: deriveProgress(newTotalCount, safeBeads),
  };
}

/**
 * Resets only the current partial mala back to 0 beads while keeping completed malas intact.
 */
export function applyResetCurrentMala(
  totalCount: number,
  beadsPerMala: number,
  dailyLogCount: number
): { newTotalCount: number; removed: number; newDailyLogCount: number } {
  const safeBeads = normalizeBeadsPerMala(beadsPerMala);
  const safeTotal = Math.max(0, Math.floor(totalCount));
  const currentBead = safeTotal % safeBeads;
  const newTotalCount = safeTotal - currentBead;
  return {
    newTotalCount,
    removed: currentBead,
    newDailyLogCount: Math.max(0, Math.floor(dailyLogCount) - currentBead),
  };
}

/**
 * Computes counts-per-minute (CPM) from session taps and elapsed seconds.
 */
export function calculateCountsPerMinute(sessionCount: number, elapsedSeconds: number): number {
  if (sessionCount <= 0 || elapsedSeconds < 3) {
    return 0;
  }
  return Math.round((sessionCount / elapsedSeconds) * 60);
}
