import * as T from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Curved multi-plane sprays with spherical normals for soft canopy lighting wrap.
function curvedSpray(
  width: number,
  height: number,
  segW: number,
  segH: number,
  curveX: number,
  curveY: number,
  droop = 0,
) {
  const g = new T.PlaneGeometry(width, height, segW, segH);
  const pos = g.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = x / (width * 0.5);
    const ny = y / (height * 0.5);
    // Gentle cupping across width, graceful crown arch along height, and slight skirt droop
    const z =
      -curveX * nx * nx +
      curveY * (1 - ny * ny) -
      curveY * 0.38 * Math.max(0, ny) -
      droop * Math.max(0, -ny) * Math.max(0, -ny);
    pos.setZ(i, z);
  }
  pos.needsUpdate = true;
  return g;
}

export function branchGeometry() {
  // 28-triangle cluster: 3 vertical curved sprays (2x2 = 8 tris each) +
  // 1 angled crown cap (2x1 = 4 tris), keeping volume soft with lower overdraw.
  const sprays = [
    curvedSpray(1.52, 2.64, 2, 2, 0.17, 0.2, 0.08).rotateX(0.11),
    curvedSpray(1.48, 2.58, 2, 2, 0.16, 0.18, 0.07)
      .rotateX(-0.12)
      .rotateY(Math.PI / 3),
    curvedSpray(1.5, 2.6, 2, 2, 0.18, 0.19, 0.08)
      .rotateX(0.09)
      .rotateY((2 * Math.PI) / 3),
    // Angled upper cap breaks up top-down silhouette with soft crown volume
    curvedSpray(1.46, 1.46, 2, 1, 0.16, 0.12)
      .rotateX(-Math.PI * 0.35)
      .rotateY(Math.PI / 6)
      .translate(0, 0.44, 0.04),
  ];

  const merged = mergeGeometries(sprays)!;
  for (const spray of sprays) spray.dispose();

  // Outward spherical vertex normals biased upward + baked vertex AO &
  // sunlit canopy tip warmth vs cool deep shadow underside variation.
  const pos = merged.getAttribute("position");
  const norm = merged.getAttribute("normal");
  const colors = new Float32Array(pos.count * 3);
  const ox = 0;
  const oy = -0.4;
  const oz = 0;
  const smoothstep = (e0: number, e1: number, x: number) => {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  };

  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);

    let dx = px - ox;
    let dy = (py - oy) * 1.12 + 0.48;
    let dz = pz - oz;
    const len = Math.hypot(dx, dy, dz) || 1;
    dx /= len;
    dy /= len;
    dz /= len;
    norm.setXYZ(i, dx, dy, dz);

    // Height gradient (deep underside -> crown tip) and outward radial AO
    const heightT = smoothstep(-1.28, 1.18, py);
    const coreDist = Math.hypot(px, (py + 0.32) * 0.72, pz);
    const radialAO = smoothstep(0.08, 1.05, coreDist);
    const upBias = smoothstep(-0.25, 0.95, dy);

    // Subtle organic variation across azimuth so adjacent sprays read lushly
    const variation = 0.96 + 0.04 * Math.sin(px * 3.1 + pz * 2.7 + py * 1.9);

    // Cool deep shadow underside -> balanced lush mid -> warm sunlit golden tip
    const ao = (0.64 + 0.36 * radialAO) * variation;
    const sunTip = heightT * upBias * (0.45 + 0.55 * radialAO);
    const shadowCool = (1 - heightT) * (1 - upBias * 0.55);

    const r = Math.min(1.16, Math.max(0.5, (0.76 + sunTip * 0.36 - shadowCool * 0.14) * ao));
    const g = Math.min(1.12, Math.max(0.54, (0.82 + sunTip * 0.27 - shadowCool * 0.09) * ao));
    const b = Math.min(1.04, Math.max(0.52, (0.78 + sunTip * 0.09 + shadowCool * 0.03) * ao));

    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }
  merged.setAttribute("color", new T.BufferAttribute(colors, 3));
  norm.needsUpdate = true;
  merged.computeBoundingSphere();
  return merged;
}

export function branchMaterial() {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d")!;
  c.clearRect(0, 0, size, size);
  c.save();
  c.scale(size / 512, size / 512);
  let seed = 1413;
  const r = () =>
    ((seed = (Math.imul(1664525, seed) + 1013904223) | 0) >>> 0) / 4294967296;
  const originX = 256;
  const originY = 304;
  const aoFactor = (px: number, py: number) => {
    const t = Math.min(1, Math.hypot(px - originX, py - originY) / 220);
    return t * t * (3 - 2 * t);
  };

  function drawLeaf(
    lx: number,
    ly: number,
    angle: number,
    len: number,
    kind: "neem" | "mango" | "peepal",
    leafAo: number,
  ) {
    // Subtle organic asymmetry and width tuned per Bihar canopy species
    const widthRatio =
      kind === "peepal"
        ? 0.46 + r() * 0.08
        : kind === "neem"
          ? 0.28 + r() * 0.06
          : 0.34 + r() * 0.07;
    const width = len * widthRatio;
    const bend = (r() - 0.5) * width * 0.28;

    // Multi-tone palette: deeper cool-olive interior AO -> balanced mid -> warm golden-green outer tips
    const warmTip = Math.max(0, leafAo - 0.35) / 0.65;
    const baseHue =
      kind === "neem"
        ? 113 - warmTip * 18
        : kind === "mango"
          ? 101 - warmTip * 14
          : 97 - warmTip * 14;
    const hue = baseHue + (r() - 0.5) * 14;
    const sat = 26 + leafAo * 14 + warmTip * 6 + r() * 8;
    const light = 34 + leafAo * 42 + warmTip * 8 + r() * 11;

    c.save();
    c.translate(lx, ly);
    c.rotate(angle);

    // Cool-tinted underside AO shadow for layered depth between overlapping leaves
    c.fillStyle = `rgba(14, 24, 18, ${(0.09 + (1 - leafAo) * 0.1).toFixed(3)})`;
    c.beginPath();
    c.moveTo(0, 1.8);
    c.quadraticCurveTo(len * 0.48, -width * 0.94 + bend + 1.8, len, bend + 1.8);
    c.quadraticCurveTo(len * 0.52, width * 0.92 + bend + 1.8, 0, 1.8);
    c.fill();

    // Leaf body silhouette
    c.fillStyle = `hsl(${hue.toFixed(1)} ${sat.toFixed(1)}% ${light.toFixed(1)}%)`;
    c.beginPath();
    c.moveTo(0, 0);
    if (kind === "peepal") {
      // Broad heart-ovate blade tapering to a delicate drip-tip
      c.bezierCurveTo(
        len * 0.16,
        -width * 1.15 + bend * 0.3,
        len * 0.62,
        -width * 0.85 + bend * 0.7,
        len * 1.06,
        bend,
      );
      c.bezierCurveTo(
        len * 0.6,
        width * 0.82 + bend * 0.7,
        len * 0.16,
        width * 1.12 + bend * 0.3,
        0,
        0,
      );
    } else if (kind === "neem") {
      // Slender curved lance leaflet
      c.quadraticCurveTo(len * 0.42, -width * 1.02 + bend * 0.45, len, bend);
      c.quadraticCurveTo(len * 0.46, width * 0.94 + bend * 0.45, 0, 0);
    } else {
      // Graceful mango lanceolate blade
      c.quadraticCurveTo(len * 0.5, -width * 1.04 + bend * 0.5, len * 1.02, bend);
      c.quadraticCurveTo(len * 0.5, width * 0.98 + bend * 0.5, 0, 0);
    }
    c.fill();

    // Gentle sunlit gradient wash toward outer tip for soft backlit warmth
    const grad = c.createLinearGradient(0, 0, len, bend);
    grad.addColorStop(
      0,
      `hsla(${(hue + 8).toFixed(1)} ${Math.max(18, sat - 6).toFixed(1)}% ${Math.max(18, light - 12).toFixed(1)}% / 0.22)`,
    );
    grad.addColorStop(0.55, "rgba(0,0,0,0)");
    grad.addColorStop(
      1,
      `hsla(${(hue - 10).toFixed(1)} ${Math.min(54, sat + 10).toFixed(1)}% ${Math.min(93, light + 15).toFixed(1)}% / ${(0.18 + warmTip * 0.18).toFixed(2)})`,
    );
    c.fillStyle = grad;
    c.fill();

    // Delicate matte midrib and soft lateral veins
    c.strokeStyle = `hsla(${(hue - 7).toFixed(1)} ${Math.min(50, sat + 8).toFixed(1)}% ${Math.min(92, light + 14).toFixed(1)}% / ${(0.2 + leafAo * 0.12).toFixed(2)})`;
    c.lineWidth = kind === "peepal" ? 0.9 : 0.72;
    c.beginPath();
    c.moveTo(len * 0.06, 0);
    c.quadraticCurveTo(len * 0.5, bend * 0.55, len * 0.9, bend * 0.9);
    c.moveTo(len * 0.3, bend * 0.25);
    c.lineTo(len * 0.48, -width * 0.44 + bend * 0.45);
    c.moveTo(len * 0.34, bend * 0.3);
    c.lineTo(len * 0.52, width * 0.42 + bend * 0.45);
    c.moveTo(len * 0.56, bend * 0.52);
    c.lineTo(len * 0.72, -width * 0.3 + bend * 0.7);
    c.moveTo(len * 0.6, bend * 0.56);
    c.lineTo(len * 0.74, width * 0.28 + bend * 0.7);
    c.stroke();

    c.restore();
  }

  function shoot(
    x: number,
    y: number,
    angle: number,
    length: number,
    depth: number,
    branchKind: "neem" | "mango" | "peepal",
  ) {
    const dx = Math.cos(angle) * length,
      dy = Math.sin(angle) * length;
    const ao = aoFactor(x + dx * 0.5, y + dy * 0.5);
    const cx = x + dx * 0.43;
    const cy = y + dy * 0.53 - 10;
    c.lineWidth = depth * 1.5 + 1.25;
    const barkL = Math.round(26 + ao * 18);
    c.strokeStyle = `hsl(33 30% ${barkL}%)`;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(cx, cy, x + dx, y + dy);
    c.stroke();

    // Subtle sunlit upper bark edge on primary & secondary twigs
    if (depth >= 1) {
      c.lineWidth = Math.max(0.8, depth * 0.6);
      c.strokeStyle = `hsla(36 32% ${Math.min(58, barkL + 14)}% / 0.35)`;
      c.beginPath();
      c.moveTo(x, y - 0.8);
      c.quadraticCurveTo(cx, cy - 0.8, x + dx, y + dy - 0.8);
      c.stroke();
    }

    if (depth) {
      for (let j = 1; j <= 5; j++) {
        const subKind =
          r() < 0.76
            ? branchKind
            : r() < 0.55
              ? "mango"
              : r() < 0.82
                ? "neem"
                : "peepal";
        shoot(
          x + (dx * j) / 5,
          y + (dy * j) / 5,
          angle + (j % 2 ? 1 : -1) * (0.33 + r() * 0.82),
          length * (0.36 + r() * 0.24),
          depth - 1,
          subKind,
        );
      }
      return;
    }

    const leafCount = 11;
    for (let i = 0; i < leafCount; i++) {
      const t = i / (leafCount - 1);
      const lx = x + dx * t;
      const ly = y + dy * t;
      const sizeScale =
        branchKind === "peepal" ? 0.94 : branchKind === "neem" ? 0.9 : 1.04;
      // Slightly fuller leaves near the middle of each twig, delicate buds at tips
      const taper = 0.86 + 0.22 * Math.sin(t * Math.PI);
      const len = (r() * 17 + 20) * sizeScale * taper;
      const leafAo = aoFactor(lx, ly);
      const leafAngle = angle + (i % 2 ? 1 : -1) * (0.58 + r() * 1.08);
      const kindRoll = r();
      const kind =
        kindRoll < 0.72
          ? branchKind
          : kindRoll < 0.86
            ? "neem"
            : "peepal";
      drawLeaf(lx, ly, leafAngle, len, kind, leafAo);
    }
  }

  for (let i = 0; i < 7; i++) {
    const branchKind =
      i % 3 === 0 ? "mango" : i % 3 === 1 ? "neem" : "peepal";
    shoot(
      originX,
      originY,
      -Math.PI * 0.96 + i * 0.46,
      118 + r() * 22,
      2,
      branchKind,
    );
  }
  c.restore();
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new T.MeshStandardMaterial({
    map: tex,
    alphaTest: 0.34,
    side: T.DoubleSide,
    roughness: 0.72,
    metalness: 0.0,
    vertexColors: true,
    emissiveMap: tex,
    emissive: 0x579153,
    emissiveIntensity: 0.16,
  });
  mat.alphaToCoverage = true;
  return mat;
}
