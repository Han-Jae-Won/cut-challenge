import { describe, expect, it } from 'vitest';
import {
  buildChallengeUrl,
  decodeChallenge,
  encodeChallenge,
  readChallengeFromUrl,
} from '../src/game/challenge';

describe('challenge URL codec', () => {
  it('round-trips a challenge payload with Korean nickname', () => {
    const payload = {
      v: 1 as const,
      o: 3,
      t: 37,
      s: 1,
      e: 11,
      n: '재원',
      r: 2,
    };
    const token = encodeChallenge(payload);
    expect(token.length).toBeLessThan(120);
    const decoded = decodeChallenge(token);
    expect(decoded).toEqual(payload);
  });

  it('rejects tampered checksum tokens', () => {
    const token = encodeChallenge({
      v: 1,
      o: 1,
      t: 50,
      s: 1,
      e: 42,
      r: 1,
    });
    const tampered = token.slice(0, -1) + (token.endsWith('A') ? 'B' : 'A');
    expect(decodeChallenge(tampered)).toBeNull();
  });

  it('builds and parses ?c= URL query cleanly', () => {
    const url = buildChallengeUrl(
      { v: 1, o: 5, t: 63, s: 2, e: 4, r: 1 },
      'https://cut-challenge.vercel.app/',
    );
    const qs = new URL(url).search;
    const read = readChallengeFromUrl(qs);
    expect(read.present).toBe(true);
    expect(read.payload).toEqual({ v: 1, o: 5, t: 63, s: 2, e: 4, r: 1 });
  });

  it('round-trips Stage 3 moving objects (orange/jelly)', () => {
    const token = encodeChallenge({
      v: 1,
      o: 9,
      t: 40,
      s: 3,
      e: 15,
      r: 1,
    });
    expect(decodeChallenge(token)).toEqual({
      v: 1,
      o: 9,
      t: 40,
      s: 3,
      e: 15,
      r: 1,
    });
  });
});
