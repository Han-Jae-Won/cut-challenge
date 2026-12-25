import { describe, expect, it } from 'vitest';
import {
  buildAccuracyEmojiBar,
  buildDailyShareText,
  getDailyPuzzle,
} from '../src/game/daily';

describe('daily challenge', () => {
  it('generates identical puzzles for the same date key', () => {
    const a = getDailyPuzzle('2026-12-25');
    const b = getDailyPuzzle('2026-12-25');
    expect(a.puzzleNumber).toBe(1);
    expect(a.obj.id).toBe(b.obj.id);
    expect(a.targetLeftPct).toBe(b.targetLeftPct);
  });

  it('increments puzzle number on subsequent days and stays within target bounds', () => {
    const day2 = getDailyPuzzle('2026-12-26');
    expect(day2.puzzleNumber).toBe(2);
    expect(day2.targetLeftPct).toBeGreaterThanOrEqual(30);
    expect(day2.targetLeftPct).toBeLessThanOrEqual(70);
  });

  it('builds Wordle-style emoji bar and share text', () => {
    expect(buildAccuracyEmojiBar(0)).toBe('🟩🟩🟩🟩🟩🟩🟩🟩');
    expect(buildAccuracyEmojiBar(0.4)).toBe('🟩🟩🟩🟩🟩🟩🟩🟨');
    const puzzle = getDailyPuzzle('2026-12-25');
    const text = buildDailyShareText(puzzle, 0.4, 'https://cut-challenge.vercel.app');
    expect(text).toContain('Cut & Challenge #1');
    expect(text).toContain('오차 0.4%');
    expect(text).toContain('https://cut-challenge.vercel.app');
  });
});
