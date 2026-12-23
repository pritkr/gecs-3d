import { afterAll, beforeAll, expect, test } from "bun:test";
import { layout } from "../src/walk/site";
import { stairs } from "../src/walk/academic";
import { createWalker, type Walker } from "../src/walk/physics";
import { places } from "../src/walk/places";
const plan = layout();
let sim: Walker;
beforeAll(async () => {
  sim = await createWalker(plan.solids);
});
afterAll(() => sim.dispose());
function walk(x: number, z: number, frames: number) {
  for (let i = 0; i < frames; i++) sim.step(x, z);
  return sim.body.translation();
}
test("office order roles are unique and on the allocated floor", () => {
  for (const id of [
    130, 127, 133, 236, 230, 228, 216, 215, 135, 136, 233, 207, 134, 234,
  ]) {
    const labels = plan.core.signs.filter((s) => s.text.startsWith(id + " ·"));
    expect(labels).toHaveLength(1);
    expect(Math.floor(labels[0]!.y / 3.75)).toBe(Math.floor(id / 100));
    expect(labels[0]!.text).toMatch(/HOD|Department Office/);
  }
});
test("all destinations settle without displacement", () => {
  for (const [name, x, y, z] of places) {
    sim.warp(x, y, z);
    const p = walk(0, 0, 35);
    expect(Math.hypot(x - p.x, z - p.z), name).toBeLessThan(0.08);
    expect(Math.abs(y + 0.86 - p.y), name).toBeLessThan(0.12);
  }
});
test("gate to portico, courtyard, breezeway and ground", () => {
  sim.warp(0, -1.35, 47);
  const p = walk(0, -3.2, 1610);
  expect(p.z).toBeLessThan(-35);
  expect(p.y).toBeCloseTo(-0.5, 1);
});
for (const [i, [x, z, yaw]] of stairs.entries())
  for (let level = 0; level < 2; level++) {
    test("climb S" + (i + 1) + " from " + level, () => {
      const s = Math.cos(yaw);
      sim.warp(x - s * 0.96, level * 3.75, z - s);
      walk(0, 0, 18);
      const mid = walk(0, 3 * s, 138);
      expect(mid.y).toBeCloseTo(level * 3.75 + 2.735, 1);
      walk(3 * s, 0, 38);
      const end = walk(0, -3 * s, 145);
      expect(end.y).toBeCloseTo(level * 3.75 + 4.61, 1);
      expect((end.z - z) * s).toBeLessThan(-0.5);
    });
  }
for (let i = 0; i < 3; i++)
  test("gallery loop " + i, () => {
    sim.warp(-28, 3.75 * i, 11.75);
    for (const [vx, vz, t] of [
      [3, 0, 1120],
      [0, -3, 470],
      [-3, 0, 1120],
      [0, 3, 470],
    ] as const) {
      const p = walk(vx, vz, t);
      expect(p.y).toBeCloseTo(3.75 * i + 0.86, 1);
    }
    const p = sim.body.translation();
    expect(Math.hypot(p.x + 28, p.z - 11.75)).toBeLessThan(0.4);
  });
test("door and camera blocked, no wall tunnelling", () => {
  sim.warp(-14, 0, 12);
  expect(walk(0, 5.5, 120).z).toBeLessThan(13.78);
  sim.arm = 3.5;
  const dist = sim.cameraDistance(
    { x: -14, y: 1.5, z: 13 },
    { x: 0, y: 0, z: 1 },
    1 / 60,
  );
  expect(dist).toBeLessThan(0.85);
  expect(dist).toBeGreaterThan(0.25);
});
