import * as THREE from 'three';
import type { FoodObjectDef } from './types';

function makeCanvas(size = 512): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Realistic warm oak/walnut cutting board albedo + subtle bump texture */
export function createWoodBoardTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const { canvas: cAlbedo, ctx: a } = makeCanvas(size);
  const { canvas: cBump, ctx: b } = makeCanvas(size);

  // Subtle plank base gradient
  const base = a.createLinearGradient(0, 0, 0, size);
  base.addColorStop(0, '#c8a67d');
  base.addColorStop(0.32, '#c29d71');
  base.addColorStop(0.55, '#cfa97e');
  base.addColorStop(0.82, '#bc966a');
  base.addColorStop(1, '#c59f74');
  a.fillStyle = base;
  a.fillRect(0, 0, size, size);

  b.fillStyle = '#808080';
  b.fillRect(0, 0, size, size);

  // Horizontal butcher-block plank seams (very subtle, architectural)
  for (const py of [128, 256, 384]) {
    a.fillStyle = 'rgba(92, 62, 34, 0.14)';
    a.fillRect(0, py - 1, size, 2);
    b.fillStyle = 'rgba(40, 40, 40, 0.45)';
    b.fillRect(0, py - 1, size, 2);
  }

  // Fine organic wood grain fibers
  for (let i = 0; i < 240; i++) {
    const y = (i / 240) * size + Math.sin(i * 1.7) * 2.5;
    const alpha = 0.03 + (i % 5) * 0.012;
    const dark = i % 2 === 0;
    a.strokeStyle = dark
      ? `rgba(88, 57, 29, ${alpha})`
      : `rgba(246, 224, 192, ${alpha * 0.7})`;
    a.lineWidth = 0.8 + (i % 3) * 0.55;
    a.beginPath();
    a.moveTo(0, y);
    a.bezierCurveTo(
      size * 0.3,
      y + Math.sin(i * 0.3) * 7,
      size * 0.7,
      y - Math.cos(i * 0.25) * 6,
      size,
      y + Math.sin(i * 0.2) * 3,
    );
    a.stroke();

    b.strokeStyle = dark ? 'rgba(65,65,65,0.22)' : 'rgba(170,170,170,0.18)';
    b.lineWidth = 1;
    b.stroke();
  }

  // Subtle carved juice groove border
  const pad = 26;
  a.strokeStyle = 'rgba(84, 55, 28, 0.28)';
  a.lineWidth = 6;
  a.beginPath();
  a.roundRect(pad, pad, size - pad * 2, size - pad * 2, 26);
  a.stroke();

  b.strokeStyle = 'rgba(20, 20, 20, 0.7)';
  b.lineWidth = 7;
  b.beginPath();
  b.roundRect(pad, pad, size - pad * 2, size - pad * 2, 26);
  b.stroke();

  return {
    map: finalizeTexture(cAlbedo, true),
    bumpMap: finalizeTexture(cBump, false),
  };
}

/**
 * Generates an editorial, softly shaded top texture mapped across normalized [-1, 1] object space.
 * Because UVs are assigned directly from world/local XY, both split halves preserve exact alignment!
 */
export function createFoodTopTexture(obj: FoodObjectDef): THREE.CanvasTexture {
  const size = 512;
  const half = size * 0.5;
  const unit = size * 0.5; // maps normalized [-1, 1] -> [0, 512]
  const { canvas, ctx } = makeCanvas(size);

  const p = obj.palette;
  const px = (nx: number) => half + nx * unit;
  const py = (ny: number) => half + ny * unit;

  // Fill with muted rich base tone
  ctx.fillStyle = p.flesh;
  ctx.fillRect(0, 0, size, size);

  if (obj.style === 'watermelon') {
    // Deep forest outer rind edge
    ctx.fillStyle = '#255c37';
    ctx.fillRect(0, 0, size, size);

    // Subtle rind mottling
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(66,138,85,0.22)' : 'rgba(20,52,30,0.22)';
      ctx.beginPath();
      ctx.arc(Math.random() * size, Math.random() * size, 12 + Math.random() * 24, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft creamy pith ring
    ctx.beginPath();
    ctx.arc(half, half, unit * 0.77, 0, Math.PI * 2);
    ctx.fillStyle = '#eef2e1';
    ctx.fill();

    // Rich photographic watermelon pulp gradient (muted natural coral-crimson)
    const grad = ctx.createRadialGradient(half * 0.86, half * 0.84, 18, half, half, unit * 0.74);
    grad.addColorStop(0, '#ec645b');
    grad.addColorStop(0.55, '#d64140');
    grad.addColorStop(0.9, '#b82f31');
    grad.addColorStop(1, '#cf5e5c');
    ctx.beginPath();
    ctx.arc(half, half, unit * 0.72, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    // Fine crystalline pulp grain
    for (let i = 0; i < 420; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * unit * 0.69;
      ctx.fillStyle =
        i % 3 === 0 ? 'rgba(255, 214, 206, 0.14)' : 'rgba(130, 22, 24, 0.12)';
      ctx.beginPath();
      ctx.arc(half + Math.cos(a) * r, half + Math.sin(a) * r, 1 + Math.random() * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Refined teardrop seeds
    const drawSeedRing = (radiusNorm: number, count: number, offset: number) => {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + offset;
        ctx.save();
        ctx.translate(half + Math.cos(a) * unit * radiusNorm, half + Math.sin(a) * unit * radiusNorm);
        ctx.rotate(a + Math.PI * 0.5);
        ctx.fillStyle = 'rgba(25, 19, 17, 0.86)';
        ctx.beginPath();
        ctx.moveTo(0, -11);
        ctx.quadraticCurveTo(6.5, 2, 0, 10);
        ctx.quadraticCurveTo(-6.5, 2, 0, -11);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 238, 225, 0.25)';
        ctx.beginPath();
        ctx.ellipse(-2, -1, 1.5, 3.8, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };
    drawSeedRing(0.28, 6, 0.25);
    drawSeedRing(0.51, 10, 0);
  } else if (obj.style === 'cake') {
    // Artisan cream cake: warm mascarpone ivory with delicate berry glaze ring
    const grad = ctx.createRadialGradient(half * 0.88, half * 0.86, 20, half, half, unit * 0.88);
    grad.addColorStop(0, '#fdf9f2');
    grad.addColorStop(0.68, '#f3e7d4');
    grad.addColorStop(1, '#dfd0b8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle concentric spatula swirl marks
    ctx.strokeStyle = 'rgba(189, 165, 134, 0.25)';
    ctx.lineWidth = 3;
    for (let r = 0.2; r <= 0.78; r += 0.08) {
      ctx.beginPath();
      ctx.arc(half, half, unit * r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Minimalist piped cream ring & delicate raspberry coulis dots
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const rx = half + Math.cos(a) * unit * 0.62;
      const ry = half + Math.sin(a) * unit * 0.62;
      ctx.fillStyle = i % 2 === 0 ? '#fffcf7' : '#b82e3f';
      ctx.beginPath();
      ctx.arc(rx, ry, i % 2 === 0 ? 18 : 11, 0, Math.PI * 2);
      ctx.fill();
      if (i % 2 === 0) {
        ctx.strokeStyle = 'rgba(205, 185, 158, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(255, 220, 224, 0.45)';
        ctx.beginPath();
        ctx.arc(rx - 3, ry - 3, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Subtle dusted cocoa/strawberry center medallion
    ctx.fillStyle = '#c43a4b';
    ctx.beginPath();
    ctx.arc(half, half, unit * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 215, 220, 0.35)';
    ctx.beginPath();
    ctx.ellipse(half - 8, half - 10, 12, 6, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (obj.style === 'cheese') {
    // Aged Emmental / Gruyere warm golden ochre
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#f0ca63');
    grad.addColorStop(0.55, '#e2b144');
    grad.addColorStop(1, '#c9932a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle matte wax-rind speckle
    for (let i = 0; i < 220; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,244,204,0.12)' : 'rgba(130,88,16,0.08)';
      ctx.beginPath();
      ctx.arc(Math.random() * size, Math.random() * size, 1.5 + Math.random() * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Realistic softly shaded Swiss cheese eyes
    const eyes = [
      { x: -0.4, y: 0.2, r: 0.13 },
      { x: 0.13, y: -0.1, r: 0.15 },
      { x: 0.44, y: 0.22, r: 0.11 },
      { x: -0.08, y: 0.3, r: 0.075 },
      { x: 0.36, y: -0.28, r: 0.085 },
    ];
    for (const e of eyes) {
      const ex = px(e.x);
      const ey = py(e.y);
      const er = e.r * unit;
      const eg = ctx.createRadialGradient(ex - er * 0.22, ey - er * 0.22, 2, ex, ey, er);
      eg.addColorStop(0, '#b87d1a');
      eg.addColorStop(0.75, '#ce9228');
      eg.addColorStop(1, '#e8bc55');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(ex, ey, er, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (obj.style === 'tofu') {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#f7f3ea');
    grad.addColorStop(0.6, '#ece5d6');
    grad.addColorStop(1, '#ded4c0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Fine silken tofu cloth press lines
    ctx.strokeStyle = 'rgba(170, 155, 130, 0.22)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 16; i++) {
      const pos = (i / 16) * size;
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(size, pos);
      ctx.stroke();
    }
  } else if (obj.style === 'orange') {
    // Rich tangerine rind rim
    ctx.fillStyle = '#cf6b12';
    ctx.fillRect(0, 0, size, size);

    ctx.beginPath();
    ctx.arc(half, half, unit * 0.69, 0, Math.PI * 2);
    ctx.fillStyle = '#f5ecd4';
    ctx.fill();

    // Realistic translucent citrus flesh gradient
    const grad = ctx.createRadialGradient(half * 0.9, half * 0.88, 12, half, half, unit * 0.66);
    grad.addColorStop(0, '#f5b841');
    grad.addColorStop(0.55, '#e88b1e');
    grad.addColorStop(1, '#cc670f');
    ctx.beginPath();
    ctx.arc(half, half, unit * 0.64, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    // Delicate juicy vesicle texture strokes
    for (let s = 0; s < 8; s++) {
      const a0 = (s / 8) * Math.PI * 2 + 0.08;
      const a1 = ((s + 1) / 8) * Math.PI * 2 - 0.08;
      for (let i = 0; i < 16; i++) {
        const a = a0 + (i / 16) * (a1 - a0);
        const r0 = unit * (0.14 + (i % 3) * 0.04);
        const r1 = unit * (0.58 - (i % 2) * 0.05);
        ctx.strokeStyle =
          i % 2 === 0 ? 'rgba(255, 224, 150, 0.25)' : 'rgba(182, 82, 8, 0.16)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(half + Math.cos(a) * r0, half + Math.sin(a) * r0);
        ctx.lineTo(half + Math.cos(a) * r1, half + Math.sin(a) * r1);
        ctx.stroke();
      }
    }

    // Fine white membranes
    ctx.strokeStyle = 'rgba(248, 240, 218, 0.92)';
    ctx.lineWidth = 7;
    for (let s = 0; s < 8; s++) {
      const a = (s / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(half, half);
      ctx.lineTo(half + Math.cos(a) * unit * 0.67, half + Math.sin(a) * unit * 0.67);
      ctx.stroke();
    }
    ctx.fillStyle = '#f5ecd4';
    ctx.beginPath();
    ctx.arc(half, half, unit * 0.085, 0, Math.PI * 2);
    ctx.fill();
  } else if (obj.style === 'bread') {
    // Artisan golden sourdough crust border + airy cream crumb inside
    const crustGrad = ctx.createRadialGradient(half, half, unit * 0.4, half, half, unit * 0.95);
    crustGrad.addColorStop(0, '#c27b38');
    crustGrad.addColorStop(1, '#7a4116');
    ctx.fillStyle = crustGrad;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(half, half);
    ctx.scale(0.88, 0.85);
    ctx.translate(-half, -half);
    const crumbGrad = ctx.createLinearGradient(0, 0, 0, size);
    crumbGrad.addColorStop(0, '#f5e4c3');
    crumbGrad.addColorStop(1, '#e6cc9e');
    ctx.fillStyle = crumbGrad;
    ctx.fillRect(0, 0, size, size);
    ctx.restore();

    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = 'rgba(176, 134, 80, 0.2)';
      ctx.beginPath();
      ctx.arc(
        half + (Math.random() - 0.5) * unit * 1.4,
        half + (Math.random() - 0.5) * unit * 0.9,
        1.8 + Math.random() * 6,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  } else if (obj.style === 'banana') {
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, '#e8cb5c');
    grad.addColorStop(0.5, '#d9b536');
    grad.addColorStop(1, '#b88f1c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle organic brown sugar flecks
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = 'rgba(105, 72, 22, 0.24)';
      ctx.beginPath();
      ctx.arc(Math.random() * size, Math.random() * size, 1 + Math.random() * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (obj.style === 'carrot') {
    const grad = ctx.createLinearGradient(0, py(-0.4), 0, py(0.4));
    grad.addColorStop(0, '#e37e3c');
    grad.addColorStop(0.5, '#cf5d1c');
    grad.addColorStop(1, '#9c3e0d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(110, 42, 8, 0.3)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 18; i++) {
      const x = (i / 18) * size;
      ctx.beginPath();
      ctx.moveTo(x, py(-0.35 + (i % 3) * 0.1));
      ctx.lineTo(x + 4, py(-0.08 + (i % 4) * 0.1));
      ctx.stroke();
    }
  } else if (obj.style === 'sausage') {
    const grad = ctx.createLinearGradient(0, py(-0.4), 0, py(0.4));
    grad.addColorStop(0, '#c75a45');
    grad.addColorStop(0.55, '#a83c2a');
    grad.addColorStop(1, '#6f2216');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Crisp char grill lines
    ctx.strokeStyle = 'rgba(54, 15, 10, 0.5)';
    ctx.lineWidth = 10;
    for (let i = -3; i <= 3; i++) {
      const x = px(i * 0.25);
      ctx.beginPath();
      ctx.moveTo(x - 18, py(-0.4));
      ctx.lineTo(x + 18, py(0.4));
      ctx.stroke();
    }
  } else if (obj.style === 'jelly') {
    // Sophisticated ruby-peach glass patisserie glaze
    const grad = ctx.createRadialGradient(half * 0.82, half * 0.8, 12, half, half, unit * 0.9);
    grad.addColorStop(0, '#f7b2be');
    grad.addColorStop(0.48, '#d95875');
    grad.addColorStop(0.9, '#a62f4d');
    grad.addColorStop(1, '#85213a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Soft glass refraction rim highlight
    ctx.strokeStyle = 'rgba(255, 240, 244, 0.35)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(half * 0.88, half * 0.86, unit * 0.38, unit * 0.2, -0.3, Math.PI * 1.1, Math.PI * 1.78);
    ctx.stroke();
  } else if (obj.style === 'avocado') {
    const grad = ctx.createRadialGradient(half, py(0.1), 16, half, half, unit * 0.85);
    grad.addColorStop(0, '#dde69a');
    grad.addColorStop(0.55, '#9dbc56');
    grad.addColorStop(0.92, '#4d6f2d');
    grad.addColorStop(1, '#263d1e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Soft buttery grain + dark polished pit
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(244,250,210,0.14)' : 'rgba(65,92,28,0.08)';
      ctx.beginPath();
      ctx.arc(Math.random() * size, Math.random() * size, 2 + Math.random() * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    const pg = ctx.createRadialGradient(half - 16, py(0.15) - 14, 6, half, py(0.2), unit * 0.26);
    pg.addColorStop(0, '#a37148');
    pg.addColorStop(0.7, '#643d20');
    pg.addColorStop(1, '#3d2310');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(half, py(0.2), unit * 0.25, 0, Math.PI * 2);
    ctx.fill();
  } else if (obj.style === 'pizza') {
    // Baked crust base -> rich marinara -> melted mozzarella -> artisan pepperoni
    ctx.fillStyle = '#c48335';
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = '#a83125';
    ctx.beginPath();
    ctx.moveTo(px(0), py(-0.78));
    ctx.lineTo(px(0.72), py(0.52));
    ctx.lineTo(px(-0.72), py(0.52));
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#eed078';
    ctx.beginPath();
    ctx.moveTo(px(0), py(-0.7));
    ctx.lineTo(px(0.65), py(0.46));
    ctx.lineTo(px(-0.65), py(0.46));
    ctx.closePath();
    ctx.fill();

    // Subtle browned cheese spots
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = 'rgba(182, 118, 28, 0.22)';
      ctx.beginPath();
      ctx.arc(
        half + (Math.random() - 0.5) * unit * 0.9,
        py(0.1) + (Math.random() - 0.5) * unit * 0.7,
        3 + Math.random() * 7,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    // Pepperoni slices
    for (const pep of [
      { x: -0.18, y: 0.24, r: 0.12 },
      { x: 0.2, y: 0.22, r: 0.115 },
      { x: 0.0, y: -0.12, r: 0.105 },
    ]) {
      ctx.fillStyle = '#9e281d';
      ctx.beginPath();
      ctx.arc(px(pep.x), py(pep.y), pep.r * unit, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(240, 180, 150, 0.25)';
      ctx.beginPath();
      ctx.arc(px(pep.x - 0.03), py(pep.y - 0.03), pep.r * unit * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (obj.style === 'macaron') {
    const grad = ctx.createRadialGradient(half * 0.86, half * 0.84, 16, half, half, unit * 0.86);
    grad.addColorStop(0, '#f7dce5');
    grad.addColorStop(0.65, '#dda0b4');
    grad.addColorStop(1, '#b6748a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Fine almond-flour eggshell speckle
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.2)' : 'rgba(130,72,92,0.12)';
      ctx.beginPath();
      ctx.arc(Math.random() * size, Math.random() * size, 1 + Math.random() * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (obj.style === 'gimbap') {
    // Roasted dark nori rim -> textured rice grains -> balanced colorful fillings
    ctx.fillStyle = '#1b221c';
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = '#f2eee4';
    ctx.beginPath();
    ctx.arc(half, half, unit * 0.68, 0, Math.PI * 2);
    ctx.fill();

    // Subtle rice grain texture
    for (let i = 0; i < 180; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = unit * (0.28 + Math.random() * 0.36);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.65)' : 'rgba(205,198,182,0.45)';
      ctx.beginPath();
      ctx.ellipse(half + Math.cos(a) * r, half + Math.sin(a) * r, 7, 3.5, a, 0, Math.PI * 2);
      ctx.fill();
    }

    const fillings = [
      { x: -0.17, y: -0.15, r: 0.16, c: '#e5b832' },
      { x: 0.18, y: -0.12, r: 0.15, c: '#38703b' },
      { x: -0.18, y: 0.16, r: 0.14, c: '#cf6122' },
      { x: 0.17, y: 0.15, r: 0.15, c: '#c44235' },
      { x: 0.0, y: 0.01, r: 0.11, c: '#5e422b' },
    ];
    for (const f of fillings) {
      ctx.fillStyle = f.c;
      ctx.beginPath();
      ctx.arc(px(f.x), py(f.y), f.r * unit, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return finalizeTexture(canvas, true);
}

/** Subtle vertical side-wall color texture for realistic rind/crust depth */
export function createFoodSideTexture(obj: FoodObjectDef): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, obj.palette.outer);
  g.addColorStop(0.6, obj.palette.outerDark);
  g.addColorStop(1, '#2d2118');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle horizontal rind striations
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(0, Math.random() * 256, 256, 2 + Math.random() * 5);
  }
  return finalizeTexture(canvas, true);
}
