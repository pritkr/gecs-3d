import * as THREE from 'three';
import {
  CHOWK_SHRINE,
  NORTH_POND,
  WORLD_BOUNDS,
  clamp,
  createRng,
  fbm2D,
  islandSignedDistance,
  landmarkSignedDist,
  lerp,
  pondSignedDist,
  roadNetworkSignedDist,
  smoothstep,
  terrainHeight,
} from './terrainMath.ts';
import type { TerrainTextureSet } from './terrainTextures.ts';

// Shared geometry merge helper (keeps draw calls very low).
export function mergeColoredGeometries(
  geos: readonly THREE.BufferGeometry[],
): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIndices = 0;
  for (let i = 0; i < geos.length; i++) {
    const g = geos[i]!;
    const pos = g.getAttribute('position');
    totalVerts += pos.count;
    totalIndices += g.index ? g.index.count : pos.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const colors = new Float32Array(totalVerts * 3);
  const indices = new Uint32Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;

  for (let i = 0; i < geos.length; i++) {
    const g = geos[i]!;
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const pos = g.getAttribute('position');
    const nrm = g.getAttribute('normal');
    const uv = g.getAttribute('uv');
    const col = g.getAttribute('color');
    const count = pos.count;

    for (let k = 0; k < count; k++) {
      const pi = (vOffset + k) * 3;
      positions[pi] = pos.getX(k);
      positions[pi + 1] = pos.getY(k);
      positions[pi + 2] = pos.getZ(k);
      normals[pi] = nrm ? nrm.getX(k) : 0;
      normals[pi + 1] = nrm ? nrm.getY(k) : 1;
      normals[pi + 2] = nrm ? nrm.getZ(k) : 0;
      const ui = (vOffset + k) * 2;
      uvs[ui] = uv ? uv.getX(k) : 0;
      uvs[ui + 1] = uv ? uv.getY(k) : 0;
      colors[pi] = col ? col.getX(k) : 1;
      colors[pi + 1] = col ? col.getY(k) : 1;
      colors[pi + 2] = col ? col.getZ(k) : 1;
    }

    if (g.index) {
      const idx = g.index;
      for (let k = 0; k < idx.count; k++) {
        indices[iOffset + k] = idx.getX(k) + vOffset;
      }
      iOffset += idx.count;
    } else {
      for (let k = 0; k < count; k++) {
        indices[iOffset + k] = vOffset + k;
      }
      iOffset += count;
    }

    vOffset += count;
    g.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  out.setIndex(new THREE.BufferAttribute(indices, 1));
  return out;
}

export function tintGeometry(
  geo: THREE.BufferGeometry,
  hexTop: string,
  hexBottom?: string,
  bottomY = 0,
  topY = 1,
): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  const count = pos.count;
  const col = new Float32Array(count * 3);
  const cTop = new THREE.Color(hexTop);
  const cBot = new THREE.Color(hexBottom ?? hexTop);
  const cMix = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const t = hexBottom
      ? clamp((pos.getY(i) - bottomY) / Math.max(0.0001, topY - bottomY), 0, 1)
      : 1;
    cMix.copy(cBot).lerp(cTop, t);
    col[i * 3] = cMix.r;
    col[i * 3 + 1] = cMix.g;
    col[i * 3 + 2] = cMix.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

// ---------------------------------------------------------------------------
// 1. Main Island Ground Mesh (rich hand-painted vertex colors + exact footprints)
// ---------------------------------------------------------------------------
export function buildIslandMesh(textures: TerrainTextureSet): THREE.Mesh {
  const width = 104;
  const depth = 82;
  const segX = 164;
  const segZ = 132;
  const centerX = 0;
  const centerZ = -4.0;

  const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate(centerX, 0, centerZ);

  const pos = geo.getAttribute('position');
  const count = pos.count;
  const colors = new Float32Array(count * 3);

  // Warm earthy Bihar sunset palette with deepened sandy-loam -> wet-bank separation
  const cLushOlive = new THREE.Color('#657b3d');
  const cWarmMeadow = new THREE.Color('#818e46');
  const cDryGrass = new THREE.Color('#9f964e');
  const cOchreEarth = new THREE.Color('#c3945d');
  const cSandyLoam = new THREE.Color('#ba905d');
  const cDampLoam = new THREE.Color('#84603d');
  const cWetBankMud = new THREE.Color('#4a3728');
  const cTerracottaBank = new THREE.Color('#7f4d35');
  const cBallastShoulder = new THREE.Color('#5e5245');
  const cSubmerged = new THREE.Color('#2a4d4b');
  const cLandmarkPad = new THREE.Color('#b09565');
  const cPondBed = new THREE.Color('#253930');
  const cPaddyEdge = new THREE.Color('#788d3e');
  const cWetGhatStone = new THREE.Color('#304742');
  const cTmp = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = terrainHeight(x, z);
    pos.setY(i, h);

    const n1 = fbm2D(x * 0.08 + 3.1, z * 0.08 - 4.7, 3);
    const n2 = fbm2D(x * 0.22 - 9.2, z * 0.22 + 2.3, 2);
    const n3 = fbm2D(x * 0.55 + 1.7, z * 0.55 - 6.4, 2);
    const sDist = islandSignedDistance(x, z);
    const rdDist = roadNetworkSignedDist(x, z);
    const lmDist = landmarkSignedDist(x, z);
    const pd = pondSignedDist(x, z);

    // Base rich olive/meadow blend
    cTmp.copy(cLushOlive).lerp(cWarmMeadow, smoothstep(0.32, 0.72, n1));
    cTmp.lerp(cDryGrass, smoothstep(0.55, 0.85, n2) * 0.42);

    // Warmer sunlit gold hint on raised terraces
    if (h > 0.14) {
      cTmp.lerp(cPaddyEdge, smoothstep(0.14, 0.65, h) * 0.55);
    }

    // Layered grass verge -> sandy-loam shoulder -> ochre soil dust near roads
    if (rdDist < 2.6) {
      const vergeT = 1 - smoothstep(0.2, 2.5, rdDist);
      cTmp.lerp(cSandyLoam, vergeT * (0.48 + 0.16 * n3));
      const dustT = 1 - smoothstep(-0.3, 1.55, rdDist);
      cTmp.lerp(cOchreEarth, dustT * 0.82);
    }

    // Compacted warmer base under landmark footprints
    if (lmDist < 0.9) {
      const padT = 1 - smoothstep(-0.2, 0.8, lmDist);
      cTmp.lerp(cLandmarkPad, padT * 0.62);
    }

    // Matte gravel ballast shoulder along z = 22 outside Ghat
    if (x >= -44 && x <= 5.6 && Math.abs(z - WORLD_BOUNDS.railZ) < 3.1) {
      const railAbs = Math.abs(z - WORLD_BOUNDS.railZ);
      const loamT = 1 - smoothstep(1.5, 3.05, railAbs);
      cTmp.lerp(cDampLoam, loamT * 0.62);
      const gritT = 1 - smoothstep(0.95, 2.05, railAbs);
      cTmp.lerp(cBallastShoulder, gritT * (0.68 + 0.18 * n3));
    }

    // North lotus pond: dry sandy rim -> dark wet mud -> deep olive-slate pond bed
    if (pd < 1.5) {
      const rimT = 1 - smoothstep(0.1, 1.45, pd);
      cTmp.lerp(cDampLoam, rimT * 0.58);
      const mudT = 1 - smoothstep(-0.35, 0.55 + (n3 - 0.5) * 0.18, pd);
      cTmp.lerp(cWetBankMud, mudT * 0.82);
      const bedT = 1 - smoothstep(-0.95, -0.05, pd);
      cTmp.lerp(cPondBed, bedT * 0.92);
    }

    // Shoreline: dry sandy-loam -> damp ochre silt -> dark wet bank mud -> submerged teal-silt bed
    if (sDist > -2.85) {
      const jitter = (n3 - 0.5) * 0.24;
      const loamT = smoothstep(-2.85, -1.15, sDist + jitter);
      cTmp.lerp(cSandyLoam, loamT * 0.72);
      const dampT = smoothstep(-1.55, -0.45, sDist + jitter * 0.8);
      cTmp.lerp(cDampLoam, dampT * 0.76);
      const bankT = smoothstep(-0.85, -0.08, sDist + jitter * 0.6);
      cTmp.lerp(cTerracottaBank, bankT * 0.45);
      const mudLineT = smoothstep(-0.48, 0.18, sDist + jitter * 0.4);
      cTmp.lerp(cWetBankMud, mudLineT * 0.78);
      const wetT = smoothstep(-0.08, 1.25, sDist);
      cTmp.lerp(cSubmerged, wetT * 0.96);
    }

    // Crisp stone/wet-line separation along Ghat retaining face z = 24
    if (x >= 5.7 && x <= 32.3 && z >= 23.7 && z <= 25.0) {
      cTmp.copy(cTerracottaBank).lerp(cWetGhatStone, smoothstep(23.95, 24.48, z) * 0.88);
    }

    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: textures.groundGrain,
    roughness: 0.95,
    metalness: 0.0,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'bihar-island-ground';
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  return mesh;
}

// ---------------------------------------------------------------------------
// 2. Dusty Ochre Lane Network + Straight z=1 Vehicle Road + Railbed Strip
// ---------------------------------------------------------------------------
export function buildRoadNetwork(textures: TerrainTextureSet): THREE.Group {
  const group = new THREE.Group();
  group.name = 'bihar-road-network';

  // Build crisp contoured road ribbon from our exact SDF so the winding lanes,
  // chowk plaza, all 4 landmark entrance spurs, and straight z=1 road form ONE seamless surface!
  const width = 76;
  const depth = 52;
  const segX = 180;
  const segZ = 124;
  const cx = -1;
  const cz = -1;

  const roadGeo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  roadGeo.rotateX(-Math.PI / 2);
  roadGeo.translate(cx, 0, cz);

  const pos = roadGeo.getAttribute('position');
  const idx = roadGeo.index!;
  const keepIndices: number[] = [];
  const colors = new Float32Array(pos.count * 3);

  const cRoadCenter = new THREE.Color('#d9ab71');
  const cRoadRut = new THREE.Color('#9f6c3e');
  const cRoadEdge = new THREE.Color('#7c5a3a');
  const cChowkStone = new THREE.Color('#cf9868');
  const cTmp = new THREE.Color();

  const sdArr = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const d = roadNetworkSignedDist(x, z);
    sdArr[i] = d;
    // Follow terrainHeight cleanly so outer feathered skirts never float or Z-fight
    const baseH = terrainHeight(x, z);
    const drop = d > 0.0 ? -smoothstep(0.0, 0.42, d) * 0.022 : 0.02;
    pos.setY(i, baseH + drop);

    const n = fbm2D(x * 0.25 + 8, z * 0.25 - 2, 2);
    cTmp.copy(cRoadCenter).lerp(cRoadRut, smoothstep(0.45, 0.85, n) * 0.42);

    // Subtle wheel ruts along the straight vehicle road z = 1 (x = -35..33)
    if (x >= WORLD_BOUNDS.mainRoadMinX && x <= WORLD_BOUNDS.mainRoadMaxX) {
      const rz = Math.abs(z - WORLD_BOUNDS.mainRoadZ);
      const rut = Math.exp(-Math.pow((rz - 0.78) / 0.26, 2));
      cTmp.lerp(cRoadRut, rut * 0.45);
      // Warm sunlit compacted centerline ridge
      const crown = Math.exp(-Math.pow(rz / 0.42, 2));
      cTmp.lerp(new THREE.Color('#e8c38d'), crown * 0.28);
    }

    // Slightly warmer stone-dust plaza around the chowk shrine
    const cd = Math.hypot(x - CHOWK_SHRINE.cx, z - CHOWK_SHRINE.cz);
    if (cd < 4.9) {
      cTmp.lerp(cChowkStone, (1 - smoothstep(2.2, 4.7, cd)) * 0.48);
    }

    // Soft dusty darkened edge
    cTmp.lerp(cRoadEdge, smoothstep(-0.45, 0.22, d) * 0.65);

    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }

  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i);
    const b = idx.getX(i + 1);
    const c = idx.getX(i + 2);
    if (sdArr[a]! < 0.42 || sdArr[b]! < 0.42 || sdArr[c]! < 0.42) {
      // Never overlap inside landmark footprints
      const mx = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3;
      const mz = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3;
      if (landmarkSignedDist(mx, mz) >= -0.05) {
        keepIndices.push(a, b, c);
      }
    }
  }

  roadGeo.setIndex(keepIndices);
  roadGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  roadGeo.computeVertexNormals();

  const roadMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: textures.roadAlbedo,
    roughness: 0.96,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.name = 'bihar-dusty-lanes';
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // Matte trapezoidal gravel rail embankment strips along z = 22 outside Station & Ghat footprints
  const railGeos: THREE.BufferGeometry[] = [];
  const buildBallastStrip = (cx: number, length: number) => {
    // Wider damp-soil shoulder sub-base embedded firmly below y=0
    const sub = new THREE.BoxGeometry(length + 0.36, 0.16, 2.95);
    sub.translate(cx, -0.052, WORLD_BOUNDS.railZ);
    tintGeometry(sub, '#6c5a46', '#46382c', -0.13, 0.028);
    railGeos.push(sub);

    // Narrower crushed-granite gravel crown with gritty matte stone color separation
    const segsX = Math.max(8, Math.round(length * 1.6));
    const crown = new THREE.BoxGeometry(length, 0.11, 2.18, segsX, 1, 2);
    crown.translate(cx, 0.0, WORLD_BOUNDS.railZ);
    const cp = crown.getAttribute('position');
    const cc = new Float32Array(cp.count * 3);
    const cGritLight = new THREE.Color('#968877');
    const cGritDark = new THREE.Color('#5a5046');
    const cShoulderMud = new THREE.Color('#4d3e31');
    const cMix = new THREE.Color();
    for (let i = 0; i < cp.count; i++) {
      const vx = cp.getX(i);
      const vy = cp.getY(i);
      const vz = cp.getZ(i);
      const sideEdge = Math.abs(vz - WORLD_BOUNDS.railZ);
      // Taper sides into trapezoid slope for grounded ballast silhouette
      if (vy > 0 && sideEdge > 0.9) {
        cp.setZ(i, WORLD_BOUNDS.railZ + Math.sign(vz - WORLD_BOUNDS.railZ) * 0.96);
      }
      const gritN = fbm2D(vx * 2.1 + 4.3, vz * 2.3 - 1.9, 2);
      const topT = clamp((vy + 0.055) / 0.11, 0, 1);
      cMix.copy(cGritDark).lerp(cGritLight, 0.35 + 0.65 * gritN);
      cMix.lerp(cShoulderMud, (1 - topT) * 0.65);
      cc[i * 3] = cMix.r;
      cc[i * 3 + 1] = cMix.g;
      cc[i * 3 + 2] = cMix.b;
    }
    crown.setAttribute('color', new THREE.BufferAttribute(cc, 3));
    crown.computeVertexNormals();
    railGeos.push(crown);
  };

  buildBallastStrip(-39.7, 7.2);
  buildBallastStrip(-2.4, 14.8);

  const rng = createRng(55109);
  // Subtle scattered matte ballast stones along embankment shoulders
  const ballastRanges = [
    [-43.1, -36.3],
    [-9.5, 4.7],
  ] as const;
  for (let r = 0; r < ballastRanges.length; r++) {
    const [x0, x1] = ballastRanges[r]!;
    const count = r === 0 ? 12 : 20;
    for (let i = 0; i < count; i++) {
      const bx = lerp(x0, x1, rng());
      const side = rng() > 0.5 ? 1 : -1;
      const bz = WORLD_BOUNDS.railZ + side * (1.06 + rng() * 0.36);
      const gy = terrainHeight(bx, bz);
      const bGeo = new THREE.DodecahedronGeometry(0.08 + rng() * 0.06, 0);
      bGeo.scale(1.3, 0.55, 1.0);
      bGeo.rotateY(rng() * Math.PI);
      bGeo.translate(bx, gy + 0.015, bz);
      tintGeometry(bGeo, rng() > 0.45 ? '#8d8274' : '#6b6055', '#443b33', gy - 0.04, gy + 0.06);
      railGeos.push(bGeo);
    }
  }

  // Low ochre curb edging stones framing the central chowk plaza (strictly outside z=1 road!)
  for (let i = 0; i < 22; i++) {
    const ang = (i / 22) * Math.PI * 2;
    const x = CHOWK_SHRINE.cx + Math.cos(ang) * 4.55;
    const z = CHOWK_SHRINE.cz + Math.sin(ang) * 4.55;
    // Leave generous gap on the south side leading to the straight z=1 road and lane openings
    if (z > -2.35) continue;
    if (Math.abs(x - (CHOWK_SHRINE.cx)) < 1.65 && z < CHOWK_SHRINE.cz) continue;
    const gy = terrainHeight(x, z);
    const sh = 0.22;
    const stone = new THREE.BoxGeometry(0.46 + rng() * 0.22, sh, 0.25);
    stone.rotateY(-ang + Math.PI * 0.5 + (rng() - 0.5) * 0.12);
    stone.translate(x, gy + sh * 0.5 - 0.09, z);
    tintGeometry(stone, '#d4b28a', '#644e39', gy - 0.09, gy + 0.13);
    railGeos.push(stone);
  }

  const railAndCurbMesh = new THREE.Mesh(
    mergeColoredGeometries(railGeos),
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: textures.groundGrain,
      roughness: 0.98,
      metalness: 0.0,
    }),
  );
  railAndCurbMesh.receiveShadow = true;
  railAndCurbMesh.castShadow = true;
  group.add(railAndCurbMesh);

  return group;
}

// ---------------------------------------------------------------------------
// 3. Terraced Golden Paddy Fields, Mustard Patches & Earthen Bunds (Medhs)
// ---------------------------------------------------------------------------
interface PaddyPlot {
  cx: number;
  cz: number;
  w: number;
  d: number;
  rotY: number;
  color: string;
  bundColor: string;
  kind: 'gold' | 'olive' | 'mustard' | 'wet';
}

export function buildPaddyFields(textures: TerrainTextureSet): THREE.Group {
  const group = new THREE.Group();
  group.name = 'bihar-paddy-fields';

  const plots: PaddyPlot[] = [
    // North terrace behind Campus (z < -24.5)
    { cx: -32.2, cz: -27.4, w: 7.4, d: 4.1, rotY: 0.02, color: '#dcb44d', bundColor: '#7a8140', kind: 'gold' },
    { cx: -24.0, cz: -27.7, w: 7.8, d: 4.4, rotY: -0.02, color: '#b9b449', bundColor: '#757c3e', kind: 'olive' },
    { cx: -15.6, cz: -27.5, w: 7.5, d: 4.2, rotY: 0.01, color: '#e5bc49', bundColor: '#7d8242', kind: 'mustard' },

    // North terrace behind Workshop (z < -24.5)
    { cx: 11.4, cz: -27.4, w: 7.4, d: 4.1, rotY: -0.02, color: '#ceb34b', bundColor: '#78803f', kind: 'gold' },
    { cx: 19.6, cz: -27.7, w: 7.6, d: 4.4, rotY: 0.02, color: '#e7bd44', bundColor: '#7d8140', kind: 'mustard' },
    { cx: 27.9, cz: -27.2, w: 7.4, d: 3.9, rotY: -0.03, color: '#9eaa4c', bundColor: '#6f793c', kind: 'olive' },

    // West outer orchard/paddy margin (x < -36.5, strictly clear of z=1 road & z=22 rail)
    { cx: -39.4, cz: -17.4, w: 4.5, d: 6.4, rotY: 0.04, color: '#dab14c', bundColor: '#7c8140', kind: 'gold' },
    { cx: -39.5, cz: -9.8, w: 4.3, d: 6.0, rotY: -0.03, color: '#e4b83f', bundColor: '#7a803e', kind: 'mustard' },
    { cx: -39.5, cz: 10.6, w: 4.5, d: 6.6, rotY: 0.03, color: '#9cb04c', bundColor: '#6d773c', kind: 'olive' },

    // East outer terraced fields (x > 32.8, strictly clear of z=1 road)
    { cx: 36.2, cz: -17.6, w: 5.4, d: 6.2, rotY: -0.03, color: '#dfb34a', bundColor: '#7b8040', kind: 'gold' },
    { cx: 36.4, cz: -10.2, w: 5.6, d: 6.2, rotY: 0.02, color: '#b4b247', bundColor: '#727b3c', kind: 'olive' },
    { cx: 36.6, cz: 11.4, w: 5.4, d: 5.8, rotY: -0.04, color: '#6b9d8b', bundColor: '#7f8344', kind: 'wet' },

    // Small intimate paddy strip tucked inside north central corridor beside the winding lane
    { cx: -7.1, cz: -18.8, w: 3.8, d: 5.0, rotY: 0.02, color: '#d7b24f', bundColor: '#7b8242', kind: 'gold' },
    { cx: 3.0, cz: -18.5, w: 3.6, d: 5.2, rotY: -0.02, color: '#e5bc44', bundColor: '#7c8140', kind: 'mustard' },

    // Small lush crop plots inside south central corridor margins (well clear of lane & landmarks)
    { cx: -7.2, cz: 10.6, w: 3.6, d: 4.8, rotY: -0.02, color: '#a5b048', bundColor: '#717a3c', kind: 'olive' },
    { cx: 3.7, cz: 10.2, w: 2.9, d: 4.6, rotY: 0.02, color: '#deb54b', bundColor: '#7b8041', kind: 'gold' },
  ];

  const cropGeos: THREE.BufferGeometry[] = [];
  const bundGeos: THREE.BufferGeometry[] = [];

  for (let i = 0; i < plots.length; i++) {
    const p = plots[i]!;
    const hx = p.w * 0.5;
    const hz = p.d * 0.5;
    const cosR = Math.cos(p.rotY);
    const sinR = Math.sin(p.rotY);
    const baseY = terrainHeight(p.cx, p.cz);
    let minY = baseY;
    let maxY = baseY;
    for (const sx of [-hx, hx]) {
      for (const sz of [-hz, hz]) {
        const wx = p.cx + sx * cosR + sz * sinR;
        const wz = p.cz - sx * sinR + sz * cosR;
        const cy = terrainHeight(wx, wz);
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;
      }
    }
    const padTop = Math.max(baseY, maxY * 0.65 + baseY * 0.35) + 0.06;
    const skirtBottom = minY - 0.12;
    const bedH = Math.max(0.24, padTop - skirtBottom);

    // Terraced skirted crop bed anchored deep below lowest plot corner
    const bed = new THREE.BoxGeometry(p.w - 0.36, bedH, p.d - 0.36);
    bed.rotateY(p.rotY);
    bed.translate(p.cx, skirtBottom + bedH * 0.5, p.cz);
    const cTop = p.color;
    const cBot = p.kind === 'wet' ? '#36564f' : '#6c5d30';
    tintGeometry(bed, cTop, cBot, skirtBottom, padTop);
    cropGeos.push(bed);

    // Butt-jointed earthen bund walls (medhs) — zero overlapping corner Z-fighting
    const bw = 0.34;
    const bundTop = padTop + 0.12;
    const bundH = Math.max(0.28, bundTop - skirtBottom);
    const cBundBot = p.kind === 'wet' ? '#3c3125' : '#4e3f2f';
    const sides = [
      { ox: 0, oz: -p.d * 0.5, sx: p.w + bw, sz: bw },
      { ox: 0, oz: p.d * 0.5, sx: p.w + bw, sz: bw },
      { ox: -p.w * 0.5, oz: 0, sx: bw, sz: Math.max(0.2, p.d - bw) },
      { ox: p.w * 0.5, oz: 0, sx: bw, sz: Math.max(0.2, p.d - bw) },
    ];
    for (let s = 0; s < sides.length; s++) {
      const side = sides[s]!;
      const wall = new THREE.BoxGeometry(side.sx, bundH, side.sz);
      wall.translate(side.ox, 0, side.oz);
      wall.rotateY(p.rotY);
      wall.translate(p.cx, skirtBottom + bundH * 0.5, p.cz);
      tintGeometry(wall, p.bundColor, cBundBot, skirtBottom, bundTop);
      bundGeos.push(wall);
    }
  }

  const cropMesh = new THREE.Mesh(
    mergeColoredGeometries(cropGeos),
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: textures.paddyStripes,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );
  cropMesh.receiveShadow = true;
  cropMesh.castShadow = true;
  group.add(cropMesh);

  const bundMesh = new THREE.Mesh(
    mergeColoredGeometries(bundGeos),
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.0,
    }),
  );
  bundMesh.receiveShadow = true;
  bundMesh.castShadow = true;
  group.add(bundMesh);

  return group;
}

// ---------------------------------------------------------------------------
// 4. North Lotus Pond & Floating Lily Pads
// ---------------------------------------------------------------------------
export interface AnimatedPondHandle {
  group: THREE.Group;
  update: (timeSeconds: number) => void;
}

export function buildNorthPond(textures: TerrainTextureSet): AnimatedPondHandle {
  const group = new THREE.Group();
  group.name = 'bihar-north-pond';

  // Water surface with gentle teal-olive mirror ripple shader
  const waterGeo = new THREE.CircleGeometry(NORTH_POND.rx + 0.15, 36);
  waterGeo.rotateX(-Math.PI / 2);
  waterGeo.scale(1, 1, (NORTH_POND.rz + 0.15) / (NORTH_POND.rx + 0.15));
  waterGeo.translate(NORTH_POND.cx, NORTH_POND.waterY, NORTH_POND.cz);

  const pondUniforms = {
    uTime: { value: 0 },
  };

  const pondMat = new THREE.ShaderMaterial({
    uniforms: pondUniforms,
    transparent: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec2 p = vWorldPos.xz - vec2(${NORTH_POND.cx.toFixed(1)}, ${NORTH_POND.cz.toFixed(1)});
        float d = length(p * vec2(1.0 / ${NORTH_POND.rx.toFixed(1)}, 1.0 / ${NORTH_POND.rz.toFixed(1)}));
        float r1 = sin(d * 18.0 - uTime * 1.45) * 0.5 + 0.5;
        float r2 = sin(p.x * 3.1 + p.y * 2.4 + uTime * 0.9) * 0.5 + 0.5;
        vec3 deepCol = vec3(0.15, 0.38, 0.40);
        vec3 shallowCol = vec3(0.32, 0.55, 0.48);
        vec3 col = mix(deepCol, shallowCol, smoothstep(0.42, 0.98, d));
        col += vec3(0.06, 0.08, 0.07) * (r1 * r2);
        // Soft warm sunset sheen
        float sheen = smoothstep(0.6, 1.0, sin(p.x * 1.4 - p.y * 0.8 + uTime * 0.5));
        col = mix(col, vec3(0.84, 0.65, 0.46), sheen * 0.14);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const pondWater = new THREE.Mesh(waterGeo, pondMat);
  group.add(pondWater);

  // Warm terracotta stepped masonry rim stones firmly grounded into the pond bank
  const rimGeos: THREE.BufferGeometry[] = [];
  const stoneCount = 26;
  for (let i = 0; i < stoneCount; i++) {
    const ang = (i / stoneCount) * Math.PI * 2;
    const x = NORTH_POND.cx + Math.cos(ang) * (NORTH_POND.rx - 0.15);
    const z = NORTH_POND.cz + Math.sin(ang) * (NORTH_POND.rz - 0.1);
    const gy = terrainHeight(x, z);
    const botY = Math.min(gy, NORTH_POND.waterY) - 0.16;
    const topY = Math.max(gy, NORTH_POND.waterY) + 0.18;
    const sh = Math.max(0.28, topY - botY);
    const stone = new THREE.BoxGeometry(0.95, sh, 0.62);
    stone.rotateY(-ang + Math.PI * 0.5);
    stone.translate(x, botY + sh * 0.5, z);
    // Crisp wet-stone / mud / dry sandstone separation
    tintGeometry(stone, '#c98b5c', '#43382e', botY, topY);
    rimGeos.push(stone);
  }
  const rimMesh = new THREE.Mesh(
    mergeColoredGeometries(rimGeos),
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: textures.sandstone,
      roughness: 0.94,
    }),
  );
  rimMesh.castShadow = true;
  rimMesh.receiveShadow = true;
  group.add(rimMesh);

  // Floating lotus pads + delicate blush-pink lotus blossoms
  const padGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.035, 10, 1, false, 0, Math.PI * 1.84);
  const padMat = new THREE.MeshStandardMaterial({ color: '#588147', roughness: 0.78 });
  const padCount = 16;
  const pads = new THREE.InstancedMesh(padGeo, padMat, padCount);

  const blossomGeo = new THREE.DodecahedronGeometry(0.14, 0);
  blossomGeo.scale(1.1, 0.72, 1.1);
  const blossomMat = new THREE.MeshStandardMaterial({ color: '#df8c92', roughness: 0.68 });
  const blossomCount = 6;
  const blossoms = new THREE.InstancedMesh(blossomGeo, blossomMat, blossomCount);

  const rng = createRng(62497);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < padCount; i++) {
    const a = rng() * Math.PI * 2;
    const rad = 0.25 + rng() * 0.56;
    const px = NORTH_POND.cx + Math.cos(a) * NORTH_POND.rx * rad;
    const pz = NORTH_POND.cz + Math.sin(a) * NORTH_POND.rz * rad;
    dummy.position.set(px, NORTH_POND.waterY + 0.025, pz);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    const s = 0.75 + rng() * 0.7;
    dummy.scale.set(s, 1, s);
    dummy.updateMatrix();
    pads.setMatrixAt(i, dummy.matrix);

    if (i < blossomCount) {
      dummy.position.set(px + 0.08, NORTH_POND.waterY + 0.1, pz - 0.04);
      dummy.scale.setScalar(0.85 + rng() * 0.4);
      dummy.updateMatrix();
      blossoms.setMatrixAt(i, dummy.matrix);
    }
  }
  pads.instanceMatrix.needsUpdate = true;
  blossoms.instanceMatrix.needsUpdate = true;
  group.add(pads, blossoms);

  return {
    group,
    update(timeSeconds: number) {
      pondUniforms.uTime.value = timeSeconds;
    },
  };
}

// ---------------------------------------------------------------------------
// 5. Central Octagonal Chowk Shrine (Chabutra) — Focal Heart of Village
// ---------------------------------------------------------------------------
export interface ShrineHandle {
  group: THREE.Group;
  update: (timeSeconds: number) => void;
}

export function buildChowkShrine(textures: TerrainTextureSet): ShrineHandle {
  const group = new THREE.Group();
  group.name = 'bihar-chowk-shrine';
  group.position.set(CHOWK_SHRINE.cx, 0, CHOWK_SHRINE.cz);

  const geos: THREE.BufferGeometry[] = [];

  // Tier 1 wide sandstone octagonal plinth (skirt embedded cleanly below y=0)
  const base = new THREE.CylinderGeometry(2.22, 2.41, 0.42, 8);
  base.rotateY(Math.PI / 8);
  base.translate(0, 0.13, 0);
  tintGeometry(base, '#cf9466', '#6b4732', -0.08, 0.34);
  geos.push(base);

  // Subtle vermilion/terracotta sacred accent ring band (clearance outside base to avoid Z-fighting)
  const band = new THREE.CylinderGeometry(2.28, 2.31, 0.09, 8);
  band.rotateY(Math.PI / 8);
  band.translate(0, 0.31, 0);
  tintGeometry(band, '#b94c38', '#8d3525', 0.265, 0.355);
  geos.push(band);

  // Tier 2 inner stone seat lip
  const upper = new THREE.CylinderGeometry(1.78, 1.9, 0.24, 8);
  upper.rotateY(Math.PI / 8);
  upper.translate(0, 0.44, 0);
  tintGeometry(upper, '#d9a473', '#9d6642', 0.32, 0.56);
  geos.push(upper);

  // Tiny south-facing entrance step toward main road (embedded below y=0)
  const step = new THREE.BoxGeometry(1.25, 0.24, 0.58);
  step.translate(0, 0.04, 2.26);
  tintGeometry(step, '#c88c5e', '#694733', -0.08, 0.16);
  geos.push(step);

  // Miniature terracotta shrine niche / tulsi chaura on the south-east side of the plinth
  const nicheBase = new THREE.BoxGeometry(0.56, 0.62, 0.56);
  nicheBase.translate(0.96, 0.84, 0.86);
  tintGeometry(nicheBase, '#d4865b', '#9e5337', 0.52, 1.15);
  geos.push(nicheBase);

  const nicheCap = new THREE.ConeGeometry(0.46, 0.42, 4);
  nicheCap.rotateY(Math.PI / 4);
  nicheCap.translate(0.96, 1.36, 0.86);
  tintGeometry(nicheCap, '#c65c3e', '#923d28', 1.15, 1.57);
  geos.push(nicheCap);

  // Marigold garland dots seated cleanly on the upper rim
  const marigoldCount = 12;
  for (let i = 0; i < marigoldCount; i++) {
    const ang = (i / marigoldCount) * Math.PI * 2;
    const dot = new THREE.DodecahedronGeometry(0.11, 0);
    dot.translate(Math.cos(ang) * 1.72, 0.57, Math.sin(ang) * 1.72);
    tintGeometry(dot, i % 2 === 0 ? '#eb9b2f' : '#e0672c');
    geos.push(dot);
  }

  // Two rounded sandstone stools grounded against local terrainHeight
  const stoolPositions = [
    [-2.7, 0.8],
    [2.7, -0.6],
  ] as const;
  for (let i = 0; i < stoolPositions.length; i++) {
    const [sx, sz] = stoolPositions[i]!;
    const gy = terrainHeight(CHOWK_SHRINE.cx + sx, CHOWK_SHRINE.cz + sz);
    const stool = new THREE.CylinderGeometry(0.32, 0.37, 0.36, 7);
    stool.translate(sx, gy + 0.1, sz);
    tintGeometry(stool, '#c99b70', '#664a35', gy - 0.08, gy + 0.28);
    geos.push(stool);
  }

  const shrineMesh = new THREE.Mesh(
    mergeColoredGeometries(geos),
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: textures.sandstone,
      roughness: 0.9,
      metalness: 0.0,
    }),
  );
  shrineMesh.castShadow = true;
  shrineMesh.receiveShadow = true;
  group.add(shrineMesh);

  // Warm glowing brass diya flame tucked inside the shrine niche (emissive pulse only, zero extra lights)
  const diyaMat = new THREE.MeshStandardMaterial({
    color: '#ffe0a3',
    emissive: new THREE.Color('#ff9a38'),
    emissiveIntensity: 2.2,
    roughness: 0.3,
  });
  const diyaFlame = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), diyaMat);
  diyaFlame.position.set(0.96, 1.06, 1.19);
  diyaFlame.scale.set(0.85, 1.35, 0.85);
  group.add(diyaFlame);

  return {
    group,
    update(timeSeconds: number) {
      const flicker =
        1.95 +
        Math.sin(timeSeconds * 6.3) * 0.24 +
        Math.sin(timeSeconds * 11.7 + 1.2) * 0.12;
      diyaMat.emissiveIntensity = flicker;
      diyaFlame.scale.set(
        0.82 + Math.sin(timeSeconds * 7.1) * 0.06,
        1.3 + Math.sin(timeSeconds * 9.4) * 0.12,
        0.82,
      );
    },
  };
}

// ---------------------------------------------------------------------------
// 6. Broad Teal River Water extending to horizon with SDF Shore Foam & Ripples
// ---------------------------------------------------------------------------
export interface RiverHandle {
  mesh: THREE.Mesh;
  update: (timeSeconds: number) => void;
}

export function buildRiverWater(textures: TerrainTextureSet): RiverHandle {
  const geo = new THREE.PlaneGeometry(980, 980, 1, 1);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, WORLD_BOUNDS.waterY, 0);

  const b = textures.shoreBounds;
  const uniforms = {
    uTime: { value: 0 },
    uShoreSdf: { value: textures.shoreSdf },
    uSdfMin: { value: new THREE.Vector2(b.minX, b.minZ) },
    uSdfSize: { value: new THREE.Vector2(b.maxX - b.minX, b.maxZ - b.minZ) },
    uHorizonColor: { value: new THREE.Vector3(41 / 255, 101 / 255, 107 / 255) },
    uDeepColor: { value: new THREE.Vector3(0.115, 0.345, 0.375) },
    uShallowColor: { value: new THREE.Vector3(0.305, 0.575, 0.545) },
    uSunColor: { value: new THREE.Vector3(0.955, 0.725, 0.475) },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    depthWrite: true,
    transparent: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform sampler2D uShoreSdf;
      uniform vec2 uSdfMin;
      uniform vec2 uSdfSize;
      uniform vec3 uHorizonColor;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSunColor;

      varying vec3 vWorldPos;

      float waveHeight(vec2 p, float t) {
        float w1 = sin(p.x * 0.28 - t * 0.65 + sin(p.y * 0.16) * 1.3);
        float w2 = sin(p.y * 0.42 + p.x * 0.11 - t * 0.48);
        float w3 = sin((p.x - p.y * 0.6) * 0.92 - t * 0.95) * 0.35;
        return (w1 + w2) * 0.36 + w3 * 0.28;
      }

      void main() {
        vec2 wp = vWorldPos.xz;
        vec2 sdfUv = (wp - uSdfMin) / uSdfSize;
        float insideMap = step(0.0, sdfUv.x) * step(sdfUv.x, 1.0) * step(0.0, sdfUv.y) * step(sdfUv.y, 1.0);
        vec4 sdfSample = texture2D(uShoreSdf, clamp(sdfUv, 0.0, 1.0));
        // Decode signed distance mapped from [-6, 14]
        float sd = mix(14.0, mix(-6.0, 14.0, sdfSample.r), insideMap);
        float ghatMask = sdfSample.g * insideMap;

        // Multi-scale drifting ripples moving softly east (+X) like the Ganga
        float wh = waveHeight(wp, uTime);
        float wh2 = waveHeight(wp * 1.9 + vec2(12.3, -7.1), uTime * 1.2);
        float ripple = clamp(wh * 0.5 + wh2 * 0.5 + 0.5, 0.0, 1.0);

        // Water depth palette: shallow sunlit turquoise -> rich deep teal -> exact #29656b horizon
        float shallowFactor = 1.0 - smoothstep(-0.3, 8.8, sd);
        vec3 col = mix(uDeepColor, uShallowColor, shallowFactor * 0.85);

        // Gentle teal crest brightening
        col += vec3(0.045, 0.085, 0.085) * smoothstep(0.55, 0.98, ripple);

        // Subtle animated shoreline foam bands hugging irregular island contours
        float shoreWave = sin(sd * 2.8 - uTime * 1.7 + sin(wp.x * 0.35 + wp.y * 0.25) * 1.4);
        float foamMain = 1.0 - smoothstep(0.0, 0.95, abs(sd - 0.15 + shoreWave * 0.14));
        float foamOuter = (1.0 - smoothstep(0.0, 0.48, abs(sd - 1.45 - shoreWave * 0.32))) * 0.42;
        float foamNoise = smoothstep(0.28, 0.72, sin(wp.x * 1.5 - wp.y * 1.2 + uTime * 0.5) * 0.5 + 0.5);
        // Keep foam extra subtle right against the straight ghat steps
        float foamStrength = mix(1.0, 0.32, ghatMask);
        float foam = clamp((foamMain * (0.62 + 0.38 * foamNoise) + foamOuter * foamNoise) * foamStrength, 0.0, 1.0);
        // Only draw foam on water side (sd > -0.25)
        foam *= smoothstep(-0.45, 0.08, sd);
        col = mix(col, vec3(0.84, 0.89, 0.85), foam * 0.62);

        // Subtle sunset path shimmer from low west-back sun
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 sunDir = normalize(vec3(-0.62, 0.28, -0.73));
        vec3 normalPerturb = normalize(vec3((wh - wh2) * 0.09, 1.0, (wh2 - 0.5) * 0.08));
        vec3 halfVec = normalize(viewDir + sunDir);
        float spec = pow(max(dot(normalPerturb, halfVec), 0.0), 42.0);
        float softGlint = pow(max(dot(normalPerturb, halfVec), 0.0), 9.0) * 0.16;
        col += uSunColor * (spec * 0.48 + softGlint);

        // Subtle radial atmospheric fade into horizon background #29656b
        float distFromCenter = length(wp);
        float fogT = smoothstep(58.0, 260.0, distFromCenter);
        col = mix(col, uHorizonColor, fogT);

        // Soft distant sunset horizon blush toward back-left (-X, -Z)
        float sunsetAz = smoothstep(0.15, 0.95, dot(normalize(wp + vec2(0.001)), normalize(vec2(-0.62, -0.78))));
        float horizonBand = smoothstep(75.0, 260.0, distFromCenter);
        col = mix(col, vec3(0.45, 0.52, 0.50), sunsetAz * horizonBand * 0.22);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'bihar-teal-river';
  mesh.receiveShadow = false;
  return {
    mesh,
    update(timeSeconds: number) {
      uniforms.uTime.value = timeSeconds;
    },
  };
}

// ---------------------------------------------------------------------------
// 7. Distant Hazy Blue Hills behind Island (Rajgir / Barabar silhouettes)
// ---------------------------------------------------------------------------
export function buildDistantHills(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'bihar-distant-hills';

  const layers = [
    {
      radius: 118,
      baseY: -1.4,
      height: 15.5,
      angleStart: -Math.PI * 0.96,
      angleEnd: -Math.PI * 0.04,
      colorLow: '#2b5f66',
      colorTop: '#4c7980',
      seed: 1.4,
      freq: 4.5,
    },
    {
      radius: 162,
      baseY: -1.8,
      height: 24.0,
      angleStart: -Math.PI * 1.05,
      angleEnd: Math.PI * 0.05,
      colorLow: '#2a6268',
      colorTop: '#56808a',
      seed: 4.1,
      freq: 3.4,
    },
    {
      radius: 215,
      baseY: -2.0,
      height: 31.0,
      angleStart: -Math.PI * 1.12,
      angleEnd: Math.PI * 0.12,
      colorLow: '#29656b',
      colorTop: '#4c7a83',
      seed: 8.7,
      freq: 2.7,
    },
  ];

  for (let l = 0; l < layers.length; l++) {
    const cfg = layers[l]!;
    const segs = 96;
    const positions = new Float32Array((segs + 1) * 2 * 3);
    const colors = new Float32Array((segs + 1) * 2 * 3);
    const indices: number[] = [];

    const cLow = new THREE.Color(cfg.colorLow);
    const cTop = new THREE.Color(cfg.colorTop);
    const cSunsetRim = new THREE.Color('#8e8b82');
    const cMix = new THREE.Color();

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const ang = lerp(cfg.angleStart, cfg.angleEnd, t);
      const x = Math.cos(ang) * cfg.radius;
      const z = Math.sin(ang) * cfg.radius - 10;

      // Soft rounded envelope tapering into river horizon at left/right ends
      const endFade = Math.sin(t * Math.PI);
      const ridge =
        0.48 +
        0.28 * Math.sin(t * Math.PI * cfg.freq + cfg.seed) +
        0.16 * Math.sin(t * Math.PI * (cfg.freq * 2.15) - cfg.seed * 0.6) +
        0.08 * Math.cos(t * Math.PI * (cfg.freq * 4.2) + cfg.seed * 1.7);
      const h = cfg.baseY + Math.max(0, ridge) * cfg.height * Math.pow(endFade, 0.72);

      // Bottom vertex
      const bi = i * 2;
      positions[bi * 3] = x;
      positions[bi * 3 + 1] = cfg.baseY;
      positions[bi * 3 + 2] = z;
      colors[bi * 3] = cLow.r;
      colors[bi * 3 + 1] = cLow.g;
      colors[bi * 3 + 2] = cLow.b;

      // Top ridge vertex with subtle warm dusk atmospheric rim toward west-left (-X)
      const ti = bi + 1;
      positions[ti * 3] = x;
      positions[ti * 3 + 1] = h;
      positions[ti * 3 + 2] = z;
      const sunsetBias = smoothstep(0.0, 0.9, 1 - t) * (l === 1 ? 0.36 : 0.24);
      cMix.copy(cTop).lerp(cSunsetRim, sunsetBias);
      colors[ti * 3] = cMix.r;
      colors[ti * 3 + 1] = cMix.g;
      colors[ti * 3 + 2] = cMix.b;

      if (i < segs) {
        const b0 = i * 2;
        const t0 = b0 + 1;
        const b1 = (i + 1) * 2;
        const t1 = b1 + 1;
        indices.push(b0, t0, b1, b1, t0, t1);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      fog: false,
      toneMapped: false,
    });
    const ridgeMesh = new THREE.Mesh(geo, mat);
    group.add(ridgeMesh);
  }

  return group;
}
