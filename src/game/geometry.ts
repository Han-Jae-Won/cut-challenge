import type { CutResult, LineSegment, Point } from './types';

const EPS = 1e-7;

/**
 * Signed distance side value of point p relative to directed line a -> b.
 * Positive values lie on one half-plane, negative on the other.
 */
export function crossSide(a: Point, b: Point, p: Point): number {
  return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
}

/** Intersection of segment p1->p2 with infinite line a->b */
function intersectLine(p1: Point, p2: Point, a: Point, b: Point): Point {
  const d1 = crossSide(a, b, p1);
  const d2 = crossSide(a, b, p2);
  const denom = d1 - d2;
  if (Math.abs(denom) < EPS) {
    return { x: (p1.x + p2.x) * 0.5, y: (p1.y + p2.y) * 0.5 };
  }
  const t = d1 / denom;
  return {
    x: p1.x + (p2.x - p1.x) * t,
    y: p1.y + (p2.y - p1.y) * t,
  };
}

/**
 * Clips a convex polygon against a half-plane defined by directed line a -> b.
 * When keepPositive is true, keeps points with crossSide(a, b, p) >= 0.
 */
export function clipConvexPolygon(
  poly: Point[],
  a: Point,
  b: Point,
  keepPositive: boolean,
): Point[] {
  if (poly.length < 3) return [];
  const sign = keepPositive ? 1 : -1;
  const output: Point[] = [];

  for (let i = 0; i < poly.length; i++) {
    const curr = poly[i];
    const prev = poly[(i + poly.length - 1) % poly.length];
    const currVal = crossSide(a, b, curr) * sign;
    const prevVal = crossSide(a, b, prev) * sign;
    const currInside = currVal >= -EPS;
    const prevInside = prevVal >= -EPS;

    if (currInside) {
      if (!prevInside) {
        output.push(intersectLine(prev, curr, a, b));
      }
      output.push(curr);
    } else if (prevInside) {
      output.push(intersectLine(prev, curr, a, b));
    }
  }

  return output.length >= 3 ? output : [];
}

/** Signed area via shoelace formula (positive for CCW) */
export function polygonSignedArea(poly: Point[]): number {
  if (poly.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const p1 = poly[i];
    const p2 = poly[(i + 1) % poly.length];
    sum += p1.x * p2.y - p2.x * p1.y;
  }
  return sum * 0.5;
}

export function polygonArea(poly: Point[]): number {
  return Math.abs(polygonSignedArea(poly));
}

export function polygonCentroid(poly: Point[]): { x: number; y: number; area: number } {
  const signedArea = polygonSignedArea(poly);
  const absArea = Math.abs(signedArea);
  if (absArea < EPS) {
    const avg = poly.reduce(
      (acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }),
      { x: 0, y: 0 },
    );
    const n = Math.max(poly.length, 1);
    return { x: avg.x / n, y: avg.y / n, area: 0 };
  }

  let cx = 0;
  let cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const p1 = poly[i];
    const p2 = poly[(i + 1) % poly.length];
    const factor = p1.x * p2.y - p2.x * p1.y;
    cx += (p1.x + p2.x) * factor;
    cy += (p1.y + p2.y) * factor;
  }
  const denom = 6 * signedArea;
  return { x: cx / denom, y: cy / denom, area: absArea };
}

function combineCentroids(polys: Point[][]): { point: Point; totalArea: number } {
  let totalArea = 0;
  let sx = 0;
  let sy = 0;
  for (const poly of polys) {
    const c = polygonCentroid(poly);
    if (c.area > EPS) {
      totalArea += c.area;
      sx += c.x * c.area;
      sy += c.y * c.area;
    }
  }
  if (totalArea < EPS) {
    return { point: { x: 0, y: 0 }, totalArea: 0 };
  }
  return {
    point: { x: sx / totalArea, y: sy / totalArea },
    totalArea,
  };
}

/** Rotate a point around origin by radians */
export function rotatePoint(p: Point, angleRad: number): Point {
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
}

/** Distance between two points */
export function dist(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/** Computes intersection span of an infinite line against a polygon outline */
export function lineOutlineSpan(outline: Point[], line: LineSegment): [Point, Point] | null {
  const dx = line.b.x - line.a.x;
  const dy = line.b.y - line.a.y;
  const len = Math.hypot(dx, dy);
  if (len < EPS) return null;
  const ux = dx / len;
  const uy = dy / len;

  const hits: { t: number; p: Point }[] = [];
  for (let i = 0; i < outline.length; i++) {
    const p1 = outline[i];
    const p2 = outline[(i + 1) % outline.length];
    const s1 = crossSide(line.a, line.b, p1);
    const s2 = crossSide(line.a, line.b, p2);
    if ((s1 >= -EPS && s2 <= EPS) || (s1 <= EPS && s2 >= -EPS)) {
      if (Math.abs(s1 - s2) < EPS) continue;
      const hit = intersectLine(p1, p2, line.a, line.b);
      const t = (hit.x - line.a.x) * ux + (hit.y - line.a.y) * uy;
      hits.push({ t, p: hit });
    }
  }
  if (hits.length < 2) return null;
  hits.sort((u, v) => u.t - v.t);
  return [hits[0].p, hits[hits.length - 1].p];
}

/**
 * Evaluates a cut line in normalized object coordinates against convexParts.
 * Returns null if the swipe is too short or does not meaningfully split the object.
 */
export function evaluateCut(
  convexParts: Point[][],
  outline: Point[],
  line: LineSegment,
): { result: CutResult; leftPolys: Point[][]; rightPolys: Point[][] } | null {
  if (dist(line.a, line.b) < 0.28) {
    return null;
  }

  const posPolys: Point[][] = [];
  const negPolys: Point[][] = [];

  for (const part of convexParts) {
    const pos = clipConvexPolygon(part, line.a, line.b, true);
    const neg = clipConvexPolygon(part, line.a, line.b, false);
    if (pos.length >= 3) posPolys.push(pos);
    if (neg.length >= 3) negPolys.push(neg);
  }

  const posInfo = combineCentroids(posPolys);
  const negInfo = combineCentroids(negPolys);
  const totalArea = posInfo.totalArea + negInfo.totalArea;

  if (totalArea < EPS) return null;

  const posRatio = posInfo.totalArea / totalArea;
  const negRatio = negInfo.totalArea / totalArea;

  // Reject grazing cuts that don't really slice the object
  if (posRatio < 0.01 || negRatio < 0.01) {
    return null;
  }

  // Decide which side is "left" intuitively for the player
  const dxCentroid = posInfo.point.x - negInfo.point.x;
  const posIsLeft =
    Math.abs(dxCentroid) > 0.02
      ? dxCentroid < 0
      : posInfo.point.y < negInfo.point.y;

  const leftPolys = posIsLeft ? posPolys : negPolys;
  const rightPolys = posIsLeft ? negPolys : posPolys;
  const leftInfo = posIsLeft ? posInfo : negInfo;
  const rightInfo = posIsLeft ? negInfo : posInfo;

  const exactLeftRatio = leftInfo.totalArea / totalArea;
  const leftPct = Math.round(exactLeftRatio * 1000) / 10;
  const rightPct = Math.round((100 - leftPct) * 10) / 10;

  // Unit normal perpendicular to cut line pointing from left centroid -> right centroid
  const ldx = line.b.x - line.a.x;
  const ldy = line.b.y - line.a.y;
  const llen = Math.hypot(ldx, ldy) || 1;
  let nx = -ldy / llen;
  let ny = ldx / llen;
  const toRightX = rightInfo.point.x - leftInfo.point.x;
  const toRightY = rightInfo.point.y - leftInfo.point.y;
  if (nx * toRightX + ny * toRightY < 0) {
    nx = -nx;
    ny = -ny;
  }

  const span = lineOutlineSpan(outline, line) ?? [line.a, line.b];
  const cutMidpoint = {
    x: (span[0].x + span[1].x) * 0.5,
    y: (span[0].y + span[1].y) * 0.5,
  };

  return {
    result: {
      line,
      leftPct,
      rightPct,
      exactLeftRatio,
      leftCentroid: leftInfo.point,
      rightCentroid: rightInfo.point,
      normal: { x: nx, y: ny },
      cutMidpoint,
      intersectionSpan: span,
    },
    leftPolys,
    rightPolys,
  };
}

/**
 * Helper: builds a smooth regular/elliptical convex polygon.
 */
export function makeEllipsePolygon(
  rx: number,
  ry: number,
  segments = 32,
  cy = 0,
): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i < segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    pts.push({
      x: Math.cos(theta) * rx,
      y: Math.sin(theta) * ry + cy,
    });
  }
  return pts;
}

/**
 * Helper: builds a rounded rectangle convex polygon.
 */
export function makeRoundedRectPolygon(
  w: number,
  h: number,
  r: number,
  cornerSegs = 6,
): Point[] {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const cr = Math.min(r, hw, hh);
  const corners = [
    { cx: hw - cr, cy: hh - cr, start: 0 },
    { cx: -hw + cr, cy: hh - cr, start: Math.PI * 0.5 },
    { cx: -hw + cr, cy: -hh + cr, start: Math.PI },
    { cx: hw - cr, cy: -hh + cr, start: Math.PI * 1.5 },
  ];
  const pts: Point[] = [];
  for (const c of corners) {
    for (let i = 0; i <= cornerSegs; i++) {
      const theta = c.start + (i / cornerSegs) * (Math.PI * 0.5);
      pts.push({
        x: c.cx + Math.cos(theta) * cr,
        y: c.cy + Math.sin(theta) * cr,
      });
    }
  }
  return pts;
}

/**
 * Helper: builds a curved thick arc outline and its convex quad decomposition.
 * Great for Stage 2 objects like banana & sausage!
 */
export function makeCurvedTube(
  startAngle: number,
  endAngle: number,
  radius: number,
  halfWidthFn: (t: number) => number,
  steps = 16,
  yOffset = 0,
): { outline: Point[]; convexParts: Point[][] } {
  const outerPts: Point[] = [];
  const innerPts: Point[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = startAngle + (endAngle - startAngle) * t;
    const hw = halfWidthFn(t);
    const cx = Math.cos(angle) * radius;
    const cy = Math.sin(angle) * radius + yOffset;
    const nx = Math.cos(angle);
    const ny = Math.sin(angle);
    outerPts.push({ x: cx + nx * hw, y: cy + ny * hw });
    innerPts.push({ x: cx - nx * hw, y: cy - ny * hw });
  }

  const convexParts: Point[][] = [];
  for (let i = 0; i < steps; i++) {
    const quad: Point[] = [
      outerPts[i],
      outerPts[i + 1],
      innerPts[i + 1],
      innerPts[i],
    ];
    if (polygonArea(quad) > EPS) {
      convexParts.push(quad);
    }
  }

  const outline = [...outerPts, ...innerPts.reverse()];
  return { outline, convexParts };
}
