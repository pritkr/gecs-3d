import * as THREE from 'three';
import { SCENERY_SPECS, type SatelliteId } from './archipelago';
import type { SceneMode } from './atmosphere';

export type LandmarkId = 'campus' | 'workshop' | 'station' | 'ghat';
export type ViewId = LandmarkId | 'overview';

export type CollegeBuildingId =
  | 'admin'
  | 'boys1'
  | 'boys2'
  | 'girls'
  | 'faculty'
  | 'field'
  | 'lab'
  | 'pond'
  | 'hall'
  | 'tapri'
  | 'sikandar';
export type CollegeViewId = 'college' | CollegeBuildingId;
export type FocusId = ViewId | CollegeViewId;
export type CameraFocusId = FocusId | SatelliteId | 'station-trains';
export type EntranceId = 'boys1' | 'boys2' | 'girls' | 'faculty';

export interface ViewPose {
  target: THREE.Vector3;
  azimuth: number; // radians around Y from +Z toward +X
  elevation: number; // radians above XZ plane
  distance: number;
}

export interface LandmarkSpec {
  id: LandmarkId;
  position: readonly [number, number, number];
  defaultAzimuthDeg: number;
  defaultElevationDeg: number;
  defaultBoxSize: readonly [number, number, number];
  targetOffset: readonly [number, number, number];
  fitPadding: number;
}

export const LANDMARK_SPECS: Record<LandmarkId, LandmarkSpec> = {
  campus: {
    id: 'campus',
    position: [-23, 0, -14],
    defaultAzimuthDeg: 18,
    defaultElevationDeg: 30,
    defaultBoxSize: [26, 12, 20],
    targetOffset: [0, 3.2, 0.5],
    fitPadding: 0.78,
  },
  workshop: {
    id: 'workshop',
    position: [19, 0, -14],
    defaultAzimuthDeg: 11,
    defaultElevationDeg: 31,
    defaultBoxSize: [26, 12, 20],
    targetOffset: [0, 3.0, 0.5],
    fitPadding: 0.78,
  },
  station: {
    id: 'station',
    position: [-23, 0, 16],
    defaultAzimuthDeg: 20,
    defaultElevationDeg: 28,
    defaultBoxSize: [26, 12, 20],
    targetOffset: [0, 2.8, 0.5],
    fitPadding: 0.78,
  },
  ghat: {
    id: 'ghat',
    position: [19, 0, 16],
    defaultAzimuthDeg: 12,
    defaultElevationDeg: 26,
    defaultBoxSize: [26, 11, 22],
    targetOffset: [0, 2.4, 2.0],
    fitPadding: 0.78,
  },
};

export interface CollegeSpec {
  id: CollegeBuildingId;
  position: readonly [number, number, number];
  defaultBoxSize: readonly [number, number, number];
  defaultAzimuthDeg: number;
  defaultElevationDeg: number;
  targetYRatio: number;
  fitPadding: number;
}

export const COLLEGE_SPECS: Record<CollegeBuildingId, CollegeSpec> = {
  admin: {
    id: 'admin',
    position: [-34, 0, -1],
    defaultBoxSize: [38, 13, 24],
    defaultAzimuthDeg: -48, // Architectural 3/4 eye-level view matching gecblock.png (yaw -64.2deg + 16deg)
    defaultElevationDeg: 12,
    targetYRatio: 0.44,
    fitPadding: 0.88,
  },
  boys1: {
    id: 'boys1',
    position: [-2, 0, 30],
    defaultBoxSize: [20, 10, 18],
    defaultAzimuthDeg: 15, // Front view matching yaw 0.26 rad (~14.9°)
    defaultElevationDeg: 15,
    targetYRatio: 0.34,
    fitPadding: 0.80,
  },
  boys2: {
    id: 'boys2',
    position: [20, 0, 24],
    defaultBoxSize: [20, 10, 18],
    defaultAzimuthDeg: 15, // Front view matching yaw 0.26 rad (~14.9°)
    defaultElevationDeg: 15,
    targetYRatio: 0.34,
    fitPadding: 0.80,
  },
  girls: {
    id: 'girls',
    position: [44, 0, -10],
    defaultBoxSize: [16, 6.5, 19],
    defaultAzimuthDeg: -78, // Pond-side approach shows +Z portal facing -X pond cleanly
    defaultElevationDeg: 20,
    targetYRatio: 0.36,
    fitPadding: 0.80,
  },
  faculty: {
    id: 'faculty',
    position: [7, 0, -29.2],
    defaultBoxSize: [18, 17, 17],
    defaultAzimuthDeg: -12, // Near-frontal approach frames +Z gate cleanly above HUD
    defaultElevationDeg: 15,
    targetYRatio: 0.34,
    fitPadding: 0.74,
  },
  field: {
    id: 'field',
    position: [-7, 0, -1],
    // Higher angle from opposite (+X) side clears the admin roof & frames both cricket oval and volleyball
    defaultBoxSize: [18, 3.5, 22],
    defaultAzimuthDeg: 105,
    defaultElevationDeg: 58,
    targetYRatio: 0.14,
    fitPadding: 0.96,
  },
  lab: {
    id: 'lab',
    position: [-16, 0, -25],
    defaultBoxSize: [20, 10, 18],
    defaultAzimuthDeg: -54,
    defaultElevationDeg: 34,
    targetYRatio: 0.38,
    fitPadding: 0.82,
  },
  pond: {
    id: 'pond',
    position: [17, 0, -9],
    defaultBoxSize: [20, 6, 18],
    defaultAzimuthDeg: -46,
    defaultElevationDeg: 38,
    targetYRatio: 0.14,
    fitPadding: 0.84,
  },
  hall: {
    id: 'hall',
    position: [-23, 0, 31],
    defaultBoxSize: [10, 8, 15],
    defaultAzimuthDeg: -42,
    defaultElevationDeg: 32,
    targetYRatio: 0.38,
    fitPadding: 0.82,
  },
  tapri: {
    id: 'tapri',
    position: [-88.9, 0, 18.9],
    defaultBoxSize: [6, 4, 4],
    defaultAzimuthDeg: 31, // Facing +Z/+X front (yaw +0.443 rad ≈ 25.4°)
    defaultElevationDeg: 10,
    targetYRatio: 0.36,
    fitPadding: 0.80,
  },
  sikandar: {
    id: 'sikandar',
    position: [-94.59, 0, 21.59],
    defaultBoxSize: [6, 4, 4],
    defaultAzimuthDeg: 31, // Facing +Z/+X front (yaw +0.443 rad ≈ 25.4°)
    defaultElevationDeg: 10,
    targetYRatio: 0.36,
    fitPadding: 0.80,
  },
};

const COLLEGE_BUILDING_IDS = new Set<string>(Object.keys(COLLEGE_SPECS));

export function isCollegeBuildingId(id: unknown): id is CollegeBuildingId {
  return typeof id === 'string' && COLLEGE_BUILDING_IDS.has(id);
}

export function isCollegeViewId(id: string): id is CollegeViewId {
  return id === 'college' || isCollegeBuildingId(id);
}

export const WORLD_FOV_DEG = 25;

// Initial overview stays focused on the MAIN campus island (86x64 centered at origin)
const OVERVIEW_BOX = new THREE.Box3(
  new THREE.Vector3(-44, 0, -30),
  new THREE.Vector3(44, 11, 31),
);
const OVERVIEW_TARGET = new THREE.Vector3(-0.5, 1.2, 4.2);
const OVERVIEW_AZIMUTH = THREE.MathUtils.degToRad(14);
const OVERVIEW_ELEVATION = THREE.MathUtils.degToRad(35.5);

// Full archipelago envelope including ratoiya (+X) & girihinda (-Z hill)
const ARCHIPELAGO_BOX = new THREE.Box3(
  new THREE.Vector3(-72, 0, -60),
  new THREE.Vector3(74, 18, 54),
);
const ARCHIPELAGO_TARGET = new THREE.Vector3(1, 2.0, 0);

// Actual college campus landmarks inside octagonal wall (including gate edge), no cropping.
const COLLEGE_BOX = new THREE.Box3(
  new THREE.Vector3(-58, 0, -38),
  new THREE.Vector3(56, 17, 40),
);
const COLLEGE_OVERVIEW_TARGET = new THREE.Vector3(-1, 2.2, 1.0);
// Slight elevated aerial matching shkDrone15.png: admin front faces camera, gate in foreground.
const COLLEGE_OVERVIEW_AZIMUTH = THREE.MathUtils.degToRad(-64.2);
const COLLEGE_OVERVIEW_ELEVATION = THREE.MathUtils.degToRad(26);
const COLLEGE_PORTRAIT_AZIMUTH = THREE.MathUtils.degToRad(-64.2);
const COLLEGE_PORTRAIT_ELEVATION = THREE.MathUtils.degToRad(34);

interface PanBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const WORLD_PAN_BOUNDS: PanBounds = {
  minX: -72,
  maxX: 76,
  minZ: -58,
  maxZ: 54,
};

const COLLEGE_PAN_BOUNDS: PanBounds = {
  minX: -118,
  maxX: 70,
  minZ: -50,
  maxZ: 50,
};

const WORLD_NEAR = 1.5;
const COURTYARD_FOV_DEG = 80;
const COURTYARD_PORTRAIT_FOV_DEG = 84;
const COURTYARD_NEAR = 0.08;

const BOYS_YAW = 0.26;
const GIRLS_YAW = -Math.PI / 2;
const GIRLS_HEIGHT = 6.5;
const HOSTEL_PORTAL_Z = 7.8;
const GIRLS_GATE_Z = 10.7;
const FACULTY_GATE_Z = 7.85;

// Girls courtyard interior bounds (local space): x±5, z±3.7, y 0..6.5
const COURTYARD_LOCAL_EYE: readonly [number, number, number] = [0, 1.6, 3.45];
const COURTYARD_LOCAL_TARGET: readonly [number, number, number] = [0, 1.35, -1];
const COURTYARD_HALF_X = 5 - 0.35;
const COURTYARD_HALF_Z = 3.7 - 0.25;
const COURTYARD_MIN_Y = 0.6;
const COURTYARD_MAX_Y = GIRLS_HEIGHT - 0.35;
const COURTYARD_MIN_DISTANCE = 1.6;
const COURTYARD_MAX_DISTANCE = 7.8;
const COURTYARD_MIN_ELEVATION = THREE.MathUtils.degToRad(-28);
const COURTYARD_MAX_ELEVATION = THREE.MathUtils.degToRad(62);

function localToWorld(
  origin: readonly [number, number, number],
  yaw: number,
  lx: number,
  ly: number,
  lz: number,
): THREE.Vector3 {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return new THREE.Vector3(
    origin[0] + lx * c + lz * s,
    origin[1] + ly,
    origin[2] - lx * s + lz * c,
  );
}

function worldToLocal(
  origin: readonly [number, number, number],
  yaw: number,
  worldPt: THREE.Vector3,
  out: THREE.Vector3,
): THREE.Vector3 {
  const dx = worldPt.x - origin[0];
  const dz = worldPt.z - origin[2];
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return out.set(dx * c - dz * s, worldPt.y - origin[1], dx * s + dz * c);
}

const PAN_MIN_Y = 0;
const PAN_MAX_Y = 8;
const MIN_ELEVATION = THREE.MathUtils.degToRad(9);
const MAX_ELEVATION = THREE.MathUtils.degToRad(72);
const MIN_DISTANCE = 18;
const COLLEGE_MIN_DISTANCE = 10;
const SHOP_MIN_DISTANCE = 3.5;

function normalizeAngle(rad: number): number {
  const twoPi = Math.PI * 2;
  return ((((rad + Math.PI) % twoPi) + twoPi) % twoPi) - Math.PI;
}

function shortestAngleDelta(from: number, to: number): number {
  return normalizeAngle(to - from);
}

function isFiniteBox(box: THREE.Box3): boolean {
  if (box.isEmpty()) return false;
  const { min, max } = box;
  return (
    Number.isFinite(min.x) &&
    Number.isFinite(min.y) &&
    Number.isFinite(min.z) &&
    Number.isFinite(max.x) &&
    Number.isFinite(max.y) &&
    Number.isFinite(max.z)
  );
}

function easeOutQuart(t: number): number {
  const inv = 1 - t;
  return 1 - inv * inv * inv * inv;
}

export class WorldCameraController {
  readonly camera: THREE.PerspectiveCamera;

  private readonly landmarkBoxes = new Map<LandmarkId, THREE.Box3>();
  private readonly landmarkCenters = new Map<LandmarkId, THREE.Vector3>();
  private readonly satelliteBoxes = new Map<SatelliteId, THREE.Box3>();
  private readonly satelliteCenters = new Map<SatelliteId, THREE.Vector3>();
  private readonly satelliteAngles = new Map<
    SatelliteId,
    { azimuth: number; elevation: number; fitPadding: number }
  >();
  private readonly collegeBoxes = new Map<CollegeBuildingId, THREE.Box3>();
  private readonly collegeCenters = new Map<CollegeBuildingId, THREE.Vector3>();

  private focusId: CameraFocusId = 'overview';
  private activeMode: SceneMode = 'world';
  private activePanBounds: PanBounds = WORLD_PAN_BOUNDS;
  private courtyardActive = false;

  private readonly current: ViewPose;
  private readonly desired: ViewPose;

  private transition: {
    active: boolean;
    elapsed: number;
    duration: number;
    from: ViewPose;
    to: ViewPose;
  } | null = null;

  private opticsTransition: {
    active: boolean;
    elapsed: number;
    duration: number;
    fromFov: number;
    toFov: number;
    fromNear: number;
    toNear: number;
  } | null = null;

  private maxDistance = 245;
  private reducedMotion = false;
  private dirty = true;

  // Scratch vectors to avoid per-frame allocations
  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpUp = new THREE.Vector3();
  private readonly tmpCorner = new THREE.Vector3();
  private readonly tmpOffset = new THREE.Vector3();
  private readonly tmpLocal = new THREE.Vector3();

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(WORLD_FOV_DEG, Math.max(0.1, aspect), WORLD_NEAR, 1200);

    for (const id of Object.keys(LANDMARK_SPECS) as LandmarkId[]) {
      const spec = LANDMARK_SPECS[id];
      const [sx, sy, sz] = spec.defaultBoxSize;
      const [px, py, pz] = spec.position;
      this.landmarkBoxes.set(
        id,
        new THREE.Box3(
          new THREE.Vector3(px - sx * 0.5, py, pz - sz * 0.5),
          new THREE.Vector3(px + sx * 0.5, py + sy, pz + sz * 0.5),
        ),
      );
      this.landmarkCenters.set(
        id,
        new THREE.Vector3(
          px + spec.targetOffset[0],
          py + spec.targetOffset[1],
          pz + spec.targetOffset[2],
        ),
      );
    }

    for (const spec of SCENERY_SPECS) {
      if (!spec.clickable) continue;
      const satId = spec.id as SatelliteId;
      const [sx, sy, sz] = spec.defaultBoxSize;
      const [px, py, pz] = spec.position;
      this.satelliteBoxes.set(
        satId,
        new THREE.Box3(
          new THREE.Vector3(px - sx * 0.5, py, pz - sz * 0.5),
          new THREE.Vector3(px + sx * 0.5, py + sy, pz + sz * 0.5),
        ),
      );
      this.satelliteCenters.set(satId, new THREE.Vector3(px, py + Math.min(3.2, sy * 0.3), pz));
      this.satelliteAngles.set(satId, {
        azimuth: THREE.MathUtils.degToRad(spec.defaultAzimuthDeg),
        elevation: THREE.MathUtils.degToRad(spec.defaultElevationDeg),
        fitPadding: spec.fitPadding,
      });
    }

    for (const id of Object.keys(COLLEGE_SPECS) as CollegeBuildingId[]) {
      const spec = COLLEGE_SPECS[id];
      const [sx, sy, sz] = spec.defaultBoxSize;
      const [px, py, pz] = spec.position;
      this.collegeBoxes.set(
        id,
        new THREE.Box3(
          new THREE.Vector3(px - sx * 0.5, py, pz - sz * 0.5),
          new THREE.Vector3(px + sx * 0.5, py + sy, pz + sz * 0.5),
        ),
      );
      this.collegeCenters.set(id, new THREE.Vector3(px, py + sy * spec.targetYRatio, pz));
    }

    const initial = this.computePoseForView('overview');
    this.maxDistance = this.computeMaxDistance(initial.distance);

    this.current = clonePose(initial);
    this.desired = clonePose(initial);
    this.applyPose(this.current);
  }

  private get minDistance(): number {
    return this.activeMode === 'college' ? COLLEGE_MIN_DISTANCE : MIN_DISTANCE;
  }

  get distance(): number {
    return this.current.distance;
  }

  isInCourtyard(): boolean {
    return this.courtyardActive;
  }

  private getCourtyardFov(): number {
    return this.camera.aspect < 0.9 ? COURTYARD_PORTRAIT_FOV_DEG : COURTYARD_FOV_DEG;
  }

  private setOptics(fov: number, near: number): void {
    if (Math.abs(this.camera.fov - fov) > 1e-4 || Math.abs(this.camera.near - near) > 1e-4) {
      this.camera.fov = fov;
      this.camera.near = near;
      this.camera.updateProjectionMatrix();
    }
  }

  private restoreWorldOptics(): void {
    this.opticsTransition = null;
    this.setOptics(WORLD_FOV_DEG, WORLD_NEAR);
  }

  setReducedMotion(value: boolean): void {
    this.reducedMotion = value;
    if (value && (this.transition || this.opticsTransition)) {
      if (this.transition) {
        this.copyPose(this.current, this.transition.to);
        this.copyPose(this.desired, this.transition.to);
        this.transition = null;
      }
      if (this.opticsTransition) {
        this.setOptics(this.opticsTransition.toFov, this.opticsTransition.toNear);
        this.opticsTransition = null;
      }
      this.applyPose(this.current);
      this.dirty = true;
    }
  }

  /**
   * Refine focus bounds from the landmark group's actual built geometry,
   * clamped so stray far particles/planes can't ruin framing.
   */
  refineLandmarkBounds(id: LandmarkId, worldBox: THREE.Box3): void {
    if (!isFiniteBox(worldBox)) return;
    const spec = LANDMARK_SPECS[id];
    const [px, py, pz] = spec.position;

    const size = new THREE.Vector3();
    worldBox.getSize(size);
    if (!Number.isFinite(size.x) || !Number.isFinite(size.y) || !Number.isFinite(size.z)) return;

    const clampedW = THREE.MathUtils.clamp(size.x, 16, 29);
    const clampedH = THREE.MathUtils.clamp(worldBox.max.y - py, 7, 17);
    const clampedD = THREE.MathUtils.clamp(size.z, 14, 26);

    const minX = Math.max(worldBox.min.x, px - 16);
    const maxX = Math.min(worldBox.max.x, px + 16);
    const minZ = Math.max(worldBox.min.z, pz - 14);
    const maxZ = Math.min(worldBox.max.z, pz + 16);

    const box = new THREE.Box3(
      new THREE.Vector3(
        (minX + maxX) * 0.5 - clampedW * 0.5,
        Math.max(0, Math.min(worldBox.min.y, py)),
        (minZ + maxZ) * 0.5 - clampedD * 0.5,
      ),
      new THREE.Vector3(
        (minX + maxX) * 0.5 + clampedW * 0.5,
        py + clampedH,
        (minZ + maxZ) * 0.5 + clampedD * 0.5,
      ),
    );
    this.landmarkBoxes.set(id, box);

    const center = new THREE.Vector3();
    box.getCenter(center);
    center.y = THREE.MathUtils.clamp(center.y * 0.62, 2.2, 5.2);
    if (id === 'ghat') {
      center.z += 1.4; // Show river steps descending into water
    }
    this.landmarkCenters.set(id, center);
  }

  /**
   * Refine focus bounds from a satellite island group's actual built geometry,
   * clamped so animated water edges or stray particles can't ruin framing.
   */
  refineSatelliteBounds(id: SatelliteId, worldBox: THREE.Box3): void {
    if (!isFiniteBox(worldBox)) return;
    const spec = SCENERY_SPECS.find((s) => s.id === id);
    if (!spec) return;
    const [px, py, pz] = spec.position;
    const [defW, defH, defD] = spec.defaultBoxSize;

    const size = new THREE.Vector3();
    worldBox.getSize(size);
    if (!Number.isFinite(size.x) || !Number.isFinite(size.y) || !Number.isFinite(size.z)) return;

    const clampedW = THREE.MathUtils.clamp(size.x, Math.max(10, defW * 0.65), defW + 6);
    const clampedH = THREE.MathUtils.clamp(worldBox.max.y - py, 5, Math.max(defH + 4, 16));
    const clampedD = THREE.MathUtils.clamp(size.z, Math.max(10, defD * 0.65), defD + 6);

    const box = new THREE.Box3(
      new THREE.Vector3(px - clampedW * 0.5, Math.max(0, Math.min(worldBox.min.y, py)), pz - clampedD * 0.5),
      new THREE.Vector3(px + clampedW * 0.5, py + clampedH, pz + clampedD * 0.5),
    );
    this.satelliteBoxes.set(id, box);

    const center = new THREE.Vector3();
    box.getCenter(center);
    center.y = THREE.MathUtils.clamp(center.y * 0.56, 1.8, 4.6);
    this.satelliteCenters.set(id, center);
  }

  setMode(mode: SceneMode): void {
    if (mode !== this.activeMode) {
      this.courtyardActive = false;
      this.restoreWorldOptics();
      this.focusId = mode === 'college' ? 'college' : 'overview';
    }
    this.activeMode = mode;
    this.activePanBounds = mode === 'college' ? COLLEGE_PAN_BOUNDS : WORLD_PAN_BOUNDS;
    const baseOverview = this.computePoseForView(mode === 'college' ? 'college' : 'overview');
    this.maxDistance = this.computeMaxDistance(baseOverview.distance);
  }

  /**
   * Refine focus bounds from a campus building group's actual built geometry,
   * clamped so large ground/lawn planes can't distort building framing.
   */
  refineCollegeBounds(id: CollegeBuildingId, worldBox: THREE.Box3): void {
    if (!isFiniteBox(worldBox)) return;
    const spec = COLLEGE_SPECS[id];
    const [px, py, pz] = spec.position;
    const [defW, defH, defD] = spec.defaultBoxSize;

    const size = new THREE.Vector3();
    worldBox.getSize(size);
    if (!Number.isFinite(size.x) || !Number.isFinite(size.y) || !Number.isFinite(size.z)) return;

    const clampedW = THREE.MathUtils.clamp(size.x, defW * 0.72, defW + 10);
    const clampedH = THREE.MathUtils.clamp(worldBox.max.y - py, id === 'field' || id === 'pond' ? 2.5 : 4, defH + 5);
    const clampedD = THREE.MathUtils.clamp(size.z, defD * 0.72, defD + 10);

    const box = new THREE.Box3(
      new THREE.Vector3(px - clampedW * 0.5, Math.max(0, Math.min(worldBox.min.y, py)), pz - clampedD * 0.5),
      new THREE.Vector3(px + clampedW * 0.5, py + clampedH, pz + clampedD * 0.5),
    );
    this.collegeBoxes.set(id, box);

    const center = new THREE.Vector3(px, py + clampedH * spec.targetYRatio, pz);
    center.y = THREE.MathUtils.clamp(center.y, id === 'field' || id === 'pond' ? 0.35 : 1.0, 7.5);
    this.collegeCenters.set(id, center);
  }

  resize(aspect: number, currentView: CameraFocusId, keepOverviewFramed: boolean): void {
    const refitShop = (currentView === 'tapri' || currentView === 'sikandar') &&
      this.focusId === currentView &&
      Math.abs(this.desired.distance - this.computePoseForView(currentView).distance) < 0.001;
    this.camera.aspect = Math.max(0.1, aspect);

    if (this.courtyardActive) {
      const targetFov = this.getCourtyardFov();
      if (this.opticsTransition) {
        this.opticsTransition.toFov = targetFov;
      } else {
        this.camera.fov = targetFov;
      }
      this.camera.near = COURTYARD_NEAR;
      this.camera.updateProjectionMatrix();
      this.clampPose(this.desired);
      this.clampPose(this.current);
      this.applyPose(this.current);
      this.dirty = true;
      return;
    }

    this.camera.updateProjectionMatrix();

    const overviewKey: FocusId = this.activeMode === 'college' ? 'college' : 'overview';
    const overviewPose = this.computePoseForView(overviewKey);
    this.maxDistance = this.computeMaxDistance(overviewPose.distance);

    if (refitShop) {
      const fit = this.computePoseForView(currentView);
      this.desired.distance = fit.distance;
      if (this.transition) this.transition.to.distance = fit.distance;
      else this.current.distance = fit.distance;
    }

    if (currentView === 'station-trains') {
      this.snapToView(currentView);
      return;
    }

    const isAtOverview = currentView === 'overview' || currentView === 'college';
    if (keepOverviewFramed && isAtOverview && !this.transition) {
      this.copyPose(this.desired, overviewPose);
      this.copyPose(this.current, overviewPose);
      this.applyPose(this.current);
      this.dirty = true;
    } else {
      // A departure can still be closer than the destination's zoom limit.
      this.desired.distance = Math.min(this.desired.distance, this.maxDistance);
      this.current.distance = Math.min(this.current.distance, this.maxDistance);
      this.applyPose(this.current);
      this.dirty = true;
    }
  }

  snapToView(id: CameraFocusId): void {
    this.courtyardActive = false;
    this.restoreWorldOptics();
    this.focusId = id;
    const pose = this.computePoseForView(id);
    this.transition = null;
    this.copyPose(this.desired, pose);
    this.copyPose(this.current, pose);
    this.applyPose(this.current);
    this.dirty = true;
  }

  goTo(id: CameraFocusId, instant = false): void {
    this.exitCourtyardOptics(instant);
    this.transitionToPose(id, this.computePoseForView(id), instant);
  }

  goToEntrance(id: EntranceId): void {
    this.exitCourtyardOptics(false);
    this.transitionToPose(id, this.computeEntrancePose(id), false);
  }

  goToCourtyard(instant = false): void {
    const pose = this.computeGirlsCourtyardPose();
    const targetFov = this.getCourtyardFov();
    this.courtyardActive = true;
    // Set near plane immediately so interior courtyard walls never clip during entry.
    this.setOptics(this.camera.fov, COURTYARD_NEAR);
    const duration = this.transitionToPose('girls', pose, instant);
    if (instant || this.reducedMotion || duration <= 0) {
      this.opticsTransition = null;
      this.setOptics(targetFov, COURTYARD_NEAR);
    } else {
      this.opticsTransition = {
        active: true,
        elapsed: 0,
        duration,
        fromFov: this.camera.fov,
        toFov: targetFov,
        fromNear: COURTYARD_NEAR,
        toNear: COURTYARD_NEAR,
      };
    }
  }

  private exitCourtyardOptics(instant: boolean): void {
    if (!this.courtyardActive) {
      if (instant || this.reducedMotion) this.restoreWorldOptics();
      return;
    }
    this.courtyardActive = false;
    if (instant || this.reducedMotion) {
      this.restoreWorldOptics();
    } else {
      this.opticsTransition = {
        active: true,
        elapsed: 0,
        duration: 0.72,
        fromFov: this.camera.fov,
        toFov: WORLD_FOV_DEG,
        fromNear: this.camera.near,
        toNear: WORLD_NEAR,
      };
    }
  }

  private transitionToPose(id: CameraFocusId, targetPose: ViewPose, instant: boolean): number {
    if (instant || this.reducedMotion) {
      this.focusId = id;
      this.transition = null;
      this.copyPose(this.desired, targetPose);
      this.copyPose(this.current, targetPose);
      this.applyPose(this.current);
      this.dirty = true;
      return 0;
    }

    this.focusId = id;
    const distDelta = this.current.target.distanceTo(targetPose.target);
    const zoomDelta = Math.abs(this.current.distance - targetPose.distance);
    const angleDelta =
      Math.abs(shortestAngleDelta(this.current.azimuth, targetPose.azimuth)) +
      Math.abs(this.current.elevation - targetPose.elevation);
    const duration = THREE.MathUtils.clamp(
      0.72 + distDelta * 0.0065 + zoomDelta * 0.0032 + angleDelta * 0.25,
      0.72,
      1.3,
    );

    if (this.opticsTransition) {
      this.opticsTransition.duration = duration;
      this.opticsTransition.elapsed = 0;
    }

    this.transition = {
      active: true,
      elapsed: 0,
      duration,
      from: clonePose(this.current),
      to: clonePose(targetPose),
    };
    this.copyPose(this.desired, targetPose);
    this.dirty = true;
    return duration;
  }

  cancelTransition(): void {
    if (this.transition) {
      this.transition = null;
      this.copyPose(this.desired, this.current);
    }
    if (this.opticsTransition) {
      const targetFov = this.courtyardActive ? this.getCourtyardFov() : WORLD_FOV_DEG;
      const targetNear = this.courtyardActive ? COURTYARD_NEAR : WORLD_NEAR;
      this.opticsTransition = null;
      this.setOptics(targetFov, targetNear);
    }
  }

  panByPixels(dx: number, dy: number, viewportHeight: number): void {
    if (dx === 0 && dy === 0) return;
    this.cancelTransition();

    const safeHeight = Math.max(1, viewportHeight);
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const worldPerPixel = (2 * this.desired.distance * Math.tan(fovRad * 0.5)) / safeHeight;

    // Project camera forward/right onto the ground XZ plane for intuitive 1:1 map grabbing
    const sinAz = Math.sin(this.desired.azimuth);
    const cosAz = Math.cos(this.desired.azimuth);

    // Camera looks toward (-sinAz, -sinEl, -cosAz)
    const rightX = cosAz;
    const rightZ = -sinAz;
    // Screen-up projected on ground points away from camera along (-sinAz, -cosAz)
    const forwardX = -sinAz;
    const forwardZ = -cosAz;

    // Divide vertical pan slightly by sin(elevation) so vertical dragging tracks ground accurately
    const elevScale = Math.max(0.45, Math.sin(this.desired.elevation));

    this.desired.target.x -= dx * worldPerPixel * rightX;
    this.desired.target.z -= dx * worldPerPixel * rightZ;
    this.desired.target.x += (dy * worldPerPixel * forwardX) / elevScale;
    this.desired.target.z += (dy * worldPerPixel * forwardZ) / elevScale;

    this.clampPose(this.desired);
    if (this.reducedMotion) {
      this.copyPose(this.current, this.desired);
      this.applyPose(this.current);
    }
    this.dirty = true;
  }

  panByKeys(forwardInput: number, rightInput: number, dt: number): void {
    if (forwardInput === 0 && rightInput === 0) return;
    this.cancelTransition();

    const speed = this.courtyardActive
      ? 4.2
      : Math.max(22, this.desired.distance * 0.56);
    const invLen = Math.hypot(forwardInput, rightInput);
    const f = forwardInput / invLen;
    const r = rightInput / invLen;

    const sinAz = Math.sin(this.desired.azimuth);
    const cosAz = Math.cos(this.desired.azimuth);

    this.desired.target.x += (r * cosAz - f * sinAz) * speed * dt;
    this.desired.target.z += (-r * sinAz - f * cosAz) * speed * dt;

    this.clampPose(this.desired);
    if (this.reducedMotion) {
      this.copyPose(this.current, this.desired);
      this.applyPose(this.current);
    }
    this.dirty = true;
  }

  orbitByPixels(dx: number, dy: number): void {
    if (dx === 0 && dy === 0) return;
    this.cancelTransition();

    const sensitivity = 0.0058;
    const minEl = this.courtyardActive ? COURTYARD_MIN_ELEVATION : MIN_ELEVATION;
    const maxEl = this.courtyardActive ? COURTYARD_MAX_ELEVATION : MAX_ELEVATION;
    this.desired.azimuth = normalizeAngle(this.desired.azimuth - dx * sensitivity);
    this.desired.elevation = THREE.MathUtils.clamp(
      this.desired.elevation + dy * sensitivity,
      minEl,
      maxEl,
    );
    if (this.courtyardActive) {
      this.clampPose(this.desired);
    }

    if (this.reducedMotion) {
      this.copyPose(this.current, this.desired);
      this.applyPose(this.current);
    }
    this.dirty = true;
  }

  zoomByFactor(factor: number, anchorGroundPoint?: THREE.Vector3 | undefined): void {
    if (!Number.isFinite(factor) || factor === 1) return;
    this.cancelTransition();

    const prevDist = this.desired.distance;
    const shop = this.activeMode === 'college' &&
      (this.focusId === 'tapri' || this.focusId === 'sikandar');
    // Apply the floor only to zoom input. Interrupted flights can start below it.
    const floor = this.courtyardActive
      ? COURTYARD_MIN_DISTANCE
      : Math.min(prevDist, shop ? SHOP_MIN_DISTANCE : this.minDistance);
    const ceil = this.courtyardActive ? COURTYARD_MAX_DISTANCE : this.maxDistance;
    const nextDist = THREE.MathUtils.clamp(prevDist * factor, floor, ceil);
    const ratio = prevDist > 0 ? nextDist / prevDist : 1;
    this.desired.distance = nextDist;

    // Subtly pull pan target toward the hovered/pinched ground point when zooming in (outside courtyard)
    if (!this.courtyardActive && anchorGroundPoint && ratio < 1) {
      const pull = THREE.MathUtils.clamp((1 - ratio) * 0.65, 0, 0.35);
      this.desired.target.x = THREE.MathUtils.lerp(
        this.desired.target.x,
        anchorGroundPoint.x,
        pull,
      );
      this.desired.target.z = THREE.MathUtils.lerp(
        this.desired.target.z,
        anchorGroundPoint.z,
        pull,
      );
    }

    this.clampPose(this.desired);
    if (this.reducedMotion) {
      this.copyPose(this.current, this.desired);
      this.applyPose(this.current);
    }
    this.dirty = true;
  }

  /**
   * Advances active transitions or smooth damping. Returns true when camera changed.
   */
  update(dt: number): boolean {
    const safeDt = Math.min(0.05, Math.max(0, dt));
    let changed = false;

    if (this.opticsTransition?.active) {
      this.opticsTransition.elapsed += safeDt;
      const optRawT = Math.min(1, this.opticsTransition.elapsed / this.opticsTransition.duration);
      const optT = easeOutQuart(optRawT);
      const nextFov = THREE.MathUtils.lerp(
        this.opticsTransition.fromFov,
        this.opticsTransition.toFov,
        optT,
      );
      const nextNear = THREE.MathUtils.lerp(
        this.opticsTransition.fromNear,
        this.opticsTransition.toNear,
        optT,
      );
      this.setOptics(nextFov, nextNear);
      if (optRawT >= 1) {
        this.setOptics(this.opticsTransition.toFov, this.opticsTransition.toNear);
        this.opticsTransition = null;
      }
      changed = true;
    }

    if (this.transition?.active) {
      this.transition.elapsed += safeDt;
      const rawT = Math.min(1, this.transition.elapsed / this.transition.duration);
      const t = easeOutQuart(rawT);

      this.current.target.lerpVectors(this.transition.from.target, this.transition.to.target, t);
      this.current.azimuth = normalizeAngle(
        this.transition.from.azimuth +
          shortestAngleDelta(this.transition.from.azimuth, this.transition.to.azimuth) * t,
      );
      this.current.elevation = THREE.MathUtils.lerp(
        this.transition.from.elevation,
        this.transition.to.elevation,
        t,
      );
      this.current.distance = THREE.MathUtils.lerp(
        this.transition.from.distance,
        this.transition.to.distance,
        t,
      );

      if (rawT >= 1) {
        this.copyPose(this.current, this.transition.to);
        this.copyPose(this.desired, this.transition.to);
        this.transition = null;
      }

      this.applyPose(this.current);
      this.dirty = false;
      return true;
    }

    const alpha = this.reducedMotion ? 1 : 1 - Math.exp(-11.5 * safeDt);

    const tx = this.desired.target.x - this.current.target.x;
    const ty = this.desired.target.y - this.current.target.y;
    const tz = this.desired.target.z - this.current.target.z;
    const dAz = shortestAngleDelta(this.current.azimuth, this.desired.azimuth);
    const dEl = this.desired.elevation - this.current.elevation;
    const dDist = this.desired.distance - this.current.distance;

    if (
      Math.abs(tx) > 0.002 ||
      Math.abs(ty) > 0.002 ||
      Math.abs(tz) > 0.002 ||
      Math.abs(dAz) > 0.0002 ||
      Math.abs(dEl) > 0.0002 ||
      Math.abs(dDist) > 0.005
    ) {
      this.current.target.x += tx * alpha;
      this.current.target.y += ty * alpha;
      this.current.target.z += tz * alpha;
      this.current.azimuth = normalizeAngle(this.current.azimuth + dAz * alpha);
      this.current.elevation += dEl * alpha;
      this.current.distance += dDist * alpha;
      if (this.courtyardActive) {
        this.clampPose(this.current);
      }
      this.applyPose(this.current);
      changed = true;
    } else if (this.dirty) {
      this.copyPose(this.current, this.desired);
      this.applyPose(this.current);
      changed = true;
    }

    this.dirty = false;
    return changed;
  }

  private computeMaxDistance(overviewDistance: number): number {
    if (this.activeMode === 'college') {
      const collegeOverview = this.computeFitDistance(
        COLLEGE_BOX,
        COLLEGE_OVERVIEW_TARGET,
        COLLEGE_OVERVIEW_AZIMUTH,
        COLLEGE_OVERVIEW_ELEVATION,
        0.9,
      );
      return Math.max(270, collegeOverview * 1.42, overviewDistance * 1.42);
    }
    const archDist = this.computeFitDistance(
      ARCHIPELAGO_BOX,
      ARCHIPELAGO_TARGET,
      OVERVIEW_AZIMUTH,
      OVERVIEW_ELEVATION,
      0.92,
    );
    return Math.max(268, archDist * 1.2, overviewDistance * 1.88);
  }

  /**
   * Nudges focus target subtly down-right in screen space so the primary subject
   * sits comfortably up-left of the bottom rail and bottom-right HUD area.
   */
  private applyHudClearanceOffset(
    target: THREE.Vector3,
    azimuth: number,
    elevation: number,
    distance: number,
    centerHorizontally = false,
    shiftScreenYOverride?: number,
  ): void {
    const halfH = distance * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    const halfW = halfH * this.camera.aspect;

    const isPortrait = this.camera.aspect < 0.9;
    const shiftScreenX = isPortrait || centerHorizontally ? 0 : -0.025;
    const shiftScreenY =
      shiftScreenYOverride ?? (isPortrait ? 0.11 : centerHorizontally ? 0.065 : 0.085);

    const sinAz = Math.sin(azimuth);
    const cosAz = Math.cos(azimuth);
    const groundShiftDown = (shiftScreenY * halfH) / Math.max(0.45, Math.sin(elevation));

    target.x += -shiftScreenX * halfW * cosAz + groundShiftDown * sinAz;
    target.z += shiftScreenX * halfW * sinAz + groundShiftDown * cosAz;
  }

  private computeGirlsCourtyardPose(): ViewPose {
    const origin = COLLEGE_SPECS.girls.position;
    const eye = localToWorld(
      origin,
      GIRLS_YAW,
      COURTYARD_LOCAL_EYE[0],
      COURTYARD_LOCAL_EYE[1],
      COURTYARD_LOCAL_EYE[2],
    );
    const target = localToWorld(
      origin,
      GIRLS_YAW,
      COURTYARD_LOCAL_TARGET[0],
      COURTYARD_LOCAL_TARGET[1],
      COURTYARD_LOCAL_TARGET[2],
    );
    const dx = eye.x - target.x;
    const dy = eye.y - target.y;
    const dz = eye.z - target.z;
    const horiz = Math.hypot(dx, dz);
    const distance = Math.hypot(horiz, dy);
    const azimuth = normalizeAngle(Math.atan2(dx, dz));
    const elevation = Math.atan2(dy, horiz);
    return { target, azimuth, elevation, distance };
  }

  private computeEntrancePose(id: EntranceId): ViewPose {
    const spec = COLLEGE_SPECS[id];
    const isPortrait = this.camera.aspect < 0.9;
    const isBoys = id === 'boys1' || id === 'boys2';
    const yaw = isBoys ? BOYS_YAW : id === 'girls' ? GIRLS_YAW : 0;
    const gateZ = id === 'faculty' ? FACULTY_GATE_Z : id === 'girls' ? GIRLS_GATE_Z : HOSTEL_PORTAL_Z;
    // Frame boys front directly along +Z portal (yaw 0.26 rad, elevation 12 deg).
    // Frame girls front along -X (yaw -pi/2) to include the compound gate, forecourt, and hostel portal behind it.
    const azimuth = isBoys
      ? BOYS_YAW
      : id === 'girls'
        ? GIRLS_YAW
        : THREE.MathUtils.degToRad(-12);
    const elevation = THREE.MathUtils.degToRad(
      isBoys ? 12 : id === 'girls' ? (isPortrait ? 22 : 19) : 15,
    );
    const targetZ = id === 'girls' ? (HOSTEL_PORTAL_Z + GIRLS_GATE_Z) * 0.5 : gateZ;
    const target = localToWorld(spec.position, yaw, 0, 1.5, targetZ);

    const halfW = id === 'girls'
      ? (isPortrait ? 3.8 : 4.8)
      : isPortrait
        ? 3.2
        : 3.6;
    const gateH = id === 'girls' ? 4.32 : isBoys ? 4.0 : 3.6;
    const minZ = id === 'girls' ? HOSTEL_PORTAL_Z - 1.5 : gateZ - 1.5;
    const maxZ = gateZ + 0.5;
    const box = new THREE.Box3();
    for (const sx of [-halfW, halfW]) {
      for (const sz of [minZ, maxZ]) {
        for (const sy of [0, gateH]) {
          box.expandByPoint(localToWorld(spec.position, yaw, sx, sy, sz));
        }
      }
    }

    const fill = isPortrait ? 0.82 : 0.72;
    const dist = this.computeFitDistance(box, target, azimuth, elevation, fill);
    const clampedDist = THREE.MathUtils.clamp(dist, this.minDistance, this.maxDistance);
    this.applyHudClearanceOffset(
      target,
      azimuth,
      elevation,
      clampedDist,
      true,
      isPortrait ? 0.2 : 0.14,
    );
    return { target, azimuth, elevation, distance: clampedDist };
  }

  private computePoseForView(id: CameraFocusId): ViewPose {
    if (id === 'overview') {
      const isPortrait = this.camera.aspect < 0.9;
      const padding = isPortrait ? 0.99 : 0.94;
      const target = OVERVIEW_TARGET.clone();
      if (isPortrait) {
        target.z += 4.5; // Lift island up out of the bottom card on narrow portrait screens
      }
      const dist = this.computeFitDistance(
        OVERVIEW_BOX,
        target,
        OVERVIEW_AZIMUTH,
        OVERVIEW_ELEVATION,
        padding,
      );
      return {
        target,
        azimuth: OVERVIEW_AZIMUTH,
        elevation: OVERVIEW_ELEVATION,
        distance: THREE.MathUtils.clamp(dist, MIN_DISTANCE, 340),
      };
    }

    if (id === 'college') {
      const isPortrait = this.camera.aspect < 0.9;
      const center = COLLEGE_OVERVIEW_TARGET.clone();
      const azimuth = isPortrait ? COLLEGE_PORTRAIT_AZIMUTH : COLLEGE_OVERVIEW_AZIMUTH;
      const elevation = isPortrait ? COLLEGE_PORTRAIT_ELEVATION : COLLEGE_OVERVIEW_ELEVATION;
      // Match shkDrone15.png elevated aerial with full campus uncropped on desktop and portrait.
      const padding = isPortrait ? 0.84 : 0.90;
      const dist = this.computeFitDistance(
        COLLEGE_BOX,
        center,
        azimuth,
        elevation,
        padding,
        false,
      );
      const clampedDist = THREE.MathUtils.clamp(dist, MIN_DISTANCE, 760);
      this.applyHudClearanceOffset(center, azimuth, elevation, clampedDist, true);
      return {
        target: center,
        azimuth,
        elevation,
        distance: clampedDist,
      };
    }

    if (isCollegeBuildingId(id)) {
      const spec = COLLEGE_SPECS[id];
      const box = this.collegeBoxes.get(id) ?? COLLEGE_BOX;
      const center = this.collegeCenters.get(id)?.clone() ?? new THREE.Vector3(...spec.position);
      const isPortrait = this.camera.aspect < 0.9;
      if (id === 'admin') {
        const azimuth = THREE.MathUtils.degToRad(isPortrait ? -54 : spec.defaultAzimuthDeg);
        const elevation = THREE.MathUtils.degToRad(spec.defaultElevationDeg);
        const target = new THREE.Vector3(
          spec.position[0],
          isPortrait ? 5.2 : 5.3,
          spec.position[2],
        );
        // Desktop fits full building facade (wings + signs + forecourt) while keeping the
        // main gate safely below the bottom edge; portrait favors the central entrance portico.
        const dist = isPortrait
          ? 48
          : Math.max(45, (45 * (16 / 9)) / Math.max(1.0, this.camera.aspect));
        const clampedDist = THREE.MathUtils.clamp(dist, this.minDistance, this.maxDistance);
        this.applyHudClearanceOffset(target, azimuth, elevation, clampedDist, true);
        return {
          target,
          azimuth,
          elevation,
          distance: clampedDist,
        };
      }

      if (id === 'girls' || id === 'faculty') {
        const azimuth = THREE.MathUtils.degToRad(spec.defaultAzimuthDeg);
        const elevation = THREE.MathUtils.degToRad(
          id === 'girls' && isPortrait ? 24 : spec.defaultElevationDeg,
        );
        const yaw = id === 'girls' ? GIRLS_YAW : 0;
        const gateZ = id === 'girls' ? HOSTEL_PORTAL_Z : FACULTY_GATE_Z;
        const gateTop = id === 'girls' ? 4.32 : 3.6;
        const fitBox = box.clone();
        for (const sx of [-2.5, 2.5]) {
          fitBox.expandByPoint(localToWorld(spec.position, yaw, sx, 0, gateZ + 0.4));
          fitBox.expandByPoint(localToWorld(spec.position, yaw, sx, gateTop, gateZ + 0.4));
        }
        const target =
          id === 'girls'
            ? localToWorld(spec.position, yaw, 0, spec.defaultBoxSize[1] * spec.targetYRatio, 0.5)
            : new THREE.Vector3(
                spec.position[0],
                spec.position[1] + spec.defaultBoxSize[1] * spec.targetYRatio,
                spec.position[2],
              );
        const padding = isPortrait ? (id === 'girls' ? 0.88 : 0.86) : spec.fitPadding;
        const dist = this.computeFitDistance(fitBox, target, azimuth, elevation, padding);
        const clampedDist = THREE.MathUtils.clamp(dist, this.minDistance, this.maxDistance);
        this.applyHudClearanceOffset(
          target,
          azimuth,
          elevation,
          clampedDist,
          true,
          isPortrait ? 0.16 : 0.14,
        );
        return {
          target,
          azimuth,
          elevation,
          distance: clampedDist,
        };
      }

      const azimuth = THREE.MathUtils.degToRad(
        id === 'field' && isPortrait ? -12 : spec.defaultAzimuthDeg,
      );
      const elevation = THREE.MathUtils.degToRad(spec.defaultElevationDeg);
      if (isPortrait && (id === 'tapri' || id === 'sikandar')) {
        // Fit the front edge of the rotated pad, including the raised sign.
        const tanHalfV = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
        const halfWidth = spec.defaultBoxSize[0] / 2 + 0.25;
        const distance = 2.5 + halfWidth / (tanHalfV * this.camera.aspect * 0.84);
        return { target: center, azimuth, elevation, distance: Math.max(MIN_DISTANCE, distance) };
      }
      const verticalOnly = isPortrait && id === 'field';
      const padding = isPortrait
        ? id === 'field'
          ? 0.95
          : 0.88
        : spec.fitPadding;
      const dist = this.computeFitDistance(
        box,
        center,
        azimuth,
        elevation,
        padding,
        verticalOnly,
      );
      const clampedDist = THREE.MathUtils.clamp(dist, this.minDistance, this.maxDistance);
      if (id === 'boys1' || id === 'boys2') {
        this.applyHudClearanceOffset(center, azimuth, elevation, clampedDist, true, isPortrait ? 0.16 : 0.22);
      } else {
        this.applyHudClearanceOffset(center, azimuth, elevation, clampedDist);
      }
      return {
        target: center,
        azimuth,
        elevation,
        distance: clampedDist,
      };
    }

    const satAngles = this.satelliteAngles.get(id as SatelliteId);
    if (satAngles) {
      const satId = id as SatelliteId;
      const box = this.satelliteBoxes.get(satId) ?? OVERVIEW_BOX;
      const center = this.satelliteCenters.get(satId)?.clone() ?? new THREE.Vector3();
      const padding = this.camera.aspect < 0.9 ? 0.84 : satAngles.fitPadding;
      const dist = this.computeFitDistance(
        box,
        center,
        satAngles.azimuth,
        satAngles.elevation,
        padding,
      );
      const clampedDist = THREE.MathUtils.clamp(dist, MIN_DISTANCE, this.maxDistance);
      this.applyHudClearanceOffset(center, satAngles.azimuth, satAngles.elevation, clampedDist);
      return {
        target: center,
        azimuth: satAngles.azimuth,
        elevation: satAngles.elevation,
        distance: clampedDist,
      };
    }

    if (id === 'station-trains') {
      const isPortrait = this.camera.aspect < 0.9;
      const azimuth = THREE.MathUtils.degToRad(isPortrait ? 150 : 162);
      const elevation = THREE.MathUtils.degToRad(36);
      const [x, y, z] = LANDMARK_SPECS.station.position;
      const target = new THREE.Vector3(x, y + 1.6, z - 6);
      const platforms = new THREE.Box3(
        new THREE.Vector3(x - 13, y, z - 11),
        new THREE.Vector3(x + 13, y + 4, z - 1),
      );
      const dist = this.computeFitDistance(platforms, target, azimuth, elevation, 0.9);
      const clampedDist = THREE.MathUtils.clamp(dist, this.minDistance, this.maxDistance);
      this.applyHudClearanceOffset(target, azimuth, elevation, clampedDist, true);
      return {
        target,
        azimuth,
        elevation,
        distance: clampedDist,
      };
    }

    const landmarkId = id as LandmarkId;
    const spec = LANDMARK_SPECS[landmarkId];
    const box = this.landmarkBoxes.get(landmarkId) ?? OVERVIEW_BOX;
    const center =
      this.landmarkCenters.get(landmarkId)?.clone() ?? new THREE.Vector3(...spec.position);
    const azimuth = THREE.MathUtils.degToRad(spec.defaultAzimuthDeg);
    const elevation = THREE.MathUtils.degToRad(spec.defaultElevationDeg);
    const padding = this.camera.aspect < 0.9 ? 0.86 : spec.fitPadding;
    const dist = this.computeFitDistance(box, center, azimuth, elevation, padding);
    const clampedDist = THREE.MathUtils.clamp(dist, MIN_DISTANCE, this.maxDistance);
    this.applyHudClearanceOffset(center, azimuth, elevation, clampedDist);

    return {
      target: center,
      azimuth,
      elevation,
      distance: clampedDist,
    };
  }

  private computeFitDistance(
    box: THREE.Box3,
    target: THREE.Vector3,
    azimuth: number,
    elevation: number,
    fillFraction: number,
    verticalOnly = false,
  ): number {
    const cosEl = Math.cos(elevation);
    const sinEl = Math.sin(elevation);
    const sinAz = Math.sin(azimuth);
    const cosAz = Math.cos(azimuth);

    // Direction FROM target TO camera
    const camDirX = sinAz * cosEl;
    const camDirY = sinEl;
    const camDirZ = cosAz * cosEl;

    // Camera forward (looking from camera toward target)
    this.tmpForward.set(-camDirX, -camDirY, -camDirZ).normalize();
    this.tmpRight.set(cosAz, 0, -sinAz).normalize();
    this.tmpUp.crossVectors(this.tmpRight, this.tmpForward).normalize();

    const tanHalfV = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5)) * fillFraction;
    const tanHalfH = tanHalfV * this.camera.aspect;

    let requiredDist = MIN_DISTANCE;
    const xs = [box.min.x, box.max.x];
    const ys = [box.min.y, box.max.y];
    const zs = [box.min.z, box.max.z];

    for (const x of xs) {
      for (const y of ys) {
        for (const z of zs) {
          this.tmpCorner.set(x - target.x, y - target.y, z - target.z);
          const rx = Math.abs(this.tmpCorner.dot(this.tmpRight));
          const ry = Math.abs(this.tmpCorner.dot(this.tmpUp));
          // Positive depth means closer to the camera than target
          const depth = -this.tmpCorner.dot(this.tmpForward);
          const dV = ry / tanHalfV + depth;
          if (dV > requiredDist) requiredDist = dV;
          if (!verticalOnly) {
            const dH = rx / tanHalfH + depth;
            if (dH > requiredDist) requiredDist = dH;
          }
        }
      }
    }

    return requiredDist;
  }

  private clampPose(pose: ViewPose): void {
    if (this.courtyardActive) {
      this.clampCourtyardPose(pose);
      return;
    }
    pose.target.x = THREE.MathUtils.clamp(
      pose.target.x,
      this.activePanBounds.minX,
      this.activePanBounds.maxX,
    );
    pose.target.z = THREE.MathUtils.clamp(
      pose.target.z,
      this.activePanBounds.minZ,
      this.activePanBounds.maxZ,
    );
    pose.target.y = THREE.MathUtils.clamp(pose.target.y, PAN_MIN_Y, PAN_MAX_Y);
    pose.elevation = THREE.MathUtils.clamp(pose.elevation, MIN_ELEVATION, MAX_ELEVATION);
    pose.azimuth = normalizeAngle(pose.azimuth);
  }

  private clampCourtyardPose(pose: ViewPose): void {
    const origin = COLLEGE_SPECS.girls.position;
    worldToLocal(origin, GIRLS_YAW, pose.target, this.tmpLocal);
    this.tmpLocal.x = THREE.MathUtils.clamp(this.tmpLocal.x, -COURTYARD_HALF_X, COURTYARD_HALF_X);
    this.tmpLocal.y = THREE.MathUtils.clamp(this.tmpLocal.y, COURTYARD_MIN_Y, COURTYARD_MAX_Y);
    this.tmpLocal.z = THREE.MathUtils.clamp(this.tmpLocal.z, -COURTYARD_HALF_Z, COURTYARD_HALF_Z);
    pose.target.copy(localToWorld(origin, GIRLS_YAW, this.tmpLocal.x, this.tmpLocal.y, this.tmpLocal.z));

    pose.azimuth = normalizeAngle(pose.azimuth);
    pose.elevation = THREE.MathUtils.clamp(
      pose.elevation,
      COURTYARD_MIN_ELEVATION,
      COURTYARD_MAX_ELEVATION,
    );
    pose.distance = THREE.MathUtils.clamp(
      pose.distance,
      COURTYARD_MIN_DISTANCE,
      COURTYARD_MAX_DISTANCE,
    );

    // Keep the camera eye strictly inside the courtyard walls, floor, and parapet height.
    const localAz = pose.azimuth - GIRLS_YAW;
    const cosEl = Math.cos(pose.elevation);
    const ox = Math.sin(localAz) * cosEl * pose.distance;
    const oy = Math.sin(pose.elevation) * pose.distance;
    const oz = Math.cos(localAz) * cosEl * pose.distance;

    let maxT = 1;
    if (ox > 1e-5) maxT = Math.min(maxT, (COURTYARD_HALF_X - this.tmpLocal.x) / ox);
    else if (ox < -1e-5) maxT = Math.min(maxT, (-COURTYARD_HALF_X - this.tmpLocal.x) / ox);
    if (oy > 1e-5) maxT = Math.min(maxT, (COURTYARD_MAX_Y - this.tmpLocal.y) / oy);
    else if (oy < -1e-5) maxT = Math.min(maxT, (COURTYARD_MIN_Y - this.tmpLocal.y) / oy);
    if (oz > 1e-5) maxT = Math.min(maxT, (COURTYARD_HALF_Z - this.tmpLocal.z) / oz);
    else if (oz < -1e-5) maxT = Math.min(maxT, (-COURTYARD_HALF_Z - this.tmpLocal.z) / oz);

    if (maxT < 1) {
      pose.distance = Math.max(0.4, pose.distance * Math.max(0, maxT));
    }
  }

  private applyPose(pose: ViewPose): void {
    const cosEl = Math.cos(pose.elevation);
    this.tmpOffset.set(
      Math.sin(pose.azimuth) * cosEl * pose.distance,
      Math.sin(pose.elevation) * pose.distance,
      Math.cos(pose.azimuth) * cosEl * pose.distance,
    );
    this.camera.position.copy(pose.target).add(this.tmpOffset);
    this.camera.lookAt(pose.target);
    this.camera.updateMatrixWorld();
  }

  private copyPose(dst: ViewPose, src: ViewPose): void {
    dst.target.copy(src.target);
    dst.azimuth = src.azimuth;
    dst.elevation = src.elevation;
    dst.distance = src.distance;
  }
}

function clonePose(pose: ViewPose): ViewPose {
  return {
    target: pose.target.clone(),
    azimuth: pose.azimuth,
    elevation: pose.elevation,
    distance: pose.distance,
  };
}
