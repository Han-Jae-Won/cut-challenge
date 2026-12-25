import type { FoodObjectDef, LineSegment, Point } from './types';

function tracePolygon(ctx: CanvasRenderingContext2D, pts: Point[], scale: number): void {
  if (pts.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x * scale, pts[0].y * scale);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x * scale, pts[i].y * scale);
  }
  ctx.closePath();
}

/** Builds a huge half-plane clipping polygon on one side of line a -> b */
function traceHalfPlane(
  ctx: CanvasRenderingContext2D,
  line: LineSegment,
  keepSide: 1 | -1,
  scale: number,
): void {
  const dx = line.b.x - line.a.x;
  const dy = line.b.y - line.a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  // Normal pointing to positive crossSide((a->b), p) > 0: (-uy, ux)
  const nx = -uy * keepSide;
  const ny = ux * keepSide;
  const far = 5.5;

  const p1 = { x: line.a.x - ux * far, y: line.a.y - uy * far };
  const p2 = { x: line.b.x + ux * far, y: line.b.y + uy * far };
  const p3 = { x: p2.x + nx * far, y: p2.y + ny * far };
  const p4 = { x: p1.x + nx * far, y: p1.y + ny * far };

  ctx.beginPath();
  ctx.moveTo(p1.x * scale, p1.y * scale);
  ctx.lineTo(p2.x * scale, p2.y * scale);
  ctx.lineTo(p3.x * scale, p3.y * scale);
  ctx.lineTo(p4.x * scale, p4.y * scale);
  ctx.closePath();
}

/** Renders food-specific inner surface textures, seeds, icing, holes, or grill lines */
function drawFoodSurface(
  ctx: CanvasRenderingContext2D,
  obj: FoodObjectDef,
  scale: number,
): void {
  const { palette, style } = obj;

  if (style === 'watermelon') {
    // Outer green rind already filled underneath; draw white pith + vibrant red flesh
    ctx.beginPath();
    ctx.arc(0, 0, scale * 0.77, 0, Math.PI * 2);
    ctx.fillStyle = palette.mid ?? '#f3f7e8';
    ctx.fill();

    const grad = ctx.createRadialGradient(
      -scale * 0.16,
      -scale * 0.18,
      scale * 0.08,
      0,
      0,
      scale * 0.72,
    );
    grad.addColorStop(0, palette.fleshLight);
    grad.addColorStop(0.75, palette.flesh);
    grad.addColorStop(1, '#d93838');
    ctx.beginPath();
    ctx.arc(0, 0, scale * 0.71, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    // Subtle crisp seeds arranged in two organic rings
    ctx.fillStyle = palette.seed ?? '#241f1b';
    const innerRing = 6;
    for (let i = 0; i < innerRing; i++) {
      const a = (i / innerRing) * Math.PI * 2 + 0.3;
      const sx = Math.cos(a) * scale * 0.28;
      const sy = Math.sin(a) * scale * 0.27;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(a + Math.PI * 0.5);
      ctx.beginPath();
      ctx.ellipse(0, 0, scale * 0.025, scale * 0.044, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    const outerRing = 10;
    for (let i = 0; i < outerRing; i++) {
      const a = (i / outerRing) * Math.PI * 2;
      const sx = Math.cos(a) * scale * 0.5;
      const sy = Math.sin(a) * scale * 0.49;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(a + Math.PI * 0.5);
      ctx.beginPath();
      ctx.ellipse(0, 0, scale * 0.025, scale * 0.046, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    return;
  }

  if (style === 'cake') {
    const grad = ctx.createRadialGradient(
      -scale * 0.2,
      -scale * 0.22,
      scale * 0.08,
      0,
      0,
      scale * 0.85,
    );
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.7, '#fff3e2');
    grad.addColorStop(1, '#ecd6bc');
    ctx.fillStyle = grad;
    ctx.fillRect(-scale, -scale, scale * 2, scale * 2);

    // Cream swirl ring
    ctx.strokeStyle = 'rgba(235, 210, 180, 0.7)';
    ctx.lineWidth = scale * 0.06;
    ctx.beginPath();
    ctx.arc(0, 0, scale * 0.62, 0, Math.PI * 2);
    ctx.stroke();

    // Rosette dollops & strawberries around ring
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rx = Math.cos(a) * scale * 0.58;
      const ry = Math.sin(a) * scale * 0.58;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(rx, ry, scale * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ead9c4';
      ctx.lineWidth = scale * 0.015;
      ctx.stroke();

      if (i % 2 === 0) {
        ctx.fillStyle = '#e54558';
        ctx.beginPath();
        ctx.arc(rx, ry - scale * 0.01, scale * 0.068, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff98a4';
        ctx.beginPath();
        ctx.arc(rx - scale * 0.02, ry - scale * 0.03, scale * 0.018, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Center strawberry
    ctx.fillStyle = '#df3d50';
    ctx.beginPath();
    ctx.arc(0, 0, scale * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3d8f4f';
    ctx.beginPath();
    ctx.ellipse(0, -scale * 0.02, scale * 0.06, scale * 0.028, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, -scale * 0.02, scale * 0.06, scale * 0.028, -0.4, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (style === 'cheese') {
    const grad = ctx.createLinearGradient(-scale, -scale * 0.6, scale, scale * 0.5);
    grad.addColorStop(0, palette.fleshLight);
    grad.addColorStop(0.55, palette.flesh);
    grad.addColorStop(1, '#efb124');
    ctx.fillStyle = grad;
    ctx.fillRect(-scale, -scale, scale * 2, scale * 2);

    // Classic Swiss cheese holes with inner shadow
    const holes = [
      { x: -0.42, y: 0.22, r: 0.14 },
      { x: 0.12, y: -0.1, r: 0.16 },
      { x: 0.44, y: 0.22, r: 0.12 },
      { x: -0.08, y: 0.28, r: 0.08 },
      { x: 0.36, y: -0.28, r: 0.09 },
      { x: -0.62, y: 0.04, r: 0.07 },
    ];
    for (const h of holes) {
      ctx.fillStyle = '#da9313';
      ctx.beginPath();
      ctx.arc(h.x * scale, h.y * scale, h.r * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f2b830';
      ctx.beginPath();
      ctx.arc(
        (h.x + h.r * 0.18) * scale,
        (h.y + h.r * 0.18) * scale,
        h.r * 0.82 * scale,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    return;
  }

  if (style === 'tofu') {
    const grad = ctx.createLinearGradient(-scale * 0.8, -scale * 0.5, scale * 0.8, scale * 0.5);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.65, palette.flesh);
    grad.addColorStop(1, '#e8e0cf');
    ctx.fillStyle = grad;
    ctx.fillRect(-scale, -scale, scale * 2, scale * 2);

    // Soft mold indentation lines on silken tofu
    ctx.strokeStyle = 'rgba(202, 190, 168, 0.45)';
    ctx.lineWidth = scale * 0.018;
    for (let x = -0.4; x <= 0.4; x += 0.4) {
      ctx.beginPath();
      ctx.moveTo(x * scale, -scale * 0.55);
      ctx.lineTo(x * scale, scale * 0.55);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-scale * 0.8, 0);
    ctx.lineTo(scale * 0.8, 0);
    ctx.stroke();
    return;
  }

  if (style === 'banana') {
    const grad = ctx.createLinearGradient(0, -scale * 0.4, 0, scale * 0.6);
    grad.addColorStop(0, palette.fleshLight);
    grad.addColorStop(0.55, palette.flesh);
    grad.addColorStop(1, '#dfad0c');
    ctx.fillStyle = grad;
    ctx.fillRect(-scale, -scale, scale * 2, scale * 2);

    // Subtle ridge line along curve
    ctx.strokeStyle = 'rgba(182, 134, 8, 0.35)';
    ctx.lineWidth = scale * 0.025;
    ctx.beginPath();
    ctx.arc(0, -0.78 * scale, 1.15 * scale, Math.PI * 0.22, Math.PI * 0.78);
    ctx.stroke();

    // Brown tip & stem
    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.arc(-0.92 * scale, -0.1 * scale, scale * 0.09, 0, Math.PI * 2);
    ctx.arc(0.92 * scale, -0.1 * scale, scale * 0.11, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (style === 'carrot') {
    const grad = ctx.createLinearGradient(0, -scale * 0.45, 0, scale * 0.45);
    grad.addColorStop(0, palette.fleshLight);
    grad.addColorStop(0.5, palette.flesh);
    grad.addColorStop(1, '#cc4e12');
    ctx.fillStyle = grad;
    ctx.fillRect(-scale, -scale, scale * 2, scale * 2);

    // Horizontal organic carrot grooves
    ctx.strokeStyle = 'rgba(165, 58, 8, 0.35)';
    ctx.lineWidth = scale * 0.022;
    ctx.lineCap = 'round';
    const marks = [
      { x: -0.62, y: -0.15, h: 0.2 },
      { x: -0.35, y: 0.05, h: 0.22 },
      { x: -0.05, y: -0.19, h: 0.24 },
      { x: 0.22, y: 0.02, h: 0.18 },
      { x: 0.48, y: -0.12, h: 0.15 },
      { x: 0.68, y: 0.02, h: 0.11 },
    ];
    for (const m of marks) {
      ctx.beginPath();
      ctx.moveTo(m.x * scale, m.y * scale);
      ctx.lineTo(m.x * scale, (m.y + m.h) * scale);
      ctx.stroke();
    }
    return;
  }

  if (style === 'bread') {
    // Rich golden crust already drawn as background fill; paint soft crumb inside
    const grad = ctx.createLinearGradient(0, -scale * 0.6, 0, scale * 0.6);
    grad.addColorStop(0, palette.fleshLight);
    grad.addColorStop(1, '#f0d8ad');
    ctx.fillStyle = grad;

    ctx.save();
    ctx.scale(0.89, 0.86);
    tracePolygon(ctx, obj.outline, scale);
    ctx.fill();
    ctx.restore();

    // Subtle bread air pockets
    ctx.fillStyle = 'rgba(204, 169, 118, 0.28)';
    const pores = [
      { x: -0.45, y: 0.08, r: 0.045 },
      { x: -0.12, y: -0.18, r: 0.05 },
      { x: 0.25, y: 0.14, r: 0.04 },
      { x: 0.48, y: -0.05, r: 0.045 },
      { x: -0.22, y: 0.28, r: 0.035 },
      { x: 0.08, y: 0.02, r: 0.035 },
    ];
    for (const p of pores) {
      ctx.beginPath();
      ctx.arc(p.x * scale, p.y * scale, p.r * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (style === 'sausage') {
    const grad = ctx.createLinearGradient(0, -scale * 0.35, 0, scale * 0.35);
    grad.addColorStop(0, palette.fleshLight);
    grad.addColorStop(0.55, palette.flesh);
    grad.addColorStop(1, '#9f2e1f');
    ctx.fillStyle = grad;
    ctx.fillRect(-scale, -scale, scale * 2, scale * 2);

    // Glossy highlight strip
    ctx.strokeStyle = 'rgba(255, 225, 212, 0.38)';
    ctx.lineWidth = scale * 0.07;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 1.16 * scale, 1.32 * scale, Math.PI * 1.32, Math.PI * 1.68);
    ctx.stroke();

    // Grill score marks
    ctx.strokeStyle = 'rgba(92, 24, 15, 0.55)';
    ctx.lineWidth = scale * 0.032;
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.28 * scale;
      ctx.beginPath();
      ctx.moveTo(x - scale * 0.07, -scale * 0.19);
      ctx.lineTo(x + scale * 0.07, scale * 0.12);
      ctx.stroke();
    }
    return;
  }

  if (style === 'orange') {
    // White pith ring + vibrant segmented citrus flesh
    ctx.beginPath();
    ctx.arc(0, 0, scale * 0.69, 0, Math.PI * 2);
    ctx.fillStyle = palette.mid ?? '#fff5df';
    ctx.fill();

    const grad = ctx.createRadialGradient(
      -scale * 0.12,
      -scale * 0.14,
      scale * 0.06,
      0,
      0,
      scale * 0.65,
    );
    grad.addColorStop(0, palette.fleshLight);
    grad.addColorStop(0.65, palette.flesh);
    grad.addColorStop(1, '#e8780f');
    ctx.beginPath();
    ctx.arc(0, 0, scale * 0.63, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    // 8 citrus segments
    ctx.strokeStyle = 'rgba(255, 246, 224, 0.85)';
    ctx.lineWidth = scale * 0.028;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * scale * 0.64, Math.sin(a) * scale * 0.64);
      ctx.stroke();
    }

    // Center core dot
    ctx.beginPath();
    ctx.arc(0, 0, scale * 0.085, 0, Math.PI * 2);
    ctx.fillStyle = '#fff6df';
    ctx.fill();
    return;
  }

  if (style === 'jelly') {
    const grad = ctx.createRadialGradient(
      -scale * 0.18,
      -scale * 0.22,
      scale * 0.06,
      0,
      0,
      scale * 0.78,
    );
    grad.addColorStop(0, '#ffd4df');
    grad.addColorStop(0.45, palette.fleshLight);
    grad.addColorStop(0.85, palette.flesh);
    grad.addColorStop(1, '#d64166');
    ctx.fillStyle = grad;
    ctx.fillRect(-scale, -scale, scale * 2, scale * 2);

    // Glossy translucent shine highlights
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-scale * 0.28, -scale * 0.2, scale * 0.22, scale * 0.085, -0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.arc(scale * 0.3, -scale * 0.14, scale * 0.055, 0, Math.PI * 2);
    ctx.fill();

    // Cute subtle cream swirl ring on top
    ctx.strokeStyle = 'rgba(255, 232, 238, 0.5)';
    ctx.lineWidth = scale * 0.04;
    ctx.beginPath();
    ctx.ellipse(0, 0, scale * 0.44, scale * 0.28, 0, 0, Math.PI * 2);
    ctx.stroke();
    return;
  }

  if (style === 'avocado') {
    const grad = ctx.createRadialGradient(0, scale * 0.08, scale * 0.08, 0, 0, scale * 0.78);
    grad.addColorStop(0, '#e0ea9c');
    grad.addColorStop(0.65, '#a4c45c');
    grad.addColorStop(1, '#587833');
    ctx.fillStyle = grad;
    ctx.fillRect(-scale, -scale, scale * 2, scale * 2);

    // Rich glossy brown avocado pit
    const pg = ctx.createRadialGradient(-scale * 0.07, scale * 0.14, scale * 0.03, 0, scale * 0.2, scale * 0.27);
    pg.addColorStop(0, '#9c6842');
    pg.addColorStop(1, '#4f2f18');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(0, scale * 0.2, scale * 0.25, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (style === 'pizza') {
    ctx.fillStyle = '#c43b2e';
    ctx.fillRect(-scale, -scale, scale * 2, scale * 2);

    // Golden cheese blanket inside crust
    ctx.fillStyle = '#f2c85b';
    ctx.beginPath();
    ctx.moveTo(0, -scale * 0.7);
    ctx.lineTo(scale * 0.65, scale * 0.48);
    ctx.lineTo(-scale * 0.65, scale * 0.48);
    ctx.closePath();
    ctx.fill();

    // Thick golden crust arc at bottom
    ctx.strokeStyle = '#c78436';
    ctx.lineWidth = scale * 0.24;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-scale * 0.74, scale * 0.58);
    ctx.quadraticCurveTo(0, scale * 0.76, scale * 0.74, scale * 0.58);
    ctx.stroke();

    // Pepperoni slices
    ctx.fillStyle = '#b52e23';
    for (const pep of [
      { x: -0.18, y: 0.26, r: 0.13 },
      { x: 0.22, y: 0.24, r: 0.12 },
      { x: 0.02, y: -0.12, r: 0.11 },
    ]) {
      ctx.beginPath();
      ctx.arc(pep.x * scale, pep.y * scale, pep.r * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (style === 'macaron') {
    const grad = ctx.createRadialGradient(-scale * 0.2, -scale * 0.2, scale * 0.06, 0, 0, scale * 0.8);
    grad.addColorStop(0, '#fae0e8');
    grad.addColorStop(0.65, '#e2a3b8');
    grad.addColorStop(1, '#bd758d');
    ctx.fillStyle = grad;
    ctx.fillRect(-scale, -scale, scale * 2, scale * 2);

    ctx.strokeStyle = 'rgba(255, 250, 245, 0.5)';
    ctx.lineWidth = scale * 0.04;
    ctx.beginPath();
    ctx.arc(0, 0, scale * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    return;
  }

  if (style === 'gimbap') {
    // Seaweed rim -> white rice -> colorful fillings
    ctx.fillStyle = '#1f2620';
    ctx.fillRect(-scale, -scale, scale * 2, scale * 2);

    ctx.fillStyle = '#f5f2ea';
    ctx.beginPath();
    ctx.arc(0, 0, scale * 0.68, 0, Math.PI * 2);
    ctx.fill();

    // Inner fillings: danmuji yellow, spinach green, carrot orange, crab red, egg
    const fillings = [
      { x: -0.16, y: -0.14, r: 0.16, c: '#ecc236' },
      { x: 0.18, y: -0.12, r: 0.15, c: '#3f7d41' },
      { x: -0.18, y: 0.16, r: 0.14, c: '#d96926' },
      { x: 0.16, y: 0.15, r: 0.15, c: '#d4493b' },
      { x: 0.0, y: 0.02, r: 0.12, c: '#6e4f35' },
    ];
    for (const f of fillings) {
      ctx.fillStyle = f.c;
      ctx.beginPath();
      ctx.arc(f.x * scale, f.y * scale, f.r * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawHalf(
  ctx: CanvasRenderingContext2D,
  obj: FoodObjectDef,
  scale: number,
  clipLine: LineSegment | null,
  clipSide: 1 | -1,
  offsetX: number,
  offsetY: number,
  rotRad: number,
  span: [Point, Point] | null,
): void {
  const depth = obj.thickness * scale;
  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.rotate(rotRad);

  // Soft drop shadow beneath extruded piece
  ctx.save();
  ctx.translate(depth * 0.22, depth * 1.18);
  if (clipLine) {
    traceHalfPlane(ctx, clipLine, clipSide, scale);
    ctx.clip();
  }
  tracePolygon(ctx, obj.outline, scale);
  ctx.fillStyle = 'rgba(54, 38, 22, 0.22)';
  ctx.fill();
  ctx.restore();

  // Extruded 2.5D side body
  ctx.save();
  ctx.translate(0, depth * 0.72);
  if (clipLine) {
    traceHalfPlane(ctx, clipLine, clipSide, scale);
    ctx.clip();
  }
  tracePolygon(ctx, obj.outline, scale);
  ctx.fillStyle = obj.palette.outerDark;
  ctx.fill();
  ctx.restore();

  // Main top face clipped to outline & half-plane
  ctx.save();
  if (clipLine) {
    traceHalfPlane(ctx, clipLine, clipSide, scale);
    ctx.clip();
  }
  tracePolygon(ctx, obj.outline, scale);
  ctx.fillStyle = obj.palette.outer;
  ctx.fill();
  ctx.save();
  ctx.clip();
  drawFoodSurface(ctx, obj, scale);
  ctx.restore();

  // Crisp subtle outer rim
  tracePolygon(ctx, obj.outline, scale);
  ctx.strokeStyle = 'rgba(35, 25, 16, 0.2)';
  ctx.lineWidth = Math.max(1.5, scale * 0.018);
  ctx.stroke();
  ctx.restore();

  // Highlighted fresh cut edge seam inside the split
  if (clipLine && span) {
    const [p1, p2] = span;
    ctx.save();
    tracePolygon(ctx, obj.outline, scale);
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(p1.x * scale, p1.y * scale);
    ctx.lineTo(p2.x * scale, p2.y * scale);
    ctx.strokeStyle = obj.palette.cutFace;
    ctx.lineWidth = Math.max(4, scale * 0.048);
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = Math.max(1.8, scale * 0.018);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

export interface RenderObjectOptions {
  obj: FoodObjectDef;
  scale: number;
  baseRotationDeg?: number;
  cutLine?: LineSegment | null;
  span?: [Point, Point] | null;
  /** 0 = intact, 1 = fully split apart */
  splitProgress?: number;
  /** Unit normal pointing from positive/negative side split direction */
  splitNormal?: Point;
}

/**
 * Renders the 2.5D food object centered at (0, 0) in current canvas transform.
 */
export function renderFoodObject(
  ctx: CanvasRenderingContext2D,
  opts: RenderObjectOptions,
): void {
  const {
    obj,
    scale,
    baseRotationDeg = obj.defaultAngle,
    cutLine = null,
    span = null,
    splitProgress = 0,
    splitNormal = { x: 1, y: 0 },
  } = opts;

  ctx.save();
  ctx.rotate((baseRotationDeg * Math.PI) / 180);

  if (!cutLine || splitProgress <= 0.001) {
    // Carrot leaf accent behind intact carrot
    if (obj.style === 'carrot') {
      ctx.save();
      ctx.translate(-scale * 0.96, 0);
      ctx.fillStyle = '#3d8f4a';
      for (const a of [-0.48, 0, 0.48]) {
        ctx.save();
        ctx.rotate(a);
        ctx.beginPath();
        ctx.ellipse(-scale * 0.14, 0, scale * 0.18, scale * 0.065, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
    drawHalf(ctx, obj, scale, null, 1, 0, 0, 0, null);
    ctx.restore();
    return;
  }

  // Determine which half-plane aligns with +splitNormal
  const ldx = cutLine.b.x - cutLine.a.x;
  const ldy = cutLine.b.y - cutLine.a.y;
  const len = Math.hypot(ldx, ldy) || 1;
  const posNx = -ldy / len;
  const posNy = ldx / len;
  const dot = posNx * splitNormal.x + posNy * splitNormal.y;
  const rightSide: 1 | -1 = dot >= 0 ? 1 : -1;
  const leftSide: 1 | -1 = rightSide === 1 ? -1 : 1;

  const eased = 1 - Math.pow(1 - Math.min(1, splitProgress), 3);
  const gap = scale * 0.18 * eased;
  const tilt = 0.055 * eased;

  drawHalf(
    ctx,
    obj,
    scale,
    cutLine,
    leftSide,
    -splitNormal.x * gap,
    -splitNormal.y * gap,
    -tilt,
    span,
  );
  drawHalf(
    ctx,
    obj,
    scale,
    cutLine,
    rightSide,
    splitNormal.x * gap,
    splitNormal.y * gap,
    tilt,
    span,
  );

  ctx.restore();
}
