import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { evaluateCut, rotatePoint } from '../game/geometry';
import { formatPct } from '../game/score';
import { playInvalidSound, playSliceSound } from '../game/sound';
import {
  createFoodSideTexture,
  createFoodTopTexture,
  createWoodBoardTextures,
} from '../game/threeTextures';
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
  dx: number;
  dy: number;
  angleRad: number;
}

/**
 * Rewrites ExtrudeGeometry cap UVs from raw shape space [-1, 1] into [0, 1]
 * so both split halves keep exact 1:1 texture alignment across the cut seam.
 */
function applyPlanarCapUVs(geo: THREE.ExtrudeGeometry): void {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  if (!pos || !uv) return;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    // In shape space before rotateX(-PI/2): x is [-1,1], y is -localY in [-1,1]
    uv.setXY(i, x * 0.5 + 0.5, y * 0.5 + 0.5);
  }
  uv.needsUpdate = true;
}

function buildRoundedBoardGeometry(
  w: number,
  d: number,
  h: number,
  r: number,
): THREE.ExtrudeGeometry {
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
    bevelThickness: 0.045,
    bevelSize: 0.045,
    bevelSegments: 4,
  });

  // Planar UVs across cutting board top face
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(
      i,
      (pos.getX(i) + hw) / w,
      (pos.getY(i) + hd) / d,
    );
  }
  uv.needsUpdate = true;
  geo.rotateX(Math.PI * 0.5);
  return geo;
}

function createPolygonShape(pts: Point[]): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0].x, -pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i].x, -pts[i].y);
  }
  shape.closePath();
  return shape;
}

function buildSculptedFoodMesh(
  polys: Point[][],
  obj: FoodObjectDef,
  topTex: THREE.CanvasTexture,
  sideTex: THREE.CanvasTexture,
  isHalf = false,
): THREE.Group {
  const group = new THREE.Group();
  const depth = Math.max(0.28, obj.thickness * 2.25);
  const isWet = obj.style === 'jelly' || obj.style === 'watermelon' || obj.style === 'orange';

  const capMat = new THREE.MeshPhysicalMaterial({
    map: topTex,
    roughness: obj.style === 'jelly' ? 0.14 : isWet ? 0.34 : 0.72,
    metalness: 0.0,
    clearcoat: obj.style === 'jelly' ? 0.85 : isWet ? 0.38 : 0.04,
    clearcoatRoughness: obj.style === 'jelly' ? 0.12 : 0.35,
  });

  const sideMat = new THREE.MeshPhysicalMaterial({
    map: sideTex,
    color: isHalf ? new THREE.Color('#f7efe5') : new THREE.Color('#ffffff'),
    roughness: isHalf && isWet ? 0.28 : 0.68,
    metalness: 0.0,
    clearcoat: isHalf && isWet ? 0.25 : 0.0,
  });

  for (const poly of polys) {
    if (poly.length < 3) continue;
    const shape = createPolygonShape(poly);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: isHalf ? 0.032 : 0.058,
      bevelSize: isHalf ? 0.02 : 0.036,
      bevelSegments: 4,
    });
    applyPlanarCapUVs(geo);
    geo.rotateX(-Math.PI * 0.5);
    const mesh = new THREE.Mesh(geo, [capMat, sideMat]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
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
    topTex: THREE.CanvasTexture;
    sideTex: THREE.CanvasTexture;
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
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Soft studio indirect environment reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;

    // Editorial lower-angle studio camera
    const baseCamPos = new THREE.Vector3(0, 3.35, 3.15);
    const camera = new THREE.PerspectiveCamera(32, width / h, 0.1, 40);
    camera.position.copy(baseCamPos);
    camera.lookAt(0, 0.12, 0.04);

    // Refined natural daylight three-point lighting
    const hemiLight = new THREE.HemisphereLight('#fffbf3', '#cbb598', 0.55);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff5e6', 1.35);
    keyLight.position.set(2.8, 5.4, 2.4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 14;
    keyLight.shadow.camera.left = -2.4;
    keyLight.shadow.camera.right = 2.4;
    keyLight.shadow.camera.top = 2.4;
    keyLight.shadow.camera.bottom = -2.4;
    keyLight.shadow.radius = 4;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#f8e4c8', 0.45);
    rimLight.position.set(-3.2, 2.6, -2.8);
    scene.add(rimLight);

    // Oak butcher-block 3D cutting board with real wood grain albedo & bump
    const wood = createWoodBoardTextures();
    const boardGeo = buildRoundedBoardGeometry(3.45, 2.45, 0.22, 0.2);
    const boardMat = new THREE.MeshStandardMaterial({
      map: wood.map,
      bumpMap: wood.bumpMap,
      bumpScale: 0.018,
      roughness: 0.72,
      metalness: 0.02,
    });
    const boardMesh = new THREE.Mesh(boardGeo, boardMat);
    boardMesh.position.y = -0.02;
    boardMesh.receiveShadow = true;
    boardMesh.castShadow = true;
    scene.add(boardMesh);

    const foodRoot = new THREE.Group();
    foodRoot.position.y = 0.028;
    scene.add(foodRoot);

    const topTex = createFoodTopTexture(obj);
    const sideTex = createFoodSideTexture(obj);
    const intactGroup = buildSculptedFoodMesh([obj.outline], obj, topTex, sideTex, false);
    foodRoot.add(intactGroup);

    const ctxObj = {
      renderer,
      scene,
      camera,
      foodRoot,
      intactGroup,
      leftGroup: null as THREE.Group | null,
      rightGroup: null as THREE.Group | null,
      topTex,
      sideTex,
      livePose: { dx: 0, dy: 0, angleRad: (obj.defaultAngle * Math.PI) / 180 },
      cutPose: { dx: 0, dy: 0, angleRad: (obj.defaultAngle * Math.PI) / 180 },
      cut: null as CutResult | null,
      cutTime: 0,
      shakeTime: 0,
      dragStartLocal: null as Point | null,
      dragCurrentLocal: null as Point | null,
      raycaster: new THREE.Raycaster(),
      slicePlane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.2),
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
      if (!ctxObj.cut) {
        if (obj.motion === 'roll') {
          const dx = Math.sin(ts * 0.00175) * 0.56;
          ctxObj.livePose = {
            dx,
            dy: 0,
            angleRad: (obj.defaultAngle * Math.PI) / 180 - dx * 1.35,
          };
        } else if (obj.motion === 'wobble') {
          const ph = ts * 0.003;
          ctxObj.livePose = {
            dx: Math.sin(ph * 0.85) * 0.14,
            dy: Math.sin(ph * 1.7) * 0.04,
            angleRad: (obj.defaultAngle * Math.PI) / 180 + Math.sin(ph) * 0.14,
          };
        } else {
          ctxObj.livePose = {
            dx: 0,
            dy: Math.sin(ts * 0.0016) * 0.015,
            angleRad: (obj.defaultAngle * Math.PI) / 180,
          };
        }

        if (ctxObj.intactGroup) {
          ctxObj.intactGroup.position.set(ctxObj.livePose.dx, 0, ctxObj.livePose.dy);
          ctxObj.intactGroup.rotation.y = -ctxObj.livePose.angleRad;
          if (obj.motion === 'wobble') {
            ctxObj.intactGroup.rotation.z = Math.sin(ts * 0.0036) * 0.05;
          }
        }
      } else if (ctxObj.leftGroup && ctxObj.rightGroup) {
        const progress = Math.min(1, (ts - ctxObj.cutTime) / 480);
        const eased = 1 - Math.pow(1 - progress, 3);
        const gap = 0.24 * eased;
        const tilt = 0.2 * eased;
        const { normal, leftCentroid, rightCentroid } = ctxObj.cut;
        const baseRot = ctxObj.cutPose.angleRad;

        const worldNormal = rotatePoint(normal, baseRot);
        ctxObj.leftGroup.position.set(
          ctxObj.cutPose.dx - worldNormal.x * gap,
          0.06 * eased,
          ctxObj.cutPose.dy - worldNormal.y * gap,
        );
        ctxObj.rightGroup.position.set(
          ctxObj.cutPose.dx + worldNormal.x * gap,
          0.06 * eased,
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
              0.46,
              ctxObj.cutPose.dy + lRot.y - worldNormal.y * gap,
            ),
          );
          const rightPt = projectToScreen(
            new THREE.Vector3(
              ctxObj.cutPose.dx + rRot.x + worldNormal.x * gap,
              0.46,
              ctxObj.cutPose.dy + rRot.y + worldNormal.y * gap,
            ),
          );
          setBadges({ left: leftPt, right: rightPt });
        }
      }

      if (ctxObj.shakeTime > 0) {
        const elapsed = ts - ctxObj.shakeTime;
        if (elapsed < 220) {
          const decay = 1 - elapsed / 220;
          camera.position.set(
            baseCamPos.x + Math.sin(elapsed * 0.09) * 0.05 * decay,
            baseCamPos.y + Math.cos(elapsed * 0.12) * 0.03 * decay,
            baseCamPos.z,
          );
        } else {
          ctxObj.shakeTime = 0;
          camera.position.copy(baseCamPos);
        }
      } else {
        camera.position.set(
          baseCamPos.x + Math.sin(ts * 0.0005) * 0.06,
          baseCamPos.y,
          baseCamPos.z,
        );
      }
      camera.lookAt(0, 0.12, 0.04);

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
      wood.map.dispose();
      wood.bumpMap.dispose();
      topTex.dispose();
      sideTex.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      sceneRef.current = null;
    };
  }, [obj, resetKey, onWebGLError]);

  const pointerToLocalNormalized = (
    clientX: number,
    clientY: number,
  ): { local: Point; screen: Point } | null => {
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

    if (ctxObj.intactGroup) {
      ctxObj.foodRoot.remove(ctxObj.intactGroup);
      disposeGroup(ctxObj.intactGroup);
      ctxObj.intactGroup = null;
    }
    const leftGroup = buildSculptedFoodMesh(
      leftPolys,
      obj,
      ctxObj.topTex,
      ctxObj.sideTex,
      true,
    );
    const rightGroup = buildSculptedFoodMesh(
      rightPolys,
      obj,
      ctxObj.topTex,
      ctxObj.sideTex,
      true,
    );
    ctxObj.foodRoot.add(leftGroup);
    ctxObj.foodRoot.add(rightGroup);
    ctxObj.leftGroup = leftGroup;
    ctxObj.rightGroup = rightGroup;

    setCutResult(result);
    playSliceSound(obj.style);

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
            stroke="rgba(255,255,255,0.88)"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <line
            x1={dragLinePx.a.x}
            y1={dragLinePx.a.y}
            x2={dragLinePx.b.x}
            y2={dragLinePx.b.y}
            stroke="#231f1b"
            strokeWidth="2.2"
            strokeDasharray="6 5"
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
