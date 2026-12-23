import { roadY } from "./levels";
// Reuse the portfolio's own GEC assets; don't mount the miniature or its camera.
import * as T from "three/webgpu";
import { mergeStaticGroup } from "../world/batch";
import { buildTapri } from "../world/tapri";
import { buildSikandar } from "../world/sikandar";
import { buildGate } from "../world/gate";
import { buildHall } from "../world/hall";
import { buildLab } from "../world/lab";
import { site } from "./kit";
import { buildCampusSignage } from "../world/campusSignage";
import { buildEntranceStatue } from "../world/buddhaFountain";
import { buildCampusCar } from "../world/campusCars";
import { buildCampusBike } from "../world/campusBikes";
const TINY_SHADOW_RADIUS = 0.12;

function isOpaqueMaterial(mat: T.Material | T.Material[]): boolean {
  if (!Array.isArray(mat)) return !mat.transparent;
  for (let i = 0; i < mat.length; i++) {
    if (mat[i]!.transparent) return false;
  }
  return true;
}

function tuneStandardMaterial(mat: T.Material): void {
  if (mat instanceof T.MeshStandardMaterial) {
    mat.envMapIntensity = Math.max(mat.envMapIntensity ?? 1, 0.9);
    mat.roughness = Math.min(mat.roughness, 0.82);
  }
}

function isTinyDecorativeCarPart(mat: T.Material | T.Material[]): boolean {
  if (Array.isArray(mat)) return false;
  return (
    mat instanceof T.MeshStandardMaterial &&
    (mat.emissiveIntensity > 0 || mat.metalness >= 0.9)
  );
}

function disableCastShadow(root: T.Object3D): void {
  root.traverse((m) => {
    if (m instanceof T.Mesh) m.castShadow = false;
  });
}

export function heritage(scene: T.Scene): (t: number) => void {
  const detail = new T.Group();
  const letters = new T.Group();
  letters.scale.setScalar(1.18);
  buildCampusSignage(letters, detail, {
    fasciaCenterY: 12 / 1.18,
    fasciaFrontZ: 24.39 / 1.18,
    canopyCenterY: 3.91 / 1.18,
    canopyFrontZ: 29.72 / 1.18,
  });
  disableCastShadow(letters);
  mergeStaticGroup(letters);
  detail.add(letters);
  const shrine = buildEntranceStatue();
  let shrineMainMat: T.Material | null = null;
  const shrineMicro: T.Object3D[] = [];
  shrine.traverse((m) => {
    if (m instanceof T.InstancedMesh) {
      shrineMicro.push(m);
      if (Array.isArray(m.material)) {
        for (let i = 0; i < m.material.length; i++) {
          tuneStandardMaterial(m.material[i]!);
        }
      } else {
        tuneStandardMaterial(m.material);
      }
    } else if (m instanceof T.Mesh) {
      if (Array.isArray(m.material)) {
        if (!shrineMainMat) shrineMainMat = m.material[0] ?? null;
        shrineMicro.push(m);
        for (let i = 0; i < m.material.length; i++) {
          tuneStandardMaterial(m.material[i]!);
        }
      } else {
        if (!shrineMainMat) shrineMainMat = m.material;
        else if (m.material !== shrineMainMat) shrineMicro.push(m);
        tuneStandardMaterial(m.material);
      }
    }
  });
  shrine.position.set(-4.46, 0.005, 25.64);
  for (let i = 0; i < shrineMicro.length; i++) {
    disableCastShadow(shrineMicro[i]!);
  }
  mergeStaticGroup(shrine);
  detail.add(shrine);
  const bowl = new T.Mesh(
    new T.SphereGeometry(
      0.385,
      16,
      6,
      0,
      Math.PI * 2,
      Math.PI / 2,
      Math.PI / 2,
    ),
    new T.MeshStandardMaterial({
      color: 0xb5a590,
      roughness: 0.78,
      metalness: 0.04,
      envMapIntensity: 0.85,
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const shell = bowl.geometry.getAttribute("position");
  for (let i = 0; i < shell.count; i++) {
    const x = shell.getX(i),
      z = shell.getZ(i);
    const flute = 1 + 0.023 * Math.cos(14 * Math.atan2(x, z));
    shell.setX(i, x * flute);
    shell.setZ(i, z * flute);
  }
  bowl.geometry.computeVertexNormals();
  bowl.scale.y = 0.62;
  bowl.position.set(-4.46, -0.5, 26.96);
  bowl.castShadow = false;
  detail.add(bowl);
  const cars = new T.Group();
  for (const [x, z, r, c] of [
    [15, 28, 1.65, 0xe9e7df],
    [20, 28, 1.39, 0x31465b],
    [-22, 28, 1.47, 0xb34135],
  ] as const) {
    const car = buildCampusCar(x === 20 ? "sedan" : "hatchback", c);
    car.position.set(x, roadY, z);
    car.rotation.y = r;
    cars.add(car);
  }
  cars.traverse((m) => {
    if (m instanceof T.Mesh && isTinyDecorativeCarPart(m.material)) {
      m.castShadow = false;
    }
  });
  mergeStaticGroup(cars);
  detail.add(cars);
  const bikes = new T.Group();
  for (let i = 0; i < 5; i++) {
    const bike = buildCampusBike(
      i % 2 ? "motorcycle" : "scooter",
      i % 3 ? 0x343637 : 0x936052,
    );
    bike.position.set(-14 - i * 1.16, roadY, 27.3);
    bike.rotation.y = -1.25 + i * 0.06;
    bikes.add(bike);
  }
  disableCastShadow(bikes);
  mergeStaticGroup(bikes);
  detail.add(bikes);
  const { annex: a, auditorium: h } = site;
  const updaters: ((t: number) => void)[] = [];
  for (const [build, x, z, yaw, sx, sy, sz] of [
    [buildTapri, -5.52, 66, Math.PI / 2, 1, 1, 1],
    [buildSikandar, -5.52, 72.3, Math.PI / 2, 1, 1, 1],
    [buildGate, -0.5, 57.6, -0.131, 1.27, 1.24, 1.22],
    [buildLab, a.x, a.z, Math.PI / 2, a.d / 18, 1.45, a.w / 10],
    [buildHall, h.x, h.z, h.yaw - Math.PI / 2, h.d / 10, 1.4, h.w / 15],
  ] as const) {
    const mount = new T.Group();
    mount.position.set(x, roadY, z);
    mount.rotation.y = yaw;
    mount.scale.set(sx, sy, sz);
    // Remove sealed lower volumes and threshold trim before batching the original roof and facade.
    const updater = build === buildHall || build === buildLab
      ? build(mount, root => {
          const hall = build === buildHall;
          for (const child of [...root.children]) {
            const bounds = new T.Box3().setFromObject(child);
            const left = hall ? -1.26 : -5.84, right = hall ? 1.26 : -2.4;
            if (bounds.min.y >= (hall ? 2.22 : 2.15) ||
                bounds.min.x > right || bounds.max.x < left) continue;
            if (bounds.max.z < (hall ? -6.71 : -4.11)) continue;
            root.remove(child);
          }
        })
      : build(mount);
    if (typeof updater === "function") {
      updaters.push(updater);
      const tapriRoot = mount.children[0];
      if (tapriRoot) {
        for (let i = 0; i < tapriRoot.children.length; i++) {
          const child = tapriRoot.children[i]!;
          if (child instanceof T.Group && child.name === "") {
            // Merge unbatched tapri sub-groups (swaying snack strips & chaiwala)
            // that animate strictly via their group pivot.
            if (child.position.y > 1.5) disableCastShadow(child);
            mergeStaticGroup(child);
          } else if (child.name === "prit" || child.name === "rohit") {
            child.traverse((m) => {
              if (m instanceof T.Mesh && isOpaqueMaterial(m.material)) {
                m.castShadow = true;
              }
            });
          }
        }
      }
    }
    detail.add(mount);
  }
  const updaterCount = updaters.length;
  const singleUpdater = updaterCount === 1 ? updaters[0]! : null;
  const tick = (t: number): void => {
    const time = Number.isFinite(t) ? t : 0;
    if (singleUpdater !== null) {
      singleUpdater(time);
      return;
    }
    for (let i = 0; i < updaterCount; i++) updaters[i]!(time);
  };
  tick(0);
  detail.traverse((m) => {
    if (m instanceof T.Mesh) {
      if (!isOpaqueMaterial(m.material)) {
        m.castShadow = false;
      } else if (m.castShadow) {
        const g = m.geometry;
        if (!g.boundingSphere) g.computeBoundingSphere();
        if (g.boundingSphere && g.boundingSphere.radius < TINY_SHADOW_RADIUS) {
          m.castShadow = false;
        }
      }
      m.receiveShadow = true;
    }
  });
  scene.add(detail);
  return tick;
}
