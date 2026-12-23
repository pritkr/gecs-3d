import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import * as THREE from 'three';
import {
  mountArchipelago,
  SCENERY_SPECS,
  type SatelliteId,
} from '../src/world/archipelago';
import { disposeSceneResources, mergeStaticGroup } from '../src/world/batch';
import { buildCampus } from '../src/world/campus';
import {
  COLLEGE_SPECS,
  isCollegeBuildingId,
  LANDMARK_SPECS,
  WorldCameraController,
  type CollegeBuildingId,
  type LandmarkId,
} from '../src/world/camera';
import { buildCollege } from '../src/world/college';
import { buildGate } from '../src/world/gate';
import { buildGhat } from '../src/world/ghat';
import { buildGirlsCourtyard } from '../src/world/girlsCourtyard';
import { buildLife } from '../src/world/life';
import { buildStation } from '../src/world/station';
import { buildTerrain } from '../src/world/terrain';
import { buildWorkshop } from '../src/world/workshop';

const MULTI_SECOND_TICKS = [0, 0.016, 0.25, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 12] as const;
const HEAVY_TEST_TIMEOUT_MS = 60_000;

interface StubCanvasElement {
  width: number;
  height: number;
  getContext: (type: string) => Record<string, unknown> | null;
}

function createGradientStub(): Record<string, unknown> {
  return {
    addColorStop: () => {},
  };
}

function createContext2DStub(canvas: StubCanvasElement): Record<string, unknown> {
  const noop = () => {};
  return {
    canvas,
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    lineJoin: 'miter',
    lineCap: 'butt',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    font: '10px sans-serif',
    textAlign: 'start',
    textBaseline: 'alphabetic',
    shadowBlur: 0,
    shadowColor: 'transparent',
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    imageSmoothingEnabled: true,
    imageSmoothingQuality: 'low',
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    transform: noop,
    setTransform: noop,
    resetTransform: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    bezierCurveTo: noop,
    quadraticCurveTo: noop,
    arc: noop,
    ellipse: noop,
    rect: noop,
    roundRect: noop,
    clip: noop,
    fill: noop,
    stroke: noop,
    fillRect: noop,
    strokeRect: noop,
    clearRect: noop,
    fillText: noop,
    strokeText: noop,
    measureText: (text: string) => ({ width: text.length * 6 }),
    setLineDash: noop,
    drawImage: noop,
    createLinearGradient: createGradientStub,
    createRadialGradient: createGradientStub,
    createPattern: () => null,
    createImageData: (w: number, h: number) => ({
      width: Math.max(0, Math.floor(w)),
      height: Math.max(0, Math.floor(h)),
      data: new Uint8ClampedArray(Math.max(0, Math.floor(w)) * Math.max(0, Math.floor(h)) * 4),
    }),
    getImageData: (_x: number, _y: number, w: number, h: number) => ({
      width: Math.max(0, Math.floor(w)),
      height: Math.max(0, Math.floor(h)),
      data: new Uint8ClampedArray(Math.max(0, Math.floor(w)) * Math.max(0, Math.floor(h)) * 4),
    }),
    putImageData: noop,
  };
}

function createCanvasStub(): StubCanvasElement {
  const canvas: StubCanvasElement = {
    width: 300,
    height: 150,
    getContext(type: string) {
      if (type !== '2d') return null;
      return createContext2DStub(canvas);
    },
  };
  return canvas;
}

let savedDocumentDescriptor: PropertyDescriptor | undefined;
let installedDocumentStub = false;

beforeAll(() => {
  savedDocumentDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'document');
  if (!savedDocumentDescriptor) {
    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      writable: true,
      value: {
        createElement(tag: string) {
          if (tag.toLowerCase() === 'canvas') {
            return createCanvasStub();
          }
          throw new Error(`Unexpected document.createElement('${tag}') in headless test`);
        },
      },
    });
    installedDocumentStub = true;
  }
});

afterAll(() => {
  if (!installedDocumentStub) return;
  if (savedDocumentDescriptor) {
    Object.defineProperty(globalThis, 'document', savedDocumentDescriptor);
  } else {
    Reflect.deleteProperty(globalThis, 'document');
  }
});

function isFiniteVec3(v: THREE.Vector3): boolean {
  return Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
}

function isFiniteBox(box: THREE.Box3): boolean {
  return !box.isEmpty() && isFiniteVec3(box.min) && isFiniteVec3(box.max);
}

function isFiniteSphere(sphere: THREE.Sphere): boolean {
  return isFiniteVec3(sphere.center) && Number.isFinite(sphere.radius) && sphere.radius >= 0;
}

function assertArrayFinite(
  arr: ArrayLike<number>,
  label: string,
  maxItems = arr.length,
): void {
  const limit = Math.min(arr.length, maxItems);
  for (let i = 0; i < limit; i++) {
    const value = arr[i];
    if (value === undefined || !Number.isFinite(value)) {
      throw new Error(`Non-finite value (${String(value)}) in ${label} at index ${i}`);
    }
  }
}

function assertObjectTreeFinite(root: THREE.Object3D, label: string): THREE.Box3 {
  root.updateMatrixWorld(true);

  let meshCount = 0;
  const checkedGeometries = new Set<THREE.BufferGeometry>();

  root.traverse((obj) => {
    const name = obj.name || obj.type;
    const objLabel = `${label}/${name}`;

    if (!isFiniteVec3(obj.position)) {
      throw new Error(`Non-finite position on ${objLabel}: ${obj.position.toArray().join(', ')}`);
    }
    if (
      !Number.isFinite(obj.quaternion.x) ||
      !Number.isFinite(obj.quaternion.y) ||
      !Number.isFinite(obj.quaternion.z) ||
      !Number.isFinite(obj.quaternion.w)
    ) {
      throw new Error(`Non-finite quaternion on ${objLabel}`);
    }
    if (!isFiniteVec3(obj.scale)) {
      throw new Error(`Non-finite scale on ${objLabel}`);
    }
    assertArrayFinite(obj.matrixWorld.elements, `${objLabel}.matrixWorld`);

    if (
      !(obj instanceof THREE.Mesh) &&
      !(obj instanceof THREE.Line) &&
      !(obj instanceof THREE.Points)
    ) {
      return;
    }

    meshCount++;

    if (obj instanceof THREE.InstancedMesh) {
      const matrixCount = obj.count * 16;
      assertArrayFinite(obj.instanceMatrix.array, `${objLabel}.instanceMatrix`, matrixCount);
      if (obj.instanceColor) {
        assertArrayFinite(obj.instanceColor.array, `${objLabel}.instanceColor`, obj.count * 3);
      }
    }

    const geom = obj.geometry;
    if (!geom || checkedGeometries.has(geom)) return;
    checkedGeometries.add(geom);

    for (const attrName of ['position', 'normal', 'uv', 'color'] as const) {
      const attr = geom.getAttribute(attrName);
      if (!attr) continue;
      if (attr instanceof THREE.InterleavedBufferAttribute) {
        for (let i = 0; i < attr.count; i++) {
          for (let c = 0; c < attr.itemSize; c++) {
            const v =
              c === 0
                ? attr.getX(i)
                : c === 1
                  ? attr.getY(i)
                  : c === 2
                    ? attr.getZ(i)
                    : attr.getW(i);
            if (!Number.isFinite(v)) {
              throw new Error(`Non-finite ${attrName} on ${objLabel} at vertex ${i}[${c}]`);
            }
          }
        }
      } else {
        assertArrayFinite(attr.array, `${objLabel}.attributes.${attrName}`);
      }
    }

    // Check pre-computed bounds directly before recomputing so stale NaN bounds are caught.
    if (geom.boundingBox && !isFiniteBox(geom.boundingBox)) {
      throw new Error(
        `Non-finite or empty precomputed boundingBox on ${objLabel}: ` +
          `${geom.boundingBox.min.toArray().join(',')}..${geom.boundingBox.max.toArray().join(',')}`,
      );
    }
    if (geom.boundingSphere && !isFiniteSphere(geom.boundingSphere)) {
      throw new Error(
        `Non-finite precomputed boundingSphere on ${objLabel}: ` +
          `center=${geom.boundingSphere.center.toArray().join(',')} r=${geom.boundingSphere.radius}`,
      );
    }

    const pos = geom.getAttribute('position');
    if (pos && pos.count > 0) {
      geom.computeBoundingBox();
      geom.computeBoundingSphere();
      if (!geom.boundingBox || !isFiniteBox(geom.boundingBox)) {
        throw new Error(`Non-finite computed boundingBox on ${objLabel}`);
      }
      if (!geom.boundingSphere || !isFiniteSphere(geom.boundingSphere)) {
        throw new Error(`Non-finite computed boundingSphere on ${objLabel}`);
      }
    }
  });

  expect(meshCount).toBeGreaterThan(0);

  const worldBox = new THREE.Box3().setFromObject(root);
  expect(isFiniteBox(worldBox)).toBe(true);
  return worldBox;
}

function assertCameraFinite(controller: WorldCameraController, label: string): void {
  const { camera } = controller;
  if (!isFiniteVec3(camera.position)) {
    throw new Error(`Non-finite camera.position for ${label}: ${camera.position.toArray().join(', ')}`);
  }
  if (
    !Number.isFinite(camera.quaternion.x) ||
    !Number.isFinite(camera.quaternion.y) ||
    !Number.isFinite(camera.quaternion.z) ||
    !Number.isFinite(camera.quaternion.w)
  ) {
    throw new Error(`Non-finite camera.quaternion for ${label}`);
  }
  if (!Number.isFinite(controller.distance) || controller.distance <= 0) {
    throw new Error(`Invalid camera.distance for ${label}: ${controller.distance}`);
  }
  assertArrayFinite(camera.matrixWorld.elements, `${label}.camera.matrixWorld`);
  assertArrayFinite(camera.projectionMatrix.elements, `${label}.camera.projectionMatrix`);
}

function hasSameCollegeAncestor(object: THREE.Object3D, id: CollegeBuildingId): boolean {
  let cursor: THREE.Object3D | null = object.parent;
  while (cursor) {
    if (cursor.userData['collegeId'] === id) return true;
    cursor = cursor.parent;
  }
  return false;
}

function assertFlagGeometryFinite(
  flagMesh: THREE.Mesh,
  label: string,
  options: { requireNonNegativeX: boolean; maxAbsZ: number },
): void {
  const geom = flagMesh.geometry;
  const pos = geom.getAttribute('position') as THREE.BufferAttribute;
  expect(pos.count).toBeGreaterThan(0);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
      throw new Error(`Non-finite flag vertex in ${label} at ${i}: (${x}, ${y}, ${z})`);
    }
    if (options.requireNonNegativeX && x < 0) {
      throw new Error(`Negative flag base x (${x}) in ${label} at ${i}`);
    }
    if (Math.abs(z) > options.maxAbsZ) {
      throw new Error(`Flag z ripple (${z}) exceeded ${options.maxAbsZ} in ${label} at ${i}`);
    }
  }

  const normal = geom.getAttribute('normal');
  if (normal) {
    assertArrayFinite(normal.array, `${label}.attributes.normal`);
  }

  if (geom.boundingBox && !isFiniteBox(geom.boundingBox)) {
    throw new Error(`Non-finite precomputed boundingBox on ${label}`);
  }
  if (geom.boundingSphere && !isFiniteSphere(geom.boundingSphere)) {
    throw new Error(`Non-finite precomputed boundingSphere on ${label}`);
  }
}

describe('world geometry finite-vertex and bounds regressions', () => {
  test(
    'station keeps tiranga flag and all bounds finite over several seconds',
    () => {
      const group = new THREE.Group();
      const spec = LANDMARK_SPECS.station;
      group.position.set(spec.position[0], spec.position[1], spec.position[2]);
      const update = buildStation(group);

      try {
        const flag = group.getObjectByName('shk-tiranga-flag');
        expect(flag).toBeInstanceOf(THREE.Mesh);
        const flagMesh = flag as THREE.Mesh;

        const root = group.getObjectByName('sheikhpura-station')!;
        const memu = root.getObjectByName('gaya-memu-63385')!;
        const express = root.getObjectByName('vande-bharat-22500')!;
        expect(memu.parent).toBe(root);
        expect(express.parent).toBe(root);

        // Sample the 24-second cycle independently of the updater. Null means hidden.
        const timetable = new Map<number, [number | null, number | null]>([
          [0, [0, null]],
          [3.36, [0, -11.75]],
          [4.8, [0, 0]],
          [6.24, [0, 11.75]],
          [8, [0, null]],
          [12.72, [-2.8125, null]],
          [16, [null, null]],
          [20.64, [2.8125, null]],
          [24, [0, null]],
        ]);
        const camera = new WorldCameraController(16 / 9);
        const initialPosition = new THREE.Vector3();
        const stationTicks = new Set([...MULTI_SECOND_TICKS, ...timetable.keys(), 100, 1000, -2.5]);
        const fullAuditTicks = new Set<number>([0, 1.5, 5, 1000, -2.5]);
        let firstBox: THREE.Box3 | null = null;

        for (const t of stationTicks) {
          update(t);

          // The cloth must stay on the fly side of the pole.
          assertFlagGeometryFinite(flagMesh, `station-flag@t=${t}`, {
            requireNonNegativeX: true,
            maxAbsZ: 0.3,
          });
          // Station explicitly recomputes flag boundingBox and boundingSphere each tick.
          expect(flagMesh.geometry.boundingBox).not.toBeNull();
          expect(flagMesh.geometry.boundingSphere).not.toBeNull();
          expect(isFiniteBox(flagMesh.geometry.boundingBox!)).toBe(true);
          expect(isFiniteSphere(flagMesh.geometry.boundingSphere!)).toBe(true);

          const rawBox = fullAuditTicks.has(t)
            ? assertObjectTreeFinite(group, `station@t=${t}`)
            : new THREE.Box3().setFromObject(group);
          expect(isFiniteBox(rawBox)).toBe(true);

          // GPU clipping doesn't trim CPU bounds. Both trains remain in the full audit.
          const box = new THREE.Box3();
          for (const child of root.children) {
            if (child !== memu && child !== express) box.expandByObject(child);
          }
          expect(isFiniteBox(box)).toBe(true);
          const sample = timetable.get(t);
          for (const [train, z, limit, expected] of [
            [memu, -2.5, 22.5, sample?.[0]],
            [express, -6.2, 23.5, sample?.[1]],
          ] as const) {
            expect(train.position.y).toBeCloseTo(0.26, 6);
            expect(train.position.z).toBeCloseTo(z, 6);
            expect(Math.abs(train.position.x)).toBeLessThanOrEqual(limit);
            if (expected !== undefined) {
              expect(train.visible).toBe(expected !== null);
              expect(train.position.x).toBeCloseTo(expected ?? 0, 6);
            }
          }

          camera.refineLandmarkBounds('station', box);
          camera.snapToView('station');
          assertCameraFinite(camera, `station-refined@t=${t}`);
          if (!firstBox) initialPosition.copy(camera.camera.position);
          expect(camera.camera.position.distanceTo(initialPosition)).toBeLessThan(0.1);

          if (!firstBox) {
            firstBox = box.clone();
          } else {
            // Animated flag must not blow up overall station bounds.
            expect(Math.abs(box.min.x - firstBox.min.x)).toBeLessThan(1);
            expect(Math.abs(box.max.x - firstBox.max.x)).toBeLessThan(1);
            expect(Math.abs(box.min.y - firstBox.min.y)).toBeLessThan(1);
            expect(Math.abs(box.max.y - firstBox.max.y)).toBeLessThan(1);
            expect(Math.abs(box.min.z - firstBox.min.z)).toBeLessThan(1);
            expect(Math.abs(box.max.z - firstBox.max.z)).toBeLessThan(1);
          }
        }

        const [px, py, pz] = spec.position;
        expect(firstBox!.min.x).toBeGreaterThan(px - 20);
        expect(firstBox!.max.x).toBeLessThan(px + 20);
        expect(firstBox!.min.y).toBeGreaterThan(py - 2);
        expect(firstBox!.max.y).toBeLessThan(py + 22);
        expect(firstBox!.min.z).toBeGreaterThan(pz - 18);
        expect(firstBox!.max.z).toBeLessThan(pz + 18);
      } finally {
        disposeSceneResources(group);
      }
    },
    HEAVY_TEST_TIMEOUT_MS,
  );

  test(
    'updated campus signage, PBR surfaces, and flag stay finite over several seconds',
    () => {
      const group = new THREE.Group();
      const spec = LANDMARK_SPECS.campus;
      group.position.set(spec.position[0], spec.position[1], spec.position[2]);
      const update = buildCampus(group);

      try {
        const requiredMeshes = [
          'indian-flag',
          'campus-roof-concrete',
          'campus-crest-medallion',
          'campus-crest-artwork',
          'campus-fascia-letters',
          'campus-canopy-letters',
          'campus-fascia-shadows',
          'campus-canopy-shadows',
        ] as const;

        for (const name of requiredMeshes) {
          const obj = group.getObjectByName(name);
          expect(obj).toBeInstanceOf(THREE.Mesh);
        }

        const flagMesh = group.getObjectByName('indian-flag') as THREE.Mesh;
        const fullAuditTicks = new Set<number>([0, 1.5, 5, 12]);
        let firstBox: THREE.Box3 | null = null;

        for (const t of MULTI_SECOND_TICKS) {
          update(t);

          assertFlagGeometryFinite(flagMesh, `campus-flag@t=${t}`, {
            requireNonNegativeX: false,
            maxAbsZ: 0.2,
          });
          flagMesh.geometry.computeBoundingBox();
          flagMesh.geometry.computeBoundingSphere();
          expect(isFiniteBox(flagMesh.geometry.boundingBox!)).toBe(true);
          expect(isFiniteSphere(flagMesh.geometry.boundingSphere!)).toBe(true);

          const box = fullAuditTicks.has(t)
            ? assertObjectTreeFinite(group, `campus@t=${t}`)
            : new THREE.Box3().setFromObject(group);
          expect(isFiniteBox(box)).toBe(true);

          if (!firstBox) {
            firstBox = box.clone();
          } else {
            expect(Math.abs(box.min.x - firstBox.min.x)).toBeLessThan(0.5);
            expect(Math.abs(box.max.x - firstBox.max.x)).toBeLessThan(0.5);
            expect(Math.abs(box.min.y - firstBox.min.y)).toBeLessThan(0.5);
            expect(Math.abs(box.max.y - firstBox.max.y)).toBeLessThan(0.5);
            expect(Math.abs(box.min.z - firstBox.min.z)).toBeLessThan(0.5);
            expect(Math.abs(box.max.z - firstBox.max.z)).toBeLessThan(0.5);
          }
        }

        const [px, py, pz] = spec.position;
        expect(firstBox!.min.x).toBeGreaterThan(px - 15);
        expect(firstBox!.max.x).toBeLessThan(px + 15);
        expect(firstBox!.min.y).toBeGreaterThan(py - 2);
        expect(firstBox!.max.y).toBeLessThan(py + 18);
        expect(firstBox!.min.z).toBeGreaterThan(pz - 12);
        expect(firstBox!.max.z).toBeLessThan(pz + 12);

        const camera = new WorldCameraController(16 / 9);
        camera.refineLandmarkBounds('campus', firstBox!);
        camera.snapToView('campus');
        assertCameraFinite(camera, 'campus-refined');
      } finally {
        disposeSceneResources(group);
      }
    },
    HEAVY_TEST_TIMEOUT_MS,
  );

  test(
    'gate builds with canvas APIs and stays finite after static merge',
    () => {
      const group = new THREE.Group();
      try {
        buildGate(group);
        const box = assertObjectTreeFinite(group, 'gate');
        expect(box.max.x - box.min.x).toBeGreaterThan(5);
        expect(box.max.y - box.min.y).toBeGreaterThan(2);
        expect(box.max.z - box.min.z).toBeGreaterThan(1);
      } finally {
        disposeSceneResources(group);
      }
    },
    HEAVY_TEST_TIMEOUT_MS,
  );

  test(
    'workshop and ghat stay finite after animation ticks and static merges',
    () => {
      const cases: ReadonlyArray<{
        id: LandmarkId;
        build: (parent: THREE.Group) => void | ((timeSeconds: number) => void);
      }> = [
        { id: 'workshop', build: buildWorkshop },
        { id: 'ghat', build: buildGhat },
      ];

      const camera = new WorldCameraController(16 / 9);

      for (const entry of cases) {
        const group = new THREE.Group();
        const spec = LANDMARK_SPECS[entry.id];
        group.position.set(spec.position[0], spec.position[1], spec.position[2]);

        try {
          const maybeUpdate = entry.build(group);
          if (typeof maybeUpdate === 'function') {
            for (const t of [0, 0.5, 2, 5, 12]) {
              maybeUpdate(t);
              assertObjectTreeFinite(group, `${entry.id}@t=${t}`);
            }
          } else {
            mergeStaticGroup(group, entry.id);
            assertObjectTreeFinite(group, `${entry.id}-merged`);
          }

          const box = new THREE.Box3().setFromObject(group);
          expect(isFiniteBox(box)).toBe(true);
          camera.refineLandmarkBounds(entry.id, box);
          camera.snapToView(entry.id);
          assertCameraFinite(camera, `${entry.id}-refined`);
        } finally {
          disposeSceneResources(group);
        }
      }
    },
    HEAVY_TEST_TIMEOUT_MS,
  );

  test(
    'college and every collegeId building keep finite vertices and bounds over several seconds',
    () => {
      const root = new THREE.Group();
      const update = buildCollege(root);

      try {
        const fullAuditTicks = new Set<number>([0, 2, 5]);
        let initialBox: THREE.Box3 | null = null;

        for (const t of [0, 0.5, 2, 5, 12]) {
          update(t);
          const box = fullAuditTicks.has(t)
            ? assertObjectTreeFinite(root, `college@t=${t}`)
            : new THREE.Box3().setFromObject(root);
          expect(isFiniteBox(box)).toBe(true);
          if (!initialBox) {
            initialBox = box.clone();
          } else {
            expect(Math.abs(box.min.x - initialBox.min.x)).toBeLessThan(2);
            expect(Math.abs(box.max.x - initialBox.max.x)).toBeLessThan(2);
            expect(Math.abs(box.min.y - initialBox.min.y)).toBeLessThan(2);
            expect(Math.abs(box.max.y - initialBox.max.y)).toBeLessThan(2);
            expect(Math.abs(box.min.z - initialBox.min.z)).toBeLessThan(2);
            expect(Math.abs(box.max.z - initialBox.max.z)).toBeLessThan(2);
          }
        }

        const boundsById = new Map<CollegeBuildingId, THREE.Box3>();
        const scratch = new THREE.Box3();
        root.updateMatrixWorld(true);

        root.traverse((obj) => {
          const id = obj.userData['collegeId'];
          if (!isCollegeBuildingId(id) || hasSameCollegeAncestor(obj, id)) return;
          scratch.setFromObject(obj);
          expect(isFiniteBox(scratch)).toBe(true);
          const existing = boundsById.get(id);
          if (existing) {
            existing.union(scratch);
          } else {
            boundsById.set(id, scratch.clone());
          }
        });

        const expectedIds = Object.keys(COLLEGE_SPECS) as CollegeBuildingId[];
        for (const id of expectedIds) {
          const box = boundsById.get(id);
          expect(box).toBeDefined();
          expect(isFiniteBox(box!)).toBe(true);
        }

        const camera = new WorldCameraController(16 / 9);
        camera.setMode('college');
        for (const [id, box] of boundsById) {
          camera.refineCollegeBounds(id, box);
          camera.snapToView(id);
          assertCameraFinite(camera, `college-${id}`);
        }
        camera.snapToView('college');
        assertCameraFinite(camera, 'college-overview');
      } finally {
        disposeSceneResources(root);
      }
    },
    HEAVY_TEST_TIMEOUT_MS,
  );

  test(
    'terrain, life, and archipelago (incl. kites) stay finite across animation ticks',
    () => {
      const scene = new THREE.Scene();
      const terrainGroup = new THREE.Group();
      const lifeGroup = new THREE.Group();
      scene.add(terrainGroup, lifeGroup);

      try {
        const terrainUpdate = buildTerrain(terrainGroup);
        const lifeUpdate = buildLife(lifeGroup);
        const archipelago = mountArchipelago(scene);

        const camera = new WorldCameraController(16 / 9);

        for (const t of [0, 0.05, 1.2, 18.5, 300]) {
          terrainUpdate(t);
          lifeUpdate(t);
          for (const update of archipelago.updaters) {
            update(t);
          }
          assertObjectTreeFinite(terrainGroup, `terrain@t=${t}`);
          assertObjectTreeFinite(lifeGroup, `life@t=${t}`);
          for (const spec of SCENERY_SPECS) {
            assertObjectTreeFinite(archipelago.groups[spec.id], `archipelago-${spec.id}@t=${t}`);
          }
        }

        for (const spec of SCENERY_SPECS) {
          if (!spec.clickable) continue;
          const satId = spec.id as SatelliteId;
          const satBox = new THREE.Box3().setFromObject(archipelago.groups[satId]);
          expect(isFiniteBox(satBox)).toBe(true);
          camera.refineSatelliteBounds(satId, satBox);
          camera.snapToView(satId);
          assertCameraFinite(camera, `satellite-${satId}`);
        }
      } finally {
        disposeSceneResources(scene);
      }
    },
    HEAVY_TEST_TIMEOUT_MS,
  );

  test(
    'girls courtyard volleyball crosses net z=0 repeatedly within finite court bounds',
    () => {
      const group = new THREE.Group();
      const update = buildGirlsCourtyard(group);
      expect(typeof update).toBe('function');

      try {
        const ball = group.getObjectByName('courtyard-volleyball');
        expect(ball).toBeInstanceOf(THREE.Object3D);

        const pos = new THREE.Vector3();
        const sampleCount = 120;
        const step = 0.1;
        const fullAuditTicks = new Set<number>([0, 30, 60, 120]);
        const recorded = new Map<number, THREE.Vector3>();
        let firstBox: THREE.Box3 | null = null;
        let minZ = Number.POSITIVE_INFINITY;
        let maxZ = Number.NEGATIVE_INFINITY;
        let prevSign = 0;
        let zCrossings = 0;

        for (let i = 0; i <= sampleCount; i++) {
          const t = i * step;
          update(t);
          group.updateMatrixWorld(true);
          ball!.getWorldPosition(pos);

          expect(isFiniteVec3(pos)).toBe(true);
          expect(Math.abs(pos.x)).toBeLessThanOrEqual(4.95);
          expect(Math.abs(pos.z)).toBeLessThanOrEqual(3.45);
          expect(pos.y).toBeGreaterThanOrEqual(0);
          expect(pos.y).toBeLessThanOrEqual(12);

          minZ = Math.min(minZ, pos.z);
          maxZ = Math.max(maxZ, pos.z);

          const sign = Math.abs(pos.z) > 1e-4 ? Math.sign(pos.z) : 0;
          if (sign !== 0) {
            if (prevSign !== 0 && sign !== prevSign) {
              zCrossings++;
            }
            prevSign = sign;
          }

          if (i === 0 || i === 15 || i === 45) {
            recorded.set(t, pos.clone());
          }

          const box = fullAuditTicks.has(i)
            ? assertObjectTreeFinite(group, `girls-courtyard@t=${t.toFixed(1)}`)
            : new THREE.Box3().setFromObject(group);
          expect(isFiniteBox(box)).toBe(true);

          if (!firstBox) {
            firstBox = box.clone();
          } else {
            expect(Math.abs(box.min.x - firstBox.min.x)).toBeLessThan(2);
            expect(Math.abs(box.max.x - firstBox.max.x)).toBeLessThan(2);
            expect(Math.abs(box.min.y - firstBox.min.y)).toBeLessThan(6);
            expect(Math.abs(box.max.y - firstBox.max.y)).toBeLessThan(6);
            expect(Math.abs(box.min.z - firstBox.min.z)).toBeLessThan(2);
            expect(Math.abs(box.max.z - firstBox.max.z)).toBeLessThan(2);
          }
        }

        expect(minZ).toBeLessThan(0);
        expect(maxZ).toBeGreaterThan(0);
        expect(zCrossings).toBeGreaterThanOrEqual(2);

        // Revisiting earlier timestamps must reproduce the same finite trajectory.
        for (const [t, expected] of recorded) {
          update(t);
          group.updateMatrixWorld(true);
          ball!.getWorldPosition(pos);
          expect(isFiniteVec3(pos)).toBe(true);
          expect(pos.x).toBeCloseTo(expected.x, 5);
          expect(pos.y).toBeCloseTo(expected.y, 5);
          expect(pos.z).toBeCloseTo(expected.z, 5);
        }
      } finally {
        disposeSceneResources(group);
      }
    },
    HEAVY_TEST_TIMEOUT_MS,
  );
});

describe('WorldCameraController NaN and framing guards', () => {
  test('ignores empty, NaN, and infinite refinement bounds', () => {
    const controller = new WorldCameraController(16 / 9);

    const poisonBoxes = [
      new THREE.Box3(),
      new THREE.Box3(
        new THREE.Vector3(Number.NaN, 0, 0),
        new THREE.Vector3(10, 10, 10),
      ),
      new THREE.Box3(
        new THREE.Vector3(-10, -Number.POSITIVE_INFINITY, -10),
        new THREE.Vector3(10, 10, 10),
      ),
      new THREE.Box3(
        new THREE.Vector3(-10, 0, -10),
        new THREE.Vector3(Number.POSITIVE_INFINITY, 10, 10),
      ),
    ];

    controller.snapToView('station');
    const stationBaseline = controller.camera.position.clone();
    for (const box of poisonBoxes) {
      controller.refineLandmarkBounds('station', box);
      controller.snapToView('station');
      assertCameraFinite(controller, 'station-after-poison-box');
      expect(controller.camera.position.distanceTo(stationBaseline)).toBe(0);
    }

    controller.snapToView('ferry');
    const ferryBaseline = controller.camera.position.clone();
    for (const box of poisonBoxes) {
      controller.refineSatelliteBounds('ferry', box);
      controller.snapToView('ferry');
      assertCameraFinite(controller, 'ferry-after-poison-box');
      expect(controller.camera.position.distanceTo(ferryBaseline)).toBe(0);
    }

    controller.setMode('college');
    controller.snapToView('admin');
    const adminBaseline = controller.camera.position.clone();
    for (const box of poisonBoxes) {
      controller.refineCollegeBounds('admin', box);
      controller.snapToView('admin');
      assertCameraFinite(controller, 'admin-after-poison-box');
      expect(controller.camera.position.distanceTo(adminBaseline)).toBe(0);
    }
  });

  test('stays finite across degenerate zoom, pan, orbit, resize, and mode transitions', () => {
    const controller = new WorldCameraController(16 / 9);

    for (const factor of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 0, -2, 0.25, 4]) {
      controller.zoomByFactor(factor, new THREE.Vector3(12, 0, -8));
      controller.update(0.016);
      assertCameraFinite(controller, `zoom-${String(factor)}`);
    }

    controller.panByPixels(240, -180, 0);
    controller.panByKeys(1, 1, 0.05);
    controller.orbitByPixels(5000, 5000);
    controller.orbitByPixels(-5000, -5000);
    controller.update(0.05);
    assertCameraFinite(controller, 'extreme-pan-orbit');

    for (const aspect of [0, -1, 0.45, 0.89, 1, 16 / 9]) {
      controller.resize(aspect, 'overview', true);
      assertCameraFinite(controller, `resize-world-${aspect}`);
    }

    controller.setMode('college');
    controller.goTo('admin');
    controller.update(0.016);
    assertCameraFinite(controller, 'college-transition-mid');
    controller.update(5);
    assertCameraFinite(controller, 'college-transition-end');

    controller.resize(0.45, 'college', true);
    assertCameraFinite(controller, 'resize-college-portrait');
    controller.resize(0.45, 'field', false);
    controller.snapToView('field');
    assertCameraFinite(controller, 'college-field-portrait');

    controller.setReducedMotion(true);
    controller.goTo('tapri');
    assertCameraFinite(controller, 'college-tapri-reduced-motion');
    controller.setMode('world');
    controller.goTo('overview');
    assertCameraFinite(controller, 'world-overview-reduced-motion');
  });
});
