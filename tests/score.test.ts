import { describe, expect, it } from 'vitest';
import { compareErrors, computeErrorPct, getGrade } from '../src/game/score';

describe('score and grading', () => {
  it('computes error percentage points to 1 decimal place', () => {
    expect(computeErrorPct(37.4, 37)).toBe(0.4);
    expect(computeErrorPct(50.0, 50)).toBe(0.0);
    expect(computeErrorPct(28.3, 30)).toBe(1.7);
  });

  it('assigns grades matching the design doc thresholds', () => {
    expect(getGrade(0.0).label).toBe('완벽!');
    expect(getGrade(0.4).label).toBe('거의 완벽해요');
    expect(getGrade(1.9).label).toBe('정확해요');
    expect(getGrade(4.5).label).toBe('조금 빗나갔어요');
    expect(getGrade(5.1).label).toBe('많이 빗나갔어요');
  });

  it('compares player vs friend errors correctly', () => {
    expect(compareErrors(0.4, 1.1)).toBe('win');
    expect(compareErrors(2.3, 1.1)).toBe('lose');
    expect(compareErrors(1.1, 1.1)).toBe('draw');
  });
});
