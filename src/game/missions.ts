import { getFoodObjectById } from './objects';
import { round1 } from './score';
import type { FoodObjectDef } from './types';

export interface MissionDef {
  id: number;
  title: string;
  desc: string;
  objectId: number;
  targetLeftPct: number;
  passError: number; // 1 star threshold
  star2Error: number; // 2 stars threshold
  star3Error: number; // 3 stars threshold
}

export interface MissionProgressItem {
  stars: 0 | 1 | 2 | 3;
  bestErrorPct: number;
}

export type MissionProgressMap = Record<number, MissionProgressItem>;

const STORAGE_KEY = 'cut-challenge:missions:v1';

export const MISSIONS: MissionDef[] = [
  {
    id: 1,
    title: '수박 반 가르기',
    desc: '가장 기본이 되는 50 : 50 정중앙 컷',
    objectId: 1,
    targetLeftPct: 50,
    passError: 5.0,
    star2Error: 2.5,
    star3Error: 1.0,
  },
  {
    id: 2,
    title: '케이크 공평 분배',
    desc: '작은 조각과 큰 조각을 정확히 나눠보세요',
    objectId: 2,
    targetLeftPct: 35,
    passError: 4.5,
    star2Error: 2.2,
    star3Error: 1.0,
  },
  {
    id: 3,
    title: '치즈 황금 비율',
    desc: '에멘탈 치즈의 무게 중심을 읽어보세요',
    objectId: 3,
    targetLeftPct: 38,
    passError: 4.0,
    star2Error: 2.0,
    star3Error: 1.0,
  },
  {
    id: 4,
    title: '바나나 곡선 컷',
    desc: '휘어진 모양의 면적 감각을 시험해 보세요',
    objectId: 5,
    targetLeftPct: 40,
    passError: 4.0,
    star2Error: 2.0,
    star3Error: 1.0,
  },
  {
    id: 5,
    title: '식빵 비대칭 컷',
    desc: '한쪽으로 치우친 28 : 72 고난도 비율',
    objectId: 7,
    targetLeftPct: 28,
    passError: 3.5,
    star2Error: 1.8,
    star3Error: 0.9,
  },
  {
    id: 6,
    title: '젤리 마스터',
    desc: '흔들리는 젤리를 정확한 타이밍에 반으로!',
    objectId: 10,
    targetLeftPct: 50,
    passError: 3.5,
    star2Error: 1.8,
    star3Error: 0.9,
  },
];

export function getMissionObject(mission: MissionDef): FoodObjectDef {
  return getFoodObjectById(mission.objectId);
}

export function evaluateMissionStars(
  mission: MissionDef,
  errorPct: number,
): 0 | 1 | 2 | 3 {
  const e = round1(errorPct);
  if (e <= mission.star3Error) return 3;
  if (e <= mission.star2Error) return 2;
  if (e <= mission.passError) return 1;
  return 0;
}

export function loadMissionProgress(): MissionProgressMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as MissionProgressMap;
  } catch {
    return {};
  }
}

export function saveMissionAttempt(
  missionId: number,
  stars: 0 | 1 | 2 | 3,
  errorPct: number,
): MissionProgressMap {
  const prev = loadMissionProgress();
  const existing = prev[missionId];
  const next: MissionProgressMap = {
    ...prev,
    [missionId]: {
      stars: existing ? (Math.max(existing.stars, stars) as 0 | 1 | 2 | 3) : stars,
      bestErrorPct: existing ? Math.min(existing.bestErrorPct, errorPct) : errorPct,
    },
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export function countTotalStars(map: MissionProgressMap): {
  earned: number;
  max: number;
} {
  const earned = MISSIONS.reduce((sum, m) => sum + (map[m.id]?.stars ?? 0), 0);
  return { earned, max: MISSIONS.length * 3 };
}

export function formatStars(stars: number): string {
  return '★'.repeat(stars) + '☆'.repeat(Math.max(0, 3 - stars));
}
