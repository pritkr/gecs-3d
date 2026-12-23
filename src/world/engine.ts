import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { buildTerrain } from './terrain';
import { buildCampus } from './campus';
import { buildGhat } from './ghat';
import { buildWorkshop } from './workshop';
import { buildStation } from './station';
import { buildLife } from './life';
import { buildCollege } from './college';
import { setupAtmosphere, type SceneMode } from './atmosphere';
import { disposeSceneResources, mergeStaticGroup } from './batch';
import {
  isSatelliteId,
  mountArchipelago,
  SCENERY_SPECS,
  type SatelliteId,
} from './archipelago';
import {
  isCollegeBuildingId,
  isCollegeViewId,
  LANDMARK_SPECS,
  WorldCameraController,
  type CameraFocusId,
  type CollegeBuildingId,
  type EntranceId,
  type FocusId,
  type LandmarkId,
  type ViewId,
} from './camera';

type BuilderFn = (parent: THREE.Group) => void | ((timeSeconds: number) => void);
type UpdateFn = (timeSeconds: number) => void;

export interface WorldHandle {
  goTo: (id: string) => void;
  goToEntrance: (id: EntranceId) => void;
  goToCourtyard: () => void;
  dispose: () => void;
}

const VALID_WORLD_VIEW_IDS = new Set<string>(['campus', 'workshop', 'station', 'ghat', 'overview']);
const MOBILE_BREAKPOINT_PX = 820;
const MAX_FRAME_DT = 0.05;
const MOUSE_CLICK_SLOP_PX = 6;
const TOUCH_CLICK_SLOP_PX = 10;

function isValidWorldViewId(id: string): id is ViewId {
  return VALID_WORLD_VIEW_IDS.has(id);
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest('[contenteditable="true"]'));
}

type PickTarget =
  | { kind: 'landmark'; id: LandmarkId }
  | { kind: 'satellite'; id: SatelliteId }
  | { kind: 'college'; id: CollegeBuildingId };

function extractWorldPickTarget(object: THREE.Object3D): PickTarget | null {
  let cursor: THREE.Object3D | null = object;
  while (cursor) {
    const landmarkId = cursor.userData['landmarkId'];
    if (
      landmarkId === 'campus' ||
      landmarkId === 'workshop' ||
      landmarkId === 'station' ||
      landmarkId === 'ghat'
    ) {
      return { kind: 'landmark', id: landmarkId };
    }
    const satelliteId = cursor.userData['satelliteId'];
    if (isSatelliteId(satelliteId)) {
      return { kind: 'satellite', id: satelliteId };
    }
    cursor = cursor.parent;
  }
  return null;
}

function extractCollegePickTarget(object: THREE.Object3D): PickTarget | null {
  let cursor: THREE.Object3D | null = object;
  while (cursor) {
    const collegeId = cursor.userData['collegeId'];
    if (isCollegeBuildingId(collegeId)) {
      return { kind: 'college', id: collegeId };
    }
    cursor = cursor.parent;
  }
  return null;
}

function hasSameCollegeAncestor(object: THREE.Object3D, id: CollegeBuildingId): boolean {
  let cursor: THREE.Object3D | null = object.parent;
  while (cursor) {
    if (cursor.userData['collegeId'] === id) return true;
    cursor = cursor.parent;
  }
  return false;
}

function detectMobile(host: HTMLElement): boolean {
  const width = host.clientWidth || window.innerWidth;
  return width <= MOBILE_BREAKPOINT_PX || window.matchMedia('(pointer: coarse)').matches;
}

function isLowMemoryDevice(): boolean {
  const nav = navigator as Navigator & { deviceMemory?: number };
  return (
    (nav.deviceMemory !== undefined && nav.deviceMemory <= 3) ||
    (window.matchMedia('(pointer: coarse)').matches && (nav.hardwareConcurrency ?? 8) <= 4)
  );
}

function computeDpr(isMobile: boolean): number {
  const raw = window.devicePixelRatio || 1;
  if (!isMobile) return Math.min(raw, 2);
  // Keep phones smooth at 60 FPS; ultra-low-RAM phones (e.g. Infinix Smart 6 HD) render at 0.85x
  return isLowMemoryDevice() ? Math.min(raw, 0.85) : 1.0;
}

function normalizeWheelDelta(event: WheelEvent, viewportHeight: number): number {
  let delta = event.deltaY;
  if (event.deltaMode === 1) {
    delta *= 16; // line mode
  } else if (event.deltaMode === 2) {
    delta *= viewportHeight; // page mode
  }
  return THREE.MathUtils.clamp(delta, -180, 180);
}

interface ActivePointer {
  id: number;
  x: number;
  y: number;
  type: string;
}

export function mountWorld(
  host: HTMLElement,
  onSelect: (id: string) => void,
  onFocus: (id: string) => void,
): WorldHandle {
  const hostWidth = Math.max(1, host.clientWidth || window.innerWidth);
  const hostHeight = Math.max(1, host.clientHeight || window.innerHeight);
  let isMobile = detectMobile(host);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isMobile,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.setPixelRatio(computeDpr(isMobile));
  renderer.setSize(hostWidth, hostHeight, false);

  const canvas = renderer.domElement;
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  canvas.style.touchAction = 'none';
  canvas.style.userSelect = 'none';
  canvas.style.setProperty('-webkit-user-select', 'none');
  canvas.style.setProperty('-webkit-tap-highlight-color', 'transparent');
  canvas.style.cursor = 'grab';
  canvas.setAttribute('aria-label', 'Interactive 3D map of Bihar');

  if (getComputedStyle(host).position === 'static') {
    host.style.position = 'relative';
  }
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const atmosphere = setupAtmosphere(scene, renderer, isMobile);
  const cameraController = new WorldCameraController(hostWidth / hostHeight);

  // Subtle cinematic bloom & ACES halation pass (desktop only for silky frame rate)
  let composer: EffectComposer | null = null;
  let bloomPass: UnrealBloomPass | null = null;
  let outputPass: OutputPass | null = null;
  if (!isMobile) {
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(computeDpr(isMobile));
    composer.setSize(hostWidth, hostHeight);
    composer.addPass(new RenderPass(scene, cameraController.camera));
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(hostWidth, hostHeight),
      0.22,
      0.55,
      0.88,
    );
    composer.addPass(bloomPass);
    outputPass = new OutputPass();
    composer.addPass(outputPass);
  }

  // Separate root groups positioned on our side
  const terrainGroup = new THREE.Group();
  terrainGroup.name = 'terrain';
  terrainGroup.position.set(0, 0, 0);
  scene.add(terrainGroup);

  const landmarkGroups: Record<LandmarkId, THREE.Group> = {
    campus: new THREE.Group(),
    workshop: new THREE.Group(),
    station: new THREE.Group(),
    ghat: new THREE.Group(),
  };

  const landmarkOrder: LandmarkId[] = ['campus', 'workshop', 'station', 'ghat'];
  const landmarkTargets: THREE.Object3D[] = [];

  for (const id of landmarkOrder) {
    const spec = LANDMARK_SPECS[id];
    const group = landmarkGroups[id];
    group.name = id;
    group.position.set(spec.position[0], spec.position[1], spec.position[2]);
    group.userData['landmarkId'] = id;
    scene.add(group);
    landmarkTargets.push(group);
  }

  const lifeGroup = new THREE.Group();
  lifeGroup.name = 'life';
  lifeGroup.position.set(0, 0, 0);
  scene.add(lifeGroup);

  // Build world modules and collect any returned animation callbacks
  let stationTimeOffset = 0;
  const updaters: UpdateFn[] = [];
  const registerBuild = (
    builder: BuilderFn,
    group: THREE.Group,
    allowStaticMerge: boolean,
    landmarkId?: LandmarkId,
  ): void => {
    const maybeUpdate = builder(group);
    if (typeof maybeUpdate === 'function') {
      updaters.push(landmarkId === 'station' ? (t) => maybeUpdate(t + stationTimeOffset) : maybeUpdate);
    } else if (allowStaticMerge) {
      mergeStaticGroup(group, landmarkId);
    }
  };

  registerBuild(buildTerrain, terrainGroup, true);
  registerBuild(buildCampus, landmarkGroups.campus, true, 'campus');
  registerBuild(buildWorkshop, landmarkGroups.workshop, true, 'workshop');
  registerBuild(buildStation, landmarkGroups.station, true, 'station');
  registerBuild(buildGhat, landmarkGroups.ghat, true, 'ghat');
  // Never merge lifeGroup; it animates boats, trains, actors, and details
  registerBuild(buildLife, lifeGroup, false);

  // Outer archipelago islands, jetty, ferry hub & airborne kites (separate animated groups)
  const archipelago = mountArchipelago(scene);
  for (const update of archipelago.updaters) {
    updaters.push(update);
  }
  const worldPickTargets: THREE.Object3D[] = [...landmarkTargets, ...archipelago.clickableTargets];
  const worldGroups: THREE.Object3D[] = [
    terrainGroup,
    ...landmarkTargets,
    lifeGroup,
    ...Object.values(archipelago.groups),
  ];

  // Lazy-built dedicated campus map inside the same renderer & scene
  let collegeGroup: THREE.Group | null = null;
  let collegeUpdater: UpdateFn | null = null;
  let collegePickTargets: THREE.Object3D[] = [];
  let collegeBuilt = false;

  const scratchBox = new THREE.Box3();
  const ensureCollegeBuilt = (): void => {
    if (collegeBuilt) return;
    collegeBuilt = true;

    collegeGroup = new THREE.Group();
    collegeGroup.name = 'college';
    collegeGroup.visible = activeMode === 'college';
    scene.add(collegeGroup);

    const maybeUpdate = (buildCollege as BuilderFn)(collegeGroup);
    if (typeof maybeUpdate === 'function') {
      collegeUpdater = maybeUpdate;
      collegeUpdater(0);
    }

    collegeGroup.updateMatrixWorld(true);
    collegePickTargets = [];
    const seenBounds = new Map<CollegeBuildingId, THREE.Box3>();

    collegeGroup.traverse((obj) => {
      const id = obj.userData['collegeId'];
      if (!isCollegeBuildingId(id)) return;
      if (hasSameCollegeAncestor(obj, id)) return;

      collegePickTargets.push(obj);
      scratchBox.setFromObject(obj);
      if (!scratchBox.isEmpty()) {
        const prev = seenBounds.get(id);
        if (prev) {
          prev.union(scratchBox);
        } else {
          seenBounds.set(id, scratchBox.clone());
        }
      }
    });

    for (const [id, box] of seenBounds) {
      cameraController.refineCollegeBounds(id, box);
    }
  };

  // Initial pose for animated updaters before measuring bounds & baking shadows
  for (const update of updaters) {
    update(0);
  }

  // Update world transforms once, refine landmark & satellite focus bounds, bake static shadows once
  scene.updateMatrixWorld(true);
  for (const id of landmarkOrder) {
    scratchBox.setFromObject(landmarkGroups[id]);
    cameraController.refineLandmarkBounds(id, scratchBox);
  }
  for (const spec of SCENERY_SPECS) {
    if (!spec.clickable) continue;
    const satId = spec.id as SatelliteId;
    scratchBox.setFromObject(archipelago.groups[satId]);
    cameraController.refineSatelliteBounds(satId, scratchBox);
  }
  cameraController.snapToView('overview');
  atmosphere.updateFogForDistance(cameraController.distance);

  // Bake shadows once after all builders mount (avoids per-frame shadow pass cost)
  renderer.shadowMap.needsUpdate = true;

  // State
  let disposed = false;
  let contextLost = false;
  let activeMode: SceneMode = 'world';
  let focusedId: FocusId = 'overview';
  let lastNotifiedFocus: CameraFocusId = 'overview';
  let hoveredKey: string | null = null;
  let lastHoverCheckMs = 0;
  let rafId = 0;
  let elapsedSeconds = 0;
  let lastFrameMs = 0;
  let needsRender = true;
  let hasUserInteracted = false;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = reducedMotionQuery.matches;
  cameraController.setReducedMotion(reducedMotion);

  // Raycasting helpers
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const groundHit = new THREE.Vector3();

  const updatePointerNdc = (clientX: number, clientY: number): void => {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    pointerNdc.x = ((clientX - rect.left) / w) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / h) * 2 + 1;
  };

  const pickAt = (clientX: number, clientY: number): PickTarget | null => {
    updatePointerNdc(clientX, clientY);
    raycaster.setFromCamera(pointerNdc, cameraController.camera);
    const targets = activeMode === 'college' ? collegePickTargets : worldPickTargets;
    if (targets.length === 0) return null;
    const hits = raycaster.intersectObjects(targets, true);
    for (const hit of hits) {
      if (!hit.object.visible) continue;
      const target =
        activeMode === 'college'
          ? extractCollegePickTarget(hit.object)
          : extractWorldPickTarget(hit.object);
      if (target) return target;
    }
    return null;
  };

  const pickGroundAt = (clientX: number, clientY: number): THREE.Vector3 | undefined => {
    updatePointerNdc(clientX, clientY);
    raycaster.setFromCamera(pointerNdc, cameraController.camera);
    return raycaster.ray.intersectPlane(groundPlane, groundHit) ? groundHit.clone() : undefined;
  };

  const setCursor = (): void => {
    if (dragMode !== 'none') {
      canvas.style.cursor = 'grabbing';
    } else if (hoveredKey) {
      canvas.style.cursor = 'pointer';
    } else {
      canvas.style.cursor = 'grab';
    }
  };

  const notifyFocus = (id: FocusId): void => {
    const changed = focusedId !== id || lastNotifiedFocus !== id;
    focusedId = id;
    if (!changed) return;
    lastNotifiedFocus = id;
    onFocus(id);
  };

  const notifySatelliteFocus = (id: SatelliteId): void => {
    focusedId = 'overview';
    if (lastNotifiedFocus === id) return;
    lastNotifiedFocus = id;
    onFocus(id);
  };

  const returnToFreePan = (): void => {
    hasUserInteracted = true;
    if (cameraController.isInCourtyard()) return;
    notifyFocus(activeMode === 'college' ? 'college' : 'overview');
  };

  // Render scheduling
  const renderOnce = (): void => {
    if (disposed || contextLost) return;
    atmosphere.updateFogForDistance(cameraController.distance);
    if (composer && !isMobile) {
      composer.render();
    } else {
      renderer.render(scene, cameraController.camera);
    }
    needsRender = false;
  };

  const scheduleLoop = (): void => {
    if (disposed || contextLost || document.hidden || rafId !== 0) return;
    lastFrameMs = performance.now();
    rafId = requestAnimationFrame(tick);
  };

  const stopLoop = (): void => {
    if (rafId !== 0) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const requestRender = (): void => {
    needsRender = true;
    if (!disposed && !document.hidden) {
      scheduleLoop();
    }
  };

  // Keyboard panning state
  const pressedKeys = new Set<string>();
  const getKeyAxes = (): { forward: number; right: number } => {
    let forward = 0;
    let right = 0;
    if (pressedKeys.has('KeyW') || pressedKeys.has('ArrowUp')) forward += 1;
    if (pressedKeys.has('KeyS') || pressedKeys.has('ArrowDown')) forward -= 1;
    if (pressedKeys.has('KeyD') || pressedKeys.has('ArrowRight')) right += 1;
    if (pressedKeys.has('KeyA') || pressedKeys.has('ArrowLeft')) right -= 1;
    return { forward, right };
  };

  const switchMode = (nextMode: SceneMode, targetFocus: CameraFocusId): void => {
    activeMode = nextMode;
    hoveredKey = null;

    if (nextMode === 'college') {
      ensureCollegeBuilt();
    }

    const showWorld = nextMode === 'world';
    for (const group of worldGroups) {
      group.visible = showWorld;
    }
    if (collegeGroup) {
      collegeGroup.visible = !showWorld;
    }

    atmosphere.setMode(nextMode);
    cameraController.setMode(nextMode);
    cameraController.snapToView(targetFocus);
    atmosphere.updateFogForDistance(cameraController.distance);

    // Re-bake static shadow map once for the active mode's geometry and frustum
    renderer.shadowMap.needsUpdate = true;
    setCursor();
    // Defer the frame to RAF: goTo() schedules one right after, and rendering
    // synchronously here would double-render the switch frame.
    needsRender = true;
  };

  const tick = (nowMs: number): void => {
    rafId = 0;
    if (disposed || document.hidden) return;

    const dt = Math.min(MAX_FRAME_DT, Math.max(0.001, (nowMs - lastFrameMs) * 0.001));
    lastFrameMs = nowMs;

    const { forward, right } = getKeyAxes();
    if (forward !== 0 || right !== 0) {
      returnToFreePan();
      cameraController.panByKeys(forward, right, dt);
    }

    const cameraMoved = cameraController.update(dt);

    if (!reducedMotion) {
      elapsedSeconds += dt;
      if (activeMode === 'college') {
        if (collegeUpdater) {
          collegeUpdater(elapsedSeconds);
          needsRender = true;
        }
      } else if (updaters.length > 0) {
        for (const update of updaters) {
          update(elapsedSeconds);
        }
        needsRender = true;
      }
    }

    if (cameraMoved || needsRender) {
      renderOnce();
    }

    // In reduced motion mode, only keep looping while camera or keys are actively moving
    if (!reducedMotion || cameraMoved || forward !== 0 || right !== 0) {
      rafId = requestAnimationFrame(tick);
    }
  };

  // Pointer interaction state
  const pointers = new Map<number, ActivePointer>();
  let dragMode: 'none' | 'pan' | 'orbit' | 'pinch' = 'none';
  let primaryPointerId: number | null = null;
  let primaryPointerType = 'mouse';
  let primaryButton = 0;
  let primaryShift = false;
  let downX = 0;
  let downY = 0;
  let lastX = 0;
  let lastY = 0;
  let maxTravel = 0;
  let freedOnThisDrag = false;
  let lastPinchDist = 0;
  let lastPinchMidX = 0;
  let lastPinchMidY = 0;

  const getTwoPointers = (): [ActivePointer, ActivePointer] | null => {
    if (pointers.size < 2) return null;
    const iter = pointers.values();
    const first = iter.next().value;
    const second = iter.next().value;
    if (!first || !second) return null;
    return [first, second];
  };

  const resetPinchBaseline = (): void => {
    const pair = getTwoPointers();
    if (!pair) return;
    const [a, b] = pair;
    lastPinchDist = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
    lastPinchMidX = (a.x + b.x) * 0.5;
    lastPinchMidY = (a.y + b.y) * 0.5;
  };

  const onPointerDown = (event: PointerEvent): void => {
    if (disposed) return;

    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic or cancelled pointers may fail capture in some browsers
    }
    pointers.set(event.pointerId, {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      type: event.pointerType,
    });

    if (pointers.size === 2) {
      dragMode = 'pinch';
      primaryPointerId = null;
      freedOnThisDrag = false;
      resetPinchBaseline();
      setCursor();
      return;
    }

    if (pointers.size === 1) {
      primaryPointerId = event.pointerId;
      primaryPointerType = event.pointerType;
      primaryButton = event.button;
      primaryShift = event.shiftKey;
      downX = event.clientX;
      downY = event.clientY;
      lastX = event.clientX;
      lastY = event.clientY;
      maxTravel = 0;
      freedOnThisDrag = false;

      if (event.button === 2 || event.button === 1 || event.shiftKey) {
        dragMode = 'orbit';
      } else if (event.button === 0) {
        dragMode = 'pan';
      } else {
        dragMode = 'none';
      }
      setCursor();
    }
  };

  const onPointerMove = (event: PointerEvent): void => {
    if (disposed) return;

    const tracked = pointers.get(event.pointerId);
    if (tracked) {
      tracked.x = event.clientX;
      tracked.y = event.clientY;
    }

    if (dragMode === 'pinch' && pointers.size >= 2) {
      const pair = getTwoPointers();
      if (!pair) return;
      const [a, b] = pair;
      const dist = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
      const midX = (a.x + b.x) * 0.5;
      const midY = (a.y + b.y) * 0.5;

      const midDx = midX - lastPinchMidX;
      const midDy = midY - lastPinchMidY;
      if (Math.hypot(midDx, midDy) > 0.5) {
        if (!freedOnThisDrag) {
          freedOnThisDrag = true;
          returnToFreePan();
        }
        cameraController.panByPixels(midDx, midDy, canvas.clientHeight || hostHeight);
      }

      const ratio = lastPinchDist / dist;
      if (Math.abs(ratio - 1) > 0.002) {
        const anchor = pickGroundAt(midX, midY);
        cameraController.zoomByFactor(ratio, anchor);
      }

      lastPinchDist = dist;
      lastPinchMidX = midX;
      lastPinchMidY = midY;
      requestRender();
      return;
    }

    if (tracked && event.pointerId === primaryPointerId && dragMode !== 'none') {
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;

      const travel = Math.hypot(event.clientX - downX, event.clientY - downY);
      if (travel > maxTravel) maxTravel = travel;

      const slop = primaryPointerType === 'touch' ? TOUCH_CLICK_SLOP_PX : MOUSE_CLICK_SLOP_PX;
      if (maxTravel > slop) {
        if (!freedOnThisDrag) {
          freedOnThisDrag = true;
          returnToFreePan();
        }
        if (dragMode === 'orbit' || event.shiftKey) {
          cameraController.orbitByPixels(dx, dy);
        } else {
          cameraController.panByPixels(dx, dy, canvas.clientHeight || hostHeight);
        }
        requestRender();
      }
      return;
    }

    // Hover picking for mouse/pen pointers (throttled for high-polling-rate mice)
    if (event.pointerType !== 'touch' && dragMode === 'none') {
      const now = performance.now();
      if (now - lastHoverCheckMs >= 40) {
        lastHoverCheckMs = now;
        const hit = pickAt(event.clientX, event.clientY);
        const nextKey = hit ? `${hit.kind}:${hit.id}` : null;
        if (nextKey !== hoveredKey) {
          hoveredKey = nextKey;
          setCursor();
        }
      }
    }
  };

  const onPointerUpOrCancel = (event: PointerEvent): void => {
    if (disposed) return;

    const wasPrimary = event.pointerId === primaryPointerId;
    const isRealUp = event.type === 'pointerup';
    const clickSlop = primaryPointerType === 'touch' ? TOUCH_CLICK_SLOP_PX : MOUSE_CLICK_SLOP_PX;
    const isClick =
      isRealUp &&
      wasPrimary &&
      primaryButton === 0 &&
      !primaryShift &&
      maxTravel <= clickSlop;

    if (canvas.hasPointerCapture(event.pointerId)) {
      try {
        canvas.releasePointerCapture(event.pointerId);
      } catch {
        // Ignore if browser already released capture
      }
    }
    pointers.delete(event.pointerId);

    if (pointers.size === 1) {
      // Dropped from pinch back to one finger — smoothly transition to pan without jumping
      const remaining = pointers.values().next().value;
      if (remaining) {
        primaryPointerId = remaining.id;
        primaryPointerType = remaining.type;
        primaryButton = 0;
        primaryShift = false;
        downX = remaining.x;
        downY = remaining.y;
        lastX = remaining.x;
        lastY = remaining.y;
        maxTravel = TOUCH_CLICK_SLOP_PX + 1; // Do not fire click when lifting pinch
        dragMode = 'pan';
      }
    } else if (pointers.size === 0) {
      primaryPointerId = null;
      dragMode = 'none';
    }

    if (isClick && !cameraController.isInCourtyard()) {
      const hit = pickAt(event.clientX, event.clientY);
      if (hit?.kind === 'landmark') {
        if (focusedId === hit.id && lastNotifiedFocus === hit.id) {
          onSelect(hit.id);
        } else {
          hasUserInteracted = true;
          focusedId = hit.id;
          lastNotifiedFocus = hit.id;
          cameraController.goTo(hit.id);
          onFocus(hit.id);
          requestRender();
        }
      } else if (hit?.kind === 'college') {
        if (focusedId === hit.id && lastNotifiedFocus === hit.id) {
          onSelect(hit.id);
        } else {
          hasUserInteracted = true;
          focusedId = hit.id;
          lastNotifiedFocus = hit.id;
          cameraController.goTo(hit.id);
          onFocus(hit.id);
          requestRender();
        }
      } else if (hit?.kind === 'satellite') {
        hasUserInteracted = true;
        cameraController.goTo(hit.id);
        notifySatelliteFocus(hit.id);
        requestRender();
      }
    }

    if (event.pointerType !== 'touch' && dragMode === 'none') {
      const hover = pickAt(event.clientX, event.clientY);
      hoveredKey = hover ? `${hover.kind}:${hover.id}` : null;
    }
    setCursor();
  };

  const onPointerLeave = (event: PointerEvent): void => {
    if (disposed) return;
    if (event.pointerType !== 'touch' && dragMode === 'none' && hoveredKey !== null) {
      hoveredKey = null;
      setCursor();
    }
  };

  const onWheel = (event: WheelEvent): void => {
    if (disposed) return;
    event.preventDefault();

    const delta = normalizeWheelDelta(event, canvas.clientHeight || hostHeight);
    if (delta === 0) return;

    // Gentle, uniform zoom factor supporting both trackpad micro-scroll and wheel notches
    hasUserInteracted = true;
    const sensitivity = event.ctrlKey ? 0.0085 : 0.0018;
    const factor = Math.exp(delta * sensitivity);
    const anchor = delta < 0 ? pickGroundAt(event.clientX, event.clientY) : undefined;
    cameraController.zoomByFactor(factor, anchor);
    requestRender();
  };

  const onContextMenu = (event: MouseEvent): void => {
    if (disposed) return;
    event.preventDefault();
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (disposed) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (isEditableElement(event.target)) return;

    switch (event.code) {
      case 'ArrowUp':
      case 'ArrowDown':
      case 'ArrowLeft':
      case 'ArrowRight':
      case 'KeyW':
      case 'KeyA':
      case 'KeyS':
      case 'KeyD':
        event.preventDefault();
        pressedKeys.add(event.code);
        requestRender();
        break;
      default:
        break;
    }
  };

  const onKeyUp = (event: KeyboardEvent): void => {
    pressedKeys.delete(event.code);
  };

  const onWindowBlur = (): void => {
    pressedKeys.clear();
  };

  const onVisibilityChange = (): void => {
    if (document.hidden) {
      pressedKeys.clear();
      stopLoop();
    } else if (!disposed) {
      needsRender = true;
      renderOnce();
      if (!reducedMotion) {
        scheduleLoop();
      }
    }
  };

  const onReducedMotionChange = (event: MediaQueryListEvent): void => {
    reducedMotion = event.matches;
    cameraController.setReducedMotion(reducedMotion);
    if (reducedMotion) {
      stopLoop();
      renderOnce();
    } else {
      scheduleLoop();
    }
  };

  const onContextLost = (event: Event): void => {
    event.preventDefault();
    contextLost = true;
    stopLoop();
  };

  const onContextRestored = (): void => {
    contextLost = false;
    if (disposed) return;
    renderer.shadowMap.needsUpdate = true;
    renderOnce();
    if (!reducedMotion) scheduleLoop();
  };

  let lastResizeWidth = hostWidth;
  let lastResizeHeight = hostHeight;
  let lastDpr = computeDpr(isMobile);
  const handleResize = (): void => {
    if (disposed) return;
    const width = Math.max(1, host.clientWidth || window.innerWidth);
    const height = Math.max(1, host.clientHeight || window.innerHeight);
    const nextIsMobile = detectMobile(host);
    const nextDpr = computeDpr(nextIsMobile);
    if (
      width === lastResizeWidth &&
      height === lastResizeHeight &&
      nextDpr === lastDpr &&
      nextIsMobile === isMobile
    ) {
      return;
    }
    lastResizeWidth = width;
    lastResizeHeight = height;
    lastDpr = nextDpr;
    isMobile = nextIsMobile;
    renderer.setPixelRatio(nextDpr);
    renderer.setSize(width, height, false);
    if (composer) {
      composer.setPixelRatio(nextDpr);
      composer.setSize(width, height);
    }
    cameraController.resize(width / height, lastNotifiedFocus, !hasUserInteracted);
    // Coalesce resize work into the next frame instead of forcing a full
    // synchronous render (and GL buffer reallocation) inside ResizeObserver.
    requestRender();
  };

  const resizeObserver = new ResizeObserver(handleResize);
  resizeObserver.observe(host);

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUpOrCancel);
  canvas.addEventListener('pointercancel', onPointerUpOrCancel);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('contextmenu', onContextMenu);
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onWindowBlur);
  window.addEventListener('resize', handleResize);
  document.addEventListener('visibilitychange', onVisibilityChange);
  reducedMotionQuery.addEventListener('change', onReducedMotionChange);

  // Initial synchronous frame so host paints immediately with zero flash
  renderOnce();
  if (!reducedMotion) {
    scheduleLoop();
  }

  // Idle pre-warm of the college scene so World → College switches don't stall;
  // skip on low-RAM phones (<= 3GB / quad-core coarse) to avoid holding both scenes in RAM.
  let prewarmIdleId: number | null = null;
  let prewarmTimeoutId: ReturnType<typeof setTimeout> | null = null;
  const runCollegePrewarm = (): void => {
    prewarmIdleId = null;
    prewarmTimeoutId = null;
    if (disposed || collegeBuilt || contextLost) return;
    ensureCollegeBuilt();
  };
  if (!isLowMemoryDevice()) {
    if (typeof window.requestIdleCallback === 'function') {
      prewarmIdleId = window.requestIdleCallback(runCollegePrewarm);
    } else {
      prewarmTimeoutId = setTimeout(runCollegePrewarm, 1200);
    }
  }

  const goTo = (id: string): void => {
    if (disposed) return;

    if (isCollegeViewId(id)) {
      hasUserInteracted = true;
      const changed = focusedId !== 'campus' || lastNotifiedFocus !== 'campus';
      focusedId = 'campus';
      lastNotifiedFocus = 'campus';
      if (activeMode !== 'world') {
        switchMode('world', 'campus');
      } else {
        cameraController.goTo('campus');
      }
      if (changed) {
        onFocus('campus');
      }
      if (reducedMotion) {
        renderOnce();
      } else {
        requestRender();
      }
      return;
    }

    if (isSatelliteId(id)) {
      hasUserInteracted = true;
      const changed = lastNotifiedFocus !== id;
      focusedId = 'overview';
      lastNotifiedFocus = id;
      if (activeMode !== 'world') {
        switchMode('world', id);
      } else {
        cameraController.goTo(id);
      }
      if (changed) {
        onFocus(id);
      }
      if (reducedMotion) {
        renderOnce();
      } else {
        requestRender();
      }
      return;
    }

    if (id === 'station-trains') {
      hasUserInteracted = true;
      const changed = lastNotifiedFocus !== 'station-trains';
      // station.ts starts at phase 0.24; center the pass at 0.44 three seconds after entry.
      if (changed && !reducedMotion) stationTimeOffset = (0.44 - 0.24) * 24 - 3 - elapsedSeconds;
      focusedId = 'station';
      lastNotifiedFocus = 'station-trains';
      if (activeMode !== 'world') {
        switchMode('world', 'station-trains');
      } else {
        cameraController.goTo('station-trains');
      }
      if (changed) {
        onFocus('station-trains');
      }
      if (reducedMotion) {
        renderOnce();
      } else {
        requestRender();
      }
      return;
    }

    if (!isValidWorldViewId(id)) return;
    hasUserInteracted = id !== 'overview';
    const changed = focusedId !== id || lastNotifiedFocus !== id;
    focusedId = id;
    lastNotifiedFocus = id;
    if (activeMode !== 'world') {
      switchMode('world', id);
    } else {
      cameraController.goTo(id);
    }
    if (changed) {
      onFocus(id);
    }
    if (reducedMotion) {
      renderOnce();
    } else {
      requestRender();
    }
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    stopLoop();

    if (prewarmIdleId !== null && typeof window.cancelIdleCallback === 'function') {
      window.cancelIdleCallback(prewarmIdleId);
      prewarmIdleId = null;
    }
    if (prewarmTimeoutId !== null) {
      clearTimeout(prewarmTimeoutId);
      prewarmTimeoutId = null;
    }

    // Release any active pointer captures and interaction state
    for (const pointerId of pointers.keys()) {
      if (canvas.hasPointerCapture(pointerId)) {
        try {
          canvas.releasePointerCapture(pointerId);
        } catch {
          // Ignore if the browser already released capture
        }
      }
    }
    pointers.clear();
    pressedKeys.clear();

    resizeObserver.disconnect();

    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerup', onPointerUpOrCancel);
    canvas.removeEventListener('pointercancel', onPointerUpOrCancel);
    canvas.removeEventListener('pointerleave', onPointerLeave);
    canvas.removeEventListener('wheel', onWheel);
    canvas.removeEventListener('contextmenu', onContextMenu);
    canvas.removeEventListener('webglcontextlost', onContextLost);
    canvas.removeEventListener('webglcontextrestored', onContextRestored);

    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onWindowBlur);
    window.removeEventListener('resize', handleResize);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    reducedMotionQuery.removeEventListener('change', onReducedMotionChange);

    // Detach canvas and listeners before forcing context loss so host's
    // capturing webglcontextlost listener in ui.ts cannot trigger fallback.
    if (canvas.parentElement === host) {
      host.removeChild(canvas);
    }

    atmosphere.dispose();
    // EffectComposer.dispose() only frees its own render targets and copy pass;
    // passes that own GPU resources must be disposed explicitly.
    bloomPass?.dispose();
    bloomPass = null;
    outputPass?.dispose();
    outputPass = null;
    composer?.dispose();
    composer = null;
    disposeSceneResources(scene);
    scene.clear();
    renderer.dispose();
    if (!contextLost && !renderer.getContext().isContextLost()) {
      renderer.forceContextLoss();
    }
  };

  const goToEntrance: WorldHandle['goToEntrance'] = (id) => {
    if (disposed || activeMode !== 'college' || focusedId !== id) return;
    hasUserInteracted = true;
    cameraController.goToEntrance(id);
    if (reducedMotion) renderOnce();
    else requestRender();
  };

  const goToCourtyard: WorldHandle['goToCourtyard'] = () => {
    if (disposed || activeMode !== 'college' || focusedId !== 'girls') return;
    hasUserInteracted = true;
    cameraController.goToCourtyard();
    if (reducedMotion) renderOnce();
    else requestRender();
  };

  return { goTo, goToEntrance, goToCourtyard, dispose };
}
