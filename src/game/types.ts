export interface Point {
  x: number;
  y: number;
}

export interface LineSegment {
  a: Point;
  b: Point;
}

export type StageLevel = 1 | 2 | 3;

export type MotionMode = 'none' | 'roll' | 'wobble';

export type Difficulty = 'easy' | 'normal' | 'hard';

export interface ObjectPalette {
  outer: string;
  outerDark: string;
  mid?: string;
  flesh: string;
  fleshLight: string;
  cutFace: string;
  cutBorder: string;
  accent: string;
  seed?: string;
  particle: string;
}

export interface FoodObjectDef {
  id: number; // 1..14 (URL key `o`)
  slug: string;
  name: string;
  stage: StageLevel;
  emoji: string;
  /** Single visual outline in local normalized coords (roughly within [-1, 1]) */
  outline: Point[];
  /** Convex decomposition used for exact Sutherland-Hodgman area calculation */
  convexParts: Point[][];
  /** Default display tilt in degrees */
  defaultAngle: number;
  /** Extrusion thickness ratio for 2.5D depth shadow */
  thickness: number;
  /** Optional Stage 3 motion pattern */
  motion?: MotionMode;
  palette: ObjectPalette;
  /** Visual texture style inside the object */
  style:
    | 'watermelon'
    | 'cake'
    | 'cheese'
    | 'tofu'
    | 'banana'
    | 'carrot'
    | 'bread'
    | 'sausage'
    | 'orange'
    | 'jelly'
    | 'avocado'
    | 'pizza'
    | 'macaron'
    | 'gimbap';
}

export interface CutResult {
  line: LineSegment;
  leftPct: number; // rounded to 1 decimal place (0..100)
  rightPct: number; // rounded to 1 decimal place (100 - leftPct)
  exactLeftRatio: number; // 0..1
  leftCentroid: Point; // normalized coords
  rightCentroid: Point; // normalized coords
  normal: Point; // unit vector pointing from left piece toward right piece
  cutMidpoint: Point; // normalized coords along cut line inside object
  intersectionSpan: [Point, Point]; // approximate span across object outline
}

export type GradeKey = 'perfect' | 'near' | 'accurate' | 'slightly_off' | 'far';

export interface GradeInfo {
  key: GradeKey;
  label: string;
  color: string;
  bg: string;
}

export interface ChallengePayload {
  v: 1; // format version
  o: number; // object id (1..8)
  t: number; // target left percentage (integer 15..85)
  s: number; // stage (1 or 2)
  e: number; // sender error * 10 (integer >= 0)
  n?: string; // optional sender nickname (max 8 chars)
  r: number; // rematch round counter (starts at 1)
}

export type MatchOutcome = 'win' | 'lose' | 'draw';

export type ScreenMode =
  | 'home'
  | 'challenge_intro'
  | 'play'
  | 'result'
  | 'challenge_result'
  | 'invalid_challenge'
  | 'zen'
  | 'daejanggeum_play'
  | 'daejanggeum_result'
  | 'mission_list'
  | 'mission_play'
  | 'mission_result';
