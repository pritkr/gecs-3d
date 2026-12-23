import { test, expect, afterAll } from "bun:test";
import { entries, approach } from "../src/walk/interiors";
import { layout } from "../src/walk/site";
import { createWalker } from "../src/walk/physics";
const sim = await createWalker(layout().solids);
afterAll(() => sim.dispose());
entries.forEach(({ kind, yaw }, i) =>
  test(kind + " walk through gate and back", () => {
    const run = i === 2 ? 8 : i === 4 ? 6 : 7;
    const [x, y, z] = approach(i, run);
    sim.warp(x, y, z);
    for (let j = 0; j < 20; j++) sim.step(0, 0);
    for (const direction of [-1, 1]) {
      for (let j = 0; j < (run + 3) * 20; j++)
        sim.step(direction * 3 * Math.sin(yaw), direction * 3 * Math.cos(yaw));
      const p = sim.body.translation();
      const [tx, , tz] = approach(i, direction === 1 ? run : -3);
      expect(Math.hypot(p.x - tx, p.z - tz)).toBeLessThan(0.25);
    }
    if (i < 5) {
      const [cx, , cz] = approach(i, -3);
      sim.warp(cx, y, cz);
      for (let j = 0; j < 90; j++)
        sim.step(3 * Math.cos(yaw), -3 * Math.sin(yaw));
      const p = sim.body.translation();
      expect(Math.hypot(p.x - cx, p.z - cz)).toBeGreaterThan(4.2);
      for (let j = 0; j < 90; j++)
        sim.step(-3 * Math.cos(yaw), 3 * Math.sin(yaw));
      const q = sim.body.translation();
      expect(Math.hypot(q.x - cx, q.z - cz)).toBeLessThan(0.2);
    }
  }),
);

import { stageHulls, booth } from "../src/walk/stage";
import { site } from "../src/walk/kit";
import { roadY } from "../src/walk/levels";
test("stage stairs only exist on festival nights", async () => {
  const w = await createWalker(layout().solids, stageHulls);
  const a = site.ground.yaw;
  try {
    for (const on of [false, true, false, true]) {
      w.setStage(on);
      w.warp(booth.x + Math.sin(a) * 6, roadY, booth.z + Math.cos(a) * 6);
      for (let j = 0; j < 30; j++) w.step(0, 0);
      for (let j = 0; j < 90; j++) w.step(-3 * Math.sin(a), -3 * Math.cos(a));
      const pos = w.body.translation();
      expect(pos.y - roadY - 0.86).toBeCloseTo(on ? 0.945 : 0, 1);
      // Autostep spends part of the stride climbing the risers.
      expect(Math.hypot(pos.x - booth.x, pos.z - booth.z)).toBeLessThan(2.4);
    }
  } finally {
    w.dispose();
  }
});
