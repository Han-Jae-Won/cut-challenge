import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { evaluateCut, rotatePoint } from '../game/geometry';
import { formatPct } from '../game/score';
import { playInvalidSound, playSliceSound } from '../game/sound';
import type { CutResult, FoodObjectDef, Point } from '../game/types';

interface ThreeSliceBoardProps {
  obj: FoodObjectDef;
  interactive: boolean;
  resetKey: number | string;
  targetLeftPct?: number;
  onCutComplete?: (result: CutResult) => void;
  onInvalidCut?: (reason: string) => void;
  onWebGLError?: () => void;
  height?: number;
}

interface Pose {
  dx: number; // world X units
  dy: number; // world Z offset (table plane)
  angleRad: number;
}

function buildRoundedBoardGeometry(w: number, d: number, h: number, r: number): THREE.ExtrudeGeometry {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: h,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 3,
  });
  geo.rotateX(Math.PI * 0.5);
  return geo;
}

function createPolygonShape(pts: Point[]): THREE.Shape {
  const shape = new THREE.Shape();
  // Map local 2D (x, y) to Shape (x, -y) so rotatingX(-PI/2) puts +y forward (+z)
  shape.moveTo(pts[0].x, -pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i].x, -pts[i].y);
  }
  shape.closePath();
  return shape;
}

function buildExtrudedFoodMesh(
  polys: Point[][],
  obj: FoodObjectDef,
  isHalf = false,
): THREE.Group {
  const group = new THREE.Group();
  const depth = Math.max(0.24, obj.thickness * 2.15);
  const isGlossy = obj.style === 'jelly' || obj.style === 'orange' || obj.style === 'watermelon';

  // Material 0: Top/Bottom cap (flesh/surface)
  const capMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(isHalf ? obj.palette.flesh : obj.palette.flesh),
    roughness: isGlossy ? 0.22 : 0.62,
    metalness: 0.04,
  });

  // Material 1: Extruded side wall (rind/crust or fresh cross-section tone)
  const sideMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(obj.palette.outer),
    roughness: isGlossy ? 0.34 : 0.72,
    metalness: 0.03,
  });

  for (const poly of polys) {
    if (poly.length < 3) continue;
    const shape = createPolygonShape(poly);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: isHalf ? 0.028 : 0.045,
      bevelSize: isHalf ? 0.018 : 0.032,
      bevelSegments: 2,
    });
    // Lay extruded mesh flat on XZ plane pointing upward (+Y)
    geo.rotateX(-Math.PI * 0.5);
    const mesh = new THREE.Mesh(geo, [capMat, sideMat]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // Subtle decorative food accents on intact mesh so objects read unmistakably in 3D
  if (!isHalf) {
    const topY = depth + 0.048;
    if (obj.style === 'watermelon') {
      const rindGeo = new THREE.CylinderGeometry(0.84, 0.84, 0.02, 32);
      const rindMat = new THREE.MeshStandardMaterial({ color: '#f3f7e8', roughness: 0.5 });
      const pith = new THREE.Mesh(rindGeo, rindMat);
      pith.position.y = topY - 0.012;
      group.add(pith);

      const fleshGeo = new THREE.CylinderGeometry(0.76, 0.76, 0.026, 32);
      const fleshMat = new THREE.MeshStandardMaterial({ color: '#ef4d4d', roughness: 0.3 });
      const flesh = new THREE.Mesh(fleshGeo, fleshMat);
      flesh.position.y = topY - 0.008;
      group.add(flesh);

      const seedMat = new THREE.MeshStandardMaterial({ color: '#241e1b', roughness: 0.35 });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const seed = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), seedMat);
        seed.scale.set(0.7, 0.45, 1.3);
        seed.rotation.y = -a;
        seed.position.set(Math.cos(a) * 0.46, topY + 0.01, Math.sin(a) * 0.46);
        group.add(seed);
      }
    } else if (obj.style === 'cake') {
      const berryMat = new THREE.MeshStandardMaterial({ color: '#e24355', roughness: 0.28 });
      const creamMat = new THREE.MeshStandardMaterial({ color: '#fffdf8', roughness: 0.6 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const dollop = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), creamMat);
        dollop.position.set(Math.cos(a) * 0.56, topY + 0.03, Math.sin(a) * 0.56);
        group.add(dollop);
        if (i % 2 === 0) {
          const berry = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), berryMat);
          berry.position.set(Math.cos(a) * 0.56, topY + 0.12, Math.sin(a) * 0.56);
          group.add(berry);
        }
      }
      const centerBerry = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), berryMat);
      centerBerry.position.set(0, topY + 0.11, 0);
      group.add(centerBerry);
    } else if (obj.style === 'orange') {
      const segMat = new THREE.MeshStandardMaterial({ color: '#fff5df', roughness: 0.45 });
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 14), segMat);
      core.position.y = topY + 0.004;
      group.add(core);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.025, 0.035), segMat);
        spoke.rotation.y = -a;
        spoke.position.set(Math.cos(a) * 0.32, topY + 0.002, Math.sin(a) * 0.32);
        group.add(spoke);
      }
    } else if (obj.style === 'cheese') {
      const holeMat = new THREE.MeshStandardMaterial({ color: '#d48d11', roughness: 0.7 });
      const holes = [
        { x: -0.35, z: 0.18, r: 0.12 },
        { x: 0.16, z: -0.1, r: 0.14 },
        { x: 0.42, z: 0.2, r: 0.1 },
      ];
      for (const h of holes) {
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(h.r, h.r, 0.022, 16), holeMat);
        disc.position.set(h.x, topY, h.z);
        group.add(disc);
      }
    } else if (obj.style === 'jelly') {
      const shineMat = new THREE.MeshStandardMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.55,
        roughness: 0.05,
      });
      const shine = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), shineMat);
      shine.scale.set(1.5, 0.3, 0.7);
      shine.position.set(-0.24, topY + 0.015, -0.16);
      group.add(shine);
    }
  }

  return group;
}

function disposeGroup(group: THREE.Group): void {
  const materials = new Set<THREE.Material>();
  group.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      if (Array.isArray(child.material)) {
        child.material.forEach((m) => materials.add(m));
      } else {
        materials.add(child.material);
      }
    }
  });
  materials.forEach((m) => m.dispose());
}

export const ThreeSliceBoard: React.FC<ThreeSliceBoardProps> = ({
  obj,
  interactive,
  resetKey,
  targetLeftPct,
  onCutComplete,
  onInvalidCut,
  onWebGLError,
  height = 380,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [cutResult, setCutResult] = useState<CutResult | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragLinePx, setDragLinePx] = useState<{ a: Point; b: Point } | null>(null);
  const [badges, setBadges] = useState<{ left: Point; right: Point } | null>(null);

  const sceneRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    foodRoot: THREE.Group;
    intactGroup: THREE.Group | null;
    leftGroup: THREE.Group | null;
    rightGroup: THREE.Group | null;
    livePose: Pose;
    cutPose: Pose;
    cut: CutResult | null;
    cutTime: number;
    shakeTime: number;
    dragStartLocal: Point | null;
    dragCurrentLocal: Point | null;
    raycaster: THREE.Raycaster;
    slicePlane: THREE.Plane;
    baseCamPos: THREE.Vector3;
  } | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      onWebGLError?.();
      return;
    }

    const rect = container.getBoundingClientRect();
    const width = Math.max(260, Math.round(rect.width));
    const h = Math.max(260, Math.round(rect.height));

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, h);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const baseCamPos = new THREE.Vector3(0, 3.65, 2.55);
    const camera = new THREE.PerspectiveCamera(38, width / h, 0.1, 40);
    camera.position.copy(baseCamPos);
    camera.lookAt(0, 0.1, 0.05);

    // Warm culinary studio lighting
    const hemiLight = new THREE.HemisphereLight('#fffaf0', '#d9c3a3', 0.92);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff8eb', 1.25);
    keyLight.position.set(2.4, 5.2, 2.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 14;
    keyLight.shadow.camera.left = -2.4;
    keyLight.shadow.camera.right = 2.4;
    keyLight.shadow.camera.top = 2.4;
    keyLight.shadow.camera.bottom = -2.4;
    keyLight.shadow.radius = 3;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#ffd7a8', 0.35);
    rimLight.position.set(-3, 2, -2.5);
    scene.add(rimLight);

    // Real 3D beveled wooden cutting board
    const boardGeo = buildRoundedBoardGeometry(3.45, 2.45, 0.22, 0.24);
    const boardMat = new THREE.MeshStandardMaterial({
      color: '#ebd7b5',
      roughness: 0.78,
      metalness: 0.02,
    });
    const boardMesh = new THREE.Mesh(boardGeo, boardMat);
    boardMesh.position.y = -0.02;
    boardMesh.receiveShadow = true;
    boardMesh.castShadow = true;
    scene.add(boardMesh);

    const foodRoot = new THREE.Group();
    foodRoot.position.y = 0.03;
    scene.add(foodRoot);

    const intactGroup = buildExtrudedFoodMesh([obj.outline], obj, false);
    foodRoot.add(intactGroup);

    const ctxObj = {
      renderer,
      scene,
      camera,
      foodRoot,
      intactGroup,
      leftGroup: null as THREE.Group | null,
      rightGroup: null as THREE.Group | null,
      livePose: { dx: 0, dy: 0, angleRad: (obj.defaultAngle * Math.PI) / 180 },
      cutPose: { dx: 0, dy: 0, angleRad: (obj.defaultAngle * Math.PI) / 180 },
      cut: null as CutResult | null,
      cutTime: 0,
      shakeTime: 0,
      dragStartLocal: null as Point | null,
      dragCurrentLocal: null as Point | null,
      raycaster: new THREE.Raycaster(),
      slicePlane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.18),
      baseCamPos,
    };
    sceneRef.current = ctxObj;

    const ro = new ResizeObserver(() => {
      const r = container.getBoundingClientRect();
      const nw = Math.max(260, Math.round(r.width));
      const nh = Math.max(260, Math.round(r.height));
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    ro.observe(container);

    let rafId = 0;
    const projectToScreen = (worldVec: THREE.Vector3): Point => {
      const p = worldVec.clone().project(camera);
      const r = renderer.domElement.getBoundingClientRect();
      return {
        x: (p.x * 0.5 + 0.5) * r.width,
        y: (-p.y * 0.5 + 0.5) * r.height,
      };
    };

    const animate = (ts: number) => {
      // Stage 3 live 3D motion
      if (!ctxObj.cut) {
        if (obj.motion === 'roll') {
          const dx = Math.sin(ts * 0.00175) * 0.58;
          ctxObj.livePose = {
            dx,
            dy: 0,
            angleRad: (obj.defaultAngle * Math.PI) / 180 - dx * 1.4,
          };
        } else if (obj.motion === 'wobble') {
          const ph = ts * 0.0031;
          ctxObj.livePose = {
            dx: Math.sin(ph * 0.85) * 0.16,
            dy: Math.sin(ph * 1.7) * 0.05,
            angleRad: (obj.defaultAngle * Math.PI) / 180 + Math.sin(ph) * 0.15,
          };
        } else {
          ctxObj.livePose = {
            dx: 0,
            dy: Math.sin(ts * 0.002) * 0.025,
            angleRad: (obj.defaultAngle * Math.PI) / 180,
          };
        }

        if (ctxObj.intactGroup) {
          ctxObj.intactGroup.position.set(ctxObj.livePose.dx, 0, ctxObj.livePose.dy);
          ctxObj.intactGroup.rotation.y = -ctxObj.livePose.angleRad;
          if (obj.motion === 'wobble') {
            ctxObj.intactGroup.rotation.z = Math.sin(ts * 0.0038) * 0.06;
          }
        }
      } else if (ctxObj.leftGroup && ctxObj.rightGroup) {
        const progress = Math.min(1, (ts - ctxObj.cutTime) / 480);
        const eased = 1 - Math.pow(1 - progress, 3);
        const gap = 0.28 * eased;
        const tilt = 0.26 * eased;
        const { normal, leftCentroid, rightCentroid } = ctxObj.cut;
        const baseRot = ctxObj.cutPose.angleRad;

        const worldNormal = rotatePoint(normal, baseRot);
        ctxObj.leftGroup.position.set(
          ctxObj.cutPose.dx - worldNormal.x * gap,
          0.08 * eased,
          ctxObj.cutPose.dy - worldNormal.y * gap,
        );
        ctxObj.rightGroup.position.set(
          ctxObj.cutPose.dx + worldNormal.x * gap,
          0.08 * eased,
          ctxObj.cutPose.dy + worldNormal.y * gap,
        );
        ctxObj.leftGroup.rotation.y = -baseRot;
        ctxObj.rightGroup.rotation.y = -baseRot;
        ctxObj.leftGroup.rotation.z = tilt;
        ctxObj.rightGroup.rotation.z = -tilt;

        if (progress > 0.22) {
          const lRot = rotatePoint(leftCentroid, baseRot);
          const rRot = rotatePoint(rightCentroid, baseRot);
          const leftPt = projectToScreen(
            new THREE.Vector3(
              ctxObj.cutPose.dx + lRot.x - worldNormal.x * gap,
              0.42,
              ctxObj.cutPose.dy + lRot.y - worldNormal.y * gap,
            ),
          );
          const rightPt = projectToScreen(
            new THREE.Vector3(
              ctxObj.cutPose.dx + rRot.x + worldNormal.x * gap,
              0.42,
              ctxObj.cutPose.dy + rRot.y + worldNormal.y * gap,
            ),
          );
          setBadges({ left: leftPt, right: rightPt });
        }
      }

      // Subtle camera recoil shake on slice
      if (ctxObj.shakeTime > 0) {
        const elapsed = ts - ctxObj.shakeTime;
        if (elapsed < 220) {
          const decay = 1 - elapsed / 220;
          camera.position.set(
            baseCamPos.x + Math.sin(elapsed * 0.09) * 0.06 * decay,
            baseCamPos.y + Math.cos(elapsed * 0.12) * 0.04 * decay,
            baseCamPos.z,
          );
        } else {
          ctxObj.shakeTime = 0;
          camera.position.copy(baseCamPos);
        }
      } else {
        camera.position.set(
          baseCamPos.x + Math.sin(ts * 0.00055) * 0.08,
          baseCamPos.y,
          baseCamPos.z,
        );
      }
      camera.lookAt(0, 0.1, 0.05);

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      if (ctxObj.intactGroup) disposeGroup(ctxObj.intactGroup);
      if (ctxObj.leftGroup) disposeGroup(ctxObj.leftGroup);
      if (ctxObj.rightGroup) disposeGroup(ctxObj.rightGroup);
      boardGeo.dispose();
      boardMat.dispose();
      renderer.dispose();
      sceneRef.current = null;
    };
  }, [obj, resetKey, onWebGLError]);

  const pointerToLocalNormalized = (clientX: number, clientY: number): { local: Point; screen: Point } | null => {
    const ctxObj = sceneRef.current;
    const container = containerRef.current;
    if (!ctxObj || !container) return null;

    const rect = container.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const ndc = new THREE.Vector2(
      (sx / rect.width) * 2 - 1,
      -(sy / rect.height) * 2 + 1,
    );

    ctxObj.raycaster.setFromCamera(ndc, ctxObj.camera);
    const hit = new THREE.Vector3();
    if (!ctxObj.raycaster.ray.intersectPlane(ctxObj.slicePlane, hit)) {
      return null;
    }

    const relX = hit.x - ctxObj.livePose.dx;
    const relY = hit.z - ctxObj.livePose.dy;
    const local = rotatePoint({ x: relX, y: relY }, -ctxObj.livePose.angleRad);
    return { local, screen: { x: sx, y: sy } };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const ctxObj = sceneRef.current;
    if (!interactive || !ctxObj || ctxObj.cut) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const res = pointerToLocalNormalized(e.clientX, e.clientY);
    if (!res) return;
    ctxObj.dragStartLocal = res.local;
    ctxObj.dragCurrentLocal = res.local;
    setDragLinePx({ a: res.screen, b: res.screen });
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ctxObj = sceneRef.current;
    if (!interactive || !ctxObj || !ctxObj.dragStartLocal) return;
    const res = pointerToLocalNormalized(e.clientX, e.clientY);
    if (!res) return;
    ctxObj.dragCurrentLocal = res.local;
    setDragLinePx((prev) => (prev ? { a: prev.a, b: res.screen } : null));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const ctxObj = sceneRef.current;
    if (!interactive || !ctxObj || !ctxObj.dragStartLocal) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const aLocal = ctxObj.dragStartLocal;
    const bLocal = ctxObj.dragCurrentLocal ?? aLocal;
    ctxObj.dragStartLocal = null;
    ctxObj.dragCurrentLocal = null;
    setDragLinePx(null);
    setIsDragging(false);

    const evaluated = evaluateCut(obj.convexParts, obj.outline, {
      a: aLocal,
      b: bLocal,
    });

    if (!evaluated) {
      playInvalidSound();
      onInvalidCut?.('물체를 가로질러 길게 그어보세요');
      return;
    }

    const { result, leftPolys, rightPolys } = evaluated;
    const isNearPerfect =
      targetLeftPct !== undefined &&
      Math.abs(result.leftPct - targetLeftPct) <= 0.5;

    ctxObj.cut = result;
    ctxObj.cutPose = { ...ctxObj.livePose };
    const now = performance.now();
    ctxObj.cutTime = now;
    ctxObj.shakeTime = now;

    // Replace intact 3D mesh with TWO REAL SEPARATE 3D ExtrudeGeometry halves
    if (ctxObj.intactGroup) {
      ctxObj.foodRoot.remove(ctxObj.intactGroup);
      disposeGroup(ctxObj.intactGroup);
      ctxObj.intactGroup = null;
    }
    const leftGroup = buildExtrudedFoodMesh(leftPolys, obj, true);
    const rightGroup = buildExtrudedFoodMesh(rightPolys, obj, true);
    ctxObj.foodRoot.add(leftGroup);
    ctxObj.foodRoot.add(rightGroup);
    ctxObj.leftGroup = leftGroup;
    ctxObj.rightGroup = rightGroup;

    setCutResult(result);
    playSliceSound();

    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(isNearPerfect ? [18, 36, 22] : 16);
      } catch {
        // ignore unsupported vibrate errors
      }
    }

    onCutComplete?.(result);
  };

  return (
    <div
      className={`cutting-board-wrap three-board-wrap ${interactive && !cutResult ? 'is-interactive' : ''} ${isDragging ? 'is-dragging' : ''}`}
      style={{ height: `${height}px` }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      aria-label={`${obj.name} 3D 자르기 보드`}
    >
      <div ref={containerRef} className="three-canvas-host" />

      {dragLinePx && (
        <svg className="three-blade-overlay" aria-hidden="true">
          <line
            x1={dragLinePx.a.x}
            y1={dragLinePx.a.y}
            x2={dragLinePx.b.x}
            y2={dragLinePx.b.y}
            stroke="rgba(255,255,255,0.85)"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <line
            x1={dragLinePx.a.x}
            y1={dragLinePx.a.y}
            x2={dragLinePx.b.x}
            y2={dragLinePx.b.y}
            stroke="#231f1b"
            strokeWidth="2.4"
            strokeDasharray="7 5"
            strokeLinecap="round"
          />
        </svg>
      )}

      {cutResult && badges && (
        <>
          <div
            className="piece-ratio-badge"
            style={{ left: `${badges.left.x}px`, top: `${badges.left.y}px` }}
          >
            {formatPct(cutResult.leftPct)}
          </div>
          <div
            className="piece-ratio-badge"
            style={{ left: `${badges.right.x}px`, top: `${badges.right.y}px` }}
          >
            {formatPct(cutResult.rightPct)}
          </div>
        </>
      )}

      <span className="three-mode-watermark">3D</span>
    </div>
  );
};
