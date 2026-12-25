import React, { useEffect, useRef, useState } from 'react';
import {
  clipConvexPolygon,
  dist,
  polygonArea,
  polygonCentroid,
  rotatePoint,
} from '../game/geometry';
import { playChopComboSound } from '../game/sound';
import type { FoodObjectDef, Point } from '../game/types';

interface Shard {
  id: number;
  polys: Point[][];
  offsetX: number; // px relative to board center
  offsetY: number;
  angleRad: number;
  vx: number;
  vy: number;
  vAngle: number;
  area: number;
}

interface SplashParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

interface SlashFlash {
  a: Point;
  b: Point;
  alpha: number;
}

interface FreeSliceBoardProps {
  obj: FoodObjectDef;
  resetKey: number;
  onStatsChange?: (pieceCount: number, totalSlices: number) => void;
  height?: number;
}

const MAX_SHARDS = 56;
const MIN_SHARD_AREA = 0.008;

function tracePoly(ctx: CanvasRenderingContext2D, pts: Point[], scale: number): void {
  if (pts.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x * scale, pts[0].y * scale);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x * scale, pts[i].y * scale);
  }
  ctx.closePath();
}

function shardCentroid(polys: Point[][]): { x: number; y: number; area: number } {
  let totalArea = 0;
  let sx = 0;
  let sy = 0;
  for (const poly of polys) {
    const c = polygonCentroid(poly);
    if (c.area > 1e-6) {
      totalArea += c.area;
      sx += c.x * c.area;
      sy += c.y * c.area;
    }
  }
  if (totalArea < 1e-6) return { x: 0, y: 0, area: 0 };
  return { x: sx / totalArea, y: sy / totalArea, area: totalArea };
}

export const FreeSliceBoard: React.FC<FreeSliceBoardProps> = ({
  obj,
  resetKey,
  onStatsChange,
  height = 410,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const stateRef = useRef({
    nextId: 2,
    shards: [] as Shard[],
    particles: [] as SplashParticle[],
    flashes: [] as SlashFlash[],
    dragStart: null as Point | null,
    dragCurrent: null as Point | null,
    sliceCount: 0,
    shakeTime: 0,
    size: { w: 360, h: height },
  });

  // Reset shards when object or resetKey changes
  useEffect(() => {
    const initialInfo = shardCentroid(obj.convexParts);
    stateRef.current.shards = [
      {
        id: 1,
        polys: obj.convexParts,
        offsetX: 0,
        offsetY: 0,
        angleRad: (obj.defaultAngle * Math.PI) / 180,
        vx: 0,
        vy: 0,
        vAngle: 0,
        area: initialInfo.area,
      },
    ];
    stateRef.current.nextId = 2;
    stateRef.current.particles = [];
    stateRef.current.flashes = [];
    stateRef.current.dragStart = null;
    stateRef.current.dragCurrent = null;
    stateRef.current.sliceCount = 0;
    stateRef.current.shakeTime = 0;
    onStatsChange?.(1, 0);
  }, [obj, resetKey, onStatsChange]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(260, Math.round(rect.width));
      const h = Math.max(280, Math.round(rect.height));
      stateRef.current.size = { w, h };
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(container);

    let rafId = 0;
    let lastTs = performance.now();

    const drawFrame = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const st = stateRef.current;
      const { w, h } = st.size;
      const scale = Math.min(w, h) * 0.34;
      const cx = w * 0.5;
      const cy = h * 0.5;

      // Damped board shake
      let shakeX = 0;
      let shakeY = 0;
      if (st.shakeTime > 0) {
        const elapsed = ts - st.shakeTime;
        if (elapsed < 180) {
          const decay = 1 - elapsed / 180;
          shakeX = Math.sin(elapsed * 0.11) * 5.2 * decay;
          shakeY = Math.cos(elapsed * 0.14) * 3.4 * decay;
        } else {
          st.shakeTime = 0;
        }
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);
      ctx.translate(shakeX, shakeY);

      // Warm wooden board surface
      const pad = 12;
      const br = 28;
      ctx.beginPath();
      ctx.roundRect(pad, pad, w - pad * 2, h - pad * 2, br);
      const boardGrad = ctx.createLinearGradient(0, pad, 0, h - pad);
      boardGrad.addColorStop(0, '#f4e6ce');
      boardGrad.addColorStop(1, '#e7d2b0');
      ctx.fillStyle = boardGrad;
      ctx.fill();

      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(176, 138, 92, 0.14)';
      ctx.lineWidth = 1.5;
      for (let y = pad + 18; y < h - pad; y += 26) {
        ctx.beginPath();
        ctx.moveTo(pad, y);
        ctx.bezierCurveTo(
          w * 0.35,
          y + Math.sin(y * 0.06) * 6,
          w * 0.65,
          y - Math.cos(y * 0.05) * 6,
          w - pad,
          y + 2,
        );
        ctx.stroke();
      }
      ctx.restore();

      ctx.beginPath();
      ctx.roundRect(pad + 10, pad + 10, w - pad * 2 - 20, h - pad * 2 - 20, br - 8);
      ctx.strokeStyle = 'rgba(164, 128, 84, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Physics update & render for every shard
      const depth = Math.max(6, obj.thickness * scale * 0.85);
      const maxX = w * 0.42;
      const maxY = h * 0.41;

      for (const s of st.shards) {
        s.offsetX += s.vx * dt;
        s.offsetY += s.vy * dt;
        s.angleRad += s.vAngle * dt;
        const damp = Math.exp(-5.4 * dt);
        s.vx *= damp;
        s.vy *= damp;
        s.vAngle *= damp;

        // Soft board boundary bounce so pieces stay on the cutting board
        if (s.offsetX > maxX) {
          s.offsetX = maxX;
          s.vx *= -0.45;
        } else if (s.offsetX < -maxX) {
          s.offsetX = -maxX;
          s.vx *= -0.45;
        }
        if (s.offsetY > maxY) {
          s.offsetY = maxY;
          s.vy *= -0.45;
        } else if (s.offsetY < -maxY) {
          s.offsetY = -maxY;
          s.vy *= -0.45;
        }

        // Shadow pass
        ctx.save();
        ctx.translate(cx + s.offsetX + depth * 0.22, cy + s.offsetY + depth * 1.1);
        ctx.rotate(s.angleRad);
        ctx.fillStyle = 'rgba(54, 38, 22, 0.18)';
        for (const poly of s.polys) {
          tracePoly(ctx, poly, scale);
          ctx.fill();
        }
        ctx.restore();

        // Extruded side body pass
        ctx.save();
        ctx.translate(cx + s.offsetX, cy + s.offsetY + depth * 0.65);
        ctx.rotate(s.angleRad);
        ctx.fillStyle = obj.palette.outerDark;
        for (const poly of s.polys) {
          tracePoly(ctx, poly, scale);
          ctx.fill();
        }
        ctx.restore();

        // Top juicy face pass
        ctx.save();
        ctx.translate(cx + s.offsetX, cy + s.offsetY);
        ctx.rotate(s.angleRad);
        for (const poly of s.polys) {
          tracePoly(ctx, poly, scale);
          ctx.fillStyle = obj.palette.flesh;
          ctx.fill();
          ctx.strokeStyle = obj.palette.outer;
          ctx.lineWidth = Math.max(2, scale * 0.028);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.restore();
      }

      // Slash flash lines
      const activeFlashes: SlashFlash[] = [];
      for (const f of st.flashes) {
        f.alpha -= dt * 4.2;
        if (f.alpha <= 0.02) continue;
        ctx.save();
        ctx.strokeStyle = `rgba(255, 255, 255, ${f.alpha})`;
        ctx.lineWidth = 11 * f.alpha;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(f.a.x, f.a.y);
        ctx.lineTo(f.b.x, f.b.y);
        ctx.stroke();
        ctx.restore();
        activeFlashes.push(f);
      }
      st.flashes = activeFlashes;

      // Active blade drag trail
      if (st.dragStart && st.dragCurrent) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 10;
        ctx.shadowColor = 'rgba(255, 190, 80, 0.85)';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(st.dragStart.x, st.dragStart.y);
        ctx.lineTo(st.dragCurrent.x, st.dragCurrent.y);
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#231f1b';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(st.dragStart.x, st.dragStart.y);
        ctx.lineTo(st.dragCurrent.x, st.dragCurrent.y);
        ctx.stroke();
        ctx.restore();
      }

      // Juice / crumb splash particles
      const alive: SplashParticle[] = [];
      for (const p of st.particles) {
        p.life += dt;
        if (p.life >= p.maxLife) continue;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 490 * dt;
        ctx.save();
        ctx.globalAlpha = 1 - p.life / p.maxLife;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        alive.push(p);
      }
      st.particles = alive;

      ctx.restore();
      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [obj]);

  const spawnBurst = (origin: Point, count: number) => {
    const colors = [obj.palette.particle, obj.palette.fleshLight, obj.palette.outer, '#ffffff'];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 85 + Math.random() * 210;
      stateRef.current.particles.push({
        x: origin.x,
        y: origin.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 65,
        size: 3 + Math.random() * 4.5,
        life: 0,
        maxLife: 0.38 + Math.random() * 0.25,
        color: colors[i % colors.length],
      });
    }
    if (stateRef.current.particles.length > 140) {
      stateRef.current.particles.splice(0, stateRef.current.particles.length - 140);
    }
  };

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const performMultiSlice = (aPx: Point, bPx: Point) => {
    const st = stateRef.current;
    if (dist(aPx, bPx) < 28) return;

    const { w, h } = st.size;
    const scale = Math.min(w, h) * 0.34;
    const cx = w * 0.5;
    const cy = h * 0.5;

    const ldx = bPx.x - aPx.x;
    const ldy = bPx.y - aPx.y;
    const llen = Math.hypot(ldx, ldy) || 1;
    const nxPx = -ldy / llen;
    const nyPx = ldx / llen;

    const nextShards: Shard[] = [];
    let didSplitCount = 0;

    for (const s of st.shards) {
      // Transform blade line into this shard's local normalized coordinates
      const localA = rotatePoint(
        { x: (aPx.x - (cx + s.offsetX)) / scale, y: (aPx.y - (cy + s.offsetY)) / scale },
        -s.angleRad,
      );
      const localB = rotatePoint(
        { x: (bPx.x - (cx + s.offsetX)) / scale, y: (bPx.y - (cy + s.offsetY)) / scale },
        -s.angleRad,
      );

      const posPolys: Point[][] = [];
      const negPolys: Point[][] = [];

      for (const poly of s.polys) {
        const pos = clipConvexPolygon(poly, localA, localB, true);
        const neg = clipConvexPolygon(poly, localA, localB, false);
        if (pos.length >= 3 && polygonArea(pos) > 1e-5) posPolys.push(pos);
        if (neg.length >= 3 && polygonArea(neg) > 1e-5) negPolys.push(neg);
      }

      const posInfo = shardCentroid(posPolys);
      const negInfo = shardCentroid(negPolys);
      const canSplit =
        posInfo.area > MIN_SHARD_AREA &&
        negInfo.area > MIN_SHARD_AREA &&
        st.shards.length + didSplitCount < MAX_SHARDS;

      if (!canSplit) {
        nextShards.push(s);
        continue;
      }

      didSplitCount += 1;
      const impulse = 125 + Math.random() * 85;
      const spin = 0.8 + Math.random() * 1.1;

      nextShards.push({
        id: st.nextId++,
        polys: posPolys,
        offsetX: s.offsetX + nxPx * 3,
        offsetY: s.offsetY + nyPx * 3,
        angleRad: s.angleRad,
        vx: s.vx + nxPx * impulse,
        vy: s.vy + nyPx * impulse - 20,
        vAngle: s.vAngle + spin,
        area: posInfo.area,
      });

      nextShards.push({
        id: st.nextId++,
        polys: negPolys,
        offsetX: s.offsetX - nxPx * 3,
        offsetY: s.offsetY - nyPx * 3,
        angleRad: s.angleRad,
        vx: s.vx - nxPx * impulse,
        vy: s.vy - nyPx * impulse - 20,
        vAngle: s.vAngle - spin,
        area: negInfo.area,
      });

      const burstCenter = {
        x: cx + s.offsetX,
        y: cy + s.offsetY,
      };
      spawnBurst(burstCenter, Math.min(18, 10 + didSplitCount * 2));
    }

    if (didSplitCount > 0) {
      st.shards = nextShards;
      st.sliceCount += 1;
      st.shakeTime = performance.now();
      st.flashes.push({ a: aPx, b: bPx, alpha: 1 });
      playChopComboSound(st.sliceCount, obj.style);

      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try {
          navigator.vibrate(Math.min(30, 12 + didSplitCount * 4));
        } catch {
          // ignore
        }
      }
      onStatsChange?.(st.shards.length, st.sliceCount);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getPointerPos(e);
    stateRef.current.dragStart = pt;
    stateRef.current.dragCurrent = pt;
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!stateRef.current.dragStart) return;
    stateRef.current.dragCurrent = getPointerPos(e);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!stateRef.current.dragStart) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const start = stateRef.current.dragStart;
    const end = stateRef.current.dragCurrent ?? start;
    stateRef.current.dragStart = null;
    stateRef.current.dragCurrent = null;
    setIsDragging(false);
    performMultiSlice(start, end);
  };

  return (
    <div
      ref={containerRef}
      className={`cutting-board-wrap is-interactive ${isDragging ? 'is-dragging' : ''}`}
      style={{ height: `${height}px` }}
    >
      <canvas
        ref={canvasRef}
        id="zen-slice-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        aria-label={`${obj.name} 무한 썰기 스트레스 해소 보드`}
      />
    </div>
  );
};
