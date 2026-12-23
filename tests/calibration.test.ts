import { expect, test } from "bun:test";
import { boundary, site } from "../src/walk/kit";
import { Plan } from "../src/walk/plan";
import { layout } from "../src/walk/site";
import { buildEntranceStatue } from "../src/world/buddhaFountain";
import { Box3 } from "three";

test("aligned satellite crop anchors in metre frame", () => {
  // Roof centres read from the 850 × 900 working crop; allowance for projection.
  for (const [key, u, v] of [
    ["academic", 288, 584],
    ["annex", 201, 416],
    ["pond", 417, 263],
    ["auditorium", 511, 628],
    ["tower", 259, 257],
    ["hostel1", 565, 509],
    ["hostel2", 604, 359],
  ] as const) {
    const { x, z } = site[key];
    expect(
      Math.hypot(x - (u - 288) * 0.358, z - (v - 584) * 0.358),
      key,
    ).toBeLessThanOrEqual(5);
  }
});
function insideBoundary(x: number, z: number): boolean {
  let inside = false;
  boundary.forEach(([a, b], i) => {
    const [c, d] = boundary[(i + 1) % boundary.length]!;
    if (b > z !== d > z && x < a + ((z - b) * (c - a)) / (d - b))
      inside = !inside;
  });
  return inside;
}
test("landmark centroids and rotated footprints lie inside measured perimeter", () => {
  for (const [key, s] of Object.entries(site)) {
    expect(insideBoundary(s.x, s.z), `${key} centroid`).toBe(true);
    const cos = Math.cos(s.yaw),
      sin = Math.sin(s.yaw);
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      const lx = (sx * s.w) / 2,
        lz = (sz * s.d) / 2;
      const x = s.x + lx * cos + lz * sin,
        z = s.z + lz * cos - lx * sin;
      expect(insideBoundary(x, z), `${key} corner (${sx},${sz})`).toBe(true);
    }
  }
});
test("chained local frame matches collision and sign position", () => {
  const plan = new Plan(),
    b = plan.kit(4, 1, 7, Math.PI / 2).local(3, 2, 4, -Math.PI / 2);
  b.box("#fff", 1, 1, 2, 3, 4, 5);
  b.solid(1, 1, 2, 3, 4, 5);
  b.sign("test", 1, 1, 2, 1, 1, 0);
  for (const p of [plan.parts[0]!, plan.solids[0]!, plan.signs[0]!]) {
    expect(p.x).toBeCloseTo(9);
    expect(p.y).toBeCloseTo(4);
    expect(p.z).toBeCloseTo(6);
    expect(p.yaw).toBeCloseTo(0);
  }
});
test("entrance stone rests on its local origin and fits the recess", () => {
  const bounds = new Box3().setFromObject(buildEntranceStatue());
  expect(bounds.min.y).toBeCloseTo(0);
  expect(bounds.max.y).toBeCloseTo(1.28);
  expect((bounds.max.x - bounds.min.x) / bounds.max.y).toBeCloseTo(
    230 / 215,
    1,
  );
});
test("no roadway runs through a hostel courtyard", () => {
  for (const h of [site.hostel1, site.hostel2, site.hostel3]) {
    for (const r of layout().core.parts.filter(
      (p) => p.finish === "road" && Math.max(p.w, p.d) > 5,
    )) {
      const x = h.x - r.x,
        z = h.z - r.z;
      const u = Math.abs(x * Math.cos(r.yaw) - z * Math.sin(r.yaw)) - r.w / 2;
      const v = Math.abs(x * Math.sin(r.yaw) + z * Math.cos(r.yaw)) - r.d / 2;
      expect(Math.hypot(Math.max(0, u), Math.max(0, v))).toBeGreaterThan(12);
    }
  }
});
