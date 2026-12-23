import * as THREE from 'three';
import { createRng } from './terrainMath.ts';
import { COLLEGE_PLACEMENTS } from './collegeGround.ts';

const POND_WATER_Y = 0.28;
const SUN_DIR = new THREE.Vector3(-90, 52, 54).normalize();
const UP_Y = new THREE.Vector3(0, 1, 0);

function makeSoftGlowTexture(
  innerColor: string,
  midColor: string,
  size = 128,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size * 0.5;
    const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
    grad.addColorStop(0.0, innerColor);
    grad.addColorStop(0.28, midColor);
    grad.addColorStop(0.62, 'rgba(255, 224, 170, 0.08)');
    grad.addColorStop(1.0, 'rgba(255, 224, 170, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makePetalTexture(size = 64): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const cx = size * 0.5;
    const cy = size * 0.5;
    ctx.save();
    ctx.translate(cx, cy);
    const grad = ctx.createRadialGradient(0, -size * 0.08, 2, 0, 0, size * 0.42);
    grad.addColorStop(0.0, 'rgba(255, 250, 246, 1)');
    grad.addColorStop(0.55, 'rgba(255, 198, 212, 0.96)');
    grad.addColorStop(1.0, 'rgba(244, 148, 176, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.24, size * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeSunbeamTexture(width = 64, height = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, width, height);
    const hGrad = ctx.createLinearGradient(0, 0, width, 0);
    hGrad.addColorStop(0.0, 'rgba(255, 232, 186, 0.0)');
    hGrad.addColorStop(0.32, 'rgba(255, 236, 196, 0.14)');
    hGrad.addColorStop(0.5, 'rgba(255, 246, 218, 0.26)');
    hGrad.addColorStop(0.68, 'rgba(255, 236, 196, 0.14)');
    hGrad.addColorStop(1.0, 'rgba(255, 232, 186, 0.0)');
    ctx.fillStyle = hGrad;
    ctx.fillRect(0, 0, width, height);

    ctx.globalCompositeOperation = 'destination-in';
    const vGrad = ctx.createLinearGradient(0, 0, 0, height);
    vGrad.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    vGrad.addColorStop(0.22, 'rgba(255,255,255,0.85)');
    vGrad.addColorStop(0.75, 'rgba(255,255,255,0.55)');
    vGrad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, width, height);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface FloatingLotus {
  group: THREE.Group;
  baseY: number;
  phase: number;
  driftAmp: number;
  baseX: number;
  baseZ: number;
}

interface FloatingDiya {
  group: THREE.Group;
  flame: THREE.Mesh;
  halo: THREE.Sprite;
  baseY: number;
  phase: number;
  baseX: number;
  baseZ: number;
}

interface DoveActor {
  root: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  height: number;
  speed: number;
  phase: number;
  flapSpeed: number;
}

/**
 * Adds subtle heavenly golden-hour life & royal botanical polish to the
 * GEC Sheikhpura campus: lotus blossoms & floating brass diyas on the pond,
 * soaring white doves, drifting sun-motes & pink bougainvillea petals,
 * soft volumetric sunbeams, and warm brass walkway bollards.
 */
export function buildParadise(parent: THREE.Group): (timeSeconds: number) => void {
  const root = new THREE.Group();
  root.name = 'college-paradise-layer';
  parent.add(root);

  const rng = createRng(20261221);
  const glowTex = makeSoftGlowTexture('rgba(255, 248, 224, 0.95)', 'rgba(255, 206, 134, 0.42)');
  const flameGlowTex = makeSoftGlowTexture('rgba(255, 232, 164, 0.95)', 'rgba(255, 166, 78, 0.40)');
  const petalTex = makePetalTexture(64);
  const beamTex = makeSunbeamTexture(64, 256);

  // -------------------------------------------------------------------------
  // 1. Pond Lotus Sanctuary (layered petals, notched lily pads & floating diyas)
  // -------------------------------------------------------------------------
  const pondCenter = COLLEGE_PLACEMENTS.pond;
  const lotuses: FloatingLotus[] = [];
  const diyas: FloatingDiya[] = [];

  const padGeo = new THREE.CylinderGeometry(0.36, 0.38, 0.018, 14, 1, false, 0.25, Math.PI * 1.88);
  const padMat = new THREE.MeshStandardMaterial({
    color: 0x3b7a4b,
    roughness: 0.42,
    metalness: 0.02,
  });
  const padMatDeep = new THREE.MeshStandardMaterial({
    color: 0x2f6840,
    roughness: 0.38,
    metalness: 0.02,
  });

  const petalGeo = new THREE.SphereGeometry(0.11, 7, 5);
  petalGeo.scale(0.62, 0.26, 1.45);
  const petalMats = [
    new THREE.MeshStandardMaterial({ color: 0xffd1dc, emissive: 0x5c2434, emissiveIntensity: 0.22, roughness: 0.48 }),
    new THREE.MeshStandardMaterial({ color: 0xfff0f3, emissive: 0x5a4236, emissiveIntensity: 0.18, roughness: 0.44 }),
    new THREE.MeshStandardMaterial({ color: 0xffb8cc, emissive: 0x622036, emissiveIntensity: 0.24, roughness: 0.5 }),
  ];
  const stamenGeo = new THREE.SphereGeometry(0.065, 8, 6);
  const stamenMat = new THREE.MeshStandardMaterial({
    color: 0xffd264,
    emissive: 0xffa834,
    emissiveIntensity: 0.55,
    roughness: 0.4,
  });

  const lotusCount = 20;
  for (let i = 0; i < lotusCount; i++) {
    const angle = (i / lotusCount) * Math.PI * 2 + (rng() - 0.5) * 0.26;
    const rad = 4.5 + rng() * 2.1;
    const lx = pondCenter.x + Math.cos(angle) * rad;
    const lz = pondCenter.z + Math.sin(angle) * (rad * 0.94);

    const g = new THREE.Group();
    g.position.set(lx, POND_WATER_Y + 0.012, lz);
    const scale = 0.78 + rng() * 0.42;
    g.scale.setScalar(scale);

    // Cluster of 1-2 overlapping lily pads
    const pad = new THREE.Mesh(padGeo, i % 2 === 0 ? padMat : padMatDeep);
    pad.rotation.y = rng() * Math.PI * 2;
    pad.receiveShadow = true;
    g.add(pad);

    if (i % 3 === 0) {
      const pad2 = new THREE.Mesh(padGeo, padMatDeep);
      pad2.scale.setScalar(0.72);
      pad2.position.set(0.32, 0.002, 0.18);
      pad2.rotation.y = rng() * Math.PI * 2;
      g.add(pad2);
    }

    // Two rings of sculpted lotus petals
    const mat = petalMats[i % petalMats.length]!;
    const outerCount = 6;
    for (let p = 0; p < outerCount; p++) {
      const pa = (p / outerCount) * Math.PI * 2;
      const petal = new THREE.Mesh(petalGeo, mat);
      petal.position.set(Math.cos(pa) * 0.13, 0.036, Math.sin(pa) * 0.13);
      petal.rotation.y = -pa + Math.PI * 0.5;
      petal.rotation.x = -0.22;
      g.add(petal);
    }
    const innerCount = 5;
    for (let p = 0; p < innerCount; p++) {
      const pa = (p / innerCount) * Math.PI * 2 + 0.35;
      const petal = new THREE.Mesh(petalGeo, mat);
      petal.scale.setScalar(0.76);
      petal.position.set(Math.cos(pa) * 0.085, 0.068, Math.sin(pa) * 0.085);
      petal.rotation.y = -pa + Math.PI * 0.5;
      petal.rotation.x = -0.58;
      g.add(petal);
    }
    const core = new THREE.Mesh(stamenGeo, stamenMat);
    core.position.y = 0.075;
    g.add(core);

    root.add(g);
    lotuses.push({
      group: g,
      baseY: POND_WATER_Y + 0.012,
      phase: rng() * Math.PI * 2,
      driftAmp: 0.04 + rng() * 0.05,
      baseX: lx,
      baseZ: lz,
    });
  }

  // Floating warm brass diyas drifting softly on the water
  const bowlGeo = new THREE.CylinderGeometry(0.16, 0.09, 0.06, 12);
  const bowlMat = new THREE.MeshStandardMaterial({
    color: 0xdca84e,
    roughness: 0.28,
    metalness: 0.85,
  });
  const flameGeo = new THREE.ConeGeometry(0.042, 0.12, 8);
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffe49e });
  const haloMatBase = new THREE.SpriteMaterial({
    map: flameGlowTex,
    color: 0xffc66e,
    transparent: true,
    opacity: 0.52,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const diyaCount = 12;
  for (let i = 0; i < diyaCount; i++) {
    const angle = (i / diyaCount) * Math.PI * 2 + 0.15 + (rng() - 0.5) * 0.18;
    const rad = 3.55 + rng() * 2.4;
    const dx = pondCenter.x + Math.cos(angle) * rad;
    const dz = pondCenter.z + Math.sin(angle) * (rad * 0.92);

    const g = new THREE.Group();
    g.position.set(dx, POND_WATER_Y + 0.025, dz);

    const bowl = new THREE.Mesh(bowlGeo, bowlMat);
    g.add(bowl);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.y = 0.075;
    g.add(flame);

    const halo = new THREE.Sprite(haloMatBase.clone());
    halo.position.y = 0.09;
    halo.scale.set(0.68, 0.68, 1);
    g.add(halo);

    root.add(g);
    diyas.push({
      group: g,
      flame,
      halo,
      baseY: POND_WATER_Y + 0.025,
      phase: rng() * Math.PI * 2,
      baseX: dx,
      baseZ: dz,
    });
  }

  // -------------------------------------------------------------------------
  // 2. Warm Brass Royal Bollard Lanterns flanking the Gate & Pond Promenade
  // -------------------------------------------------------------------------
  const bollardPositions: ReadonlyArray<readonly [number, number]> = [
    // Gate forecourt entry welcoming arc
    [-46.2, 3.0],
    [-43.2, 11.4],
    [-38.2, 15.8],
    [-31.6, 20.4],
    [-21.2, 17.6],
    [-10.2, 15.6],
    [2.8, 12.2],
    // Pond promenade accents
    [4.4, 3.6],
    [8.2, 4.4],
    [17.0, 4.2],
    [26.4, 4.2],
    [29.8, -3.2],
    [29.8, -11.6],
  ];

  const postMat = new THREE.MeshStandardMaterial({
    color: 0x3b3126,
    roughness: 0.42,
    metalness: 0.72,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9a857,
    roughness: 0.28,
    metalness: 0.86,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c8,
    emissive: 0xffb858,
    emissiveIntensity: 0.92,
    roughness: 0.18,
    metalness: 0.05,
  });

  const baseGeo = new THREE.CylinderGeometry(0.14, 0.19, 0.14, 8);
  const stemGeo = new THREE.CylinderGeometry(0.06, 0.085, 0.78, 8);
  const collarGeo = new THREE.CylinderGeometry(0.125, 0.105, 0.06, 8);
  const lampGlassGeo = new THREE.CylinderGeometry(0.092, 0.086, 0.22, 10);
  const capGeo = new THREE.ConeGeometry(0.155, 0.13, 8);
  const bollardHaloMat = new THREE.SpriteMaterial({
    map: flameGlowTex,
    color: 0xffd188,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const bollardsGroup = new THREE.Group();
  bollardsGroup.name = 'paradise-brass-bollards';
  for (const [bx, bz] of bollardPositions) {
    const b = new THREE.Group();
    b.position.set(bx, 0, bz);

    const base = new THREE.Mesh(baseGeo, postMat);
    base.position.y = 0.07;
    base.castShadow = true;
    b.add(base);

    const stem = new THREE.Mesh(stemGeo, postMat);
    stem.position.y = 0.50;
    stem.castShadow = true;
    b.add(stem);

    const collar = new THREE.Mesh(collarGeo, brassMat);
    collar.position.y = 0.90;
    b.add(collar);

    const glass = new THREE.Mesh(lampGlassGeo, glassMat);
    glass.position.y = 1.03;
    b.add(glass);

    const cap = new THREE.Mesh(capGeo, brassMat);
    cap.position.y = 1.19;
    b.add(cap);

    const halo = new THREE.Sprite(bollardHaloMat);
    halo.position.y = 1.04;
    halo.scale.set(0.95, 0.95, 1);
    b.add(halo);

    bollardsGroup.add(b);
  }
  root.add(bollardsGroup);

  // -------------------------------------------------------------------------
  // 3. Graceful Soaring White Doves circling the Campus Pond & Courtyard
  // -------------------------------------------------------------------------
  const doves: DoveActor[] = [];
  const doveMat = new THREE.MeshStandardMaterial({
    color: 0xfffaf2,
    emissive: 0xffe4c4,
    emissiveIntensity: 0.14,
    roughness: 0.62,
    side: THREE.DoubleSide,
  });
  const bodyGeo = new THREE.ConeGeometry(0.11, 0.44, 7);
  bodyGeo.rotateX(Math.PI * 0.5);
  const wingGeo = new THREE.PlaneGeometry(0.56, 0.22);
  wingGeo.translate(0.28, 0, 0);

  const doveSpecs = [
    { cx: 17, cz: -9, rx: 14, rz: 12, h: 16.5, speed: 0.34, phase: 0.0 },
    { cx: 17, cz: -9, rx: 11, rz: 15, h: 18.2, speed: 0.29, phase: 2.1 },
    { cx: -20, cz: 4, rx: 18, rz: 14, h: 20.5, speed: 0.24, phase: 1.0 },
    { cx: -20, cz: 4, rx: 16, rz: 12, h: 22.0, speed: 0.26, phase: 4.1 },
    { cx: 0, cz: 14, rx: 22, rz: 16, h: 24.0, speed: 0.21, phase: 3.3 },
    { cx: 34, cz: -10, rx: 13, rz: 11, h: 17.8, speed: 0.31, phase: 5.2 },
    { cx: -8, cz: -14, rx: 17, rz: 13, h: 19.4, speed: 0.27, phase: 0.7 },
  ];

  for (let i = 0; i < doveSpecs.length; i++) {
    const spec = doveSpecs[i]!;
    const dove = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, doveMat);
    dove.add(body);

    const leftWing = new THREE.Mesh(wingGeo, doveMat);
    leftWing.position.set(0.03, 0.02, 0);
    dove.add(leftWing);

    const rightWing = new THREE.Mesh(wingGeo, doveMat);
    rightWing.scale.x = -1;
    rightWing.position.set(-0.03, 0.02, 0);
    dove.add(rightWing);

    const s = 0.85 + rng() * 0.28;
    dove.scale.setScalar(s);
    root.add(dove);

    doves.push({
      root: dove,
      leftWing,
      rightWing,
      centerX: spec.cx,
      centerZ: spec.cz,
      radiusX: spec.rx,
      radiusZ: spec.rz,
      height: spec.h,
      speed: spec.speed,
      phase: spec.phase,
      flapSpeed: 5.6 + rng() * 1.4,
    });
  }

  // -------------------------------------------------------------------------
  // 4. Golden Sun-Motes & Luminous Pollen Sparkles drifting across the Campus
  // -------------------------------------------------------------------------
  const moteCount = 260;
  const motePositions = new Float32Array(moteCount * 3);
  const moteSeeds = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    const x = -58 + rng() * 116;
    const z = -42 + rng() * 88;
    const y = 0.8 + rng() * 14.5;
    motePositions[i * 3] = x;
    motePositions[i * 3 + 1] = y;
    motePositions[i * 3 + 2] = z;
    moteSeeds[i * 3] = rng() * Math.PI * 2;
    moteSeeds[i * 3 + 1] = 0.16 + rng() * 0.24;
    moteSeeds[i * 3 + 2] = 0.25 + rng() * 0.45;
  }
  const moteBaseY = new Float32Array(moteCount);
  const moteBaseX = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    moteBaseX[i] = motePositions[i * 3]!;
    moteBaseY[i] = motePositions[i * 3 + 1]!;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    map: glowTex,
    color: 0xffe9b8,
    size: 0.72,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.56,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.name = 'paradise-golden-motes';
  root.add(motes);

  // -------------------------------------------------------------------------
  // 5. Drifting Pink Bougainvillea & Blossom Petals near Gate, Pond & Girls Arch
  // -------------------------------------------------------------------------
  const petalCount = 120;
  const petalPositions = new Float32Array(petalCount * 3);
  const petalOrigins = new Float32Array(petalCount * 3);
  const petalPhases = new Float32Array(petalCount);
  const petalAnchors: ReadonlyArray<readonly [number, number, number]> = [
    [17, -9, 13],      // Pond sanctuary
    [-49, 7, 11],      // Main gate forecourt
    [38, -10, 9],      // Girls hostel royal arch
    [-6, 12, 14],      // Central avenue
  ];
  for (let i = 0; i < petalCount; i++) {
    const [ax, az, spread] = petalAnchors[i % petalAnchors.length]!;
    const px = ax + (rng() - 0.5) * spread * 2;
    const pz = az + (rng() - 0.5) * spread * 2;
    const py = 0.6 + rng() * 9.5;
    petalPositions[i * 3] = px;
    petalPositions[i * 3 + 1] = py;
    petalPositions[i * 3 + 2] = pz;
    petalOrigins[i * 3] = px;
    petalOrigins[i * 3 + 1] = py;
    petalOrigins[i * 3 + 2] = pz;
    petalPhases[i] = rng() * Math.PI * 2;
  }
  const petalGeoPts = new THREE.BufferGeometry();
  petalGeoPts.setAttribute('position', new THREE.BufferAttribute(petalPositions, 3));
  const petalMatPts = new THREE.PointsMaterial({
    map: petalTex,
    color: 0xffd2de,
    size: 0.42,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
  });
  const petals = new THREE.Points(petalGeoPts, petalMatPts);
  petals.name = 'paradise-blossom-petals';
  root.add(petals);

  // -------------------------------------------------------------------------
  // 6. Subtle Volumetric Sunbeam Shafts aligned to the exact Golden Key Light
  // -------------------------------------------------------------------------
  const beamMat = new THREE.MeshBasicMaterial({
    map: beamTex,
    color: 0xffe4b2,
    transparent: true,
    opacity: 0.11,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const beamQuat = new THREE.Quaternion().setFromUnitVectors(
    UP_Y,
    SUN_DIR,
  );
  const beamTargets: ReadonlyArray<readonly [number, number, number, number]> = [
    [17, -9, 10.5, 28],     // Soft sun shaft blessing the Pond Buddha shrine
    [-49, 7, 9.5, 26],      // Welcome ray across Main Gate forecourt
    [-26, 2, 11.5, 27],     // Admin facade wash
  ];
  const beamsGroup = new THREE.Group();
  beamsGroup.name = 'paradise-sunbeams';
  for (const [tx, tz, width, len] of beamTargets) {
    const planeGeo = new THREE.PlaneGeometry(width, len);
    const beam = new THREE.Mesh(planeGeo, beamMat);
    const center = new THREE.Vector3(tx, 0, tz).addScaledVector(SUN_DIR, len * 0.46);
    beam.position.copy(center);
    beam.quaternion.copy(beamQuat);
    beam.rotateY(0.35);
    beamsGroup.add(beam);
  }
  root.add(beamsGroup);

  // -------------------------------------------------------------------------
  // 7. Floating Pastel Sky Lanterns (Kandils) rising over the Pond & Horizon
  // -------------------------------------------------------------------------
  interface SkyLantern {
    group: THREE.Group;
    halo: THREE.Sprite;
    baseX: number;
    baseY: number;
    baseZ: number;
    speed: number;
    phase: number;
  }
  const lanterns: SkyLantern[] = [];
  const lanternBodyGeo = new THREE.CylinderGeometry(0.34, 0.24, 0.62, 10, 1, true);
  const lanternRimGeo = new THREE.TorusGeometry(0.24, 0.02, 6, 12);
  lanternRimGeo.rotateX(Math.PI * 0.5);
  const lanternColors = [0xffcf87, 0xffb8a0, 0xffe4b5, 0xffc8dc];
  const lanternHaloMat = new THREE.SpriteMaterial({
    map: flameGlowTex,
    color: 0xffc97a,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const lanternCount = 14;
  for (let i = 0; i < lanternCount; i++) {
    const angle = (i / lanternCount) * Math.PI * 2 + rng() * 0.4;
    const rad = 12 + rng() * 34;
    const lx = 12 + Math.cos(angle) * rad;
    const lz = -8 + Math.sin(angle) * rad * 0.85;
    const ly = 11 + rng() * 22;

    const g = new THREE.Group();
    const bodyMat = new THREE.MeshBasicMaterial({
      color: lanternColors[i % lanternColors.length]!,
      transparent: true,
      opacity: 0.84,
      side: THREE.DoubleSide,
    });
    const body = new THREE.Mesh(lanternBodyGeo, bodyMat);
    g.add(body);

    const rim = new THREE.Mesh(lanternRimGeo, brassMat);
    rim.position.y = -0.31;
    g.add(rim);

    const core = new THREE.Mesh(flameGeo, flameMat);
    core.scale.setScalar(1.3);
    core.position.y = -0.18;
    g.add(core);

    const halo = new THREE.Sprite(lanternHaloMat);
    halo.scale.set(2.1, 2.1, 1);
    halo.position.y = -0.05;
    g.add(halo);

    g.position.set(lx, ly, lz);
    root.add(g);
    lanterns.push({
      group: g,
      halo,
      baseX: lx,
      baseY: ly,
      baseZ: lz,
      speed: 0.28 + rng() * 0.22,
      phase: rng() * Math.PI * 2,
    });
  }

  // -------------------------------------------------------------------------
  // 8. Enchanted Golden Koi Fish gliding gracefully beneath the Pond surface
  // -------------------------------------------------------------------------
  interface KoiActor {
    root: THREE.Group;
    tail: THREE.Mesh;
    radius: number;
    angleSpeed: number;
    phase: number;
    depthY: number;
    wobbleAmp: number;
  }
  const kois: KoiActor[] = [];
  const koiBodyGeo = new THREE.SphereGeometry(0.11, 8, 6);
  koiBodyGeo.scale(0.65, 0.42, 2.2);
  const koiTailGeo = new THREE.ConeGeometry(0.085, 0.22, 4);
  koiTailGeo.rotateX(-Math.PI * 0.5);
  koiTailGeo.scale(0.28, 1.0, 1.0);
  const koiColors = [0xff7b3a, 0xffd066, 0xfff4eb, 0xf25c42, 0xffa64d];

  for (let i = 0; i < 9; i++) {
    const kGroup = new THREE.Group();
    const kMat = new THREE.MeshStandardMaterial({
      color: koiColors[i % koiColors.length]!,
      emissive: koiColors[i % koiColors.length]!,
      emissiveIntensity: 0.16,
      roughness: 0.25,
      metalness: 0.08,
    });
    const body = new THREE.Mesh(koiBodyGeo, kMat);
    kGroup.add(body);

    const tail = new THREE.Mesh(koiTailGeo, kMat);
    tail.position.z = -0.26;
    kGroup.add(tail);

    const s = 0.85 + rng() * 0.45;
    kGroup.scale.setScalar(s);
    root.add(kGroup);

    kois.push({
      root: kGroup,
      tail,
      radius: 3.6 + rng() * 2.9,
      angleSpeed: (0.22 + rng() * 0.16) * (i % 2 === 0 ? 1 : -1),
      phase: (i / 9) * Math.PI * 2,
      depthY: POND_WATER_Y - 0.045 - rng() * 0.035,
      wobbleAmp: 0.28 + rng() * 0.22,
    });
  }

  // -------------------------------------------------------------------------
  // 9. Iridescent Golden & Sky-Blue Butterflies over Lotuses & Forecourt
  // -------------------------------------------------------------------------
  interface ButterflyActor {
    root: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    cx: number;
    cz: number;
    baseY: number;
    radius: number;
    speed: number;
    phase: number;
  }
  const butterflies: ButterflyActor[] = [];
  const bfWingGeo = new THREE.CircleGeometry(0.11, 7);
  bfWingGeo.translate(0.08, 0, 0);
  const bfColors = [0xffcf5c, 0x8ad8ff, 0xffb3d1, 0xffe89e];
  const bfAnchors: ReadonlyArray<readonly [number, number, number]> = [
    [17, -9, 1.35],
    [12, -5, 1.15],
    [22, -13, 1.25],
    [-46, 8, 1.4],
    [-38, 15, 1.2],
    [38, -10, 1.3],
  ];

  for (let i = 0; i < 14; i++) {
    const [cx, cz, by] = bfAnchors[i % bfAnchors.length]!;
    const bfMat = new THREE.MeshBasicMaterial({
      color: bfColors[i % bfColors.length]!,
      side: THREE.DoubleSide,
    });
    const bf = new THREE.Group();
    const lw = new THREE.Mesh(bfWingGeo, bfMat);
    lw.rotation.x = -Math.PI * 0.5;
    bf.add(lw);
    const rw = new THREE.Mesh(bfWingGeo, bfMat);
    rw.rotation.x = -Math.PI * 0.5;
    rw.scale.x = -1;
    bf.add(rw);
    root.add(bf);

    butterflies.push({
      root: bf,
      leftWing: lw,
      rightWing: rw,
      cx: cx + (rng() - 0.5) * 4.5,
      cz: cz + (rng() - 0.5) * 4.5,
      baseY: by + rng() * 0.9,
      radius: 1.4 + rng() * 2.1,
      speed: 0.72 + rng() * 0.45,
      phase: rng() * Math.PI * 2,
    });
  }

  // -------------------------------------------------------------------------
  // 10. Royal Marigold & Jasmine Toran Festoons along the Pond Promenade
  // -------------------------------------------------------------------------
  const toranPairs: ReadonlyArray<readonly [readonly [number, number], readonly [number, number]]> = [
    [[4.4, 3.6], [8.2, 4.4]],
    [[8.2, 4.4], [17.0, 4.2]],
    [[17.0, 4.2], [26.4, 4.2]],
    [[26.4, 4.2], [29.8, -3.2]],
    [[29.8, -3.2], [29.8, -11.6]],
  ];
  const marigoldGeo = new THREE.SphereGeometry(0.085, 6, 5);
  const marigoldMatA = new THREE.MeshStandardMaterial({
    color: 0xffa424,
    emissive: 0x5c2c00,
    emissiveIntensity: 0.25,
    roughness: 0.55,
  });
  const marigoldMatB = new THREE.MeshStandardMaterial({
    color: 0xffd25a,
    emissive: 0x543800,
    emissiveIntensity: 0.22,
    roughness: 0.5,
  });
  const jasmineMat = new THREE.MeshStandardMaterial({
    color: 0xfff8ee,
    emissive: 0x504432,
    emissiveIntensity: 0.2,
    roughness: 0.45,
  });

  const toranGroup = new THREE.Group();
  toranGroup.name = 'paradise-marigold-torans';
  for (const [pA, pB] of toranPairs) {
    const dist = Math.hypot(pB[0] - pA[0], pB[1] - pA[1]);
    const beads = Math.max(8, Math.floor(dist * 2.2));
    for (let b = 0; b <= beads; b++) {
      const t = b / beads;
      const x = pA[0] + (pB[0] - pA[0]) * t;
      const z = pA[1] + (pB[1] - pA[1]) * t;
      const sag = Math.sin(t * Math.PI) * 0.34;
      const y = 0.92 - sag;
      const mat = b % 5 === 0 ? jasmineMat : b % 2 === 0 ? marigoldMatA : marigoldMatB;
      const bead = new THREE.Mesh(marigoldGeo, mat);
      bead.position.set(x, y, z);
      toranGroup.add(bead);
    }
  }
  root.add(toranGroup);

  // -------------------------------------------------------------------------
  // 11. Sun-Kissed Royal Flowerbed Clusters beside Gate, Pond & Girls Arch
  // -------------------------------------------------------------------------
  const bedCenters: ReadonlyArray<readonly [number, number, number]> = [
    [-46.8, 1.8, 1.4],
    [-43.8, 12.6, 1.5],
    [5.8, 3.0, 1.2],
    [25.0, 2.8, 1.2],
    [35.2, -7.2, 1.3],
    [35.2, -12.8, 1.3],
  ];
  const bushGeo = new THREE.DodecahedronGeometry(0.46, 0);
  bushGeo.scale(1.25, 0.55, 1.2);
  const bushMat = new THREE.MeshStandardMaterial({ color: 0x3b6e3c, roughness: 0.78 });
  const bloomGeo = new THREE.SphereGeometry(0.11, 6, 5);
  const bloomMats = [
    new THREE.MeshStandardMaterial({ color: 0xff8fa8, emissive: 0x4c1828, emissiveIntensity: 0.16, roughness: 0.5 }),
    new THREE.MeshStandardMaterial({ color: 0xffb336, emissive: 0x522a00, emissiveIntensity: 0.18, roughness: 0.5 }),
    new THREE.MeshStandardMaterial({ color: 0xfff4e8, emissive: 0x40362a, emissiveIntensity: 0.14, roughness: 0.45 }),
    new THREE.MeshStandardMaterial({ color: 0xc9a0ff, emissive: 0x2e1c4a, emissiveIntensity: 0.16, roughness: 0.5 }),
  ];

  const bedsGroup = new THREE.Group();
  bedsGroup.name = 'paradise-flowerbeds';
  for (let i = 0; i < bedCenters.length; i++) {
    const [bx, bz, spread] = bedCenters[i]!;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + rng() * 0.4;
      const r = rng() * spread * 0.72;
      const fx = bx + Math.cos(a) * r;
      const fz = bz + Math.sin(a) * r;
      const bush = new THREE.Mesh(bushGeo, bushMat);
      bush.position.set(fx, 0.18, fz);
      bush.rotation.y = rng() * Math.PI * 2;
      bush.scale.setScalar(0.75 + rng() * 0.45);
      bush.castShadow = true;
      bush.receiveShadow = true;
      bedsGroup.add(bush);

      const bm = bloomMats[(i + k) % bloomMats.length]!;
      for (let f = 0; f < 4; f++) {
        const bloom = new THREE.Mesh(bloomGeo, bm);
        bloom.position.set(
          fx + (rng() - 0.5) * 0.55,
          0.36 + rng() * 0.12,
          fz + (rng() - 0.5) * 0.55,
        );
        bedsGroup.add(bloom);
      }
    }
  }
  root.add(bedsGroup);

  // -------------------------------------------------------------------------
  // 12. Twinkling Golden Water Shimmer Stars across the Pond surface
  // -------------------------------------------------------------------------
  const glintCount = 64;
  const glintPositions = new Float32Array(glintCount * 3);
  const glintPhases = new Float32Array(glintCount);
  const glintBaseScale = new Float32Array(glintCount);
  const glints: THREE.Sprite[] = [];
  for (let i = 0; i < glintCount; i++) {
    const a = (i / glintCount) * Math.PI * 2 + rng() * 0.5;
    const r = 1.6 + rng() * 5.8;
    const gx = pondCenter.x + Math.cos(a) * r;
    const gz = pondCenter.z + Math.sin(a) * (r * 0.92);
    glintPositions[i * 3] = gx;
    glintPositions[i * 3 + 1] = POND_WATER_Y + 0.03;
    glintPositions[i * 3 + 2] = gz;
    glintPhases[i] = rng() * Math.PI * 2;
    glintBaseScale[i] = 0.26 + rng() * 0.34;

    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: i % 3 === 0 ? 0xffffff : 0xffe6a8,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    sp.position.set(gx, POND_WATER_Y + 0.03, gz);
    sp.scale.setScalar(glintBaseScale[i]!);
    root.add(sp);
    glints.push(sp);
  }

  // -------------------------------------------------------------------------
  // 13. Delicate Wrought-Iron & Bougainvillea Rose Arches framing Pond Walks
  // -------------------------------------------------------------------------
  const archSpecs: ReadonlyArray<readonly [number, number, number]> = [
    [4.1, 3.4, 0.28],
    [29.8, -9.8, Math.PI * 0.5],
  ];
  const archTubeGeo = new THREE.TorusGeometry(1.55, 0.055, 8, 22, Math.PI);
  const archPostGeo = new THREE.CylinderGeometry(0.055, 0.075, 2.25, 8);
  const archBlossomGeo = new THREE.DodecahedronGeometry(0.24, 0);
  const archLeafMat = new THREE.MeshStandardMaterial({ color: 0x356436, roughness: 0.78 });
  const archRoseMat = new THREE.MeshStandardMaterial({
    color: 0xff8bb4,
    emissive: 0x4d182d,
    emissiveIntensity: 0.22,
    roughness: 0.48,
  });
  const archBlushMat = new THREE.MeshStandardMaterial({
    color: 0xffd1e0,
    emissive: 0x4a2432,
    emissiveIntensity: 0.18,
    roughness: 0.45,
  });
  const fairyGeo = new THREE.SphereGeometry(0.048, 6, 5);
  const fairyMat = new THREE.MeshBasicMaterial({ color: 0xffe9a8 });

  const archesGroup = new THREE.Group();
  archesGroup.name = 'paradise-floral-arches';
  for (const [ax, az, yaw] of archSpecs) {
    const arch = new THREE.Group();
    arch.position.set(ax, 0, az);
    arch.rotation.y = yaw;

    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(archPostGeo, postMat);
      post.position.set(s * 1.55, 1.125, 0);
      post.castShadow = true;
      arch.add(post);

      const collar = new THREE.Mesh(collarGeo, brassMat);
      collar.position.set(s * 1.55, 0.08, 0);
      arch.add(collar);
    }

    const bow = new THREE.Mesh(archTubeGeo, postMat);
    bow.position.set(0, 2.22, 0);
    bow.castShadow = true;
    arch.add(bow);

    // Climbing bougainvillea clusters & warm fairy lights along the arch curve
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      const ang = t * Math.PI;
      const cx = Math.cos(ang) * 1.56;
      const cy = 2.22 + Math.sin(ang) * 1.56;
      const cz = (rng() - 0.5) * 0.28;

      const foliage = new THREE.Mesh(archBlossomGeo, k % 3 === 0 ? archLeafMat : k % 2 === 0 ? archRoseMat : archBlushMat);
      foliage.position.set(cx, cy, cz);
      foliage.scale.setScalar(0.75 + rng() * 0.5);
      arch.add(foliage);

      if (k % 2 === 1) {
        const bulb = new THREE.Mesh(fairyGeo, fairyMat);
        bulb.position.set(cx * 0.96, cy - 0.06, cz + 0.14);
        arch.add(bulb);
      }
    }

    archesGroup.add(arch);
  }
  root.add(archesGroup);

  // -------------------------------------------------------------------------
  // 14. Enchanted Low Bankside Fireflies hovering above the Lotus Sanctuary
  // -------------------------------------------------------------------------
  const fireflyCount = 44;
  const fireflyPositions = new Float32Array(fireflyCount * 3);
  const fireflyBase = new Float32Array(fireflyCount * 3);
  const fireflyPhase = new Float32Array(fireflyCount);
  for (let i = 0; i < fireflyCount; i++) {
    const a = (i / fireflyCount) * Math.PI * 2 + rng() * 0.35;
    const r = 4.2 + rng() * 4.1;
    const fx = pondCenter.x + Math.cos(a) * r;
    const fz = pondCenter.z + Math.sin(a) * (r * 0.92);
    const fy = POND_WATER_Y + 0.42 + rng() * 1.45;
    fireflyPositions[i * 3] = fx;
    fireflyPositions[i * 3 + 1] = fy;
    fireflyPositions[i * 3 + 2] = fz;
    fireflyBase[i * 3] = fx;
    fireflyBase[i * 3 + 1] = fy;
    fireflyBase[i * 3 + 2] = fz;
    fireflyPhase[i] = rng() * Math.PI * 2;
  }
  const fireflyGeo = new THREE.BufferGeometry();
  fireflyGeo.setAttribute('position', new THREE.BufferAttribute(fireflyPositions, 3));
  const fireflyMat = new THREE.PointsMaterial({
    map: flameGlowTex,
    color: 0xffd97a,
    size: 0.46,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const fireflies = new THREE.Points(fireflyGeo, fireflyMat);
  fireflies.name = 'paradise-pond-fireflies';
  root.add(fireflies);

  const motePosAttr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
  const petalPosAttr = petalGeoPts.getAttribute('position') as THREE.BufferAttribute;
  const fireflyPosAttr = fireflyGeo.getAttribute('position') as THREE.BufferAttribute;

  // Smooth per-frame animation updater
  return (timeSeconds: number): void => {
    // 1. Gently bobbing lotus pads & glowing floating diyas
    for (let i = 0; i < lotuses.length; i++) {
      const l = lotuses[i]!;
      const bob = Math.sin(timeSeconds * 1.15 + l.phase) * 0.012;
      l.group.position.set(
        l.baseX + Math.sin(timeSeconds * 0.35 + l.phase) * l.driftAmp,
        l.baseY + bob,
        l.baseZ + Math.cos(timeSeconds * 0.28 + l.phase * 1.3) * l.driftAmp,
      );
      l.group.rotation.y = Math.sin(timeSeconds * 0.18 + l.phase) * 0.08;
    }

    for (let i = 0; i < diyas.length; i++) {
      const d = diyas[i]!;
      const bob = Math.sin(timeSeconds * 1.45 + d.phase) * 0.014;
      const flicker = 0.88 + Math.sin(timeSeconds * 7.2 + d.phase * 3.1) * 0.12 + Math.cos(timeSeconds * 11.3 + d.phase) * 0.06;
      d.group.position.set(
        d.baseX + Math.sin(timeSeconds * 0.26 + d.phase) * 0.08,
        d.baseY + bob,
        d.baseZ + Math.cos(timeSeconds * 0.22 + d.phase * 1.4) * 0.08,
      );
      d.flame.scale.set(0.92 + flicker * 0.12, flicker, 0.92 + flicker * 0.12);
      const s = 0.56 + flicker * 0.22;
      d.halo.scale.set(s, s, 1);
    }

    // 2. Graceful soaring doves with smooth flapping arcs
    for (let i = 0; i < doves.length; i++) {
      const dove = doves[i]!;
      const t = timeSeconds * dove.speed + dove.phase;
      const x = dove.centerX + Math.cos(t) * dove.radiusX;
      const z = dove.centerZ + Math.sin(t) * dove.radiusZ;
      const y = dove.height + Math.sin(t * 2.0 + dove.phase) * 0.85;
      const dx = -Math.sin(t) * dove.radiusX;
      const dz = Math.cos(t) * dove.radiusZ;
      dove.root.position.set(x, y, z);
      dove.root.rotation.y = Math.atan2(dx, dz);
      dove.root.rotation.z = -0.14;
      const flap = Math.sin(timeSeconds * dove.flapSpeed + dove.phase * 2.0) * 0.58;
      dove.leftWing.rotation.z = flap;
      dove.rightWing.rotation.z = -flap;
    }

    // 3. Drifting golden sun-motes
    const mArr = motePosAttr.array as Float32Array;
    for (let i = 0; i < moteCount; i++) {
      const ph = moteSeeds[i * 3]!;
      const spd = moteSeeds[i * 3 + 1]!;
      const amp = moteSeeds[i * 3 + 2]!;
      mArr[i * 3] = moteBaseX[i]! + Math.sin(timeSeconds * spd + ph) * (amp * 2.2);
      mArr[i * 3 + 1] = 0.8 + ((moteBaseY[i]! + timeSeconds * (0.18 + spd * 0.25)) % 14.5);
    }
    motePosAttr.needsUpdate = true;

    // 4. Gently falling pink bougainvillea petals
    const pArr = petalPosAttr.array as Float32Array;
    for (let i = 0; i < petalCount; i++) {
      const ph = petalPhases[i]!;
      const ox = petalOrigins[i * 3]!;
      const oy = petalOrigins[i * 3 + 1]!;
      const oz = petalOrigins[i * 3 + 2]!;
      const fall = (oy - timeSeconds * 0.42 + 96) % 9.5;
      pArr[i * 3] = ox + Math.sin(timeSeconds * 0.85 + ph) * 1.15;
      pArr[i * 3 + 1] = 0.45 + fall;
      pArr[i * 3 + 2] = oz + Math.cos(timeSeconds * 0.68 + ph * 1.3) * 0.95;
    }
    petalPosAttr.needsUpdate = true;

    // 5. Floating pastel sky lanterns hovering gracefully with warm candle flicker
    for (let i = 0; i < lanterns.length; i++) {
      const l = lanterns[i]!;
      const bobY = Math.sin(timeSeconds * l.speed * 1.6 + l.phase) * 0.72;
      l.group.position.set(
        l.baseX + Math.sin(timeSeconds * 0.24 + l.phase) * 1.6,
        l.baseY + bobY,
        l.baseZ + Math.cos(timeSeconds * 0.2 + l.phase * 1.3) * 1.4,
      );
      const pulse = 1.85 + Math.sin(timeSeconds * 3.8 + l.phase) * 0.24;
      l.halo.scale.set(pulse, pulse, 1);
    }

    // 6. Enchanted golden koi fish swimming beneath the pond water
    for (let i = 0; i < kois.length; i++) {
      const k = kois[i]!;
      const t = timeSeconds * k.angleSpeed + k.phase;
      const r = k.radius + Math.sin(t * 2.4 + k.phase) * k.wobbleAmp;
      const x = pondCenter.x + Math.cos(t) * r;
      const z = pondCenter.z + Math.sin(t) * r * 0.92;
      const dt = 0.05 * Math.sign(k.angleSpeed);
      const rn = k.radius + Math.sin((t + dt) * 2.4 + k.phase) * k.wobbleAmp;
      const nx = pondCenter.x + Math.cos(t + dt) * rn;
      const nz = pondCenter.z + Math.sin(t + dt) * rn * 0.92;
      k.root.position.set(x, k.depthY, z);
      k.root.rotation.y = Math.atan2(nx - x, nz - z);
      k.tail.rotation.y = Math.sin(timeSeconds * 6.5 + k.phase * 2.0) * 0.36;
    }

    // 7. Iridescent butterflies fluttering in figure-eight loops
    for (let i = 0; i < butterflies.length; i++) {
      const bf = butterflies[i]!;
      const t = timeSeconds * bf.speed + bf.phase;
      const x = bf.cx + Math.sin(t) * bf.radius;
      const z = bf.cz + Math.sin(t * 2.0) * (bf.radius * 0.55);
      const y = bf.baseY + Math.sin(t * 3.2 + bf.phase) * 0.28;
      bf.root.position.set(x, y, z);
      bf.root.rotation.y = Math.cos(t) >= 0 ? 0.5 : -2.2;
      const flap = Math.sin(timeSeconds * 14.0 + bf.phase * 3.0) * 0.85;
      bf.leftWing.rotation.z = flap;
      bf.rightWing.rotation.z = -flap;
    }

    // 8. Twinkling golden water shimmer stars on the pond
    for (let i = 0; i < glints.length; i++) {
      const sp = glints[i]!;
      const tw = 0.5 + 0.5 * Math.sin(timeSeconds * 2.8 + glintPhases[i]! * 3.0);
      const s = glintBaseScale[i]! * (0.45 + tw * 1.15);
      sp.scale.setScalar(s);
      (sp.material as THREE.SpriteMaterial).opacity = 0.14 + tw * 0.58;
    }

    // 9. Low bankside fireflies dancing softly over the lotus pads
    const fArr = fireflyPosAttr.array as Float32Array;
    for (let i = 0; i < fireflyCount; i++) {
      const ph = fireflyPhase[i]!;
      fArr[i * 3] = fireflyBase[i * 3]! + Math.sin(timeSeconds * 0.9 + ph) * 0.42;
      fArr[i * 3 + 1] = fireflyBase[i * 3 + 1]! + Math.sin(timeSeconds * 1.35 + ph * 1.7) * 0.28;
      fArr[i * 3 + 2] = fireflyBase[i * 3 + 2]! + Math.cos(timeSeconds * 0.82 + ph * 1.2) * 0.42;
    }
    fireflyPosAttr.needsUpdate = true;
  };
}
