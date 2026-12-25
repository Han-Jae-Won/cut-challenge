import { describe, expect, it } from 'vitest';
import {
  buildDaejanggeumShareText,
  computeAverageError,
  createDaejanggeumCourse,
  getRoyalRank,
} from '../src/game/daejanggeum';

describe('daejanggeum royal kitchen mode', () => {
  it('builds a 3-round progression across stages 1, 2, and 3', () => {
    const course = createDaejanggeumCourse();
    expect(course).toHaveLength(3);
    expect(course.map((r) => r.stage)).toEqual([1, 2, 3]);
    expect(course[0].targetLeftPct).toBeGreaterThanOrEqual(40);
    expect(course[0].targetLeftPct).toBeLessThanOrEqual(60);
  });

  it('assigns royal titles based on average error %', () => {
    expect(getRoyalRank(0.6).title).toBe('대장금');
    expect(getRoyalRank(1.8).title).toBe('수라간 최고상궁');
    expect(getRoyalRank(3.2).title).toBe('수라간 숙수');
    expect(getRoyalRank(6.0).title).toBe('견습 궁녀');
    expect(getRoyalRank(9.5).title).toBe('허드렛일 나인');
  });

  it('computes average error and builds share text', () => {
    const course = createDaejanggeumCourse();
    const results = [
      { round: course[0], errorPct: 0.5, leftPct: 50.5, rightPct: 49.5 },
      { round: course[1], errorPct: 1.0, leftPct: 41.0, rightPct: 59.0 },
      { round: course[2], errorPct: 1.2, leftPct: 48.8, rightPct: 51.2 },
    ];
    expect(computeAverageError(results)).toBe(0.9);
    const text = buildDaejanggeumShareText(results, 'https://cut-challenge.vercel.app');
    expect(text).toContain('대장금');
    expect(text).toContain('평균 오차 0.9%');
  });
});
