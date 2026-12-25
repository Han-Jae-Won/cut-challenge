import { FOOD_OBJECTS } from './objects';
import { formatError, round1 } from './score';
import type { FoodObjectDef, StageLevel } from './types';

export interface DaejanggeumRound {
  index: number; // 0, 1, 2
  stage: StageLevel;
  courseLabel: string;
  obj: FoodObjectDef;
  targetLeftPct: number;
}

export interface DaejanggeumResultItem {
  round: DaejanggeumRound;
  errorPct: number;
  leftPct: number;
  rightPct: number;
}

export interface RoyalRank {
  title: string;
  emoji: string;
  comment: string;
  color: string;
  bg: string;
}

const COURSE_LABELS = ['제1과 · 정갈한 기본', '제2과 · 곡선의 미', '제3과 · 어명 최종 시험'];

function pickFromStage(stage: StageLevel): FoodObjectDef {
  const pool = FOOD_OBJECTS.filter((o) => o.stage === stage);
  return pool[Math.floor(Math.random() * pool.length)] ?? FOOD_OBJECTS[0];
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/** Generates a 3-round royal kitchen progression (Stage 1 -> Stage 2 -> Stage 3) */
export function createDaejanggeumCourse(): DaejanggeumRound[] {
  return [
    {
      index: 0,
      stage: 1,
      courseLabel: COURSE_LABELS[0],
      obj: pickFromStage(1),
      targetLeftPct: randomInt(40, 60),
    },
    {
      index: 1,
      stage: 2,
      courseLabel: COURSE_LABELS[1],
      obj: pickFromStage(2),
      targetLeftPct: randomInt(30, 70),
    },
    {
      index: 2,
      stage: 3,
      courseLabel: COURSE_LABELS[2],
      obj: pickFromStage(3),
      targetLeftPct: randomInt(30, 70),
    },
  ];
}

export function computeAverageError(items: { errorPct: number }[]): number {
  if (items.length === 0) return 0;
  const sum = items.reduce((acc, item) => acc + item.errorPct, 0);
  return round1(sum / items.length);
}

/** Evaluates royal kitchen title from 3-round average error % */
export function getRoyalRank(avgErrorPct: number): RoyalRank {
  const e = round1(avgErrorPct);
  if (e <= 1.0) {
    return {
      title: '대장금',
      emoji: '👑',
      comment: '천하제일 칼솜씨! 임금님께서 크게 기뻐하시옵니다.',
      color: '#7a4b00',
      bg: '#ffefc2',
    };
  }
  if (e <= 2.5) {
    return {
      title: '수라간 최고상궁',
      emoji: '🥢',
      comment: '칼끝에 흐트러짐이 없구려. 수라상을 맡길 만하오.',
      color: '#1b6d3f',
      bg: '#e1f5e9',
    };
  }
  if (e <= 4.5) {
    return {
      title: '수라간 숙수',
      emoji: '🍲',
      comment: '솜씨가 제법 훌륭하오. 조금만 더 다듬으면 대장금이오.',
      color: '#1d5d8c',
      bg: '#e4f0fa',
    };
  }
  if (e <= 7.0) {
    return {
      title: '견습 궁녀',
      emoji: '🔪',
      comment: '칼질을 더 수련해 다시 수라간에 들도록 하라.',
      color: '#9e5d0b',
      bg: '#fdf0dc',
    };
  }
  return {
    title: '허드렛일 나인',
    emoji: '😅',
    comment: '어라, 수라상이 기우뚱했소! 다시 도전해 보시오.',
    color: '#a83232',
    bg: '#fce6e6',
  };
}

export function buildDaejanggeumShareText(
  results: DaejanggeumResultItem[],
  siteUrl: string,
): string {
  const avg = computeAverageError(results);
  const rank = getRoyalRank(avg);
  const lines = results.map(
    (r, idx) =>
      `${idx + 1}. ${r.round.obj.emoji} ${r.round.targetLeftPct}:${100 - r.round.targetLeftPct} → 오차 ${formatError(r.errorPct)}`,
  );
  return [
    `${rank.emoji} Cut & Challenge 대장금 모드`,
    `품계: ${rank.title} (평균 오차 ${formatError(avg)})`,
    ...lines,
    '수라간 시험에 도전해 보시오!',
    siteUrl,
  ].join('\n');
}
