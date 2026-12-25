import React, { useEffect, useRef, useState } from 'react';
import { evaluateCut, rotatePoint } from '../game/geometry';
import { renderFoodObject } from '../game/renderObject';
import { playInvalidSound, playSliceSound } from '../game/sound';
import { formatPct } from '../game/score';
import type { CutResult, FoodObjectDef, Point } from '../game/types';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

interface Pose {
  dx: number;
  dy: number;
  angleDeg: number;
}

interface CuttingBoardProps {
  obj: FoodObjectDef;
  interactive: boolean;
  /** Incrementing key resets any prior cut animation cleanly */
  resetKey: number | string;
  /** Optional target left percentage to trigger confetti sparkle on near-perfect cuts */
  targetLeftPct?: number;
  onCutComplete?: (result: CutResult) => void;
  onInvalidCut?: (reason: string) => void;
  height?: number;
}

function computeMotionPose(obj: FoodObjectDef, ts: number, w: number): Pose {
  const mode = obj.motion ?? 'none';
  if (mode === 'roll') {
    const amp = Math.min(58, w * 0.145);
    const phase = ts * 0.00175;
    const dx = Math.sin(phase) * amp;
    const angleDeg = obj.defaultAngle + (dx / Math.max(amp, 1)) * 52;
    return { dx, dy: 0, angleDeg };
  }
  if (mode === 'wobble') {
    const phase = ts * 0.0031;
    const dx = Math.sin(phase * 0.85) * 18;
    const dy = Math.sin(phase * 1.7) * 6;
    const angleDeg = obj.defaultAngle + Math.sin(phase) * 9.5;
    return { dx, dy, angleDeg };
  }
  return {
    dx: 0,
    dy: Math.sin(ts * 0.0022) * 3,
    angleDeg: obj.defaultAngle,
  };
}

export const CuttingBoard: React.FC<CuttingBoardProps> = ({
  obj,
  interactive,
  resetKey,
  targetLeftPct,
  onCutComplete,
  onInvalidCut,
  height = 380,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [cutResult, setCutResult] = useState<CutResult | null>(null);
  const [cutPose, setCutPose] = useState<Pose>({ dx: 0, dy: 0, angleDeg: obj.defaultAngle });
  const [splitProgress, setSplitProgress] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [boardSize, setBoardSize] = useState({ w: 360, h: height });

  // Refs for smooth 60fps canvas animation without React re-render overhead
  const stateRef = useRef({
    dragStart: null as Point | null,
    dragCurrent: null as Point | null,
    cut: null as CutResult | null,
    cutPose: { dx: 0, dy: 0, angleDeg: obj.defaultAngle } as Pose,
    livePose: { dx: 0, dy: 0, angleDeg: obj.defaultAngle } as Pose,
    cutTime: 0,
    flashAlpha: 0,
    shakeTime: 0,
    particles: [] as Particle[],
    lastInteractionTime: 0,
    size: { w: 360, h: height },
  });

  useEffect(() => {
    stateRef.current.dragStart = null;
    stateRef.current.dragCurrent = null;
    stateRef.current.cut = null;
    stateRef.current.cutPose = { dx: 0, dy: 0, angleDeg: obj.defaultAngle };
    stateRef.current.livePose = { dx: 0, dy: 0, angleDeg: obj.defaultAngle };
    stateRef.current.cutTime = 0;
    stateRef.current.flashAlpha = 0;
    stateRef.current.shakeTime = 0;
    stateRef.current.particles = [];
    stateRef.current.lastInteractionTime = performance.now();
  }, [obj.id, obj.defaultAngle, resetKey]);

  const toLocalNormalized = (
    px: number,
    py: number,
    w: number,
    h: number,
    pose: Pose,
  ): Point => {
    const scale = Math.min(w, h) * 0.36;
    const cx = w * 0.5 + pose.dx;
    const cy = h * 0.5 + pose.dy;
    const unscaled = {
      x: (px - cx) / scale,
      y: (py - cy) / scale,
    };
    return rotatePoint(unscaled, (-pose.angleDeg * Math.PI) / 180);
  };

  const toCanvasPx = (norm: Point, w: number, h: number, pose: Pose): Point => {
    const scale = Math.min(w, h) * 0.36;
    const rotated = rotatePoint(norm, (pose.angleDeg * Math.PI) / 180);
    return {
      x: w * 0.5 + pose.dx + rotated.x * scale,
      y: h * 0.5 + pose.dy + rotated.y * scale,
    };
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(260, Math.round(rect.width));
      const h = Math.max(260, Math.round(rect.height));
      stateRef.current.size = { w, h };
      setBoardSize({ w, h });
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
      const { w, h } = stateRef.current.size;
      const scale = Math.min(w, h) * 0.36;
      const cx = w * 0.5;
      const cy = h * 0.5;

      const st = stateRef.current;
      let shakeX = 0;
      let shakeY = 0;
      if (st.shakeTime > 0) {
        const elapsed = ts - st.shakeTime;
        if (elapsed < 220) {
          const decay = 1 - elapsed / 220;
          shakeX = Math.sin(elapsed * 0.09) * 4.5 * decay;
          shakeY = Math.cos(elapsed * 0.12) * 3.0 * decay;
        } else {
          st.shakeTime = 0;
        }
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);
      ctx.translate(shakeX, shakeY);

      // Subtle warm wooden cutting board surface
      const pad = 12;
      const br = 28;
      const bw = w - pad * 2;
      const bh = h - pad * 2;

      ctx.beginPath();
      ctx.roundRect(pad, pad, bw, bh, br);
      const boardGrad = ctx.createLinearGradient(0, pad, 0, h - pad);
      boardGrad.addColorStop(0, '#f4e6ce');
      boardGrad.addColorStop(1, '#e8d4b4');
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
      ctx.roundRect(pad + 10, pad + 10, bw - 20, bh - 20, br - 8);
      ctx.strokeStyle = 'rgba(164, 128, 84, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      let progress = 0;
      let activePose: Pose;

      if (st.cut) {
        progress = Math.min(1, (ts - st.cutTime) / 420);
        activePose = st.cutPose;
        setSplitProgress((prev) =>
          Math.abs(prev - progress) > 0.04 || progress === 1 ? progress : prev,
        );
      } else {
        activePose = computeMotionPose(obj, ts, w);
        st.livePose = activePose;
      }

      // Render food object at current live or frozen cut pose
      ctx.save();
      ctx.translate(cx + activePose.dx, cy + activePose.dy);
      renderFoodObject(ctx, {
        obj,
        scale,
        baseRotationDeg: activePose.angleDeg,
        cutLine: st.cut?.line ?? null,
        span: st.cut?.intersectionSpan ?? null,
        splitProgress: progress,
        splitNormal: st.cut?.normal,
      });
      ctx.restore();

      // Subtle visual swipe hint when interactive and idle > 1.6s
      if (interactive && !st.cut && !st.dragStart && ts - st.lastInteractionTime > 1600) {
        const cycle = ((ts - st.lastInteractionTime - 1600) % 2400) / 2400;
        const alpha = cycle < 0.7 ? Math.sin((cycle / 0.7) * Math.PI) * 0.45 : 0;
        if (alpha > 0.02) {
          const hx = cx + activePose.dx;
          const hy = cy + activePose.dy - scale * 1.1 + cycle * scale * 2.3;
          ctx.save();
          ctx.setLineDash([7, 7]);
          ctx.strokeStyle = `rgba(35, 31, 27, ${alpha * 0.55})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(hx, cy + activePose.dy - scale * 1.15);
          ctx.lineTo(hx, cy + activePose.dy + scale * 1.15);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 1.4})`;
          ctx.beginPath();
          ctx.arc(hx, Math.min(cy + activePose.dy + scale * 1.15, hy), 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = `rgba(35, 31, 27, ${alpha})`;
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
        }
      }

      // Active glowing swipe trail
      if (st.dragStart && st.dragCurrent) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.lineWidth = 10;
        ctx.shadowColor = 'rgba(255, 214, 102, 0.8)';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(st.dragStart.x, st.dragStart.y);
        ctx.lineTo(st.dragCurrent.x, st.dragCurrent.y);
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#231f1b';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(st.dragStart.x, st.dragStart.y);
        ctx.lineTo(st.dragCurrent.x, st.dragCurrent.y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#231f1b';
        ctx.lineWidth = 2;
        for (const p of [st.dragStart, st.dragCurrent]) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      // Slash flash fade immediately on release
      if (st.flashAlpha > 0.01 && st.cut) {
        const [p1, p2] = st.cut.intersectionSpan;
        const aPx = toCanvasPx(p1, w, h, st.cutPose);
        const bPx = toCanvasPx(p2, w, h, st.cutPose);
        const dx = bPx.x - aPx.x;
        const dy = bPx.y - aPx.y;
        ctx.save();
        ctx.strokeStyle = `rgba(255, 255, 255, ${st.flashAlpha})`;
        ctx.lineWidth = 14 * st.flashAlpha;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(aPx.x - dx * 0.35, aPx.y - dy * 0.35);
        ctx.lineTo(bPx.x + dx * 0.35, bPx.y + dy * 0.35);
        ctx.stroke();
        ctx.restore();
        st.flashAlpha = Math.max(0, st.flashAlpha - dt * 3.8);
      }

      // Juice / crumb particles
      const alive: Particle[] = [];
      for (const p of st.particles) {
        p.life += dt;
        if (p.life >= p.maxLife) continue;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 460 * dt;
        const alpha = 1 - p.life / p.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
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
  }, [obj, interactive]);

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const spawnParticles = (origin: Point, color: string, celebrate = false) => {
    const list: Particle[] = [];
    const count = celebrate ? 34 : 18;
    const confettiColors = [color, '#f2b938', '#3fb870', '#ff6b6b', '#4d96ff', '#ffffff'];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const speed = (celebrate ? 95 : 70) + Math.random() * (celebrate ? 200 : 140);
      list.push({
        x: origin.x,
        y: origin.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (celebrate ? 95 : 60),
        size: (celebrate ? 3.5 : 3) + Math.random() * 4.5,
        life: 0,
        maxLife: (celebrate ? 0.65 : 0.42) + Math.random() * 0.3,
        color: celebrate ? confettiColors[i % confettiColors.length] : color,
      });
    }
    stateRef.current.particles = list;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!interactive || stateRef.current.cut) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getPointerPos(e);
    stateRef.current.dragStart = pt;
    stateRef.current.dragCurrent = pt;
    stateRef.current.lastInteractionTime = performance.now();
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!interactive || !stateRef.current.dragStart) return;
    stateRef.current.dragCurrent = getPointerPos(e);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!interactive || !stateRef.current.dragStart) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const startPx = stateRef.current.dragStart;
    const endPx = stateRef.current.dragCurrent ?? startPx;
    stateRef.current.dragStart = null;
    stateRef.current.dragCurrent = null;
    setIsDragging(false);

    const { w, h } = stateRef.current.size;
    // Freeze the exact live pose at the moment the user released the swipe
    const poseAtRelease = { ...stateRef.current.livePose };
    const aNorm = toLocalNormalized(startPx.x, startPx.y, w, h, poseAtRelease);
    const bNorm = toLocalNormalized(endPx.x, endPx.y, w, h, poseAtRelease);

    const evaluated = evaluateCut(obj.convexParts, obj.outline, {
      a: aNorm,
      b: bNorm,
    });

    if (!evaluated) {
      playInvalidSound();
      onInvalidCut?.('물체를 가로질러 길게 그어보세요');
      return;
    }

    const { result } = evaluated;
    const isNearPerfect =
      targetLeftPct !== undefined &&
      Math.abs(result.leftPct - targetLeftPct) <= 0.5;

    const now = performance.now();
    stateRef.current.cut = result;
    stateRef.current.cutPose = poseAtRelease;
    stateRef.current.cutTime = now;
    stateRef.current.flashAlpha = 1;
    stateRef.current.shakeTime = now;
    setCutPose(poseAtRelease);
    setCutResult(result);
    playSliceSound(obj.style);

    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(isNearPerfect ? [18, 36, 22] : 16);
      } catch {
        // ignore unsupported vibrate errors
      }
    }

    const midPx = toCanvasPx(result.cutMidpoint, w, h, poseAtRelease);
    spawnParticles(midPx, obj.palette.particle, isNearPerfect);
    onCutComplete?.(result);
  };

  const { w, h } = boardSize;
  const leftLabelPx = cutResult
    ? toCanvasPx(cutResult.leftCentroid, w, h, cutPose)
    : null;
  const rightLabelPx = cutResult
    ? toCanvasPx(cutResult.rightCentroid, w, h, cutPose)
    : null;
  const labelShift = Math.min(w, h) * 0.36 * 0.2 * splitProgress;

  return (
    <div
      ref={containerRef}
      className={`cutting-board-wrap ${interactive && !cutResult ? 'is-interactive' : ''} ${isDragging ? 'is-dragging' : ''}`}
      style={{ height: `${height}px` }}
    >
      <canvas
        ref={canvasRef}
        id="cutting-board-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        aria-label={`${obj.name} 자르기 보드`}
      />

      {cutResult && leftLabelPx && rightLabelPx && splitProgress > 0.2 && (
        <>
          <div
            className="piece-ratio-badge"
            style={{
              left: `${Math.max(54, Math.min(w - 54, leftLabelPx.x - cutResult.normal.x * labelShift))}px`,
              top: `${Math.max(36, Math.min(h - 36, leftLabelPx.y - cutResult.normal.y * labelShift))}px`,
            }}
          >
            {formatPct(cutResult.leftPct)}
          </div>
          <div
            className="piece-ratio-badge"
            style={{
              left: `${Math.max(54, Math.min(w - 54, rightLabelPx.x + cutResult.normal.x * labelShift))}px`,
              top: `${Math.max(36, Math.min(h - 36, rightLabelPx.y + cutResult.normal.y * labelShift))}px`,
            }}
          >
            {formatPct(cutResult.rightPct)}
          </div>
        </>
      )}
    </div>
  );
};
