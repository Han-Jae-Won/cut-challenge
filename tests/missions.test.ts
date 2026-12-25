import { describe, expect, it } from 'vitest';
import {
  MISSIONS,
  countTotalStars,
  evaluateMissionStars,
  formatStars,
} from '../src/game/missions';

describe('mission mode', () => {
  it('awards 0 to 3 stars accurately based on error thresholds', () => {
    const m1 = MISSIONS[0]; // pass <= 5.0, star2 <= 2.5, star3 <= 1.0
    expect(evaluateMissionStars(m1, 0.4)).toBe(3);
    expect(evaluateMissionStars(m1, 2.0)).toBe(2);
    expect(evaluateMissionStars(m1, 4.5)).toBe(1);
    expect(evaluateMissionStars(m1, 6.2)).toBe(0);
  });

  it('formats stars and counts totals correctly', () => {
    expect(formatStars(3)).toBe('★★★');
    expect(formatStars(1)).toBe('★☆☆');
    expect(formatStars(0)).toBe('☆☆☆');

    const totals = countTotalStars({
      1: { stars: 3, bestErrorPct: 0.4 },
      2: { stars: 2, bestErrorPct: 1.9 },
    });
    expect(totals.earned).toBe(5);
    expect(totals.max).toBe(MISSIONS.length * 3);
  });
});
