import * as THREE from 'three';
import { mergeStaticGroup } from './batch';

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function paintGeometry(
  geo: THREE.BufferGeometry,
  colorFn: (x: number, y: number, z: number, ny: number) => THREE.Color,
): THREE.BufferGeometry {
  const nonIndexed = geo.index ? geo.toNonIndexed() : geo;
  if (!nonIndexed.getAttribute('normal')) {
    nonIndexed.computeVertexNormals();
  }
  const pos = nonIndexed.getAttribute('position');
  const norm = nonIndexed.getAttribute('normal');
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 1) {
    const c = colorFn(pos.getX(i), pos.getY(i), pos.getZ(i), norm.getY(i));
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  nonIndexed.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return nonIndexed;
}

function solidColorGeometry(
  geo: THREE.BufferGeometry,
  hex: number,
  jitter = 0.03,
  seed = 101,
): THREE.BufferGeometry {
  const rand = createRng(seed);
  const base = new THREE.Color(hex);
  const out = geo.index ? geo.toNonIndexed() : geo;
  if (!out.getAttribute('normal')) {
    out.computeVertexNormals();
  }
  const pos = out.getAttribute('position');
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 3) {
    const delta = (rand() - 0.5) * jitter;
    c.copy(base).offsetHSL(0, 0, delta);
    for (let k = 0; k < 3; k += 1) {
      colors[(i + k) * 3] = c.r;
      colors[(i + k) * 3 + 1] = c.g;
      colors[(i + k) * 3 + 2] = c.b;
    }
  }
  out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return out;
}

interface SolarCellMaps {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

function createSolarCellMaps(): SolarCellMaps {
  const w = 1024;
  const h = 640;
  const cols = 8;
  const rows = 5;
  const cw = w / cols;
  const ch = h / rows;
  const pad = 5;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const cCtx = colorCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d');

  if (cCtx && rCtx && bCtx) {
    // Deep cobalt-black wafer backing / inter-cell encapsulation gap
    cCtx.fillStyle = '#040a18';
    cCtx.fillRect(0, 0, w, h);

    // Roughness base: matte encapsulant between cells (~0.32)
    rCtx.fillStyle = 'rgb(82, 82, 82)';
    rCtx.fillRect(0, 0, w, h);

    // Bump base: slightly recessed inter-cell channel
    bCtx.fillStyle = 'rgb(70, 70, 70)';
    bCtx.fillRect(0, 0, w, h);

    // Monocrystalline deep cobalt-indigo silicon cells with subtle wafer variance
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const hash = Math.sin(r * 12.9898 + c * 78.233) * 43758.5453;
        const fracHash = hash - Math.floor(hash);
        const jitter = Math.round((fracHash - 0.5) * 14);
        const checker = (r + c) % 2 === 0 ? 5 : -4;
        const s = jitter + checker;

        const cx = c * cw + pad;
        const cy = r * ch + pad;
        const cellW = cw - pad * 2;
        const cellH = ch - pad * 2;

        // Subtle anti-reflective cobalt-indigo gradient across each silicon wafer
        const cellGrad = cCtx.createLinearGradient(cx, cy, cx + cellW, cy + cellH);
        const rTop = Math.max(6, 12 + Math.round(s * 0.45));
        const gTop = Math.max(18, 28 + Math.round(s * 0.75));
        const bTop = Math.max(48, 78 + s);
        const rBot = Math.max(4, 8 + Math.round(s * 0.35));
        const gBot = Math.max(12, 20 + Math.round(s * 0.6));
        const bBot = Math.max(38, 60 + s);
        cellGrad.addColorStop(0, `rgb(${rTop}, ${gTop}, ${bTop})`);
        cellGrad.addColorStop(0.52, `rgb(${Math.round((rTop + rBot) * 0.5)}, ${Math.round((gTop + gBot) * 0.5)}, ${Math.round((bTop + bBot) * 0.5)})`);
        cellGrad.addColorStop(1, `rgb(${rBot}, ${gBot}, ${bBot})`);
        cCtx.fillStyle = cellGrad;
        cCtx.fillRect(cx, cy, cellW, cellH);

        // Glass over wafer: ultra-smooth dielectric roughness (~0.09–0.13)
        const roughVal = Math.round(24 + fracHash * 10);
        rCtx.fillStyle = `rgb(${roughVal}, ${roughVal}, ${roughVal})`;
        rCtx.fillRect(cx, cy, cellW, cellH);

        // Raised flat wafer plane in bump map
        bCtx.fillStyle = 'rgb(142, 142, 142)';
        bCtx.fillRect(cx, cy, cellW, cellH);

        // Fine horizontal silver collector fingers inside each cell
        cCtx.strokeStyle = 'rgba(188, 214, 248, 0.22)';
        cCtx.lineWidth = 1.1;
        const fingers = 9;
        for (let f = 1; f < fingers; f += 1) {
          const fy = cy + (cellH * f) / fingers;
          cCtx.beginPath();
          cCtx.moveTo(cx, fy);
          cCtx.lineTo(cx + cellW, fy);
          cCtx.stroke();
        }

        // Crisp vertical silver busbars (3 per cell for modern half-cut monocrystalline look)
        cCtx.strokeStyle = 'rgba(222, 236, 250, 0.78)';
        cCtx.lineWidth = 2.0;
        rCtx.strokeStyle = 'rgb(64, 64, 64)'; // satin metallic (~0.25)
        rCtx.lineWidth = 2.4;
        bCtx.strokeStyle = 'rgb(185, 185, 185)';
        bCtx.lineWidth = 2.2;
        for (const frac of [0.22, 0.5, 0.78]) {
          const bx = c * cw + cw * frac;
          cCtx.beginPath();
          cCtx.moveTo(bx, cy);
          cCtx.lineTo(bx, cy + cellH);
          cCtx.stroke();

          rCtx.beginPath();
          rCtx.moveTo(bx, cy);
          rCtx.lineTo(bx, cy + cellH);
          rCtx.stroke();

          bCtx.beginPath();
          bCtx.moveTo(bx, cy);
          bCtx.lineTo(bx, cy + cellH);
          bCtx.stroke();
        }
      }
    }

    // Crisp inter-cell silver tabbing / grid ribbons
    cCtx.strokeStyle = 'rgba(216, 232, 248, 0.80)';
    cCtx.lineWidth = 2.6;
    bCtx.strokeStyle = 'rgb(168, 168, 168)';
    bCtx.lineWidth = 2.8;
    for (let c = 1; c < cols; c += 1) {
      cCtx.beginPath();
      cCtx.moveTo(c * cw, 0);
      cCtx.lineTo(c * cw, h);
      cCtx.stroke();

      bCtx.beginPath();
      bCtx.moveTo(c * cw, 0);
      bCtx.lineTo(c * cw, h);
      bCtx.stroke();
    }
    for (let r = 1; r < rows; r += 1) {
      cCtx.beginPath();
      cCtx.moveTo(0, r * ch);
      cCtx.lineTo(w, r * ch);
      cCtx.stroke();

      bCtx.beginPath();
      bCtx.moveTo(0, r * ch);
      bCtx.lineTo(w, r * ch);
      bCtx.stroke();
    }

    // Pseudo-square monocrystalline diamond corner cutouts at cell intersections
    cCtx.fillStyle = '#060e20';
    rCtx.fillStyle = 'rgb(76, 76, 76)';
    bCtx.fillStyle = 'rgb(52, 52, 52)';
    const dSize = 8.5;
    for (let r = 1; r < rows; r += 1) {
      for (let c = 1; c < cols; c += 1) {
        const ix = c * cw;
        const iy = r * ch;
        for (const ctx of [cCtx, rCtx, bCtx]) {
          ctx.beginPath();
          ctx.moveTo(ix, iy - dSize);
          ctx.lineTo(ix + dSize, iy);
          ctx.lineTo(ix, iy + dSize);
          ctx.lineTo(ix - dSize, iy);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // Very subtle tempered-glass tint depth (primary specular comes from MeshPhysicalMaterial clearcoat)
    const sheenGrad = cCtx.createLinearGradient(0, 0, w, h);
    sheenGrad.addColorStop(0, 'rgba(182, 214, 255, 0.08)');
    sheenGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
    sheenGrad.addColorStop(1, 'rgba(4, 10, 26, 0.14)');
    cCtx.fillStyle = sheenGrad;
    cCtx.fillRect(0, 0, w, h);

    // Dark EPDM weather-seal gasket border inside the 3D anodized aluminum frame
    cCtx.strokeStyle = '#111824';
    cCtx.lineWidth = 10;
    cCtx.strokeRect(5, 5, w - 10, h - 10);

    rCtx.strokeStyle = 'rgb(212, 212, 212)'; // matte rubber gasket (~0.83)
    rCtx.lineWidth = 10;
    rCtx.strokeRect(5, 5, w - 10, h - 10);

    bCtx.strokeStyle = 'rgb(220, 220, 220)';
    bCtx.lineWidth = 10;
    bCtx.strokeRect(5, 5, w - 10, h - 10);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = 8;

  return { map, roughnessMap, bumpMap };
}

function buildIslandGeometry(): THREE.BufferGeometry {
  const rand = createRng(9041);
  const segs = 24;
  const rx = 10.0;
  const rz = 8.0;

  // Radial profiles from deep seabed up to flat top plateau at y = 0
  const rings: Array<{ scale: number; y: number; wobble: number }> = [
    { scale: 1.07, y: -1.65, wobble: 0.08 },
    { scale: 1.02, y: -0.78, wobble: 0.07 },
    { scale: 0.99, y: -0.5, wobble: 0.06 },
    { scale: 0.93, y: -0.14, wobble: 0.05 },
    { scale: 0.87, y: 0.0, wobble: 0.035 },
  ];

  // Shared organic silhouette around angle
  const angleFactors: number[] = [];
  for (let i = 0; i < segs; i += 1) {
    const a = (i / segs) * Math.PI * 2;
    const wave =
      Math.sin(a * 3 + 0.6) * 0.045 +
      Math.cos(a * 5 - 1.1) * 0.03 +
      (rand() - 0.5) * 0.04;
    angleFactors.push(1.0 + wave);
  }

  const positions: number[] = [];
  const pushTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]): void => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };

  const ringPts: Array<Array<[number, number, number]>> = rings.map((ring) => {
    const pts: Array<[number, number, number]> = [];
    for (let i = 0; i < segs; i += 1) {
      const a = (i / segs) * Math.PI * 2;
      const f = (angleFactors[i] ?? 1) + (rand() - 0.5) * ring.wobble;
      const y = ring.y === 0 ? 0 : ring.y + (rand() - 0.5) * 0.06;
      pts.push([Math.cos(a) * rx * ring.scale * f, y, Math.sin(a) * rz * ring.scale * f]);
    }
    return pts;
  });

  // Side rocky facets between rings
  for (let r = 0; r < ringPts.length - 1; r += 1) {
    const lower = ringPts[r]!;
    const upper = ringPts[r + 1]!;
    for (let i = 0; i < segs; i += 1) {
      const next = (i + 1) % segs;
      const l0 = lower[i]!;
      const l1 = lower[next]!;
      const u0 = upper[i]!;
      const u1 = upper[next]!;
      pushTri(l0, u0, u1);
      pushTri(l0, u1, l1);
    }
  }

  // Flat grassy plateau cap at y = 0
  const topRing = ringPts[ringPts.length - 1]!;
  const center: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < segs; i += 1) {
    const next = (i + 1) % segs;
    pushTri(center, topRing[next]!, topRing[i]!);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();

  const cGrassA = new THREE.Color(0x6d8e4a);
  const cGrassB = new THREE.Color(0x839e56);
  const cMoss = new THREE.Color(0x5d7244);
  const cRockLight = new THREE.Color(0x8a8172);
  const cRockDark = new THREE.Color(0x5e5950);
  const cWetShore = new THREE.Color(0x46453e);

  return paintGeometry(geo, (x, y, z, ny) => {
    const n = (Math.sin(x * 0.72 + z * 0.54) + Math.cos(z * 0.91 - x * 0.43)) * 0.5;
    if (ny > 0.78 && y > -0.05) {
      // Soft meadow variation across flat plateau
      return new THREE.Color().lerpColors(cGrassA, cGrassB, Math.max(0, Math.min(1, 0.5 + n * 0.45)));
    }
    if (y > -0.22) {
      return new THREE.Color().lerpColors(cRockLight, cMoss, 0.42 + n * 0.2);
    }
    if (y > -0.62) {
      return new THREE.Color().lerpColors(cRockDark, cRockLight, Math.max(0, Math.min(1, 0.5 + n * 0.4)));
    }
    return new THREE.Color().lerpColors(cWetShore, cRockDark, 0.4);
  });
}

function buildWheatRowGeometry(
  originX: number,
  originZ: number,
  length: number,
  depth: number,
  stalkCount: number,
  seed: number,
): THREE.BufferGeometry {
  const rand = createRng(seed);
  const positions: number[] = [];
  const colors: number[] = [];
  const cBase = new THREE.Color(0x9b7128);
  const cMid = new THREE.Color(0xcfa13e);
  const cTip = new THREE.Color(0xeac968);

  const pushTri = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    c0: THREE.Color,
    c1: THREE.Color,
    c2: THREE.Color,
  ): void => {
    positions.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
    colors.push(c0.r, c0.g, c0.b, c1.r, c1.g, c1.b, c2.r, c2.g, c2.b);
  };

  for (let i = 0; i < stalkCount; i += 1) {
    const x = originX + (rand() - 0.5) * length;
    const z = originZ + (rand() - 0.5) * depth;
    const h = 0.62 + rand() * 0.34;
    const leanX = (rand() - 0.5) * 0.14;
    const leanZ = (rand() - 0.5) * 0.14;
    const w = 0.11 + rand() * 0.05;
    const ang = rand() * Math.PI;
    const dx = Math.cos(ang) * w;
    const dz = Math.sin(ang) * w;
    const shade = (rand() - 0.5) * 0.06;
    const base = cBase.clone().offsetHSL(0, 0, shade);
    const tip = new THREE.Color().lerpColors(cMid, cTip, rand()).offsetHSL(0, 0, shade);

    // Crossed blade pair for fullness from every orbit angle
    pushTri([x - dx, 0, z - dz], [x + dx, 0, z + dz], [x + leanX, h, z + leanZ], base, base, tip);
    pushTri([x + dz, 0, z - dx], [x - dz, 0, z + dx], [x + leanX * 0.6, h * 0.94, z + leanZ * 0.6], base, base, tip);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildTurbineBladeGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.08, 0.0);
  shape.lineTo(0.11, 0.0);
  shape.lineTo(0.065, 2.38);
  shape.lineTo(-0.025, 2.38);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.045, bevelEnabled: false });
  geo.translate(0, 0, -0.0225);
  // Subtle aerodynamic pitch twist
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = Math.max(0, Math.min(1, y / 2.38));
    const twist = 0.24 * (1 - t * 0.72);
    const cos = Math.cos(twist);
    const sin = Math.sin(twist);
    pos.setXYZ(i, x * cos - z * sin, y, x * sin + z * cos);
  }
  geo.computeVertexNormals();
  return solidColorGeometry(geo, 0xf3efe5, 0.02, 711);
}

/**
 * Builds a small low-poly green rocky archipelago island hosting a solar farm
 * (neat rows of tilted gridded blue PV panels), warm golden wheat patch,
 * rotating white wind turbine, and tiny inverter service hut.
 *
 * Island radius: ~10 (X) x ~8 (Z), flat plateau at y = 0, sea level y = -0.55.
 * Returns an animation updater for turbine rotation, beacon pulse, and wheat sway.
 */
export function buildSolar(parent: THREE.Group): (t: number) => void {
  const root = new THREE.Group();
  root.name = 'island-solar-farm';
  parent.add(root);

  const staticGroup = new THREE.Group();
  staticGroup.name = 'solar-static';
  root.add(staticGroup);

  const matteVertexMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.04,
    flatShading: true,
  });

  const doubleVertexMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.02,
    side: THREE.DoubleSide,
    flatShading: true,
  });

  const metalVertexMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.34,
    metalness: 0.82,
    envMapIntensity: 0.8,
    flatShading: true,
  });

  // Anodized aluminum frames & edge trim
  const aluminumMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.28,
    metalness: 0.88,
    envMapIntensity: 0.85,
    flatShading: true,
  });

  // Galvanized steel struts, purlins, braces, baseplates & conduit
  const galvanizedMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.36,
    metalness: 0.84,
    envMapIntensity: 0.78,
    flatShading: true,
  });

  // Dark anodized mid/end clamps & stainless hex fasteners
  const clampMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.24,
    metalness: 0.9,
    envMapIntensity: 0.88,
    flatShading: true,
  });

  // Matte concrete roof pads / ballast footing blocks (zero metallic sheen)
  const concreteMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.32,
    flatShading: true,
  });

  // High-contrast monocrystalline PV glass laminate mirroring golden-sapphire sky
  const pvMaps = createSolarCellMaps();
  const pvMat = new THREE.MeshPhysicalMaterial({
    map: pvMaps.map ?? null,
    roughnessMap: pvMaps.roughnessMap ?? null,
    bumpMap: pvMaps.bumpMap ?? null,
    bumpScale: 0.008,
    roughness: 1.0,
    metalness: 0.42,
    clearcoat: 1.0,
    clearcoatRoughness: 0.055,
    ior: 1.52,
    reflectivity: 0.92,
    envMapIntensity: 0.82,
  });

  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xff5a1f,
    emissive: 0xff4d14,
    emissiveIntensity: 0.9,
    roughness: 0.35,
    metalness: 0.1,
  });

  const addPainted = (
    geo: THREE.BufferGeometry,
    hex: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    seed: number,
    castShadow = true,
    receiveShadow = true,
    jitter = 0.025,
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(solidColorGeometry(geo, hex, jitter, seed), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    staticGroup.add(mesh);
    return mesh;
  };

  // 1. Low-poly green rocky island plateau (flat y = 0, submerged below sea y = -0.55)
  const islandMesh = new THREE.Mesh(buildIslandGeometry(), matteVertexMat);
  islandMesh.castShadow = true;
  islandMesh.receiveShadow = true;
  staticGroup.add(islandMesh);

  // Subtle shoreline seafoam rim kissing y = -0.54
  const foamGeo = solidColorGeometry(new THREE.RingGeometry(8.95, 9.65, 24), 0xcfdcd8, 0.02, 111);
  foamGeo.rotateX(-Math.PI * 0.5);
  foamGeo.scale(1.01, 1, 0.81);
  const foamMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.72,
    metalness: 0.0,
    transparent: true,
    opacity: 0.34,
  });
  const foamMesh = new THREE.Mesh(foamGeo, foamMat);
  foamMesh.position.y = -0.535;
  foamMesh.receiveShadow = true;
  root.add(foamMesh);

  // Gravel pad beneath the solar array & walkway to service hut
  addPainted(new THREE.BoxGeometry(9.6, 0.05, 6.4), 0xb8aa90, matteVertexMat, -2.0, 0.025, -1.65, 202, false, true);
  addPainted(new THREE.BoxGeometry(4.2, 0.04, 1.5), 0xb2a48a, matteVertexMat, 3.2, 0.02, 1.0, 203, false, true);

  // Galvanized conduit run from solar farm to service hut inverter box
  addPainted(new THREE.BoxGeometry(4.8, 0.075, 0.14), 0x6c747e, galvanizedMat, 2.2, 0.062, 0.2, 205, false, true);
  addPainted(new THREE.BoxGeometry(0.14, 0.075, 2.0), 0x6c747e, galvanizedMat, 4.53, 0.062, 1.15, 206, false, true);
  // Subtle bolted conduit saddle clamps along tray
  for (const cx of [0.2, 1.5, 2.8, 4.1]) {
    addPainted(new THREE.BoxGeometry(0.08, 0.095, 0.19), 0x4b535c, clampMat, cx, 0.062, 0.2, 207, false, true);
  }
  // Galvanized vertical conduit riser feeding into service hut breaker panel
  addPainted(new THREE.BoxGeometry(0.09, 0.86, 0.09), 0x76808a, galvanizedMat, 3.68, 0.49, 1.76, 208, true, true);
  addPainted(new THREE.BoxGeometry(0.12, 0.08, 0.14), 0x525a64, clampMat, 3.68, 0.9, 1.8, 209, false, true);

  // 2. Solar farm: 3 neat rows x 4 tilted deep-indigo PV panels (instanced draw calls)
  const rows = 3;
  const cols = 4;
  const panelCount = rows * cols;
  const panelW = 1.98;
  const panelD = 1.24;
  const tilt = 0.42;
  const midY = 0.755;
  const padTopY = 0.05;
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);

  // Separate cell plane, backing tray, and raised mitered perimeter bezel (zero Z-fighting)
  const panelThickness = 0.028;
  const frameThickness = 0.036;
  const panelNormalOffset = 0.016; // spans [+0.002, +0.030] along local normal
  const frameNormalOffset = -0.020; // spans [-0.038, -0.002] along local normal
  const frameBottomLocalY = frameNormalOffset - frameThickness * 0.5; // -0.038
  const bezelW = 0.044;
  const bezelH = 0.074; // spans [-0.038, +0.036] cleanly around glass & backing tray
  const bezelCenterY = -0.001;
  const railHeight = 0.048;
  const railBottomLocalY = frameBottomLocalY - railHeight; // -0.086

  const panelGeo = new THREE.BoxGeometry(panelW, panelThickness, panelD);
  const backingGeo = solidColorGeometry(
    new THREE.BoxGeometry(panelW, frameThickness, panelD),
    0x98a4b2,
    0.02,
    301,
  );
  const bezelLongGeo = solidColorGeometry(
    new THREE.BoxGeometry(panelW + bezelW * 2, bezelH, bezelW),
    0xc4cdd6,
    0.018,
    305,
  );
  const bezelSideGeo = solidColorGeometry(
    new THREE.BoxGeometry(bezelW, bezelH, panelD),
    0xc4cdd6,
    0.018,
    306,
  );
  const clampGeo = solidColorGeometry(
    new THREE.BoxGeometry(0.064, 0.034, 0.082),
    0x3a424c,
    0.015,
    307,
  );
  const railGeo = solidColorGeometry(
    new THREE.BoxGeometry(panelW + 0.06, railHeight, 0.068),
    0x8e9aa6,
    0.018,
    303,
  );
  const postGeo = solidColorGeometry(new THREE.BoxGeometry(0.074, 1.0, 0.074), 0x8a95a1, 0.02, 302);
  const braceGeo = solidColorGeometry(new THREE.BoxGeometry(0.042, 0.042, 1.0), 0x7e8a96, 0.018, 308);
  const baseplateGeo = solidColorGeometry(
    new THREE.BoxGeometry(0.16, 0.016, 0.16),
    0x6e7782,
    0.018,
    309,
  );
  const boltGeo = solidColorGeometry(
    new THREE.CylinderGeometry(0.011, 0.011, 0.016, 6),
    0xc8d0d8,
    0.01,
    310,
  );
  const jboxGeo = solidColorGeometry(
    new THREE.BoxGeometry(0.18, 0.038, 0.13),
    0x2c343e,
    0.015,
    311,
  );
  const ballastGeo = solidColorGeometry(new THREE.BoxGeometry(0.26, 0.1, 0.26), 0x8e8980, 0.03, 304);

  const panelsMesh = new THREE.InstancedMesh(panelGeo, pvMat, panelCount);
  panelsMesh.castShadow = true;
  panelsMesh.receiveShadow = true;

  const backingMesh = new THREE.InstancedMesh(backingGeo, aluminumMat, panelCount);
  backingMesh.castShadow = true;
  backingMesh.receiveShadow = true;

  const bezelLongMesh = new THREE.InstancedMesh(bezelLongGeo, aluminumMat, panelCount * 2);
  bezelLongMesh.castShadow = true;
  bezelLongMesh.receiveShadow = true;

  const bezelSideMesh = new THREE.InstancedMesh(bezelSideGeo, aluminumMat, panelCount * 2);
  bezelSideMesh.castShadow = true;
  bezelSideMesh.receiveShadow = true;

  const clampsMesh = new THREE.InstancedMesh(clampGeo, clampMat, panelCount * 4);
  clampsMesh.castShadow = true;

  const railsMesh = new THREE.InstancedMesh(railGeo, galvanizedMat, panelCount * 2);
  railsMesh.castShadow = true;

  const postsMesh = new THREE.InstancedMesh(postGeo, galvanizedMat, panelCount * 4);
  postsMesh.castShadow = true;

  const bracesMesh = new THREE.InstancedMesh(braceGeo, galvanizedMat, panelCount * 2);
  bracesMesh.castShadow = true;

  const baseplatesMesh = new THREE.InstancedMesh(baseplateGeo, galvanizedMat, panelCount * 4);
  baseplatesMesh.castShadow = true;
  baseplatesMesh.receiveShadow = true;

  const boltsMesh = new THREE.InstancedMesh(boltGeo, clampMat, panelCount * 16);

  const jboxesMesh = new THREE.InstancedMesh(jboxGeo, clampMat, panelCount);

  const ballastMesh = new THREE.InstancedMesh(ballastGeo, concreteMat, panelCount * 4);
  ballastMesh.castShadow = true;
  ballastMesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const legOffsets: Array<[number, number]> = [
    [-0.64, -0.32],
    [0.64, -0.32],
    [-0.64, 0.32],
    [0.64, 0.32],
  ];
  const ballastTopY = padTopY + 0.094; // bottom sunk 0.006 into pad at 0.044 (zero Z-fighting)
  const baseplateHeight = 0.016;
  const baseplateCenterY = ballastTopY + baseplateHeight * 0.5;
  const boltOffsets: Array<[number, number]> = [
    [-0.056, -0.056],
    [0.056, -0.056],
    [-0.056, 0.056],
    [0.056, 0.056],
  ];

  const placeInPanel = (
    px: number,
    pz: number,
    localX: number,
    localY: number,
    localZ: number,
    rotX = tilt,
  ): void => {
    dummy.position.set(
      px + localX,
      midY + localY * cosT - localZ * sinT,
      pz + localY * sinT + localZ * cosT,
    );
    dummy.rotation.set(rotX, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
  };

  let pIdx = 0;
  let bezelLongIdx = 0;
  let bezelSideIdx = 0;
  let clampIdx = 0;
  let railIdx = 0;
  let postIdx = 0;
  let braceIdx = 0;
  let boltIdx = 0;
  let ballastIdx = 0;
  for (let r = 0; r < rows; r += 1) {
    const pz = -3.75 + r * 2.05;
    for (let c = 0; c < cols; c += 1) {
      const px = -5.3 + c * 2.22;

      // PV glass laminate shifted outward along positive panel normal
      placeInPanel(px, pz, 0, panelNormalOffset, 0);
      panelsMesh.setMatrixAt(pIdx, dummy.matrix);

      // Anodized aluminum backing tray shifted strictly below cell slab along negative normal
      placeInPanel(px, pz, 0, frameNormalOffset, 0);
      backingMesh.setMatrixAt(pIdx, dummy.matrix);

      // Raised mitered anodized aluminum perimeter frame around glass edges
      for (const side of [-1, 1]) {
        placeInPanel(px, pz, 0, bezelCenterY, side * (panelD * 0.5 + bezelW * 0.5));
        bezelLongMesh.setMatrixAt(bezelLongIdx++, dummy.matrix);

        placeInPanel(px, pz, side * (panelW * 0.5 + bezelW * 0.5), bezelCenterY, 0);
        bezelSideMesh.setMatrixAt(bezelSideIdx++, dummy.matrix);
      }

      // Dark anodized end/mid clamps gripping the aluminum frame along rail lines
      for (const sx of [-1, 1]) {
        for (const sz of [-0.32, 0.32]) {
          placeInPanel(px, pz, sx * (panelW * 0.5 + bezelW * 0.72), bezelCenterY + 0.025, sz);
          clampsMesh.setMatrixAt(clampIdx++, dummy.matrix);
        }
      }

      // Under-panel DC junction box tucked strictly beneath the backing tray
      placeInPanel(px, pz, 0, frameBottomLocalY - 0.022, -0.14);
      jboxesMesh.setMatrixAt(pIdx, dummy.matrix);

      // Two galvanized steel cross-rails (purlins) seated directly under the backing tray
      for (const localZ of [-0.32, 0.32]) {
        const railLocalY = frameBottomLocalY - railHeight * 0.5;
        placeInPanel(px, pz, 0, railLocalY, localZ);
        railsMesh.setMatrixAt(railIdx++, dummy.matrix);
      }

      // Four galvanized steel struts anchored via bolted baseplates on matte concrete ballast blocks
      const legBottomY = ballastTopY + baseplateHeight - 0.002;
      const rearTopBySide: Record<number, number> = {};
      const frontTopBySide: Record<number, number> = {};
      for (const [dx, dz] of legOffsets) {
        // Solve exact world Y of rail underside at world offset dz
        const localZ = (dz - railBottomLocalY * sinT) / cosT;
        const railUnderY = midY + railBottomLocalY * cosT - localZ * sinT;
        const legTopY = railUnderY + 0.024; // tucked cleanly inside rail without piercing glass
        const legHeight = Math.max(0.1, legTopY - legBottomY);

        if (dz < 0) {
          rearTopBySide[dx] = legTopY;
        } else {
          frontTopBySide[dx] = legTopY;
        }

        dummy.rotation.set(0, 0, 0);
        dummy.position.set(px + dx, (legBottomY + legTopY) * 0.5, pz + dz);
        dummy.scale.set(1, legHeight, 1);
        dummy.updateMatrix();
        postsMesh.setMatrixAt(postIdx, dummy.matrix);

        // Galvanized baseplate seated flush on top of concrete ballast block
        dummy.position.set(px + dx, baseplateCenterY, pz + dz);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        baseplatesMesh.setMatrixAt(postIdx, dummy.matrix);

        // Four stainless hex anchor bolts on baseplate corners
        for (const [bx, bz] of boltOffsets) {
          dummy.position.set(px + dx + bx, ballastTopY + baseplateHeight + 0.007, pz + dz + bz);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          boltsMesh.setMatrixAt(boltIdx++, dummy.matrix);
        }

        // Matte concrete ballast block sunk flush into gravel pad
        dummy.position.set(px + dx, ballastTopY - 0.05, pz + dz);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        ballastMesh.setMatrixAt(ballastIdx++, dummy.matrix);

        postIdx += 1;
      }

      // Diagonal galvanized cross-braces between rear and front legs per side
      for (const dx of [-0.64, 0.64]) {
        const yRear = (rearTopBySide[dx] ?? 0.6) - 0.14;
        const yFront = legBottomY + 0.11;
        const dy = yFront - yRear;
        const dz = 0.64;
        const braceLen = Math.hypot(dy, dz);
        dummy.position.set(px + dx, (yRear + yFront) * 0.5, pz);
        dummy.rotation.set(-Math.atan2(dy, dz), 0, 0);
        dummy.scale.set(1, 1, braceLen);
        dummy.updateMatrix();
        bracesMesh.setMatrixAt(braceIdx++, dummy.matrix);
      }

      pIdx += 1;
    }
  }
  panelsMesh.instanceMatrix.needsUpdate = true;
  backingMesh.instanceMatrix.needsUpdate = true;
  bezelLongMesh.instanceMatrix.needsUpdate = true;
  bezelSideMesh.instanceMatrix.needsUpdate = true;
  clampsMesh.instanceMatrix.needsUpdate = true;
  railsMesh.instanceMatrix.needsUpdate = true;
  postsMesh.instanceMatrix.needsUpdate = true;
  bracesMesh.instanceMatrix.needsUpdate = true;
  baseplatesMesh.instanceMatrix.needsUpdate = true;
  boltsMesh.instanceMatrix.needsUpdate = true;
  jboxesMesh.instanceMatrix.needsUpdate = true;
  ballastMesh.instanceMatrix.needsUpdate = true;
  root.add(
    panelsMesh,
    backingMesh,
    bezelLongMesh,
    bezelSideMesh,
    clampsMesh,
    railsMesh,
    postsMesh,
    bracesMesh,
    baseplatesMesh,
    boltsMesh,
    jboxesMesh,
    ballastMesh,
  );

  // Row-level galvanized steel trunk combiner conduits feeding main cable tray
  for (let r = 0; r < rows; r += 1) {
    const pz = -3.75 + r * 2.05;
    addPainted(new THREE.BoxGeometry(7.2, 0.045, 0.055), 0x76808a, galvanizedMat, -1.97, 0.24, pz - 0.36, 320 + r, false, true);
    addPainted(new THREE.BoxGeometry(0.055, 0.2, 0.055), 0x6c7680, galvanizedMat, 1.6, 0.14, pz - 0.36, 330 + r, false, true);
  }

  // 3. Low-poly rocky shore boulders (single InstancedMesh)
  const boulderRand = createRng(9907);
  const rockGeo = solidColorGeometry(new THREE.DodecahedronGeometry(0.65, 0), 0x7a7467, 0.06, 401);
  const rockSpots: Array<[number, number, number, number]> = [];
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * Math.PI * 2 + (boulderRand() - 0.5) * 0.24;
    const dist = 0.88 + boulderRand() * 0.14;
    const s = 0.55 + boulderRand() * 0.78;
    rockSpots.push([Math.cos(a) * 9.3 * dist, -0.32 + boulderRand() * 0.22, Math.sin(a) * 7.3 * dist, s]);
  }
  const bouldersMesh = new THREE.InstancedMesh(rockGeo, matteVertexMat, rockSpots.length);
  bouldersMesh.castShadow = true;
  bouldersMesh.receiveShadow = true;
  rockSpots.forEach(([x, y, z, s], i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(boulderRand() * 3, boulderRand() * 3, boulderRand() * 3);
    dummy.scale.set(s * (0.9 + boulderRand() * 0.4), s * 0.65, s * (0.85 + boulderRand() * 0.4));
    dummy.updateMatrix();
    bouldersMesh.setMatrixAt(i, dummy.matrix);
  });
  bouldersMesh.instanceMatrix.needsUpdate = true;
  root.add(bouldersMesh);

  // 4. Tiny inverter service hut (warm ivory + terracotta roof, facing solar farm)
  const hx = 4.6;
  const hz = 2.65;
  addPainted(new THREE.BoxGeometry(2.45, 0.16, 1.95), 0x7d7468, concreteMat, hx, 0.08, hz, 501);
  addPainted(new THREE.BoxGeometry(2.15, 1.56, 1.65), 0xeae1cf, matteVertexMat, hx, 0.94, hz, 502);
  // Subtle pitched terracotta shed roof overhanging front
  const hutRoof = addPainted(new THREE.BoxGeometry(2.58, 0.12, 2.08), 0x9b5342, matteVertexMat, hx, 1.79, hz, 503);
  hutRoof.rotation.x = 0.09;
  // Door facing -Z / solar array side
  addPainted(new THREE.BoxGeometry(0.68, 1.24, 0.07), 0x3b636b, metalVertexMat, hx - 0.36, 0.78, hz - 0.82, 504);
  // Louvered inverter vent, combiner cabinet & safety-orange breaker tag on front face
  addPainted(new THREE.BoxGeometry(0.55, 0.38, 0.06), 0x677078, galvanizedMat, hx + 0.52, 1.18, hz - 0.82, 505);
  addPainted(new THREE.BoxGeometry(0.32, 0.42, 0.1), 0x89929b, aluminumMat, hx - 0.92, 0.92, hz - 0.82, 506);
  addPainted(new THREE.BoxGeometry(0.12, 0.12, 0.03), 0xe85a20, matteVertexMat, hx - 0.92, 1.0, hz - 0.88, 507);
  // Window on +Z sunny side
  addPainted(new THREE.BoxGeometry(0.76, 0.44, 0.07), 0x2c485a, metalVertexMat, hx + 0.25, 1.14, hz + 0.82, 508);
  // Cable reel prop beside hut
  const reel = addPainted(new THREE.CylinderGeometry(0.28, 0.28, 0.28, 10), 0x9d7548, matteVertexMat, hx + 1.55, 0.28, hz - 0.25, 509);
  reel.rotation.z = Math.PI * 0.5;

  // Sparse olive shrubs tucked behind hut & far rim (keep solar rows unshaded)
  const shrubSpots: Array<[number, number, number]> = [
    [6.85, 0.38, 1.85],
    [6.35, 0.28, 3.1],
    [-7.35, 0.34, 1.55],
    [7.4, 0.32, -2.5],
  ];
  shrubSpots.forEach(([sx, sr, sz], idx) => {
    addPainted(new THREE.IcosahedronGeometry(sr, 0), idx % 2 === 0 ? 0x527542 : 0x62854b, matteVertexMat, sx, sr * 0.72, sz, 600 + idx, true, true, 0.05);
  });

  // 5. White wind turbine (static tower + nacelle; spinning rotor + pulsing beacon)
  const tx = 5.4;
  const tz = -2.25;
  const hubY = 5.95;

  addPainted(new THREE.CylinderGeometry(0.78, 0.96, 0.28, 8), 0x898276, matteVertexMat, tx, 0.14, tz, 701);
  addPainted(new THREE.CylinderGeometry(0.16, 0.34, hubY - 0.22, 12), 0xeeebe2, matteVertexMat, tx, 0.24 + (hubY - 0.22) * 0.5, tz, 702);
  // Nacelle body & safety-orange accent stripe
  addPainted(new THREE.BoxGeometry(0.48, 0.44, 0.98), 0xf2eee6, matteVertexMat, tx, hubY, tz - 0.08, 703);
  addPainted(new THREE.BoxGeometry(0.5, 0.09, 0.3), 0xff5a1f, matteVertexMat, tx, hubY + 0.02, tz - 0.26, 704);
  // Tiny aviation beacon on nacelle roof
  const beaconMesh = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), beaconMat);
  beaconMesh.position.set(tx, hubY + 0.28, tz - 0.34);
  root.add(beaconMesh);

  // Rotating 3-blade rotor merged into a single animated mesh
  const rotorGroup = new THREE.Group();
  rotorGroup.name = 'turbine-rotor';
  rotorGroup.position.set(tx, hubY, tz + 0.48);

  const hubConeGeo = solidColorGeometry(new THREE.ConeGeometry(0.22, 0.46, 10), 0xf4f1ea, 0.015, 710);
  hubConeGeo.rotateX(Math.PI * 0.5);
  const hubMesh = new THREE.Mesh(hubConeGeo, matteVertexMat);
  hubMesh.position.z = 0.12;
  hubMesh.castShadow = true;
  rotorGroup.add(hubMesh);

  const baseBladeGeo = buildTurbineBladeGeometry();
  for (let b = 0; b < 3; b += 1) {
    const blade = new THREE.Mesh(baseBladeGeo, matteVertexMat);
    blade.rotation.z = (b * Math.PI * 2) / 3;
    blade.castShadow = true;
    rotorGroup.add(blade);
  }
  mergeStaticGroup(rotorGroup);
  root.add(rotorGroup);

  // 6. Warm golden wheat patch (3 merged swaying strips along sunny south-west flank)
  const wheatGroups: THREE.Group[] = [];
  const wheatSpecs: Array<{ x: number; z: number; len: number; depth: number; count: number; seed: number }> = [
    { x: -3.2, z: 3.15, len: 6.2, depth: 1.05, count: 52, seed: 801 },
    { x: -3.6, z: 4.15, len: 5.8, depth: 1.05, count: 50, seed: 802 },
    { x: -2.6, z: 5.05, len: 4.4, depth: 0.9, count: 38, seed: 803 },
  ];

  // Warm soil base patch under wheat so the field reads lush even between blades
  addPainted(new THREE.BoxGeometry(6.6, 0.04, 3.05), 0x7b633c, matteVertexMat, -3.2, 0.02, 4.05, 800, false, true);

  for (const spec of wheatSpecs) {
    const wg = new THREE.Group();
    wg.position.set(spec.x, 0, spec.z);
    const wMesh = new THREE.Mesh(
      buildWheatRowGeometry(0, 0, spec.len, spec.depth, spec.count, spec.seed),
      doubleVertexMat,
    );
    wMesh.castShadow = false;
    wMesh.receiveShadow = true;
    wg.add(wMesh);
    root.add(wg);
    wheatGroups.push(wg);
  }

  // Merge all static terrain/hut/tower/shrub geometry by material
  mergeStaticGroup(staticGroup);

  // Smooth animation updater (turbine spin + beacon pulse + gentle wheat breeze)
  return (t: number): void => {
    rotorGroup.rotation.z = -t * 1.15;
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.8);
    beaconMat.emissiveIntensity = 0.35 + pulse * 1.15;
    for (let i = 0; i < wheatGroups.length; i += 1) {
      const wg = wheatGroups[i]!;
      wg.rotation.z = Math.sin(t * 1.4 + i * 0.85) * 0.045;
      wg.rotation.x = Math.cos(t * 1.1 + i * 0.6) * 0.02;
    }
  };
}
