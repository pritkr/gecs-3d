import { mergeStaticMeshes } from "./rigid";
import * as T from "three/webgpu";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// Prit — gallery references 01-02 (profile) and 05-01 (clothing).
// Facing -Z, approximately 1.72 m tall. No photographs are shipped.
type VisitorTexCache = {
  skinMap: T.CanvasTexture;
  skinBump: T.CanvasTexture;
  skinRough: T.CanvasTexture;
  hairMap: T.CanvasTexture;
  hairBump: T.CanvasTexture;
  hairRough: T.CanvasTexture;
  napeFadeMap: T.CanvasTexture;
  shirtMap: T.CanvasTexture;
  shirtBump: T.CanvasTexture;
  denimMap: T.CanvasTexture;
  denimBump: T.CanvasTexture;
  leatherBump: T.CanvasTexture;
  leatherRough: T.CanvasTexture;
  canvasBump: T.CanvasTexture;
  dialMap: T.CanvasTexture;
};

let texCache: VisitorTexCache | null = null;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  return [c, ctx];
}

function toTex(
  canvas: HTMLCanvasElement,
  srgb: boolean,
  rx = 1,
  ry = 1,
): T.CanvasTexture {
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function getTextures(): VisitorTexCache | null {
  if (typeof document === "undefined") return null;
  if (texCache) return texCache;

  const S = 256;
  const rng = mulberry32(20250412);

  // ---- Skin PBR (warm golden-brown undertone, micro-pore grain, subtle roughness variation) ----
  const [skC, skCtx] = makeCanvas(S);
  const [skB, skBCtx] = makeCanvas(S);
  const [skR, skRCtx] = makeCanvas(S);
  skCtx.fillStyle = "#ad714d";
  skCtx.fillRect(0, 0, S, S);
  skBCtx.fillStyle = "#808080";
  skBCtx.fillRect(0, 0, S, S);
  skRCtx.fillStyle = "#8f8f8f"; // ~0.56 roughness
  skRCtx.fillRect(0, 0, S, S);

  // Soft warm/olive subsurface-like blotches
  for (let i = 0; i < 90; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const r = 14 + rng() * 32;
    const warm = rng() > 0.45;
    const g = skCtx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, warm ? "rgba(212,138,98,0.08)" : "rgba(155,104,72,0.07)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    skCtx.fillStyle = g;
    skCtx.fillRect(x - r, y - r, r * 2, r * 2);

    const rg = skRCtx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, warm ? "rgba(122,122,122,0.14)" : "rgba(168,168,168,0.12)");
    rg.addColorStop(1, "rgba(0,0,0,0)");
    skRCtx.fillStyle = rg;
    skRCtx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Micro-pores
  for (let i = 0; i < 1900; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const v = rng() > 0.5 ? 255 : 0;
    const a = 0.03 + rng() * 0.04;
    skCtx.fillStyle = `rgba(${v === 0 ? "112,68,42" : "238,190,152"},${a})`;
    skCtx.fillRect(x, y, 1.4, 1.4);
    skBCtx.fillStyle = `rgba(${v},${v},${v},${a * 2.1})`;
    skBCtx.fillRect(x, y, 1.3, 1.3);
  }

  // ---- Hair PBR (fine dark wavy strand streaks + natural sheen roughness variation) ----
  const [hC, hCtx] = makeCanvas(S);
  const [hB, hBCtx] = makeCanvas(S);
  const [hR, hRCtx] = makeCanvas(S);
  hCtx.fillStyle = "#141212";
  hCtx.fillRect(0, 0, S, S);
  hBCtx.fillStyle = "#6e6e6e";
  hBCtx.fillRect(0, 0, S, S);
  hRCtx.fillStyle = "#767676"; // ~0.46
  hRCtx.fillRect(0, 0, S, S);

  for (let i = 0; i < 520; i++) {
    const x0 = rng() * S;
    const amp = 2.5 + rng() * 4.5;
    const freq = 0.025 + rng() * 0.03;
    const phase = rng() * Math.PI * 2;
    const bright = 16 + Math.floor(rng() * 34);
    const bump = 75 + Math.floor(rng() * 145);
    const rough = 78 + Math.floor(rng() * 90);

    hCtx.strokeStyle = `rgba(${bright + 4},${bright},${bright - 1},0.48)`;
    hCtx.lineWidth = 0.8 + rng() * 1.4;
    hBCtx.strokeStyle = `rgba(${bump},${bump},${bump},0.45)`;
    hBCtx.lineWidth = hCtx.lineWidth;
    hRCtx.strokeStyle = `rgba(${rough},${rough},${rough},0.38)`;
    hRCtx.lineWidth = hCtx.lineWidth * 1.1;

    hCtx.beginPath();
    hBCtx.beginPath();
    hRCtx.beginPath();
    for (let y = 0; y <= S; y += 8) {
      const x = x0 + Math.sin(y * freq + phase) * amp;
      if (y === 0) {
        hCtx.moveTo(x, y);
        hBCtx.moveTo(x, y);
        hRCtx.moveTo(x, y);
      } else {
        hCtx.lineTo(x, y);
        hBCtx.lineTo(x, y);
        hRCtx.lineTo(x, y);
      }
    }
    hCtx.stroke();
    hBCtx.stroke();
    hRCtx.stroke();
  }

  // ---- Nape hair-fade gradient texture (smooth wavy dark hair -> skin tone) ----
  const [nfC, nfCtx] = makeCanvas(S);
  const nfGrad = nfCtx.createLinearGradient(0, 0, 0, S);
  nfGrad.addColorStop(0.0, "#141212");
  nfGrad.addColorStop(0.32, "#1c1816");
  nfGrad.addColorStop(0.55, "#362a23");
  nfGrad.addColorStop(0.76, "#78533d");
  nfGrad.addColorStop(0.92, "#bc8660");
  nfGrad.addColorStop(1.0, "#c48d66");
  nfCtx.fillStyle = nfGrad;
  nfCtx.fillRect(0, 0, S, S);
  // Fine tapered vertical follicle/strand streaks fading out toward nape
  for (let i = 0; i < 420; i++) {
    const x = rng() * S;
    const len = S * (0.28 + rng() * 0.56);
    const bright = 14 + Math.floor(rng() * 28);
    const sg = nfCtx.createLinearGradient(0, 0, 0, len);
    sg.addColorStop(0, `rgba(${bright},${bright - 2},${bright - 3},0.55)`);
    sg.addColorStop(0.65, `rgba(${bright + 12},${bright + 4},${bright},0.26)`);
    sg.addColorStop(1, "rgba(196,141,102,0)");
    nfCtx.strokeStyle = sg;
    nfCtx.lineWidth = 0.9 + rng() * 1.3;
    nfCtx.beginPath();
    nfCtx.moveTo(x, 0);
    nfCtx.lineTo(x + (rng() - 0.5) * 4, len);
    nfCtx.stroke();
  }

  // ---- Shirt fabric PBR (crisp cotton twill/linen micro-weave + subtle slub shading) ----
  const [shC, shCtx] = makeCanvas(S);
  const [shB, shBCtx] = makeCanvas(S);
  shCtx.fillStyle = "#e6d7bd";
  shCtx.fillRect(0, 0, S, S);
  shBCtx.fillStyle = "#808080";
  shBCtx.fillRect(0, 0, S, S);

  for (let y = 0; y < S; y += 2) {
    const tone = (rng() - 0.5) * 8;
    shCtx.fillStyle = tone > 0 ? `rgba(255,248,232,${tone / 140})` : `rgba(110,92,66,${-tone / 140})`;
    shCtx.fillRect(0, y, S, 1);
    shBCtx.fillStyle = y % 4 === 0 ? "rgba(215,215,215,0.22)" : "rgba(65,65,65,0.20)";
    shBCtx.fillRect(0, y, S, 1);
  }
  for (let x = 0; x < S; x += 2) {
    const tone = (rng() - 0.5) * 8;
    shCtx.fillStyle = tone > 0 ? `rgba(255,248,232,${tone / 155})` : `rgba(105,88,62,${-tone / 155})`;
    shCtx.fillRect(x, 0, 1, S);
    shBCtx.fillStyle = x % 4 === 0 ? "rgba(205,205,205,0.18)" : "rgba(70,70,70,0.18)";
    shBCtx.fillRect(x, 0, 1, S);
  }
  // Faint linen slub threads
  for (let i = 0; i < 65; i++) {
    const y = rng() * S;
    shCtx.fillStyle = "rgba(145,126,98,0.09)";
    shCtx.fillRect(0, y, S, 1 + rng() * 1.2);
  }

  // ---- Denim jeans PBR (diagonal indigo/light-wash twill weave + subtle fade & stitch) ----
  const [dC, dCtx] = makeCanvas(S);
  const [dB, dBCtx] = makeCanvas(S);
  dCtx.fillStyle = "#b8bbaf";
  dCtx.fillRect(0, 0, S, S);
  dBCtx.fillStyle = "#7c7c7c";
  dBCtx.fillRect(0, 0, S, S);

  // Subtle vertical wash fade
  const fade = dCtx.createLinearGradient(0, 0, S, 0);
  fade.addColorStop(0, "rgba(70,94,132,0.16)");
  fade.addColorStop(0.5, "rgba(210,224,242,0.16)");
  fade.addColorStop(1, "rgba(70,94,132,0.16)");
  dCtx.fillStyle = fade;
  dCtx.fillRect(0, 0, S, S);

  // Diagonal 3x1 twill
  for (let i = -S; i < S * 2; i += 3) {
    dCtx.strokeStyle = i % 6 === 0 ? "rgba(225,235,248,0.16)" : "rgba(58,82,120,0.18)";
    dCtx.lineWidth = 1.2;
    dCtx.beginPath();
    dCtx.moveTo(i, 0);
    dCtx.lineTo(i - S, S);
    dCtx.stroke();

    dBCtx.strokeStyle = i % 6 === 0 ? "rgba(215,215,215,0.28)" : "rgba(52,52,52,0.26)";
    dBCtx.lineWidth = 1.1;
    dBCtx.beginPath();
    dBCtx.moveTo(i, 0);
    dBCtx.lineTo(i - S, S);
    dBCtx.stroke();
  }
  // Vertical warp slubs
  for (let i = 0; i < 160; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const h = 18 + rng() * 64;
    dCtx.fillStyle = rng() > 0.5 ? "rgba(218,230,245,0.11)" : "rgba(54,76,112,0.11)";
    dCtx.fillRect(x, y, 1.2, h);
  }

  // ---- Leather PBR (pebbled matte grain for belt & sneaker accents) ----
  const [lB, lBCtx] = makeCanvas(S);
  const [lR, lRCtx] = makeCanvas(S);
  lBCtx.fillStyle = "#787878";
  lBCtx.fillRect(0, 0, S, S);
  lRCtx.fillStyle = "#6e6e6e";
  lRCtx.fillRect(0, 0, S, S);
  for (let i = 0; i < 950; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const r = 1.2 + rng() * 2.8;
    const shade = 95 + Math.floor(rng() * 110);
    lBCtx.fillStyle = `rgba(${shade},${shade},${shade},0.28)`;
    lBCtx.beginPath();
    lBCtx.arc(x, y, r, 0, Math.PI * 2);
    lBCtx.fill();
    const rShade = 72 + Math.floor(rng() * 90);
    lRCtx.fillStyle = `rgba(${rShade},${rShade},${rShade},0.22)`;
    lRCtx.beginPath();
    lRCtx.arc(x, y, r, 0, Math.PI * 2);
    lRCtx.fill();
  }

  // ---- Canvas/suede bump for sneakers ----
  const [cvB, cvBCtx] = makeCanvas(S);
  cvBCtx.fillStyle = "#808080";
  cvBCtx.fillRect(0, 0, S, S);
  for (let i = 0; i < 2400; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const v = rng() > 0.5 ? 210 : 50;
    cvBCtx.fillStyle = `rgba(${v},${v},${v},0.16)`;
    cvBCtx.fillRect(x, y, 2, 2);
  }

  // ---- Watch dial texture (subtle hour ticks + crisp dark face + thin hands) ----
  const [wC, wCtx] = makeCanvas(128);
  wCtx.fillStyle = "#0e1116";
  wCtx.fillRect(0, 0, 128, 128);
  const cx = 64;
  const cy = 64;
  wCtx.strokeStyle = "#3a404c";
  wCtx.lineWidth = 4;
  wCtx.beginPath();
  wCtx.arc(cx, cy, 56, 0, Math.PI * 2);
  wCtx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r0 = i % 3 === 0 ? 41 : 46;
    const r1 = 52;
    wCtx.strokeStyle = i % 3 === 0 ? "#d7d2c6" : "#8890a0";
    wCtx.lineWidth = i % 3 === 0 ? 3 : 1.5;
    wCtx.beginPath();
    wCtx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    wCtx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    wCtx.stroke();
  }
  // Minimal watch hands (10:10 aesthetic)
  wCtx.strokeStyle = "#eae5dc";
  wCtx.lineCap = "round";
  wCtx.lineWidth = 3;
  wCtx.beginPath();
  wCtx.moveTo(cx, cy);
  wCtx.lineTo(cx - 19, cy - 12);
  wCtx.stroke();
  wCtx.lineWidth = 2;
  wCtx.beginPath();
  wCtx.moveTo(cx, cy);
  wCtx.lineTo(cx + 25, cy - 18);
  wCtx.stroke();
  wCtx.fillStyle = "#c8a462";
  wCtx.beginPath();
  wCtx.arc(cx, cy, 3.2, 0, Math.PI * 2);
  wCtx.fill();

  // Build atomically: if anything throws, dispose every texture already created
  // so a failed cache build never leaves orphan GPU textures behind.
  const created: T.CanvasTexture[] = [];
  const track = (t: T.CanvasTexture) => {
    created.push(t);
    return t;
  };
  try {
    const cache: VisitorTexCache = {
      skinMap: track(toTex(skC, true, 1, 1)),
      skinBump: track(toTex(skB, false, 1, 1)),
      skinRough: track(toTex(skR, false, 1, 1)),
      hairMap: track(toTex(hC, true, 2, 2)),
      hairBump: track(toTex(hB, false, 2, 2)),
      hairRough: track(toTex(hR, false, 2, 2)),
      napeFadeMap: track(toTex(nfC, true, 1, 1)),
      shirtMap: track(toTex(shC, true, 2.2, 2.2)),
      shirtBump: track(toTex(shB, false, 2.2, 2.2)),
      denimMap: track(toTex(dC, true, 2, 2.4)),
      denimBump: track(toTex(dB, false, 2, 2.4)),
      leatherBump: track(toTex(lB, false, 2, 1)),
      leatherRough: track(toTex(lR, false, 2, 1)),
      canvasBump: track(toTex(cvB, false, 2, 2)),
      dialMap: track(toTex(wC, true, 1, 1)),
    };
    texCache = cache;
    return cache;
  } catch (err) {
    for (const t of created) t.dispose();
    throw err;
  }
}

/** Vertex-sculpted male head geometry (cranium fullness, flatter temples, cheekbones, stronger jaw taper). */
function createHeadGeo(): T.BufferGeometry {
  const g = new T.SphereGeometry(0.5, 28, 22);
  const pos = g.attributes.position as T.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const ax = Math.abs(x);
    // y in [-0.5, 0.5]; z < 0 is front (face)
    if (y < 0) {
      const t = Math.min(1, -y * 2); // 0 equator -> 1 chin
      // Defined mandible/gonion angle mid-jaw tapering cleanly into a masculine chin
      const gonion = Math.exp(-Math.pow((t - 0.50) / 0.16, 2)) * Math.max(0, 1 - Math.abs(z) * 1.4);
      const jawTaper = 1 - t * 0.29 + Math.sin(t * Math.PI) * 0.035 + gonion * 0.055;
      x *= jawTaper;
      // Pull chin forward slightly (-Z) and flatten back neck area
      if (z < 0) {
        // Subtle cheekbone fullness high on the mid-face
        const cheek = Math.exp(-Math.pow((t - 0.16) / 0.14, 2)) * Math.exp(-Math.pow((ax - 0.28) / 0.14, 2));
        z *= 1 + (1 - t * 0.4) * 0.06;
        z -= Math.pow(t, 1.38) * 0.065 + cheek * 0.030;
      } else {
        z *= 1 - t * 0.28;
      }
    } else {
      const t = y * 2; // 0 equator -> 1 crown
      // Subtle flatter sides at temples
      const temple = Math.exp(-Math.pow((t - 0.26) / 0.20, 2)) * (z < 0.08 ? 1 : 0.4);
      x *= 1 - Math.sin(t * Math.PI) * 0.04 - temple * 0.035;
      if (z > 0) {
        // Natural occiput fullness
        z *= 1 + Math.sin(t * Math.PI) * 0.065;
      } else {
        // Subtle brow ridge projection with slight eye-socket recess directly beneath
        const brow = Math.exp(-Math.pow((t - 0.20) / 0.14, 2));
        const socket = Math.exp(-Math.pow((t - 0.05) / 0.11, 2)) * Math.exp(-Math.pow((ax - 0.18) / 0.13, 2));
        z -= brow * 0.030 - socket * 0.022;
      }
    }
    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

/** Tapered LatheGeometry limb helper (y goes from 0 at top to -length at bottom). */
function createLatheLimb(
  profile: Array<[number, number]>, // [radius, y]
  radialSegs = 16,
): T.LatheGeometry {
  const pts = [...profile]
    .sort((a, b) => a[1] - b[1])
    .map(([r, y]) => new T.Vector2(r, y));
  const geo = new T.LatheGeometry(pts, radialSegs);
  geo.computeVertexNormals();
  return geo;
}

export function visitor() {
  const tex = getTextures();

  const root = new T.Group(),
    torso = new T.Group(),
    breath = new T.Group(),
    head = new T.Group();
  root.name = "Prit";
  root.add(torso);
  torso.add(breath);
  breath.add(head);
  head.position.set(0, 1.438, -.009);

  const mat = {
    skin: new T.MeshPhysicalMaterial({
      color: tex ? 0xffffff : 0xc48d66,
      map: tex?.skinMap ?? null,
      bumpMap: tex?.skinBump ?? null,
      bumpScale: 0.0022,
      roughnessMap: tex?.skinRough ?? null,
      roughness: 0.50,
      metalness: 0.0,
      sheen: 0.32,
      sheenRoughness: 0.62,
      sheenColor: new T.Color(0xffe0c8),
      clearcoat: 0.12,
      clearcoatRoughness: 0.42,
    }),
    beard: new T.MeshStandardMaterial({
      color: 0x191614,
      bumpMap: tex?.hairBump ?? null,
      bumpScale: 0.007,
      roughness: 0.92,
      metalness: 0.0,
    }),
    stubble: new T.MeshStandardMaterial({
      color: 0x48352a,
      bumpMap: tex?.skinBump ?? null,
      bumpScale: 0.0035,
      roughness: 0.86,
      metalness: 0.0,
    }),
    brow: new T.MeshStandardMaterial({
      color: 0x1e1916,
      bumpMap: tex?.hairBump ?? null,
      bumpScale: 0.0045,
      roughness: 0.90,
      metalness: 0.0,
    }),
    lip: new T.MeshStandardMaterial({
      color: 0x9b6250,
      bumpMap: tex?.skinBump ?? null,
      bumpScale: 0.0018,
      roughness: 0.56,
      metalness: 0.0,
    }),
    lipLine: new T.MeshStandardMaterial({
      color: 0x5c3528,
      roughness: 0.78,
      metalness: 0.0,
    }),
    hair: new T.MeshStandardMaterial({
      color: tex ? 0xffffff : 0x161414,
      map: tex?.hairMap ?? null,
      bumpMap: tex?.hairBump ?? null,
      bumpScale: 0.012,
      roughnessMap: tex?.hairRough ?? null,
      roughness: 0.72,
      metalness: 0.08,
    }),
    hairFade: new T.MeshStandardMaterial({
      color: 0x241f1d,
      bumpMap: tex?.hairBump ?? null,
      bumpScale: 0.0055,
      roughness: 0.74,
      metalness: 0.04,
    }),
    hairFadeLow: new T.MeshStandardMaterial({
      color: 0x42332b,
      bumpMap: tex?.skinBump ?? null,
      bumpScale: 0.0032,
      roughness: 0.80,
      metalness: 0.02,
    }),
    napeFade: new T.MeshStandardMaterial({
      color: tex ? 0xffffff : 0x3b2d25,
      map: tex?.napeFadeMap ?? null,
      bumpMap: tex?.hairBump ?? null,
      bumpScale: 0.0045,
      roughness: 0.78,
      metalness: 0.02,
    }),
    shirt: new T.MeshStandardMaterial({
      color: tex ? 0xffffff : 0xcfbe9e,
      map: tex?.shirtMap ?? null,
      bumpMap: tex?.shirtBump ?? null,
      bumpScale: 0.0055,
      roughness: 0.92,
      metalness: 0.0,
    }),
    shirtShade: new T.MeshStandardMaterial({
      color: tex ? 0xeae0ca : 0xb8a585,
      map: tex?.shirtMap ?? null,
      bumpMap: tex?.shirtBump ?? null,
      bumpScale: 0.006,
      roughness: 0.94,
      metalness: 0.0,
    }),
    button: new T.MeshStandardMaterial({
      color: 0xede5d4,
      roughness: 0.28,
      metalness: 0.12,
    }),
    denim: new T.MeshStandardMaterial({
      color: tex ? 0xffffff : 0x8eaad1,
      map: tex?.denimMap ?? null,
      bumpMap: tex?.denimBump ?? null,
      bumpScale: 0.0075,
      roughness: 0.95,
      metalness: 0.0,
    }),
    denimCuff: new T.MeshStandardMaterial({
      color: tex ? 0xdfe6f0 : 0x7b98bf,
      map: tex?.denimMap ?? null,
      bumpMap: tex?.denimBump ?? null,
      bumpScale: 0.0085,
      roughness: 0.96,
      metalness: 0.0,
    }),
    belt: new T.MeshPhysicalMaterial({
      color: 0x221a16,
      bumpMap: tex?.leatherBump ?? null,
      bumpScale: 0.004,
      roughnessMap: tex?.leatherRough ?? null,
      roughness: 0.62,
      metalness: 0.08,
      clearcoat: 0.24,
      clearcoatRoughness: 0.36,
    }),
    buckle: new T.MeshStandardMaterial({
      color: 0xc9a562,
      roughness: 0.20,
      metalness: 0.92,
    }),
    watchStrap: new T.MeshStandardMaterial({
      color: 0x151619,
      bumpMap: tex?.leatherBump ?? null,
      bumpScale: 0.003,
      roughness: 0.68,
      metalness: 0.08,
    }),
    watchCase: new T.MeshStandardMaterial({
      color: 0x181a1f,
      roughness: 0.28,
      metalness: 0.62,
    }),
    watchDial: new T.MeshPhysicalMaterial({
      color: tex ? 0xffffff : 0x101318,
      map: tex?.dialMap ?? null,
      roughness: 0.06,
      metalness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    }),
    shoeGrey: new T.MeshStandardMaterial({
      color: 0x67635f,
      bumpMap: tex?.canvasBump ?? null,
      bumpScale: 0.0045,
      roughness: 0.80,
      metalness: 0.02,
    }),
    shoeDark: new T.MeshStandardMaterial({
      color: 0x201f22,
      bumpMap: tex?.leatherBump ?? null,
      bumpScale: 0.004,
      roughness: 0.48,
      metalness: 0.08,
    }),
    shoeRed: new T.MeshStandardMaterial({
      color: 0xb22828,
      bumpMap: tex?.leatherBump ?? null,
      bumpScale: 0.003,
      roughness: 0.38,
      metalness: 0.08,
    }),
    sole: new T.MeshStandardMaterial({
      color: 0xe2ddd2,
      bumpMap: tex?.canvasBump ?? null,
      bumpScale: 0.002,
      roughness: 0.82,
      metalness: 0.0,
    }),
    soleEdge: new T.MeshStandardMaterial({
      color: 0xc9c2b5,
      roughness: 0.88,
      metalness: 0.0,
    }),
    lace: new T.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.9,
      metalness: 0.0,
    }),
  };

  const sphereGeo = new T.SphereGeometry(0.5, 20, 14);
  const smallSphereGeo = new T.SphereGeometry(0.5, 12, 10);
  const capsuleGeo = new T.CapsuleGeometry(0.5, 0.5, 8, 16);
  const smallCapsuleGeo = new T.CapsuleGeometry(0.5, 0.5, 4, 12);
  const boxGeo = new RoundedBoxGeometry(1, 1, 1, 2, 0.22);
  const headGeo = createHeadGeo();

  // Reusable anatomical lathe geometries
  const upperArmGeo = createLatheLimb([
    [0.056, 0.02],
    [0.062, -0.02],
    [0.058, -0.085],
    [0.054, -0.155],
    [0.052, -0.215],
  ]);
  const sleeveCuffGeo = createLatheLimb([
    [0.056, 0.0],
    [0.063, -0.008],
    [0.064, -0.024],
    [0.058, -0.036],
  ]);
  const forearmGeo = createLatheLimb([
    [0.044, 0.0],
    [0.048, -0.04],
    [0.046, -0.09],
    [0.038, -0.16],
    [0.033, -0.225],
    [0.031, -0.26],
  ]);
  const thighGeo = createLatheLimb([
    [0.088, 0.03],
    [0.092, -0.05],
    [0.087, -0.18],
    [0.077, -0.32],
    [0.069, -0.43],
  ]);
  const calfGeo = createLatheLimb([
    [0.068, 0.02],
    [0.072, -0.08],
    [0.070, -0.17],
    [0.063, -0.28],
    [0.060, -0.35],
    [0.064, -0.365], // slight straight-leg cuff hem flare
  ]);
  const shirtTorsoGeo = createLatheLimb(
    [
      [0.082, 0.0], // neck opening
      [0.145, -0.028], // sloped traps
      [0.196, -0.068], // broad athletic shoulders
      [0.188, -0.14], // chest
      [0.171, -0.24], // mid torso
      [0.160, -0.34], // tapered waist
      [0.166, -0.425], // hem resting cleanly over belt
    ],
    22,
  );
  // Flatten shirt torso Z depth slightly and sculpt realistic shoulder blades,
  // subtle thoracic spine furrow, and natural back-drape above the hem.
  shirtTorsoGeo.scale(1.06, 1.0, 0.68);
  {
    const sPos = shirtTorsoGeo.attributes.position as T.BufferAttribute;
    for (let i = 0; i < sPos.count; i++) {
      const x = sPos.getX(i);
      const y = sPos.getY(i);
      let z = sPos.getZ(i);
      if (z > 0) {
        // Back torso (z > 0): y in [0, -0.425]
        const ax = Math.abs(x);
        const bladeY = Math.exp(-Math.pow((y + 0.145) / 0.075, 2));
        const bladeX = Math.exp(-Math.pow((ax - 0.088) / 0.052, 2));
        const spine = Math.exp(-Math.pow(ax / 0.028, 2)) * Math.exp(-Math.pow((y + 0.21) / 0.13, 2));
        const drape = Math.exp(-Math.pow((y + 0.36) / 0.055, 2)) * (1 - Math.min(1, ax / 0.18));
        z += bladeY * bladeX * 0.011 - spine * 0.0085 + drape * 0.0055;
        sPos.setZ(i, z);
      }
    }
    sPos.needsUpdate = true;
  }
  shirtTorsoGeo.computeVertexNormals();

  function addMesh(
    parent: T.Group,
    geo: T.BufferGeometry,
    material: T.Material,
    x: number,
    y: number,
    z: number,
    sx = 1,
    sy = 1,
    sz = 1,
  ) {
    const mesh = new T.Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function part(
    parent: T.Group,
    material: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    shape: "sphere" | "box" | "capsule" | "smallSphere" | "smallCapsule" = "box",
  ) {
    const geo =
      shape === "sphere"
        ? sphereGeo
        : shape === "smallSphere"
          ? smallSphereGeo
          : shape === "capsule"
            ? capsuleGeo
            : shape === "smallCapsule"
              ? smallCapsuleGeo
              : boxGeo;
    return addMesh(parent, geo, material, x, y, z, w, h, d);
  }

  // ---- Pelvis / light-wash denim waist, belt loops & textured leather belt ----
  part(torso, mat.denim, 0, 0.892, 0, 0.354, 0.211, 0.25, "sphere");
  part(torso, mat.denimCuff, 0, 0.888, -0.115, 0.022, 0.140, 0.012, "box"); // fly seam
  part(torso, mat.belt, 0, 0.966, -0.002, 0.342, 0.032, 0.238, "box");
  // Beveled brass buckle frame + tongue
  part(torso, mat.buckle, 0, 0.966, -0.123, 0.050, 0.035, 0.014, "box");
  part(torso, mat.belt, 0, 0.966, -0.127, 0.030, 0.021, 0.008, "box");
  part(torso, mat.buckle, 0, 0.966, -0.130, 0.008, 0.026, 0.007, "box");
  // 5 belt loops
  for (const [lx, lz] of [
    [-0.095, -0.117],
    [0.095, -0.117],
    [-0.168, 0],
    [0.168, 0],
    [0, 0.118],
  ] as const) {
    part(torso, mat.denimCuff, lx, 0.966, lz, 0.016, 0.042, 0.012, "box");
  }

  // ---- Athletic male torso: sculpted sand-beige rolled-sleeve button-up shirt ----
  addMesh(breath, shirtTorsoGeo, mat.shirt, 0, 1.402, 0);
  // Subtle chest contour fullness & tailored back shoulder blade / yoke detail
  for (const s of [-1, 1] as const) {
    part(breath, mat.shirt, s * 0.078, 1.248, -0.078, 0.148, 0.128, 0.092, "sphere");
    // Deltoid shoulder seam cap
    part(breath, mat.shirt, s * 0.186, 1.334, 0.004, 0.118, 0.120, 0.134, "sphere");
    // Subtle rear shoulder blade seam cap blend
    part(breath, mat.shirt, s * 0.138, 1.326, 0.064, 0.118, 0.088, 0.086, "sphere");
  }
  // Tailored horizontal back yoke seam curving cleanly shoulder-to-shoulder
  const backYokeCurve = new T.CatmullRomCurve3([
    new T.Vector3(-0.182, 1.318, 0.052),
    new T.Vector3(-0.098, 1.324, 0.112),
    new T.Vector3(0.0, 1.326, 0.120),
    new T.Vector3(0.098, 1.324, 0.112),
    new T.Vector3(0.182, 1.318, 0.052),
  ]);
  const backYokeMesh = new T.Mesh(
    new T.TubeGeometry(backYokeCurve, 18, 0.0038, 6, false),
    mat.shirtShade,
  );
  backYokeMesh.receiveShadow = true;
  breath.add(backYokeMesh);

  // Subtle center back box-pleat / vertical seam crease below yoke
  const centerCreaseCurve = new T.CatmullRomCurve3([
    new T.Vector3(0.0, 1.324, 0.120),
    new T.Vector3(0.0, 1.245, 0.121),
    new T.Vector3(0.0, 1.135, 0.112),
    new T.Vector3(0.0, 1.022, 0.106),
  ]);
  const centerCrease = new T.Mesh(
    new T.TubeGeometry(centerCreaseCurve, 14, 0.0036, 6, false),
    mat.shirtShade,
  );
  centerCrease.receiveShadow = true;
  breath.add(centerCrease);

  // Crisp lower shirt hem
  part(breath, mat.shirtShade, 0, 0.986, 0, 0.348, 0.028, 0.222, "box");
  // Front button placket + 5 pearl buttons
  part(breath, mat.shirtShade, 0, 1.186, -0.124, 0.029, 0.402, 0.014, "box");
  for (let i = 0; i < 5; i++) {
    part(breath, mat.button, 0, 1.332 - i * 0.072, -0.132, 0.010, 0.010, 0.007, "smallSphere");
  }
  // Left chest flap pocket
  part(breath, mat.shirtShade, -0.094, 1.236, -0.116, 0.092, 0.098, 0.014, "box");
  part(breath, mat.shirt, -0.094, 1.270, -0.120, 0.096, 0.030, 0.014, "box");
  part(breath, mat.button, -0.094, 1.258, -0.128, 0.008, 0.008, 0.006, "smallSphere");

  // Open spread collar + smooth curved rear collar stand & yoke transition
  // Rear collar stand wrapping seamlessly around the neck
  const collarStand = new T.Mesh(
    new T.TorusGeometry(0.068, 0.014, 8, 16, Math.PI * 1.48),
    mat.shirtShade,
  );
  collarStand.position.set(0, 1.414, 0.008);
  collarStand.rotation.x = Math.PI / 2 + 0.14;
  collarStand.rotation.z = Math.PI * 0.76;
  collarStand.castShadow = true;
  collarStand.receiveShadow = true;
  breath.add(collarStand);

  // Folded outer shirt collar rim resting smoothly onto the upper yoke
  const collarFold = new T.Mesh(
    new T.TorusGeometry(0.080, 0.015, 8, 16, Math.PI * 1.56),
    mat.shirt,
  );
  collarFold.position.set(0, 1.402, 0.011);
  collarFold.rotation.x = Math.PI / 2 + 0.18;
  collarFold.rotation.z = Math.PI * 0.72;
  collarFold.castShadow = true;
  collarFold.receiveShadow = true;
  breath.add(collarFold);

  // Soft shoulder-to-collar slope (trapezius seam blend)
  part(breath, mat.shirt, 0, 1.384, 0.012, 0.214, 0.048, 0.156, "sphere");
  for (const s of [-1, 1] as const) {
    const col = part(breath, mat.shirt, s * 0.056, 1.408, -0.068, 0.064, 0.044, 0.072, "box");
    col.rotation.z = -s * 0.46;
    col.rotation.y = s * 0.26;
    // Crisp folded collar underside shadow edge for cloth depth
    const colUnder = part(breath, mat.shirtShade, s * 0.056, 1.401, -0.071, 0.062, 0.014, 0.068, "box");
    colUnder.rotation.z = -s * 0.46;
    colUnder.rotation.y = s * 0.26;
  }
  part(breath, mat.skin, 0, 1.444, 0.004, 0.106, 0.102, 0.108, "capsule");
  part(breath, mat.skin, 0, 1.392, -0.056, 0.094, 0.078, 0.074, "sphere");

  // ---- Realistic sculpted male head, strong jaw, neat beard ----
  part(head, mat.skin, 0, 0.026, 0.002, 0.112, 0.132, 0.114, "capsule");
  // Vertex-sculpted cranium & jaw
  addMesh(head, headGeo, mat.skin, 0, 0.134, -0.012, 0.184, 0.236, 0.204);

  // Subtle sculpted ears with outer rim & natural tilt
  for (const s of [-1, 1] as const) {
    const ear = part(head, mat.skin, s * 0.092, 0.126, 0.006, 0.020, 0.054, 0.032, "smallSphere");
    ear.rotation.z = -s * 0.14;
    ear.rotation.y = s * 0.18;
    const lobe = part(head, mat.skin, s * 0.089, 0.105, 0.006, 0.016, 0.020, 0.022, "smallSphere");
    lobe.rotation.z = -s * 0.1;
  }

  // Natural sculpted nose (bridge + rounded tip + subtle nostril wings)
  const noseBridge = part(head, mat.skin, 0, 0.128, -0.108, 0.020, 0.048, 0.030, "smallCapsule");
  noseBridge.rotation.x = 0.26;
  part(head, mat.skin, 0, 0.108, -0.120, 0.024, 0.020, 0.024, "smallSphere");
  for (const s of [-1, 1] as const) {
    part(head, mat.skin, s * 0.013, 0.105, -0.114, 0.014, 0.013, 0.018, "smallSphere");
  }

  // Subtle natural lip contour & parting line underneath moustache
  part(head, mat.lip, 0, 0.074, -0.106, 0.040, 0.008, 0.014, "smallCapsule");
  part(head, mat.lip, 0, 0.067, -0.104, 0.036, 0.009, 0.015, "smallCapsule");
  part(head, mat.lipLine, 0, 0.071, -0.110, 0.034, 0.003, 0.006, "box");

  // Neat trimmed black beard, subtle cheek stubble & tapered moustache
  part(head, mat.beard, 0, 0.046, -0.068, 0.126, 0.058, 0.104, "sphere");
  part(head, mat.beard, 0, 0.056, -0.102, 0.054, 0.021, 0.026, "sphere"); // chin fullness
  part(head, mat.beard, 0, 0.060, -0.105, 0.016, 0.014, 0.014, "smallSphere"); // subtle soul patch
  for (const s of [-1, 1] as const) {
    // Tapered curved moustache wings framing upper lip naturally
    const stacheCurve = new T.CatmullRomCurve3([
      new T.Vector3(s * 0.003, 0.085, -0.114),
      new T.Vector3(s * 0.018, 0.084, -0.111),
      new T.Vector3(s * 0.031, 0.077, -0.102),
    ]);
    const stacheMesh = new T.Mesh(
      new T.TubeGeometry(stacheCurve, 8, 0.0062, 6, false),
      mat.beard,
    );
    stacheMesh.castShadow = true;
    head.add(stacheMesh);

    const jawBeard = part(head, mat.beard, s * 0.060, 0.078, -0.042, 0.020, 0.074, 0.076, "box");
    jawBeard.rotation.x = 0.22;
    jawBeard.rotation.z = s * 0.08;
    // Soft cheek stubble transition
    const stub = part(head, mat.stubble, s * 0.066, 0.096, -0.048, 0.016, 0.042, 0.064, "smallSphere");
    stub.rotation.x = 0.18;
  }

  // Subtle natural eyebrow arches above the eye sockets
  for (const s of [-1, 1] as const) {
    const browCurve = new T.CatmullRomCurve3([
      new T.Vector3(s * 0.016, 0.158, -0.106),
      new T.Vector3(s * 0.040, 0.163, -0.102),
      new T.Vector3(s * 0.065, 0.157, -0.090),
    ]);
    const browMesh = new T.Mesh(
      new T.TubeGeometry(browCurve, 8, 0.0046, 6, false),
      mat.brow,
    );
    head.add(browMesh);
  }

  // Exposed dark eyes and tapered lids, rather than sunglasses masking the profile.
  const whites = new T.MeshStandardMaterial({color:0xd8c6af, roughness:.54});
  for (const side of [-1,1]) {
    const socket = new T.Group();
    socket.position.set(side*.036,.136,-.108);
    socket.rotation.y = -side*.34;
    head.add(socket);
    part(socket, whites, 0,0,0,.029,.010,.009,"smallSphere");
    part(socket, mat.brow, 0,.001,-.004,.011,.010,.005,"smallSphere");
    part(socket, mat.brow, 0,.005,-.002,.031,.002,.004,"smallSphere");
  }

  // ---- Multi-layer wavy swept-up black hair with seamless tapered temple & nape fade ----
  // Sculpted back-of-head fade shell hugging occiput tightly down into skin at the nape (zero gap/shelf)
  const napeFadeGeo = new T.CylinderGeometry(0.082, 0.056, 0.132, 16, 6, true, -Math.PI * 0.56, Math.PI * 1.12);
  {
    const nfPos = napeFadeGeo.attributes.position as T.BufferAttribute;
    for (let i = 0; i < nfPos.count; i++) {
      const y = nfPos.getY(i); // [-0.066, 0.066]
      const t = (y + 0.066) / 0.132; // 0 = nape skin edge, 1 = upper occiput
      const bulge = Math.sin(t * Math.PI * 0.85) * 0.015;
      const x = nfPos.getX(i);
      const z = nfPos.getZ(i);
      const r = Math.hypot(x, z) || 1;
      // Gently hug cranium curvature on back (+Z) and taper inward onto neck at bottom
      nfPos.setX(i, x * (1.02 + bulge * 1.2));
      nfPos.setZ(i, z * (1.08 + bulge * 2.2) + Math.pow(t, 0.9) * 0.016 * (z / r));
    }
    nfPos.needsUpdate = true;
    napeFadeGeo.computeVertexNormals();
  }
  const napeFadeMesh = new T.Mesh(napeFadeGeo, mat.napeFade);
  napeFadeMesh.position.set(0, 0.118, 0.014);
  napeFadeMesh.castShadow = true;
  napeFadeMesh.receiveShadow = true;
  head.add(napeFadeMesh);

  // Mid-upper occiput density blend meeting crown locks cleanly
  part(head, mat.hairFade, 0, 0.168, 0.022, 0.180, 0.136, 0.172, "sphere");
  for (const s of [-1, 1] as const) {
    part(head, mat.hairFadeLow, s * 0.081, 0.128, 0.014, 0.016, 0.056, 0.072, "sphere");
    part(head, mat.hairFade, s * 0.081, 0.160, 0.008, 0.024, 0.090, 0.106, "sphere");
  }
  // Grounded crown shell (tight, not bulbous)
  part(head, mat.hair, 0, 0.210, 0.002, 0.186, 0.098, 0.198, "sphere");

  // Sculpted layered wavy hair locks sweeping upward & slightly right
  const hairLocks: Array<{ pts: Array<[number, number, number]>; r: number }> = [
    { pts: [[-0.068, 0.198, -0.062], [-0.052, 0.236, -0.072], [-0.018, 0.254, -0.026], [0.006, 0.242, 0.044]], r: 0.028 },
    { pts: [[-0.038, 0.206, -0.076], [-0.022, 0.248, -0.082], [0.012, 0.264, -0.032], [0.030, 0.246, 0.048]], r: 0.031 },
    { pts: [[-0.006, 0.208, -0.082], [0.010, 0.252, -0.084], [0.038, 0.262, -0.032], [0.050, 0.242, 0.046]], r: 0.030 },
    { pts: [[0.028, 0.206, -0.074], [0.044, 0.244, -0.068], [0.064, 0.252, -0.016], [0.062, 0.232, 0.052]], r: 0.026 },
    { pts: [[-0.076, 0.194, -0.024], [-0.068, 0.228, -0.014], [-0.042, 0.240, 0.036], [-0.024, 0.222, 0.082]], r: 0.026 },
    { pts: [[0.058, 0.198, -0.042], [0.072, 0.228, -0.028], [0.068, 0.236, 0.026], [0.046, 0.214, 0.078]], r: 0.024 },
    { pts: [[0.0, 0.232, 0.010], [0.004, 0.238, 0.054], [0.0, 0.212, 0.094]], r: 0.029 },
  ];
  const tubularSegs = 12;
  const radialSegs = 8;
  for (const lock of hairLocks) {
    const curve = new T.CatmullRomCurve3(lock.pts.map(([x, y, z]) => new T.Vector3(x, y, z)));
    const lockGeo = new T.TubeGeometry(curve, tubularSegs, lock.r, radialSegs, false);
    // Feather lock tips cleanly toward the centerline curve (zero extra vertices/draw calls)
    const lp = lockGeo.attributes.position as T.BufferAttribute;
    const center = new T.Vector3();
    for (let i = 0; i <= tubularSegs; i++) {
      const u = i / tubularSegs;
      curve.getPointAt(u, center);
      const taper = 0.62 + 0.38 * Math.sin(u * Math.PI);
      const scale = u < 0.15 ? 0.80 + (u / 0.15) * 0.20 : taper;
      for (let j = 0; j <= radialSegs; j++) {
        const idx = i * (radialSegs + 1) + j;
        lp.setXYZ(
          idx,
          center.x + (lp.getX(idx) - center.x) * scale,
          center.y + (lp.getY(idx) - center.y) * scale,
          center.z + (lp.getZ(idx) - center.z) * scale,
        );
      }
    }
    lp.needsUpdate = true;
    lockGeo.computeVertexNormals();
    const lockMesh = new T.Mesh(lockGeo, mat.hair);
    lockMesh.castShadow = true;
    lockMesh.receiveShadow = true;
    head.add(lockMesh);
  }

  // Helper: sculpted human hand (trapezoid palm + 4 staggered slightly curled fingers + angled thumb)
  function buildHand(parent: T.Group, s: number) {
    const hand = new T.Group();
    hand.position.set(0, -0.252, 0);
    parent.add(hand);

    // Palm
    part(hand, mat.skin, 0, -0.042, -0.006, 0.030, 0.074, 0.068, "box");
    // 4 staggered fingers curving slightly inward
    const fingerSpec = [
      { z: -0.026, len: 0.054, r: 0.013 }, // index
      { z: -0.009, len: 0.060, r: 0.013 }, // middle
      { z: 0.009, len: 0.055, r: 0.012 }, // ring
      { z: 0.025, len: 0.044, r: 0.011 }, // pinky
    ];
    for (const f of fingerSpec) {
      const fMesh = part(hand, mat.skin, -s * 0.006, -0.078 - f.len * 0.36, f.z, f.r, f.len, f.r * 1.15, "smallCapsule");
      fMesh.rotation.z = -s * 0.24;
    }
    // Opposable angled thumb on front edge
    const thumb = part(hand, mat.skin, -s * 0.008, -0.052, -0.042, 0.016, 0.048, 0.017, "smallCapsule");
    thumb.rotation.x = 0.56;
    thumb.rotation.z = -s * 0.16;
    return hand;
  }

  const limbs = [-1, 1].map((s) => {
    const arm = new T.Group(),
      elbow = new T.Group(),
      thigh = new T.Group(),
      calf = new T.Group(),
      foot = new T.Group();
    breath.add(arm);
    arm.add(elbow);
    root.add(thigh);
    thigh.add(calf);
    calf.add(foot);

    arm.position.set(0.193 * s, 1.336, 0);
    arm.rotation.z = s * 0.055;
    elbow.position.set(0, -0.296, 0);
    thigh.position.set(0.090 * s, 0.892, 0);
    calf.position.y = -0.426;
    foot.position.set(0, -0.376, 0);

    // Rolled-sleeve shirt upper arm (lathed) + crisp folded cuff + bare bicep transition
    addMesh(arm, upperArmGeo, mat.shirt, 0, 0.0, 0, 1.0, 1.0, 1.08);
    addMesh(arm, sleeveCuffGeo, mat.shirtShade, 0, -0.204, 0, 1.0, 1.0, 1.08);
    part(arm, mat.skin, 0, -0.268, 0, 0.088, 0.106, 0.092, "capsule");

    // Sculpted forearm tapering cleanly to wrist bone
    addMesh(elbow, forearmGeo, mat.skin, 0, 0.008, 0, 1.0, 1.0, 1.04);

    // Detailed left-hand dark wristwatch snug against wrist bone (s === -1)
    if (s === -1) {
      // Flat tailored oval leather band hugging forearmGeo cross-section at y = -0.214
      const strap = new T.Mesh(
        new T.CylinderGeometry(0.0365, 0.0355, 0.017, 16),
        mat.watchStrap,
      );
      strap.position.set(0, -0.214, 0);
      strap.scale.set(1.0, 1.0, 1.06);
      strap.castShadow = true;
      strap.receiveShadow = true;
      elbow.add(strap);
      // Case lugs bridging strap cleanly into watch body
      part(elbow, mat.watchCase, -0.035, -0.203, 0, 0.010, 0.007, 0.022, "box");
      part(elbow, mat.watchCase, -0.035, -0.225, 0, 0.010, 0.007, 0.022, "box");
      // Sleek matte watch case & chamfered bezel ring
      const wCase = new T.Mesh(
        new T.CylinderGeometry(0.0185, 0.019, 0.009, 14),
        mat.watchCase,
      );
      wCase.position.set(-0.038, -0.214, 0);
      wCase.rotation.z = Math.PI / 2;
      wCase.castShadow = true;
      elbow.add(wCase);
      const bezel = new T.Mesh(
        new T.TorusGeometry(0.0165, 0.0022, 6, 14),
        mat.watchCase,
      );
      bezel.position.set(-0.0422, -0.214, 0);
      bezel.rotation.y = Math.PI / 2;
      elbow.add(bezel);
      const dial = new T.Mesh(
        new T.CylinderGeometry(0.0155, 0.0155, 0.003, 14),
        mat.watchDial,
      );
      dial.position.set(-0.042, -0.214, 0);
      dial.rotation.z = Math.PI / 2;
      elbow.add(dial);
      // Tiny watch crown button
      part(elbow, mat.buckle, -0.039, -0.214, -0.020, 0.005, 0.005, 0.006, "box");
    }

    const hand = buildHand(elbow, s);

    // Light-wash blue straight-leg jeans (sculpted lathe segments + contoured knee creases + rolled cuff)
    addMesh(thigh, thighGeo, mat.denim, 0, 0, 0, 1.0, 1.0, 1.08);
    // Subtle front knee whiskering & rear knee-pit crease wrapping leg curvature
    const kneeCrease = new T.Mesh(
      new T.TorusGeometry(0.068, 0.0042, 6, 16, Math.PI * 0.72),
      mat.denimCuff,
    );
    kneeCrease.position.set(0, -0.012, -0.005);
    kneeCrease.rotation.x = Math.PI / 2 + 0.08;
    kneeCrease.rotation.z = Math.PI * 0.64;
    calf.add(kneeCrease);
    const kneeBackCrease = new T.Mesh(
      new T.TorusGeometry(0.064, 0.0036, 6, 14, Math.PI * 0.56),
      mat.denimCuff,
    );
    kneeBackCrease.position.set(0, -0.020, 0.006);
    kneeBackCrease.rotation.x = Math.PI / 2 - 0.12;
    kneeBackCrease.rotation.z = -Math.PI * 0.28;
    calf.add(kneeBackCrease);

    addMesh(calf, calfGeo, mat.denim, 0, 0, 0, 1.0, 1.0, 1.06);
    // Cleanly tailored straight-leg ankle hem cuff & subtle inner shadow rim
    const hemCuff = new T.Mesh(
      new T.CylinderGeometry(0.063, 0.066, 0.024, 16),
      mat.denimCuff,
    );
    hemCuff.position.set(0, -0.354, 0);
    hemCuff.scale.set(1.0, 1.0, 1.08);
    hemCuff.castShadow = true;
    hemCuff.receiveShadow = true;
    calf.add(hemCuff);
    const hemStitch = new T.Mesh(
      new T.TorusGeometry(0.065, 0.0022, 6, 16),
      mat.denim,
    );
    hemStitch.position.set(0, -0.362, 0);
    hemStitch.rotation.x = Math.PI / 2;
    hemStitch.scale.set(1.0, 1.08, 1.0);
    calf.add(hemStitch);

    // Multi-panel high-top grey/black/white sneakers with red heel accent (bottom y = 0.000)
    // Outsole lip & crisp white rubber midsole (foot.y = -0.376 -> world 0.090; sole bottom = -0.090)
    part(foot, mat.soleEdge, 0, -0.086, -0.040, 0.144, 0.008, 0.256, "box");
    part(foot, mat.sole, 0, -0.072, -0.040, 0.142, 0.020, 0.254, "box");
    // Dark padded high-top ankle collar & heel counter
    part(foot, mat.shoeDark, 0, -0.020, 0.024, 0.120, 0.076, 0.118, "box");
    // Red heel accent band + crisp heel pull-tab
    part(foot, mat.shoeRed, 0, -0.046, 0.056, 0.122, 0.024, 0.054, "box");
    part(foot, mat.shoeRed, 0, 0.014, 0.078, 0.022, 0.026, 0.012, "box");
    // Grey quarter/side panels + subtle white forefoot contrast overlay & dark mudguard strip
    part(foot, mat.shoeGrey, 0, -0.036, -0.028, 0.132, 0.068, 0.168, "box");
    part(foot, mat.sole, 0, -0.052, -0.064, 0.134, 0.018, 0.088, "box");
    part(foot, mat.shoeDark, 0, -0.058, 0.004, 0.134, 0.014, 0.072, "box");
    // Rounded toe cap with slight toe spring & crisp black eyelet stay
    const toe = part(foot, mat.shoeGrey, 0, -0.046, -0.112, 0.120, 0.048, 0.112, "sphere");
    toe.rotation.x = -0.10;
    part(foot, mat.shoeDark, 0, -0.014, -0.054, 0.086, 0.018, 0.078, "box");
    // Recessed lacing tongue & 3 crisp dark lace cross-straps
    part(foot, mat.shoeDark, 0, -0.002, -0.050, 0.066, 0.022, 0.082, "box");
    for (let i = 0; i < 3; i++) {
      part(foot, mat.lace, 0, 0.006 - i * 0.011, -0.036 - i * 0.022, 0.072, 0.007, 0.010, "box");
    }

    return { arm, elbow, hand, thigh, calf, foot, s };
  });

  // Merge only within a single rigid joint. All pivots stay independently animated.
  const joints = [head, breath, torso, ...limbs.flatMap(l =>
    [l.arm, l.elbow, l.hand, l.thigh, l.calf, l.foot])];
  const pivots = new Set<T.Object3D>(joints);
  for (const joint of joints) mergeStaticMeshes(joint, pivots);

  // Solve once in the parent frame. The two links bend towards the pole.
  const down = new T.Vector3(0,-1,0);
  function contact(upper: T.Group, lower: T.Group, target: T.Vector3,
    pole: T.Vector3, endLength: number) {
    const axis = target.clone().sub(upper.position);
    const d = axis.length(), a = lower.position.length();
    axis.normalize();
    const along = (a*a + d*d - endLength*endLength)/(2*d);
    const bend = pole.addScaledVector(axis,-pole.dot(axis)).normalize();
    const joint = axis.clone().multiplyScalar(along)
      .addScaledVector(bend, Math.sqrt(Math.max(0,a*a-along*along)));
    upper.quaternion.setFromUnitVectors(down,joint.clone().normalize());
    const fore = target.sub(upper.position).sub(joint).normalize();
    lower.quaternion.setFromUnitVectors(down,fore).premultiply(upper.quaternion.clone().invert());
  }
  let seated = false;
  function animate(distance: number, speed: number, onBike = false, motion = 1) {
    const t = typeof performance !== "undefined" ? performance.now() * 0.001 : 0;
    const breathWave = Math.sin(t * 2.1) * motion;
    if (onBike) {
      breath.position.y = 0;
      head.rotation.set(.17 + breathWave*.007, Math.sin(t*.7)*.018*motion, 0);
      if (seated) return;
      seated = true;
      const lean = .20;
      torso.rotation.set(-lean,0,0);
      torso.position.set(0,.94-.892*Math.cos(lean),.22+.892*Math.sin(lean));
      for (const {arm,elbow,hand,thigh,calf,foot,s} of limbs) {
        const grip = new T.Vector3(.36*s,1.068,-.335).sub(torso.position)
          .applyQuaternion(torso.quaternion.clone().invert());
        contact(arm,elbow,grip,new T.Vector3(s*.55,-1,.3),.294);
        hand.rotation.set(0,0,0);
        thigh.position.set(.12*s,.937,.22);
        contact(thigh,calf,new T.Vector3(.22*s,.454,.02),
          new T.Vector3(s*.26,.4,-1),.376);
        foot.quaternion.copy(thigh.quaternion).multiply(calf.quaternion).invert();
      }
      return;
    }
    seated = false;
    const phase = distance * 4.3,
      weight = Math.min(1, speed * 0.32);
    const idleFactor = 1 - weight;

    torso.position.set(0, Math.abs(Math.sin(phase)) * 0.034 * weight, 0);
    breath.position.y = breathWave * 0.005 * idleFactor;
    torso.rotation.y = Math.sin(phase) * 0.088 * weight;
    torso.rotation.x = (-0.062 - Math.abs(Math.sin(phase)) * 0.018) * weight;
    head.rotation.set(
      0.03 * weight + breathWave * 0.012 * idleFactor,
      -Math.sin(phase) * 0.04 * weight + Math.sin(t * 0.65) * 0.035 * idleFactor * motion,
      0,
    );

    for (let i = 0; i < limbs.length; i++) {
      const limb = limbs[i]!;
      const { arm, elbow, hand, thigh, calf, foot, s } = limb;
      thigh.position.set(0.090 * s, 0.892, 0);
      const stride = Math.sin(phase) * s * weight;
      const swing = Math.cos(phase) * s * weight;
      thigh.rotation.set(stride * 0.52, 0, 0);
      calf.rotation.set(-Math.max(0, swing) * 0.72, 0, 0);
      foot.rotation.set((stride * 0.18 + Math.max(0, -swing) * 0.12) * weight, 0, 0);
      arm.rotation.set(-stride * 0.42, 0, s * (0.06 + breathWave * 0.006 * idleFactor));
      elbow.rotation.set(0.24 + Math.max(0, -stride) * 0.16, 0, 0);
      hand.rotation.set(0, 0, 0);
    }
  }

  return { root, animate };
}
