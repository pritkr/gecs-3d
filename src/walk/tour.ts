import { places } from "./places";
export const cameras = ["tour", "fps", "tps"] as const;
export type CameraMode = (typeof cameras)[number];
export function cameraMode(raw: string | null): CameraMode {
  return raw === "fps" || raw === "tps" ? raw : "tour";
}
type Frame = readonly [number, number, number, number, number, number];
function stop(id: string, caption: string, ...frame: Frame) {
  return { id, caption, frame };
}
// Camera and target, in the same metre frame as every walking spawn.
export const stops = [
  stop(
    "admin",
    "The entrance steps lead to the central courtyard.",
    -18,
    9,
    54,
    0,
    5,
    22,
  ),
  stop(
    "gate",
    "The main gate faces the Academic Building.",
    -7,
    4,
    43,
    0,
    1.6,
    57,
  ),
  stop(
    "courtyard",
    "Two badminton courts run end to end between the galleries.",
    -23,
    8,
    5,
    5,
    2,
    0,
  ),
  stop(
    "lab",
    "The workshop sits along the western edge of the playground.",
    1,
    12,
    -43,
    -30,
    3,
    -63,
  ),
  stop(
    "hall",
    "The auditorium stands east of the Academic Building.",
    51,
    10,
    31,
    80,
    3,
    18,
  ),
  stop(
    "field",
    "The playground lies beyond the rear passage.",
    -6,
    19,
    -33,
    31,
    0,
    -58,
  ),
  stop(
    "pond",
    "The pond sits between the playing field and residences.",
    32,
    34,
    -63,
    47,
    0,
    -118,
  ),
  stop(
    "boys1",
    "The first hostel encloses an open courtyard.",
    62,
    16,
    -12,
    101,
    4,
    -25,
  ),
  stop(
    "first",
    "The first-floor gallery connects the wings around the courts.",
    -20,
    5.5,
    -11.7,
    -11,
    5.25,
    -11.7,
  ),
  stop(
    "second",
    "The upper gallery looks over both badminton courts.",
    -27.65,
    9.25,
    3,
    0,
    3,
    0,
  ),
  stop(
    "boys2",
    "The second hostel is north of the first.",
    74,
    19,
    -61,
    112,
    4,
    -81,
  ),
  stop(
    "girls",
    "The hostel faces the far bank of the pond.",
    42,
    18,
    -145,
    74,
    4,
    -175,
  ),
  stop(
    "faculty",
    "The staff residences follow the eastern boundary.",
    89,
    15,
    -128,
    119,
    3,
    -145,
  ),
  stop(
    "tapri",
    "The tea stall is outside the main gate.",
    2,
    2,
    68,
    -7,
    1.25,
    66,
  ),
  stop(
    "sikandar",
    "The photocopy shop stands beside the tea stall.",
    2,
    2,
    75,
    -5.52,
    1.25,
    72.3,
  ),
  stop(
    "overview",
    "GEC Sheikhpura stretches from the main gate to the hostels across the pond.",
    45,
    220,
    101,
    37,
    0,
    -67,
  ),
  stop("staff","Staff quarters",113,10,-113,132,2,-126),
];
export function resolvePlace(raw: string | null) {
  const index = stops.findIndex((s) => s.id === raw);
  return index < 0 ? 0 : index;
}
export function nearest(x: number, y: number, z: number) {
  let id = 0,
    best = Infinity;
  places.forEach(([, px, py, pz], i) => {
    if (stops[i]!.id === "overview") return;
    const d = Math.hypot(x - px, z - pz) + Math.abs(y - py) * 7;
    if (d < best) {
      id = i;
      best = d;
    }
  });
  return id;
}
export class Orbit {
  x = 0;
  y = 0;
  z = 0;
  yaw = 0;
  pitch = 0;
  radius = 0;
  base = 0;
  indoor = false;
  maxPitch = 1.49;
  minZoom = 0.55;
  maxZoom = 1.8;
  maxPull = 1.65;
  elapsed = 1;
  private readonly pos: [number, number, number] = [0, 0, 0];
  frame(i: number, reduced: boolean) {
    const { id, frame } = stops[i]!;
    const [x, y, z, a, b, c] = frame;
    this.x = a;
    this.y = b;
    this.z = c;
    this.base = this.radius = Math.hypot(x - a, y - b, z - c);
    this.yaw = Math.atan2(x - a, z - c);
    this.indoor = id === "first" || id === "second";
    this.maxPitch = id === "first" ? 0.16 : id === "second" ? 0.27 : 1.49;
    this.minZoom = this.indoor ? 0.65 : 0.55;
    this.maxZoom = id === "first" ? 1.15 : id === "second" ? 1.05 : 1.8;
    this.pitch = Math.min(
      this.maxPitch,
      Math.max(0.025, Math.asin((y - b) / this.base)),
    );
    this.maxPull =
      id === "courtyard" ||
      id === "gate" ||
      id === "admin" ||
      id === "tapri" ||
      id === "sikandar"
        ? 1
        : 1.65;
    this.elapsed = reduced ? 1 : 0;
  }
  drag(dx: number, dy: number) {
    this.yaw -= dx * 0.005;
    this.pitch = Math.min(
      this.maxPitch,
      Math.max(0.025, this.pitch + dy * 0.004),
    );
  }
  zoom(delta: number) {
    this.radius = Math.max(
      this.base * this.minZoom,
      Math.min(this.base * this.maxZoom, this.radius * Math.exp(delta * 0.001)),
    );
  }
  position(dt: number, aspect: number): readonly [number, number, number] {
    const step = dt > 0 ? (dt < 1 ? dt : 1) : 0;
    const t = Math.min(1, this.elapsed + step / 0.55);
    this.elapsed = t;
    const safeAspect = aspect > 0 && Number.isFinite(aspect) ? aspect : 1;
    const pull = this.indoor
      ? 1
      : Math.min(this.maxPull, Math.max(1, 1 / safeAspect));
    const r = this.radius * (1 + 0.12 * (1 - t) ** 3) * pull;
    const horizontal = r * Math.cos(this.pitch);
    const out = this.pos;
    out[0] = this.x + horizontal * Math.sin(this.yaw);
    out[1] = this.y + r * Math.sin(this.pitch);
    out[2] = this.z + horizontal * Math.cos(this.yaw);
    return out;
  }
}
