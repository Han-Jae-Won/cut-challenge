import type { Difficulty, GradeInfo, MatchOutcome } from './types';

/** Rounds to 1 decimal place cleanly */
export function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

/** Error percentage points: |actualLeftPct - targetLeftPct|, rounded to 1 decimal */
export function computeErrorPct(actualLeftPct: number, targetLeftPct: number): number {
  return round1(Math.abs(actualLeftPct - targetLeftPct));
}

/** Integer tenths representation for URL challenge payloads (e.g. 1.1% -> 11) */
export function errorToTenths(errorPct: number): number {
  return Math.max(0, Math.round(errorPct * 10));
}

export function tenthsToError(tenths: number): number {
  return round1(Math.max(0, tenths) / 10);
}

/** Formats error percentage consistently with 1 decimal place */
export function formatError(errorPct: number): string {
  return `${round1(errorPct).toFixed(1)}%`;
}

/** Formats ratio split with 1 decimal place */
export function formatPct(pct: number): string {
  return `${round1(pct).toFixed(1)}%`;
}

/** Grade mapping strictly matching the design specification */
export function getGrade(errorPct: number): GradeInfo {
  const e = round1(errorPct);
  if (e === 0) {
    return {
      key: 'perfect',
      label: '완벽!',
      color: '#1b6d3f',
      bg: '#e0f5e8',
    };
  }
  if (e <= 0.5) {
    return {
      key: 'near',
      label: '거의 완벽해요',
      color: '#217346',
      bg: '#e6f5ec',
    };
  }
  if (e <= 2.0) {
    return {
      key: 'accurate',
      label: '정확해요',
      color: '#1d5d8c',
      bg: '#e4f0fa',
    };
  }
  if (e <= 5.0) {
    return {
      key: 'slightly_off',
      label: '조금 빗나갔어요',
      color: '#a35d0c',
      bg: '#fdf0dc',
    };
  }
  return {
    key: 'far',
    label: '많이 빗나갔어요',
    color: '#b03232',
    bg: '#fce6e6',
  };
}

/** Compare my error vs friend's error (rounded to 1 decimal place) */
export function compareErrors(myErrorPct: number, friendErrorPct: number): MatchOutcome {
  const mine = errorToTenths(myErrorPct);
  const friend = errorToTenths(friendErrorPct);
  if (mine < friend) return 'win';
  if (mine > friend) return 'lose';
  return 'draw';
}

/** Generates a random target left percentage based on difficulty */
export function pickRandomTarget(difficulty: Difficulty = 'normal'): number {
  let min = 30;
  let max = 70;
  if (difficulty === 'easy') {
    min = 45;
    max = 55;
  } else if (difficulty === 'hard') {
    min = 15;
    max = 85;
  }
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
