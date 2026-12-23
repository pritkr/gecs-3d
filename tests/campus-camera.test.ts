import { expect, test } from "bun:test";
import { places } from "../src/walk/places";
import {
  cameraMode,
  Orbit,
  resolvePlace,
  stops,
  nearest,
} from "../src/walk/tour";
import { visitor } from "../src/walk/visitor";
import { Box3 } from "three";
test("legacy and canonical campus destinations resolve to one set of arrivals", () => {
  for (const [key, id] of [
    ["college", 0],
    ["admin", 0],
    ["hall", 4],
    ["field", 5],
    ["unknown", 0],
    [null, 0],
  ] as const)
    expect(resolvePlace(key)).toBe(id);
  expect(stops).toHaveLength(places.length);
  expect(cameraMode(null)).toBe("tour");
  expect(cameraMode("bad")).toBe("tour");
  for (const mode of ["fps", "tps", "tour"])
    expect(cameraMode(mode)).toBe(mode);
  for (const [i, s] of stops.entries()) {
    expect(resolvePlace(s.id)).toBe(i);
    const [, x, y, z] = places[i]!;
    if (s.id !== "overview") expect(nearest(x, y, z)).toBe(i);
  }
});
test("orbit snap, settled framing, zoom and drag stay finite", () => {
  const orbit = new Orbit();
  for (const [i, s] of stops.entries()) {
    for (const reduced of [true, false]) {
      orbit.frame(i, reduced);
      expect(orbit.radius).toBeGreaterThan(1);
      const pos = orbit.position(reduced ? 0 : 1, 1.6);
      pos.forEach((v, j) => expect(v).toBeCloseTo(s.frame[j]!, 4));
      orbit.drag(900, 800);
      orbit.zoom(1e6);
      expect(orbit.position(0.02, 0.45).every(Number.isFinite)).toBe(true);
      orbit.zoom(-1e6);
      expect(orbit.radius).toBeGreaterThan(0);
    }
  }
});
test("visitor scale fits the walking capsule", () => {
  const { root, animate } = visitor();
  animate(0, 0);
  const b = new Box3().setFromObject(root);
  expect(b.min.y).toBeCloseTo(0, 2);
  expect(b.max.y).toBeGreaterThan(1.68);
  expect(b.max.y).toBeLessThan(1.8);
  expect(b.max.x - b.min.x).toBeLessThan(0.65);
});
