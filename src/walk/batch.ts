import { branchGeometry, branchMaterial } from "./foliage";
import * as T from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import type { Label, Plan, Part } from "./plan";
import { finish } from "./materials";

const MIN_SCALE = 1e-4;
const NO_CAST_SHADOW = new Set([
  "light",
  "pool",
  "earth",
  "road",
  "paver",
  "court",
]);

// Shared across every plan added to the walk scene: geometries and materials
// are created once, lazily, and reused by every InstancedMesh batch.
const geometries = new Map<Part["shape"], T.BufferGeometry>();
const materials = new Map<string, T.Material>();

function geometryFor(shape: Part["shape"]): T.BufferGeometry {
  let geometry = geometries.get(shape);
  if (!geometry) {
    geometry =
      shape === "box"
        ? new T.BoxGeometry()
        : shape === "pole"
          ? new T.CylinderGeometry(0.5, 0.5, 1, 8)
          : branchGeometry();
    geometries.set(shape, geometry);
  }
  return geometry;
}

// One shared rosette per instanced flower, rather than flat-ended poles.
function blossomGeometry() {
  const petals = Array.from({length: 5}, (_,i) => {
    const angle = i * Math.PI * .4;
    return new T.SphereGeometry(.5,6,4)
      .scale(.52,.38,.68).rotateX(-.48).translate(0,.1,.28)
      .rotateY(angle).rotateX(.38);
  });
  const merged = mergeGeometries(petals)!;
  for (const petal of petals) petal.dispose();
  return merged;
}
let blossoms: T.BufferGeometry | undefined;

function validLabel(b: Label): boolean {
  return (
    Number.isFinite(b.x) &&
    Number.isFinite(b.y) &&
    Number.isFinite(b.z) &&
    Number.isFinite(b.yaw) &&
    Number.isFinite(b.w) &&
    Number.isFinite(b.h) &&
    b.w > 0 &&
    b.h > 0
  );
}

function validPart(p: Part): boolean {
  return (
    Number.isFinite(p.x) &&
    Number.isFinite(p.y) &&
    Number.isFinite(p.z) &&
    Number.isFinite(p.pitch) &&
    Number.isFinite(p.yaw) &&
    Number.isFinite(p.roll) &&
    Number.isFinite(p.w) &&
    Number.isFinite(p.h) &&
    Number.isFinite(p.d) &&
    p.w > 0 &&
    p.h > 0 &&
    p.d > 0
  );
}

function labelAtlas(scene: T.Scene, labels: Label[]) {
  const valid = labels.filter(validLabel);
  if (!valid.length) return;
  const canvas = document.createElement("canvas");
  const cols = 4,
    w = 384,
    h = 84;
  canvas.width = w * cols;
  canvas.height = h * Math.ceil(valid.length / cols);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    canvas.width = canvas.height = 0;
    return;
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  const decalCells: Array<{ x: number; y: number }> = [];
  const quads = valid.map((b, i) => {
    const x = (i % cols) * w,
      y = Math.floor(i / cols) * h;
    ctx.fillStyle = b.paper;
    ctx.fillRect(x, y, w, h);
    if (b.text === "BUDDHA_POSTER") {
      // Royal deep burgundy-indigo inspirational Buddha poster
      const grad = ctx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, "#1c1f33");
      grad.addColorStop(0.5, "#3a1d28");
      grad.addColorStop(1, "#181a28");
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);
      // Double antique-gold border
      ctx.strokeStyle = "#d9b05c";
      ctx.lineWidth = 2.25;
      ctx.strokeRect(x + 4.5, y + 4.5, w - 9, h - 9);
      ctx.strokeStyle = "rgba(217, 176, 92, 0.55)";
      ctx.lineWidth = 0.75;
      ctx.strokeRect(x + 8.25, y + 8.25, w - 16.5, h - 16.5);
      // Subtle golden halo & lotus mark on left side
      const hx = x + 48,
        hy = y + h * 0.5;
      const halo = ctx.createRadialGradient(hx, hy, 3, hx, hy, 28.5);
      halo.addColorStop(0, "rgba(246, 200, 108, 0.65)");
      halo.addColorStop(1, "rgba(246, 200, 108, 0.0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(hx, hy, 28.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#e8c068";
      ctx.beginPath();
      ctx.arc(hx, hy - 10.5, 6.75, 0, Math.PI * 2); // head
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(hx, hy - 3);
      ctx.lineTo(hx - 15, hy + 15);
      ctx.lineTo(hx + 15, hy + 15);
      ctx.closePath();
      ctx.fill();
      // Lotus base arc
      ctx.strokeStyle = "#f0cc78";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(hx, hy + 13.5, 16.5, Math.PI * 0.12, Math.PI * 0.88);
      ctx.stroke();
      // Inspirational quote typography
      ctx.fillStyle = "#f5e6c4";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.font = "italic bold 16px Georgia, serif";
      ctx.fillText("“The mind is everything.", x + 87, y + h * 0.34, w - 100.5);
      ctx.fillText(
        "What you think you become.”",
        x + 87,
        y + h * 0.56,
        w - 100.5,
      );
      ctx.fillStyle = "#dfb25c";
      ctx.font = "bold 10.5px Arial, sans-serif";
      ctx.fillText("— GAUTAMA BUDDHA", x + 87, y + h * 0.78, w - 100.5);
    } else {
      ctx.fillStyle = b.ink;
      ctx.font = "bold 28.5px Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(b.text, x + w / 2, y + h / 2, w - 12);
    }
    if (b.text.startsWith("003 ·")) decalCells.push({ x, y });
    const g = new T.PlaneGeometry(
      Math.max(b.w, MIN_SCALE),
      Math.max(b.h, MIN_SCALE),
    );
    const u = g.getAttribute("uv");
    for (let j = 0; j < 4; j++)
      u.setXY(
        j,
        (x + 2 + (w - 4) * u.getX(j)) / canvas.width,
        1 - (y + 2 + (h - 4) * (1 - u.getY(j))) / canvas.height,
      );
    u.needsUpdate = true;
    return g.rotateY(b.yaw).translate(b.x, b.y, b.z);
  });
  let merged: T.BufferGeometry | null = null;
  try {
    merged = mergeGeometries(quads);
  } catch (error) {
    tex.dispose();
    canvas.width = canvas.height = 0;
    throw error;
  } finally {
    for (const q of quads) q.dispose();
  }
  if (!merged) {
    tex.dispose();
    canvas.width = canvas.height = 0;
    return;
  }
  const signs = new T.Mesh(
    merged,
    new T.MeshStandardMaterial({
      map: tex,
      roughness: 0.62,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  signs.name = "signs";
  signs.castShadow = false;
  signs.receiveShadow = true;
  scene.add(signs);
  if (decalCells.length) {
    const decal = new Image();
    decal.onload = () => {
      decal.onload = null;
      for (const { x, y } of decalCells) ctx.drawImage(decal, x, y, w, h);
      tex.needsUpdate = true;
    };
    decal.src = "/examination.webp";
  }
}
export function batches(scene: T.Scene, full: boolean, canUpgrade = false) {
  const canopies: Array<{mesh: T.InstancedMesh; base: number; total: number}> = [];
  function density(dense: boolean) {
    for (const {mesh,base,total} of canopies) mesh.count = dense ? total : base;
  }
  const add = (plan: Plan) => {
    const extra: Part[] = [];
    const groups = new Map<string, Part[]>();
    for (const [index, b] of plan.parts.entries()) {
      if (!full && b.shape === "leaf" && b.finish === "leaf" && index % 3 !== 0 && b.y > 1) {
        if (canUpgrade && validPart(b)) extra.push(b);
        continue;
      }
      if (!validPart(b)) continue;
      const id = b.shape === "pole" && b.finish === "leaf" &&
        (b.color === "#bc5061" || b.color === "#f1dbae") ? "blossoms" : b.shape + b.finish;
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id)!.push(b);
    }
    const matrix = new T.Object3D();
    const tint = new T.Color();
    for (const [name, parts] of groups) {
      const { shape, finish: f } = parts[0]!;
      let material = materials.get(name);
      if (!material) {
        material =
          f === "leaf" && shape === "leaf" ? branchMaterial() : finish(f);
        materials.set(name, material);
      }
      const base = parts.length;
      if (name === "leafleaf") for (const b of extra) parts.push(b);
      const mesh = new T.InstancedMesh(
        name === "blossoms" ? (blossoms ??= blossomGeometry()) : geometryFor(shape),
        material,
        parts.length,
      );
      mesh.name = name;
      mesh.castShadow = !NO_CAST_SHADOW.has(f);
      mesh.receiveShadow = f !== "light";
      parts.forEach((p, i) => {
        matrix.position.set(p.x, p.y, p.z);
        matrix.rotation.set(
          shape === "leaf" ? p.pitch * 0.29 : p.pitch,
          p.yaw,
          p.roll,
          "YXZ",
        );
        matrix.scale.set(
          Math.max(p.w, MIN_SCALE),
          Math.max(p.h, MIN_SCALE),
          Math.max(p.d, MIN_SCALE),
        );
        matrix.updateMatrix();
        mesh.setMatrixAt(i, matrix.matrix);
        tint.set(p.color || "#ffffff");
        if (
          !Number.isFinite(tint.r) ||
          !Number.isFinite(tint.g) ||
          !Number.isFinite(tint.b)
        )
          tint.setRGB(1, 1, 1);
        tint.multiplyScalar(0.965 + 0.07 * Math.abs(Math.sin(i * 391.17)));
        mesh.setColorAt(i, tint);
      });
      if (parts.length > base) {
        mesh.computeBoundingSphere();
        canopies.push({mesh, base, total: parts.length});
        mesh.count = base;
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      scene.add(mesh);
    }
    labelAtlas(scene, plan.signs);
  };
  return Object.assign(add, { density });
}
