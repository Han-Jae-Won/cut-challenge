import {
  makeCurvedTube,
  makeEllipsePolygon,
  makeRoundedRectPolygon,
} from './geometry';
import type { FoodObjectDef, Point } from './types';

function makeCheeseWedge(): Point[] {
  return [
    { x: -0.92, y: 0.48 },
    { x: 0.92, y: 0.48 },
    { x: 0.88, y: 0.34 },
    { x: 0.56, y: -0.52 },
    { x: 0.44, y: -0.60 },
    { x: -0.78, y: -0.02 },
    { x: -0.92, y: 0.14 },
  ];
}

function makeCarrotShape(): { outline: Point[]; convexParts: Point[][] } {
  // Tapered plump carrot horizontally oriented
  const outline: Point[] = [
    { x: -0.96, y: -0.14 },
    { x: -0.84, y: -0.34 },
    { x: -0.25, y: -0.39 },
    { x: 0.45, y: -0.27 },
    { x: 0.88, y: -0.13 },
    { x: 0.98, y: 0.0 },
    { x: 0.88, y: 0.13 },
    { x: 0.45, y: 0.27 },
    { x: -0.25, y: 0.39 },
    { x: -0.84, y: 0.34 },
    { x: -0.96, y: 0.14 },
  ];
  return { outline, convexParts: [outline] };
}

function makeBreadLoaf(): { outline: Point[]; convexParts: Point[][] } {
  // Plump shokupan / bakery loaf silhouette
  const pts: Point[] = [];
  // Dome top
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const angle = Math.PI + t * Math.PI;
    pts.push({
      x: Math.cos(angle) * 0.92,
      y: -0.14 + Math.sin(angle) * 0.48,
    });
  }
  // Slightly rounded bottom body
  pts.push({ x: 0.92, y: 0.46 });
  pts.push({ x: 0.84, y: 0.56 });
  pts.push({ x: -0.84, y: 0.56 });
  pts.push({ x: -0.92, y: 0.46 });
  return { outline: pts, convexParts: [pts] };
}

const watermelonOutline = makeEllipsePolygon(0.86, 0.84, 36);
const cakeOutline = makeEllipsePolygon(0.83, 0.83, 36);
const cheeseOutline = makeCheeseWedge();
const tofuOutline = makeRoundedRectPolygon(1.52, 1.06, 0.18, 6);

const bananaTube = makeCurvedTube(
  Math.PI * 0.2,
  Math.PI * 0.8,
  1.15,
  (t) => 0.12 + Math.sin(t * Math.PI) * 0.19,
  16,
  -0.78,
);

const carrotShape = makeCarrotShape();
const breadShape = makeBreadLoaf();

const sausageTube = makeCurvedTube(
  Math.PI * 1.24,
  Math.PI * 1.76,
  1.24,
  (t) => 0.18 + Math.sin(t * Math.PI) * 0.11,
  16,
  1.16,
);

const orangeOutline = makeEllipsePolygon(0.76, 0.76, 36);
const jellyOutline = makeRoundedRectPolygon(1.26, 0.96, 0.34, 8);

export const FOOD_OBJECTS: FoodObjectDef[] = [
  // Stage 1: 기본 (고정된 대칭/단순 물체)
  {
    id: 1,
    slug: 'watermelon',
    name: '수박',
    stage: 1,
    emoji: '🍉',
    outline: watermelonOutline,
    convexParts: [watermelonOutline],
    defaultAngle: 0,
    thickness: 0.13,
    style: 'watermelon',
    palette: {
      outer: '#2d7a46',
      outerDark: '#1c522d',
      mid: '#f4f8ec',
      flesh: '#ef4d4d',
      fleshLight: '#ff7d75',
      cutFace: '#ffd6cf',
      cutBorder: '#246639',
      accent: '#1b1d1b',
      seed: '#26211e',
      particle: '#ef4d4d',
    },
  },
  {
    id: 2,
    slug: 'cake',
    name: '딸기 케이크',
    stage: 1,
    emoji: '🎂',
    outline: cakeOutline,
    convexParts: [cakeOutline],
    defaultAngle: 0,
    thickness: 0.16,
    style: 'cake',
    palette: {
      outer: '#fff8ef',
      outerDark: '#dfd0bc',
      mid: '#f6d5a2',
      flesh: '#fff5e9',
      fleshLight: '#ffffff',
      cutFace: '#ffe1cc',
      cutBorder: '#e2495b',
      accent: '#e2495b',
      seed: '#ff8da1',
      particle: '#fff3df',
    },
  },
  {
    id: 3,
    slug: 'cheese',
    name: '에멘탈 치즈',
    stage: 1,
    emoji: '🧀',
    outline: cheeseOutline,
    convexParts: [cheeseOutline],
    defaultAngle: 0,
    thickness: 0.15,
    style: 'cheese',
    palette: {
      outer: '#e8a21b',
      outerDark: '#be7b08',
      flesh: '#ffd347',
      fleshLight: '#ffe785',
      cutFace: '#fff0ad',
      cutBorder: '#cc8910',
      accent: '#d99114',
      particle: '#ffd347',
    },
  },
  {
    id: 4,
    slug: 'tofu',
    name: '두부',
    stage: 1,
    emoji: '🧈',
    outline: tofuOutline,
    convexParts: [tofuOutline],
    defaultAngle: 0,
    thickness: 0.16,
    style: 'tofu',
    palette: {
      outer: '#ede6d6',
      outerDark: '#cbc0a9',
      flesh: '#fbf8f1',
      fleshLight: '#ffffff',
      cutFace: '#f2ecdf',
      cutBorder: '#c9bfa8',
      accent: '#d8ceb8',
      particle: '#f5efe2',
    },
  },

  // Stage 2: 모양 (길쭉·휘어진 모양)
  {
    id: 5,
    slug: 'banana',
    name: '바나나',
    stage: 2,
    emoji: '🍌',
    outline: bananaTube.outline,
    convexParts: bananaTube.convexParts,
    defaultAngle: -4,
    thickness: 0.12,
    style: 'banana',
    palette: {
      outer: '#f4c824',
      outerDark: '#c5980b',
      mid: '#fff5bf',
      flesh: '#ffe14d',
      fleshLight: '#fff08c',
      cutFace: '#fff9d9',
      cutBorder: '#7d5620',
      accent: '#5b3c18',
      particle: '#ffe14d',
    },
  },
  {
    id: 6,
    slug: 'carrot',
    name: '당근',
    stage: 2,
    emoji: '🥕',
    outline: carrotShape.outline,
    convexParts: carrotShape.convexParts,
    defaultAngle: -6,
    thickness: 0.13,
    style: 'carrot',
    palette: {
      outer: '#e6651f',
      outerDark: '#b1440d',
      mid: '#ff9d54',
      flesh: '#ff7a29',
      fleshLight: '#ffa35e',
      cutFace: '#ffd0a6',
      cutBorder: '#9e3e0c',
      accent: '#3e8c48',
      particle: '#ff7a29',
    },
  },
  {
    id: 7,
    slug: 'bread',
    name: '식빵',
    stage: 2,
    emoji: '🍞',
    outline: breadShape.outline,
    convexParts: breadShape.convexParts,
    defaultAngle: 0,
    thickness: 0.17,
    style: 'bread',
    palette: {
      outer: '#b96d2f',
      outerDark: '#874919',
      mid: '#e6b879',
      flesh: '#f8e6c6',
      fleshLight: '#fff5e3',
      cutFace: '#faebd0',
      cutBorder: '#9e5822',
      accent: '#d9b98b',
      particle: '#efd3a8',
    },
  },
  {
    id: 8,
    slug: 'sausage',
    name: '소시지',
    stage: 2,
    emoji: '🌭',
    outline: sausageTube.outline,
    convexParts: sausageTube.convexParts,
    defaultAngle: 5,
    thickness: 0.14,
    style: 'sausage',
    palette: {
      outer: '#b8402e',
      outerDark: '#822518',
      mid: '#e57c68',
      flesh: '#cf533e',
      fleshLight: '#e87863',
      cutFace: '#f4b5a7',
      cutBorder: '#6e1e13',
      accent: '#7d281b',
      particle: '#d95c48',
    },
  },

  // Stage 3: 움직임 (타이밍 도전 맛보기)
  {
    id: 9,
    slug: 'orange',
    name: '굴러가는 오렌지',
    stage: 3,
    emoji: '🍊',
    outline: orangeOutline,
    convexParts: [orangeOutline],
    defaultAngle: 0,
    thickness: 0.13,
    motion: 'roll',
    style: 'orange',
    palette: {
      outer: '#f28718',
      outerDark: '#c4600a',
      mid: '#fff5df',
      flesh: '#ffaa2b',
      fleshLight: '#ffd166',
      cutFace: '#ffe8b5',
      cutBorder: '#d96e0b',
      accent: '#ffffff',
      particle: '#ff9d24',
    },
  },
  {
    id: 10,
    slug: 'jelly',
    name: '흔들리는 젤리',
    stage: 3,
    emoji: '🍮',
    outline: jellyOutline,
    convexParts: [jellyOutline],
    defaultAngle: 0,
    thickness: 0.18,
    motion: 'wobble',
    style: 'jelly',
    palette: {
      outer: '#e8587a',
      outerDark: '#b83556',
      mid: '#ffd1dc',
      flesh: '#ff7092',
      fleshLight: '#ffb0c4',
      cutFace: '#ffe0e8',
      cutBorder: '#c93c60',
      accent: '#ffffff',
      particle: '#ff7092',
    },
  },

  // Newly added Stage 1~3 objects
  {
    id: 11,
    slug: 'avocado',
    name: '아보카도',
    stage: 1,
    emoji: '🥑',
    outline: makeEllipsePolygon(0.68, 0.84, 34),
    convexParts: [makeEllipsePolygon(0.68, 0.84, 34)],
    defaultAngle: -4,
    thickness: 0.14,
    style: 'avocado',
    palette: {
      outer: '#2d4723',
      outerDark: '#1b2c15',
      mid: '#dce89b',
      flesh: '#a4c45c',
      fleshLight: '#cce085',
      cutFace: '#e7f0b6',
      cutBorder: '#243a1c',
      accent: '#6e4526',
      particle: '#a4c45c',
    },
  },
  {
    id: 12,
    slug: 'pizza',
    name: '피자 조각',
    stage: 2,
    emoji: '🍕',
    outline: [
      { x: 0.0, y: -0.82 },
      { x: 0.78, y: 0.56 },
      { x: 0.42, y: 0.72 },
      { x: 0.0, y: 0.77 },
      { x: -0.42, y: 0.72 },
      { x: -0.78, y: 0.56 },
    ],
    convexParts: [
      [
        { x: 0.0, y: -0.82 },
        { x: 0.78, y: 0.56 },
        { x: 0.42, y: 0.72 },
        { x: 0.0, y: 0.77 },
        { x: -0.42, y: 0.72 },
        { x: -0.78, y: 0.56 },
      ],
    ],
    defaultAngle: 0,
    thickness: 0.12,
    style: 'pizza',
    palette: {
      outer: '#c9883a',
      outerDark: '#8c581c',
      mid: '#f6d887',
      flesh: '#f0c45c',
      fleshLight: '#fae19c',
      cutFace: '#f7dfa0',
      cutBorder: '#9e6222',
      accent: '#b83227',
      particle: '#e8a83c',
    },
  },
  {
    id: 13,
    slug: 'macaron',
    name: '마카롱',
    stage: 1,
    emoji: '🧁',
    outline: makeEllipsePolygon(0.78, 0.78, 36),
    convexParts: [makeEllipsePolygon(0.78, 0.78, 36)],
    defaultAngle: 0,
    thickness: 0.19,
    style: 'macaron',
    palette: {
      outer: '#d998ad',
      outerDark: '#a8657b',
      mid: '#fff5e6',
      flesh: '#e8b3c4',
      fleshLight: '#f6d5e0',
      cutFace: '#fae8ee',
      cutBorder: '#b8768c',
      accent: '#fffaf0',
      particle: '#f0bccd',
    },
  },
  {
    id: 14,
    slug: 'gimbap',
    name: '굴러가는 김밥',
    stage: 3,
    emoji: '🍙',
    outline: makeEllipsePolygon(0.77, 0.77, 36),
    convexParts: [makeEllipsePolygon(0.77, 0.77, 36)],
    defaultAngle: 0,
    thickness: 0.15,
    motion: 'roll',
    style: 'gimbap',
    palette: {
      outer: '#1f2620',
      outerDark: '#0f1410',
      mid: '#f5f2ea',
      flesh: '#ebe7dc',
      fleshLight: '#ffffff',
      cutFace: '#f5f2ea',
      cutBorder: '#1b211c',
      accent: '#e0b83a',
      particle: '#e6e2d8',
    },
  },
];

export function getFoodObjectById(id: number): FoodObjectDef {
  return FOOD_OBJECTS.find((obj) => obj.id === id) ?? FOOD_OBJECTS[0];
}

export function pickRandomObject(excludeId?: number): FoodObjectDef {
  const pool =
    excludeId !== undefined
      ? FOOD_OBJECTS.filter((obj) => obj.id !== excludeId)
      : FOOD_OBJECTS;
  return pool[Math.floor(Math.random() * pool.length)];
}
