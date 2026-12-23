import type { Hull } from "./plan";
import { roadY } from "./levels";

// Road-plane oriented boxes; reject stair ramps and upper-floor starts.
export function roadway(hulls: Hull[]) {
  const walls = hulls
    .filter((h) => {
      const dy =
        h.h / 2 +
        (Math.abs(Math.sin(h.pitch)) * h.d) / 2 +
        (Math.abs(Math.sin(h.roll)) * h.w) / 2;
      return h.y + dy > roadY + 0.1 && h.y - dy < roadY + 1.48;
    })
    .map((h) => ({
      ...h,
      c: Math.cos(h.yaw),
      s: Math.sin(h.yaw),
      a: h.w / 2,
      b: h.d / 2,
      radius: Math.hypot(h.w, h.d) / 2 + 2.7,
    }));
  return (x: number, z: number, yaw: number) => {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    const width = 1.02,
      length = 2.42;
    for (const h of walls) {
      const dx = x - h.x,
        dz = z - h.z;
      if (Math.abs(dx) > h.radius || Math.abs(dz) > h.radius) continue;
      const u = Math.abs(c * h.c + s * h.s),
        v = Math.abs(s * h.c - c * h.s);
      if (
        Math.abs(dx * c - dz * s) > width + h.a * u + h.b * v ||
        Math.abs(dx * s + dz * c) > length + h.a * v + h.b * u ||
        Math.abs(dx * h.c - dz * h.s) > h.a + width * u + length * v ||
        Math.abs(dx * h.s + dz * h.c) > h.b + width * v + length * u
      )
        continue;
      return false;
    }
    return Math.abs(x) < 300 && Math.abs(z + 62) < 300;
  };
}

export class Drive {
  speed = 0;
  steer = 0;
  braking = false;
  spin = 0;
  constructor(
    public yaw: number,
    private clear: ReturnType<typeof roadway>,
  ) {}

  step(
    x: number,
    z: number,
    throttle: number,
    turn: number,
    turbo: boolean,
    dt: number,
  ) {
    const start = this.speed;
    this.braking = start * throttle < 0;
    const target = throttle * (throttle < 0 ? 6 : turbo ? 30 : 19);
    const rate = this.braking ? 12 : !throttle ? 3.6 : turbo ? 8 : 5.5;
    this.speed += Math.max(-rate * dt, Math.min(rate * dt, target - start));
    this.steer +=
      ((turn * 0.54) / (1 + 0.006 * start * start) - this.steer) *
      (1 - Math.exp(-9 * dt));
    const travel = this.speed * dt;
    const yaw = this.yaw - (travel * Math.tan(this.steer)) / 2.84;
    const dx = -Math.sin(yaw) * travel,
      dz = -Math.cos(yaw) * travel;
    if (!this.clear(x + dx, z + dz, yaw)) {
      this.speed = 0;
      this.braking = true;
      return;
    }
    this.yaw = yaw;
    this.spin -= travel / 0.323;
  }
}
