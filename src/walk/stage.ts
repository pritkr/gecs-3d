import { site } from "./kit";
import { roadY } from "./levels";
import { Plan } from "./plan";

const g = site.ground,
  c = Math.cos(g.yaw),
  s = Math.sin(g.yaw);
export const booth = { x: g.x + 5 * c - 16 * s, z: g.z - 5 * s - 16 * c };
const plan = new Plan();
const deck = plan.kit(booth.x, roadY - 0.055, booth.z, g.yaw);
deck.solid(0, 0.5, 0, 16, 1, 5);
deck.solid(0, 1.65, 0, 4, 1.35, 1.2);
deck.solid(0, 3.95, -2.5, 10, 6, 0.15);
for (const side of [-1, 1]) {
  deck.solid(side * 6.3, 2.75, 0.2, 1.65, 3.5, 1.55);
  for (let i = -2; i <= 2; i++) {
    if (i === 0 && side > 0) continue;
    deck.solid(i * 8, 2.25, 4.5 + side * 8, 0.23, 4.5, 0.23);
  }
}
for (let i = 0; i < 5; i++)
  deck.solid(0, 0.1 * (i + 1), 3.9 - i * 0.31, 6, 0.2 * (i + 1), 0.32);
export const stageHulls = plan.solids;
