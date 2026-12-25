import { describe, expect, it } from 'vitest';
import { evaluateCut, makeRoundedRectPolygon } from '../src/game/geometry';
import { FOOD_OBJECTS } from '../src/game/objects';

describe('evaluateCut geometry engine', () => {
  it('splits a symmetric rectangle vertically right at 50:50', () => {
    const rect = makeRoundedRectPolygon(2.0, 1.0, 0.0, 1);
    const evaluated = evaluateCut([rect], rect, {
      a: { x: 0, y: -1.5 },
      b: { x: 0, y: 1.5 },
    });
    expect(evaluated).not.toBeNull();
    expect(evaluated!.result.leftPct).toBeCloseTo(50.0, 1);
    expect(evaluated!.result.rightPct).toBeCloseTo(50.0, 1);
  });

  it('splits a symmetric rectangle at 30:70 when cut at x = -0.4', () => {
    const rect = makeRoundedRectPolygon(2.0, 1.0, 0.0, 1);
    const evaluated = evaluateCut([rect], rect, {
      a: { x: -0.4, y: -1.5 },
      b: { x: -0.4, y: 1.5 },
    });
    expect(evaluated).not.toBeNull();
    expect(evaluated!.result.leftPct).toBeCloseTo(30.0, 1);
    expect(evaluated!.result.rightPct).toBeCloseTo(70.0, 1);
  });

  it('splits a curved Stage 2 banana near 50:50 with a vertical center cut', () => {
    const banana = FOOD_OBJECTS.find((o) => o.slug === 'banana')!;
    const evaluated = evaluateCut(banana.convexParts, banana.outline, {
      a: { x: 0, y: -1.5 },
      b: { x: 0, y: 1.5 },
    });
    expect(evaluated).not.toBeNull();
    expect(evaluated!.result.leftPct).toBeGreaterThan(45);
    expect(evaluated!.result.leftPct).toBeLessThan(55);
  });

  it('rejects too-short swipes', () => {
    const watermelon = FOOD_OBJECTS[0];
    const evaluated = evaluateCut(watermelon.convexParts, watermelon.outline, {
      a: { x: 0, y: 0 },
      b: { x: 0.1, y: 0.1 },
    });
    expect(evaluated).toBeNull();
  });

  it('rejects swipes that miss the object completely', () => {
    const watermelon = FOOD_OBJECTS[0];
    const evaluated = evaluateCut(watermelon.convexParts, watermelon.outline, {
      a: { x: 2.0, y: -1.5 },
      b: { x: 2.0, y: 1.5 },
    });
    expect(evaluated).toBeNull();
  });
});
