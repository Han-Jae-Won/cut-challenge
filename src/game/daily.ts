import { FOOD_OBJECTS } from './objects';
import { formatError, getGrade } from './score';
import type { FoodObjectDef } from './types';

export interface DailyPuzzle {
  dateKey: string; // e.g. '2026-12-25' (KST)
  displayDate: string; // e.g. '12/25'
  puzzleNumber: number; // #1 starting from 2026-12-25
  obj: FoodObjectDef;
  targetLeftPct: number;
}

export interface DailyRecord {
  dateKey: string;
  puzzleNumber: number;
  errorPct: number;
  leftPct: number;
  rightPct: number;
}

const DAILY_EPOCH_UTC = Date.UTC(2026, 11, 25); // 2026-12-25 KST anchor
const STORAGE_KEY = 'cut-challenge:daily:v1';

/** Returns KST (UTC+9) YYYY-MM-DD key so every player in Korea shares the same daily reset */
export function getKstDateKey(now: Date = new Date()): string {
  const kstMs = now.getTime() + 9 * 60 * 60 * 1000;
  const kst = new Date(kstMs);
  const y = kst.getUTCFullYear();
  const m = String(kst.getUTCMonth() + 1).padStart(2, '0');
  const d = String(kst.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function hashSeed(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function nextRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic daily puzzle derived strictly from dateKey (no server required) */
export function getDailyPuzzle(dateKey: string = getKstDateKey()): DailyPuzzle {
  const [y, m, d] = dateKey.split('-').map(Number);
  const currentUtc = Date.UTC(y, m - 1, d);
  const diffDays = Math.floor((currentUtc - DAILY_EPOCH_UTC) / (24 * 60 * 60 * 1000));
  const puzzleNumber = Math.max(1, diffDays + 1);

  const rand = nextRand(hashSeed(`cut-challenge-daily:${dateKey}`));
  const objIndex = Math.floor(rand() * FOOD_OBJECTS.length);
  const obj = FOOD_OBJECTS[objIndex];
  const targetLeftPct = Math.floor(rand() * 41) + 30; // 30..70

  return {
    dateKey,
    displayDate: `${m}/${d}`,
    puzzleNumber,
    obj,
    targetLeftPct,
  };
}

/** Builds a Wordle-style visual accuracy bar out of 8 emoji blocks */
export function buildAccuracyEmojiBar(errorPct: number): string {
  const e = Math.abs(errorPct);
  if (e === 0) return '🟩🟩🟩🟩🟩🟩🟩🟩';
  if (e <= 0.5) return '🟩🟩🟩🟩🟩🟩🟩🟨';
  if (e <= 1.2) return '🟩🟩🟩🟩🟩🟩🟨⬜';
  if (e <= 2.0) return '🟩🟩🟩🟩🟩🟨⬜⬜';
  if (e <= 3.5) return '🟩🟩🟩🟩🟨⬜⬜⬜';
  if (e <= 5.0) return '🟩🟩🟩🟨⬜⬜⬜⬜';
  if (e <= 8.0) return '🟨🟨⬜⬜⬜⬜⬜⬜';
  return '🟨⬜⬜⬜⬜⬜⬜⬜';
}

export function buildDailyShareText(
  puzzle: DailyPuzzle,
  errorPct: number,
  siteUrl: string,
): string {
  const grade = getGrade(errorPct);
  const bar = buildAccuracyEmojiBar(errorPct);
  const targetRight = 100 - puzzle.targetLeftPct;
  return [
    `Cut & Challenge #${puzzle.puzzleNumber} (${puzzle.displayDate})`,
    `${puzzle.obj.emoji} ${puzzle.obj.name} · ${puzzle.targetLeftPct} : ${targetRight}`,
    `${bar} 오차 ${formatError(errorPct)}`,
    `${grade.label} · 이길 수 있어요?`,
    siteUrl,
  ].join('\n');
}

export function loadDailyRecord(dateKey: string = getKstDateKey()): DailyRecord | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DailyRecord;
    if (parsed.dateKey !== dateKey) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveDailyRecord(record: DailyRecord): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
  } catch {
    // ignore storage errors in private browsing
  }
}
