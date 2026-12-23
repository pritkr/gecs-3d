import { expect, test } from "bun:test";
import * as T from "three/webgpu";
import { visitor } from "../src/walk/visitor";
import { highlands } from "../src/walk/highlands";

test("Prit grips both bars and rests both soles on the pegs, even after walking", () => {
  const p = visitor();
  for (let i = 0; i < 2; i++) {
    p.animate(2, 8, true);
    p.root.updateMatrixWorld();
    let hands = 0,
      feet = 0,
      meshes = 0;
    p.root.traverse((obj) => {
      if (obj instanceof T.Mesh) meshes++;
      if (!(obj instanceof T.Group)) return;
      if (obj.position.y === -0.252) {
        const palm = obj.localToWorld(new T.Vector3(0, -0.042, 0));
        expect(Math.abs(palm.x)).toBeCloseTo(0.36, 3);
        expect(palm.y).toBeCloseTo(1.068, 3);
        expect(palm.z).toBeCloseTo(-0.335, 3);
        hands++;
      }
      if (obj.position.y === -0.376) {
        const sole = obj.localToWorld(new T.Vector3(0, -0.09, -0.04));
        expect(Math.abs(sole.x)).toBeCloseTo(0.22, 3);
        expect(sole.y).toBeCloseTo(0.364, 3);
        expect(sole.z).toBeCloseTo(-0.02, 3);
        feet++;
      }
    });
    expect(hands).toBe(2);
    expect(feet).toBe(2);
    expect(meshes).toBeLessThan(80);
    p.animate(3, 3, false);
  }
});

test("horizon stays beyond the campus with finite geometry on one material", () => {
  const hills = highlands();
  const pos = hills.geometry.getAttribute("position");
  let min = Infinity;
  for (let i = 0; i < pos.count; i++)
    min = Math.min(min, Math.hypot(pos.getX(i), pos.getZ(i)));
  expect(min).toBeGreaterThan(270);
  expect(hills.geometry.index!.count / 3).toBeLessThan(36000);
  expect(hills.geometry.getAttribute("uv").count).toBe(pos.count);
  expect(hills.material.transparent).toBe(false);
});
