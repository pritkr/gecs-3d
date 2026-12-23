import * as THREE from 'three';
import {
  CHOWK_SHRINE,
  NORTH_POND,
  clamp,
  createRng,
  islandSignedDistance,
  isClearForProp,
  isGoodTallTreeSpot,
  lerp,
  pondSignedDist,
  terrainHeight,
} from './terrainMath.ts';
import { mergeColoredGeometries, tintGeometry } from './terrainFeatures.ts';

// Handcrafted sculpted miniature foliage & river boulders for the Bihar diorama.
// Uses InstancedMesh so hundreds of rich multi-part trees, palms, shrubs, grasses,
// reeds, and shoreline rocks render in ~10 draw calls total!

export interface FoliageHandle {
  group: THREE.Group;
  update: (timeSeconds: number) => void;
}

// Organic puffy canopy lobe helper with soft gentle ridges (clay-miniature look).
function makePuffLobe(
  radius: number,
  sx: number,
  sy: number,
  sz: number,
  seed: number,
  hexTop: string,
  hexBot: string,
  ox = 0,
  oy = 0,
  oz = 0,
): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, 2);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const bump =
      1.0 +
      0.1 * Math.sin(x * 3.1 + seed) * Math.cos(z * 2.8 - seed * 0.7) +
      0.06 * Math.cos(y * 3.8 + x * 2.2 + seed * 1.3) +
      0.03 * Math.sin(z * 5.2 - y * 2.4 + seed * 2.1);
    // Gently flatten underside like real sculpted mango foliage
    const flatY = y < 0 ? y * 0.58 : y;
    pos.setXYZ(i, x * sx * bump + ox, flatY * sy * bump + oy, z * sz * bump + oz);
  }
  geo.computeVertexNormals();
  tintGeometry(geo, hexTop, hexBot, oy - radius * sy * 0.62, oy + radius * sy * 0.92);
  return geo;
}

// Helper to orient a cylinder cleanly between two 3D points so branches & roots never float.
function makeSegmentGeo(
  from: THREE.Vector3,
  to: THREE.Vector3,
  rBottom: number,
  rTop: number,
  radialSegs: number,
  hexTop: string,
  hexBot: string,
): THREE.BufferGeometry {
  const dir = new THREE.Vector3().subVectors(to, from);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(rTop, rBottom, len, radialSegs);
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize(),
  );
  geo.applyQuaternion(quat);
  const mid = new THREE.Vector3().addVectors(from, to).multiplyScalar(0.5);
  geo.translate(mid.x, mid.y, mid.z);
  const minY = Math.min(from.y, to.y);
  const maxY = Math.max(from.y, to.y);
  tintGeometry(geo, hexTop, hexBot, minY, Math.max(maxY, minY + 0.05));
  return geo;
}

// Sculpted mango tree trunk (slightly curved, deep flared root base with buttresses)
function buildMangoTrunkGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Deeply seated lower trunk extending below y=0 so slopes never expose a gap
  const base = makeSegmentGeo(
    new THREE.Vector3(0, -0.24, 0),
    new THREE.Vector3(-0.04, 1.28, 0.02),
    0.46,
    0.25,
    8,
    '#6a4a33',
    '#3f2b1e',
  );
  parts.push(base);

  // Flared root buttresses gripping firmly into the soil
  const rootAngles = [0.25, 1.75, 3.25, 4.95];
  for (let i = 0; i < rootAngles.length; i++) {
    const a = rootAngles[i]!;
    const reach = 0.56 + (i % 2) * 0.1;
    parts.push(
      makeSegmentGeo(
        new THREE.Vector3(Math.cos(a) * reach, -0.24, Math.sin(a) * reach),
        new THREE.Vector3(Math.cos(a) * 0.16, 0.52 + (i % 2) * 0.12, Math.sin(a) * 0.16),
        0.16,
        0.09,
        6,
        '#5d402b',
        '#3a261a',
      ),
    );
  }

  // Gently curving upper trunk with warm furrowed bark
  const upper = makeSegmentGeo(
    new THREE.Vector3(-0.04, 1.18, 0.02),
    new THREE.Vector3(-0.14, 2.28, 0.06),
    0.25,
    0.16,
    7,
    '#79563b',
    '#573b27',
  );
  parts.push(upper);

  // Three asymmetric stout scaffold branches cradling the canopy
  parts.push(
    makeSegmentGeo(
      new THREE.Vector3(-0.08, 1.92, 0.04),
      new THREE.Vector3(0.68, 2.58, 0.28),
      0.16,
      0.095,
      6,
      '#7d593d',
      '#583c28',
    ),
  );
  parts.push(
    makeSegmentGeo(
      new THREE.Vector3(-0.12, 1.96, 0.05),
      new THREE.Vector3(-0.74, 2.52, -0.18),
      0.15,
      0.09,
      6,
      '#765339',
      '#543925',
    ),
  );
  parts.push(
    makeSegmentGeo(
      new THREE.Vector3(-0.1, 2.04, 0.06),
      new THREE.Vector3(0.08, 2.66, -0.62),
      0.12,
      0.075,
      6,
      '#7a563c',
      '#553a26',
    ),
  );

  return mergeColoredGeometries(parts);
}

// Lush clustered mango tree canopy (8 asymmetric overlapping sculpted lobes with deep-green underside & sunlit olive crown)
function buildMangoCanopyGeo(): THREE.BufferGeometry {
  const lobes: THREE.BufferGeometry[] = [
    makePuffLobe(1.18, 1.15, 0.85, 1.08, 1.1, '#7a923e', '#2f4924', -0.06, 2.86, 0.02),
    makePuffLobe(0.88, 1.08, 0.78, 0.98, 2.3, '#8da245', '#365127', 0.84, 2.6, 0.36),
    makePuffLobe(0.82, 1.04, 0.74, 0.95, 3.7, '#6f8839', '#2b4321', -0.82, 2.64, -0.24),
    makePuffLobe(0.76, 1.05, 0.74, 0.96, 5.1, '#859b42', '#334d25', 0.16, 2.6, -0.8),
    makePuffLobe(0.72, 1.0, 0.75, 0.94, 6.4, '#7d953e', '#304823', -0.28, 2.54, 0.78),
    makePuffLobe(0.78, 1.04, 0.76, 0.98, 7.9, '#9ab04c', '#4a642e', -0.34, 3.44, -0.16),
    makePuffLobe(0.64, 0.96, 0.72, 0.92, 9.2, '#a7b752', '#526c31', 0.44, 3.36, 0.24),
    makePuffLobe(0.54, 0.92, 0.64, 0.88, 10.6, '#758d3a', '#2c4421', 0.62, 2.32, -0.44),
  ];
  return mergeColoredGeometries(lobes);
}

// Iconic Bihar curved Toddy Palm (Taad) trunk with subtle bark ring ridges & grounded root collar
function buildPalmTrunkGeo(): THREE.BufferGeometry {
  const segs = 12;
  const parts: THREE.BufferGeometry[] = [];
  const totalH = 6.2;

  // Wide fibrous root mound extending below y=0 so curved palms stay firmly grounded on banks
  const rootCollar = new THREE.CylinderGeometry(0.32, 0.48, 0.56, 8);
  rootCollar.translate(0, 0.0, 0);
  tintGeometry(rootCollar, '#5c422e', '#3c2a1e', -0.28, 0.28);
  parts.push(rootCollar);

  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const y0 = t0 * totalH;
    const y1 = t1 * totalH;
    const curve0 = Math.sin(t0 * Math.PI * 0.78) * 0.95;
    const curve1 = Math.sin(t1 * Math.PI * 0.78) * 0.95;
    const r0 = lerp(0.28, 0.125, t0) * (i === 0 ? 1.24 : 1.0);
    const r1 = lerp(0.28, 0.125, t1) * 1.07; // subtle ring flare

    const segGeo = new THREE.CylinderGeometry(r1, r0, (y1 - y0) * 1.1, 7);
    const tilt = Math.atan2(curve1 - curve0, y1 - y0);
    segGeo.rotateZ(-tilt);
    segGeo.translate((curve0 + curve1) * 0.5, (y0 + y1) * 0.5, 0);
    tintGeometry(
      segGeo,
      i % 2 === 0 ? '#7d5f44' : '#654933',
      '#473324',
      y0,
      y1,
    );
    parts.push(segGeo);
  }
  return mergeColoredGeometries(parts);
}

// Arched fan-palm crown positioned cleanly at the curved trunk tip (x≈0.60, y≈6.18)
function buildPalmCrownGeo(): THREE.BufferGeometry {
  const tipX = Math.sin(Math.PI * 0.78) * 0.95;
  const tipY = 6.18;
  const fronds: THREE.BufferGeometry[] = [];

  const rings = [
    { count: 6, pitch: 0.42, len: 1.95, width: 0.52, yOff: 0.18, hexTop: '#98aa47', hexBot: '#50672f' },
    { count: 7, pitch: 0.88, len: 2.25, width: 0.58, yOff: 0.0, hexTop: '#768d3b', hexBot: '#3c5327' },
    { count: 5, pitch: 1.24, len: 1.65, width: 0.48, yOff: -0.18, hexTop: '#5c7333', hexBot: '#2f4522' },
  ];

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r]!;
    for (let i = 0; i < ring.count; i++) {
      const yaw = (i / ring.count) * Math.PI * 2 + r * 0.52;
      // Arched diamond-like ribbed palm leaf built from a subtly curved tapered plane
      const fGeo = new THREE.BoxGeometry(ring.width, 0.055, ring.len, 2, 1, 5);
      const pos = fGeo.getAttribute('position');
      for (let v = 0; v < pos.count; v++) {
        const px = pos.getX(v);
        const py = pos.getY(v);
        const pz = pos.getZ(v); // -len/2 .. len/2
        const t = clamp((pz + ring.len * 0.5) / ring.len, 0, 1);
        const taper = Math.sin(Math.pow(t, 0.7) * Math.PI);
        const arch = Math.sin(t * Math.PI) * 0.28 - t * t * 0.62;
        const rib = Math.abs(px) * 0.14;
        pos.setXYZ(v, px * (0.28 + 0.92 * taper), py + arch + rib, pz + ring.len * 0.48);
      }
      fGeo.computeVertexNormals();
      tintGeometry(fGeo, ring.hexTop, ring.hexBot, -0.5, 0.35);
      fGeo.rotateX(ring.pitch - 0.35);
      fGeo.rotateY(yaw);
      fGeo.translate(tipX, tipY + ring.yOff, 0);
      fronds.push(fGeo);
    }
  }

  // Tiny cluster of dark palm fruits nestled beneath fronds
  const fruit = new THREE.DodecahedronGeometry(0.24, 0);
  fruit.translate(tipX, tipY - 0.22, 0);
  tintGeometry(fruit, '#5b3c25', '#3e2717');
  fronds.push(fruit);

  return mergeColoredGeometries(fronds);
}

// Sculpted river boulder with flat seated base
function buildRockGeo(seed: number): THREE.BufferGeometry {
  const geo = new THREE.DodecahedronGeometry(0.65, 1);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      0.86 +
      0.22 * Math.sin(x * 3.4 + seed) * Math.cos(z * 2.9 - seed * 0.8) +
      0.1 * Math.cos(y * 4.2 + seed * 1.4);
    const flatY = y < -0.18 ? lerp(y, -0.22, 0.72) : y * 0.68;
    pos.setXYZ(i, x * n * 1.28, flatY * n, z * n * 1.04);
  }
  geo.computeVertexNormals();
  tintGeometry(geo, '#9f9482', '#655c50', -0.28, 0.45);
  return geo;
}

// Low clustered shrub / orchard undergrowth bush
function buildShrubGeo(): THREE.BufferGeometry {
  return mergeColoredGeometries([
    makePuffLobe(0.55, 1.15, 0.78, 1.05, 1.5, '#768d3a', '#304823', 0, 0.2, 0),
    makePuffLobe(0.42, 1.05, 0.72, 0.98, 3.2, '#8b9f44', '#395228', 0.42, 0.16, 0.16),
    makePuffLobe(0.38, 1.0, 0.7, 0.95, 4.9, '#647d34', '#2a3f20', -0.36, 0.14, -0.18),
  ]);
}

// Small crossed grass/mustard flower tuft
function buildTuftGeo(): THREE.BufferGeometry {
  const blades: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const yaw = (i / 4) * Math.PI + 0.2;
    const b = new THREE.ConeGeometry(0.11, 0.48, 4);
    b.scale(1.2, 1.0, 0.28);
    b.rotateZ((i % 2 === 0 ? 1 : -1) * 0.24);
    b.rotateY(yaw);
    b.translate(Math.cos(yaw) * 0.08, 0.16, Math.sin(yaw) * 0.08);
    tintGeometry(b, '#b9b850', '#4f652e', -0.06, 0.42);
    blades.push(b);
  }
  return mergeColoredGeometries(blades);
}

// Tall slender lakeside reed clump
function buildReedGeo(): THREE.BufferGeometry {
  const stalks: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    const h = 0.78 + (i % 3) * 0.24;
    const s = new THREE.CylinderGeometry(0.022, 0.045, h, 4);
    s.rotateZ((i % 2 === 0 ? 1 : -1) * 0.14);
    s.rotateY(ang);
    s.translate(Math.cos(ang) * 0.16, h * 0.42 - 0.06, Math.sin(ang) * 0.16);
    tintGeometry(s, '#8d9b4f', '#364f2d', -0.08, h);
    stalks.push(s);
    if (i < 2) {
      const tip = new THREE.CylinderGeometry(0.042, 0.036, 0.2, 5);
      tip.translate(Math.cos(ang) * 0.2, h * 0.84, Math.sin(ang) * 0.2);
      tintGeometry(tip, '#6c4930', '#4f3320', h * 0.74, h);
      stalks.push(tip);
    }
  }
  return mergeColoredGeometries(stalks);
}

// Hero sacred Peepal/Banyan tree anchored on the central octagonal chowk shrine
function buildHeroChowkTree(): { group: THREE.Group; crown: THREE.Mesh } {
  const group = new THREE.Group();
  group.name = 'bihar-sacred-chowk-tree';
  group.position.set(CHOWK_SHRINE.cx - 0.15, 0.52, CHOWK_SHRINE.cz - 0.15);

  const trunkParts: THREE.BufferGeometry[] = [];
  // Broad deeply seated central trunk anchored into the stone chabutra
  trunkParts.push(
    makeSegmentGeo(
      new THREE.Vector3(0, -0.18, 0),
      new THREE.Vector3(-0.06, 2.38, 0.04),
      0.62,
      0.34,
      9,
      '#7b5a3f',
      '#422d1f',
    ),
  );

  // Flared root buttresses gripping squarely onto the stone platform
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.18;
    const reach = 0.78 + (i % 2) * 0.14;
    trunkParts.push(
      makeSegmentGeo(
        new THREE.Vector3(Math.cos(a) * reach, -0.18, Math.sin(a) * reach),
        new THREE.Vector3(Math.cos(a) * 0.24, 0.72 + (i % 2) * 0.16, Math.sin(a) * 0.24),
        0.2,
        0.11,
        6,
        '#694b34',
        '#3e2a1d',
      ),
    );
  }

  // Primary angled boughs supporting both the broad crown and grounded aerial prop roots
  const boughTargets = [
    new THREE.Vector3(1.12, 2.52, 0.38),
    new THREE.Vector3(-1.08, 2.58, -0.32),
    new THREE.Vector3(0.24, 2.54, -1.04),
    new THREE.Vector3(-0.22, 2.48, 0.98),
  ];
  for (let i = 0; i < boughTargets.length; i++) {
    const tip = boughTargets[i]!;
    trunkParts.push(
      makeSegmentGeo(
        new THREE.Vector3(-0.04, 1.98, 0.02),
        tip,
        0.2,
        0.11,
        6,
        '#7c5a40',
        '#553a27',
      ),
    );
    // Grounded aerial prop root dropping straight from the bough down into the chabutra
    const dropX = tip.x * 0.66;
    const dropZ = tip.z * 0.66;
    const topY = lerp(1.98, tip.y, 0.66);
    trunkParts.push(
      makeSegmentGeo(
        new THREE.Vector3(dropX * 1.08, -0.16, dropZ * 1.08),
        new THREE.Vector3(dropX, topY, dropZ),
        0.095,
        0.068,
        6,
        '#664832',
        '#3e2a1e',
      ),
    );
  }

  const trunkMesh = new THREE.Mesh(
    mergeColoredGeometries(trunkParts),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 }),
  );
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  group.add(trunkMesh);

  // Majestic broad layered parasol crown with subtle asymmetry & varied sunlit/olive/deep-green shading
  const crownGeo = mergeColoredGeometries([
    makePuffLobe(1.46, 1.26, 0.72, 1.2, 2.2, '#869d40', '#2e4723', -0.05, 2.95, 0.02),
    makePuffLobe(1.1, 1.2, 0.68, 1.04, 3.8, '#9ab04b', '#3f5a2c', 1.18, 2.66, 0.44),
    makePuffLobe(1.04, 1.14, 0.66, 1.02, 5.4, '#768f3a', '#2c4421', -1.14, 2.74, -0.36),
    makePuffLobe(0.96, 1.12, 0.66, 1.0, 7.1, '#8ea443', '#365027', 0.28, 2.64, -1.08),
    makePuffLobe(0.9, 1.06, 0.64, 0.96, 8.6, '#849b40', '#314b24', -0.24, 2.6, 1.02),
    makePuffLobe(1.0, 1.12, 0.74, 1.06, 10.1, '#a6b650', '#4f6830', -0.36, 3.68, -0.14),
    makePuffLobe(0.78, 1.0, 0.68, 0.96, 11.4, '#b0be56', '#5a7333', 0.56, 3.54, 0.26),
    makePuffLobe(0.68, 0.96, 0.62, 0.92, 12.8, '#6f8738', '#2a4120', -0.68, 2.38, 0.52),
  ]);
  const crown = new THREE.Mesh(
    crownGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }),
  );
  crown.castShadow = true;
  crown.receiveShadow = true;
  group.add(crown);

  return { group, crown };
}

export function buildFoliageAndRocks(): FoliageHandle {
  const group = new THREE.Group();
  group.name = 'bihar-foliage-and-rocks';

  const rng = createRng(20261219);
  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();

  // 1. Hero Sacred Chowk Tree
  const hero = buildHeroChowkTree();
  group.add(hero.group);

  // 2. Mango Trees (curated artistic groves framing north, west, and far east-back + scattered)
  const mangoCandidates: { x: number; z: number; s: number }[] = [
    // Lush north-west mango grove behind Campus
    { x: -37.2, z: -26.5, s: 1.18 },
    { x: -34.2, z: -29.8, s: 1.02 },
    { x: -28.0, z: -30.2, s: 1.12 },
    { x: -20.0, z: -30.0, s: 0.94 },
    { x: -12.2, z: -29.5, s: 1.14 },
    // North lotus pond framing pair
    { x: -9.4, z: -25.8, s: 1.08 },
    { x: 4.8, z: -26.0, s: 1.02 },
    { x: -5.4, z: -29.8, s: 0.92 },
    { x: 1.6, z: -29.8, s: 1.06 },
    // North-east grove behind Workshop
    { x: 8.6, z: -29.4, s: 1.12 },
    { x: 15.8, z: -30.2, s: 0.96 },
    { x: 24.4, z: -29.9, s: 1.15 },
    { x: 32.0, z: -28.6, s: 1.05 },
    { x: 35.8, z: -25.0, s: 1.16 },
    // West orchard cluster flanking Campus & Station
    { x: -40.2, z: -21.8, s: 1.02 },
    { x: -40.6, z: -13.6, s: 0.95 },
    { x: -40.2, z: -5.8, s: 1.08 },
    { x: -40.5, z: 5.8, s: 0.92 },
    { x: -40.6, z: 14.8, s: 0.88 },
    // East bank grove (pulled well back toward +X outer edge & north so Ghat stays crystal clear)
    { x: 39.2, z: -21.2, s: 1.08 },
    { x: 39.6, z: -13.2, s: 0.96 },
    { x: 38.8, z: -5.6, s: 1.02 },
    { x: 39.4, z: 5.8, s: 0.86 },
    // Intimate central N-S corridor mango accents (well clear of roads & footprints)
    { x: -7.8, z: -11.2, s: 0.82 },
    { x: 3.4, z: -11.6, s: 0.78 },
    { x: -7.6, z: -21.8, s: 0.76 },
    { x: 3.6, z: -22.2, s: 0.84 },
    { x: -7.8, z: 7.2, s: 0.72 },
    { x: 3.6, z: 7.0, s: 0.72 },
  ];

  const validMangos = mangoCandidates.filter((m) => isGoodTallTreeSpot(m.x, m.z, 0.75 * m.s));
  const mangoTrunkGeo = buildMangoTrunkGeo();
  const mangoCanopyGeo = buildMangoCanopyGeo();
  const mangoTrunks = new THREE.InstancedMesh(
    mangoTrunkGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 }),
    validMangos.length,
  );
  const mangoCanopies = new THREE.InstancedMesh(
    mangoCanopyGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.89 }),
    validMangos.length,
  );
  mangoTrunks.castShadow = true;
  mangoTrunks.receiveShadow = true;
  mangoCanopies.castShadow = true;
  mangoCanopies.receiveShadow = true;

  const mangoTints = ['#fbf8e8', '#f2e6bf', '#d4e2c2', '#e8d9b5', '#c8dab4', '#eef1cf'];
  for (let i = 0; i < validMangos.length; i++) {
    const m = validMangos[i]!;
    const y = terrainHeight(m.x, m.z) - 0.12;
    dummy.position.set(m.x, y, m.z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    const sx = m.s * (0.94 + rng() * 0.14);
    const sy = m.s * (0.9 + rng() * 0.22);
    const sz = m.s * (0.92 + rng() * 0.16);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    mangoTrunks.setMatrixAt(i, dummy.matrix);
    mangoCanopies.setMatrixAt(i, dummy.matrix);
    colorTmp.set(mangoTints[i % mangoTints.length]!);
    mangoCanopies.setColorAt(i, colorTmp);
  }
  mangoTrunks.instanceMatrix.needsUpdate = true;
  mangoCanopies.instanceMatrix.needsUpdate = true;
  if (mangoCanopies.instanceColor) mangoCanopies.instanceColor.needsUpdate = true;
  group.add(mangoTrunks, mangoCanopies);

  // 3. Iconic Bihar Toddy Palms (Taad) — slender silhouettes against the hazy hills!
  const palmCandidates: { x: number; z: number; s: number }[] = [
    // Back north skyline silhouettes
    { x: -38.8, z: -24.2, s: 1.12 },
    { x: -30.5, z: -29.2, s: 1.2 },
    { x: -23.0, z: -30.4, s: 1.05 },
    { x: -16.8, z: -29.4, s: 1.18 },
    { x: -8.6, z: -28.6, s: 1.22 },
    { x: 3.4, z: -28.8, s: 1.15 },
    { x: 12.2, z: -29.6, s: 1.1 },
    { x: 20.6, z: -30.2, s: 1.22 },
    { x: 28.4, z: -29.5, s: 1.08 },
    { x: 34.4, z: -27.8, s: 1.18 },
    // Graceful west bank palms
    { x: -41.4, z: -18.2, s: 1.15 },
    { x: -41.6, z: -9.5, s: 1.04 },
    { x: -41.2, z: -2.4, s: 0.96 },
    { x: -41.0, z: 9.2, s: 1.0 },
    // East bank outer edge (kept far right so never blocking Workshop or Ghat!)
    { x: 40.6, z: -17.6, s: 1.14 },
    { x: 40.8, z: -8.8, s: 1.02 },
    { x: 40.2, z: -1.8, s: 0.94 },
    { x: 40.4, z: 12.8, s: 0.92 },
  ];

  const validPalms = palmCandidates.filter((p) => isGoodTallTreeSpot(p.x, p.z, 0.55));
  const palmTrunkGeo = buildPalmTrunkGeo();
  const palmCrownGeo = buildPalmCrownGeo();
  const palmTrunks = new THREE.InstancedMesh(
    palmTrunkGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }),
    validPalms.length,
  );
  const palmCrowns = new THREE.InstancedMesh(
    palmCrownGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }),
    validPalms.length,
  );
  palmTrunks.castShadow = true;
  palmTrunks.receiveShadow = true;
  palmCrowns.castShadow = true;
  palmCrowns.receiveShadow = true;

  const palmTints = ['#fbf8ea', '#e8e2b8', '#d5e0c0', '#f1e5be'];
  for (let i = 0; i < validPalms.length; i++) {
    const p = validPalms[i]!;
    const y = terrainHeight(p.x, p.z) - 0.14;
    // Lean slightly gracefully away from island center toward the river light
    const outwardYaw = Math.atan2(-p.z, p.x) + (rng() - 0.5) * 1.1;
    dummy.position.set(p.x, y, p.z);
    dummy.rotation.set(0, outwardYaw, (rng() - 0.5) * 0.08);
    dummy.scale.set(p.s * 0.96, p.s * (0.9 + rng() * 0.22), p.s * 0.96);
    dummy.updateMatrix();
    palmTrunks.setMatrixAt(i, dummy.matrix);
    palmCrowns.setMatrixAt(i, dummy.matrix);
    colorTmp.set(palmTints[i % palmTints.length]!);
    palmCrowns.setColorAt(i, colorTmp);
  }
  palmTrunks.instanceMatrix.needsUpdate = true;
  palmCrowns.instanceMatrix.needsUpdate = true;
  if (palmCrowns.instanceColor) palmCrowns.instanceColor.needsUpdate = true;
  group.add(palmTrunks, palmCrowns);

  // 4. Low Shrubs & Orchard Undergrowth (fill bases of groves & road margins gently)
  const shrubTransforms: THREE.Matrix4[] = [];
  const shrubColors: THREE.Color[] = [];
  const shrubPalette = ['#f8f6e6', '#e4dfac', '#cfe0b4', '#eed59e', '#c6d6b0'];

  const pushShrub = (x: number, z: number, s: number) => {
    if (!isClearForProp(x, z, 0.35 * s)) return;
    const y = terrainHeight(x, z) - 0.06;
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(s * (0.9 + rng() * 0.25), s * (0.8 + rng() * 0.3), s * (0.9 + rng() * 0.25));
    dummy.updateMatrix();
    shrubTransforms.push(dummy.matrix.clone());
    shrubColors.push(new THREE.Color(shrubPalette[Math.floor(rng() * shrubPalette.length)]!));
  };

  // Cluster softly under mangos
  for (let i = 0; i < validMangos.length; i++) {
    const m = validMangos[i]!;
    const count = 2 + Math.floor(rng() * 2);
    for (let k = 0; k < count; k++) {
      const ang = rng() * Math.PI * 2;
      const rad = 1.2 + rng() * 1.1;
      pushShrub(m.x + Math.cos(ang) * rad, m.z + Math.sin(ang) * rad, 0.65 + rng() * 0.55);
    }
  }
  // Scatter organic low greenery along central corridor & outer terraces
  for (let attempt = 0; attempt < 220; attempt++) {
    const x = lerp(-41.5, 41.5, rng());
    const z = lerp(-30.5, 22.5, rng());
    pushShrub(x, z, 0.55 + rng() * 0.55);
    if (shrubTransforms.length >= 115) break;
  }

  const shrubGeo = buildShrubGeo();
  const shrubs = new THREE.InstancedMesh(
    shrubGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }),
    shrubTransforms.length,
  );
  shrubs.castShadow = true;
  shrubs.receiveShadow = true;
  for (let i = 0; i < shrubTransforms.length; i++) {
    shrubs.setMatrixAt(i, shrubTransforms[i]!);
    shrubs.setColorAt(i, shrubColors[i]!);
  }
  shrubs.instanceMatrix.needsUpdate = true;
  if (shrubs.instanceColor) shrubs.instanceColor.needsUpdate = true;
  group.add(shrubs);

  // 5. Grass & Mustard Flower Tufts (subtle painterly micro-detail!)
  const tuftMatrices: THREE.Matrix4[] = [];
  const tuftColors: THREE.Color[] = [];
  const tuftPalette = ['#b8be56', '#d8be48', '#899f44', '#c5a54a', '#a1b24a'];

  for (let i = 0; i < 650; i++) {
    const x = lerp(-42, 42, rng());
    const z = lerp(-31, 23, rng());
    if (!isClearForProp(x, z, 0.25)) continue;
    const y = terrainHeight(x, z) - 0.03;
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    const s = 0.72 + rng() * 0.85;
    dummy.scale.set(s, s * (0.7 + rng() * 0.65), s);
    dummy.updateMatrix();
    tuftMatrices.push(dummy.matrix.clone());
    tuftColors.push(new THREE.Color(tuftPalette[Math.floor(rng() * tuftPalette.length)]!));
    if (tuftMatrices.length >= 210) break;
  }

  const tufts = new THREE.InstancedMesh(
    buildTuftGeo(),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    tuftMatrices.length,
  );
  tufts.receiveShadow = true;
  for (let i = 0; i < tuftMatrices.length; i++) {
    tufts.setMatrixAt(i, tuftMatrices[i]!);
    tufts.setColorAt(i, tuftColors[i]!);
  }
  tufts.instanceMatrix.needsUpdate = true;
  if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
  group.add(tufts);

  // 6. Rock-lined Irregular Shores (2 sculpted boulder prototypes, strictly avoiding Ghat steps & rail!)
  const rockMatricesA: THREE.Matrix4[] = [];
  const rockMatricesB: THREE.Matrix4[] = [];
  const rockColorsA: THREE.Color[] = [];
  const rockColorsB: THREE.Color[] = [];
  const rockPalette = ['#b4a38c', '#988b79', '#a6876d', '#868077', '#bda483'];

  const sampleCount = 340;
  for (let i = 0; i < sampleCount; i++) {
    const ang = (i / sampleCount) * Math.PI * 2 + (rng() - 0.5) * 0.05;
    // March outward from center to find exact shoreline contour
    let r = 20;
    while (r < 54) {
      const rx = Math.cos(ang) * r * 1.15;
      const rz = Math.sin(ang) * r * 0.85 - 4.0;
      if (islandSignedDistance(rx, rz) >= 0.0) {
        // Check Ghat step exclusion and rail corridor exclusion
        const nearGhatSteps = rx >= 4.8 && rx <= 33.4 && rz >= 21.2 && rz <= 29.0;
        const nearWestRail = rx <= -38.0 && Math.abs(rz - 22.0) <= 3.0;
        if (!nearGhatSteps && !nearWestRail && isClearForProp(rx, rz, 0.25, { allowShore: true })) {
          const cluster = rng() > 0.42 ? 1 : 2;
          for (let c = 0; c < cluster; c++) {
            const ox = rx + (rng() - 0.5) * 1.65;
            const oz = rz + (rng() - 0.5) * 1.45;
            if (ox >= 4.8 && ox <= 33.4 && oz >= 21.2 && oz <= 29.0) continue;
            const h = terrainHeight(ox, oz);
            // Only place rocks right around the bank & water edge
            if (h > 0.28 || h < -1.15) continue;
            dummy.position.set(ox, h - 0.08, oz);
            dummy.rotation.set(
              (rng() - 0.5) * 0.22,
              rng() * Math.PI * 2,
              (rng() - 0.5) * 0.22,
            );
            const s = 0.48 + rng() * 1.05;
            dummy.scale.set(s * (0.9 + rng() * 0.35), s * (0.65 + rng() * 0.5), s * (0.9 + rng() * 0.3));
            dummy.updateMatrix();
            const col = new THREE.Color(rockPalette[Math.floor(rng() * rockPalette.length)]!);
            if (rng() > 0.5) {
              rockMatricesA.push(dummy.matrix.clone());
              rockColorsA.push(col);
            } else {
              rockMatricesB.push(dummy.matrix.clone());
              rockColorsB.push(col);
            }
          }
        }
        break;
      }
      r += 0.65;
    }
  }

  // Add subtle river overlook flat stones near the south end of central corridor (x -4..1, z 22..24)
  for (let i = 0; i < 6; i++) {
    const ox = lerp(-4.8, 2.8, i / 5) + (rng() - 0.5) * 0.7;
    const oz = 24.4 + (rng() - 0.5) * 0.9;
    const h = terrainHeight(ox, oz);
    dummy.position.set(ox, clamp(h - 0.05, -0.78, -0.1), oz);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    const s = 0.7 + rng() * 0.55;
    dummy.scale.set(s * 1.25, s * 0.55, s);
    dummy.updateMatrix();
    rockMatricesA.push(dummy.matrix.clone());
    rockColorsA.push(new THREE.Color('#a79883'));
  }

  const makeRockMesh = (
    geo: THREE.BufferGeometry,
    mats: THREE.Matrix4[],
    cols: THREE.Color[],
  ) => {
    const mesh = new THREE.InstancedMesh(
      geo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93 }),
      mats.length,
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    for (let i = 0; i < mats.length; i++) {
      mesh.setMatrixAt(i, mats[i]!);
      mesh.setColorAt(i, cols[i]!);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    return mesh;
  };

  if (rockMatricesA.length > 0) {
    group.add(makeRockMesh(buildRockGeo(1.7), rockMatricesA, rockColorsA));
  }
  if (rockMatricesB.length > 0) {
    group.add(makeRockMesh(buildRockGeo(6.3), rockMatricesB, rockColorsB));
  }

  // 7. Shoreline & Pond-Edge Reeds / Cattails
  const reedMatrices: THREE.Matrix4[] = [];
  // Quiet north pond edge reeds
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * Math.PI * 2 + rng() * 0.2;
    const x = NORTH_POND.cx + Math.cos(ang) * (NORTH_POND.rx + 0.12);
    const z = NORTH_POND.cz + Math.sin(ang) * (NORTH_POND.rz + 0.1);
    if (pondSignedDist(x, z) < -0.25) continue;
    // Leave south pond view slightly open
    if (Math.sin(ang) > 0.72) continue;
    dummy.position.set(x, NORTH_POND.waterY - 0.14, z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    const s = 0.75 + rng() * 0.55;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    reedMatrices.push(dummy.matrix.clone());
  }
  // Quiet coves along river shoreline (strictly outside Ghat steps and rail)
  for (let i = 0; i < 140; i++) {
    const ang = (i / 140) * Math.PI * 2;
    let r = 22;
    while (r < 54) {
      const rx = Math.cos(ang) * r * 1.15;
      const rz = Math.sin(ang) * r * 0.85 - 4.0;
      const sd = islandSignedDistance(rx, rz);
      if (sd >= 0.05) {
        const nearGhat = rx >= 4.2 && rx <= 33.8 && rz >= 20.5 && rz <= 29.0;
        const nearRail = rx <= -36.5 && Math.abs(rz - 22.0) <= 3.5;
        if (!nearGhat && !nearRail && rng() < 0.34) {
          dummy.position.set(rx, -0.62, rz);
          dummy.rotation.set(0, rng() * Math.PI * 2, 0);
          const s = 0.8 + rng() * 0.65;
          dummy.scale.set(s, s * (0.85 + rng() * 0.35), s);
          dummy.updateMatrix();
          reedMatrices.push(dummy.matrix.clone());
        }
        break;
      }
      r += 0.8;
    }
  }

  if (reedMatrices.length > 0) {
    const reeds = new THREE.InstancedMesh(
      buildReedGeo(),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
      reedMatrices.length,
    );
    reeds.receiveShadow = true;
    for (let i = 0; i < reedMatrices.length; i++) {
      reeds.setMatrixAt(i, reedMatrices[i]!);
    }
    reeds.instanceMatrix.needsUpdate = true;
    group.add(reeds);
  }

  // 8. Tiny terracotta mileposts marking the straight road entrance edges (strictly outside z=-1.5..3.5!)
  const postGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.56, 6);
  postGeo.translate(0, 0.28, 0);
  tintGeometry(postGeo, '#d9a16e', '#a95838', 0, 0.56);
  const postSpots = [
    [-9.2, -1.75],
    [5.2, -1.75],
    [-9.2, 3.75],
    [5.2, 3.75],
    [-25.5, -1.75],
    [16.5, -1.75],
    [-25.5, 3.75],
    [16.5, 3.75],
  ] as const;
  const posts = new THREE.InstancedMesh(
    postGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    postSpots.length,
  );
  posts.castShadow = true;
  posts.receiveShadow = true;
  for (let i = 0; i < postSpots.length; i++) {
    const [px, pz] = postSpots[i]!;
    dummy.position.set(px, 0, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    posts.setMatrixAt(i, dummy.matrix);
  }
  posts.instanceMatrix.needsUpdate = true;
  group.add(posts);

  return {
    group,
    update(timeSeconds: number) {
      // Gentle evening river breeze swaying the sacred chowk tree crown subtly
      // (its pivot sits right on top of its own trunk, keeping it anchored).
      hero.crown.rotation.z = Math.sin(timeSeconds * 0.85) * 0.016;
      hero.crown.rotation.x = Math.cos(timeSeconds * 0.62) * 0.011;
    },
  };
}
