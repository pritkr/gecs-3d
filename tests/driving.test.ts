import { expect, test } from "bun:test";
import { Drive, roadway } from "../src/walk/driving";
import { layout } from "../src/walk/site";
import { sportBody } from "../src/world/campusCars";

test("spawn fits, parked cars block the full chassis, not just the driver", () => {
  const clear = roadway(layout().solids);
  expect(clear(-11, 50, Math.atan2(-11, 27))).toBe(true);
  expect(clear(-9, 46, Math.atan2(-9, 23))).toBe(true);
  expect(clear(15, 31, 0)).toBe(false);
  expect(clear(20, 28, Math.PI / 2)).toBe(false);
});

test("accelerate, brake, reverse, steer and stop at a wall", () => {
  const d = new Drive(0, () => true);
  const step = (t: number, s = 0) => d.step(0, 0, t, s, false, 1 / 60);
  for (let i = 0; i < 60; i++) step(1);
  expect(d.speed).toBeCloseTo(5.5);
  step(-1);
  expect(d.braking).toBe(true);
  for (let i = 0; i < 120; i++) step(-1, 1);
  expect(d.speed).toBeCloseTo(-6);
  expect(d.yaw).toBeGreaterThan(0);
  const wall = new Drive(0, (_, z) => z >= -0.01);
  wall.speed = 20;
  wall.step(0, 0, 1, 0, true, 1 / 60);
  expect(wall.speed).toBe(0);
  expect(wall.spin).toBe(0);
});

test("sedan has independent steering pivots and brake lights", () => {
  const model = sportBody();
  expect(model.children.filter((m) => m.name === "front")).toHaveLength(2);
  expect(model.children.filter((m) => m.name === "rear")).toHaveLength(2);
  expect(model.getObjectByName("brakes")).toBeDefined();
});
