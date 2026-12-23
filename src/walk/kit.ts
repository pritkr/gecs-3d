export const site = {
  academic: {
    x: 0,
    z: 0,
    w: 84,
    d: 56,
    yaw: 0,
  },
  annex: {
    x: -30,
    z: -63,
    w: 22,
    d: 44,
    yaw: 0,
  },
  auditorium: {
    x: 80,
    z: 18,
    w: 28,
    d: 20,
    yaw: -0.16,
  },
  tower: {
    x: -10,
    z: -117,
    w: 32,
    d: 24,
    yaw: -0.4,
  },
  ground: {
    x: 31,
    z: -57,
    w: 76,
    d: 45,
    yaw: -0.12,
  },
  pond: {
    x: 47,
    z: -118,
    w: 52,
    d: 63,
    yaw: -0.36,
  },
  hostel1: {
    x: 101,
    z: -25,
    w: 38,
    d: 52,
    yaw: -0.17,
  },
  hostel2: {
    x: 112,
    z: -81,
    w: 38,
    d: 52,
    yaw: -0.17,
  },
  hostel3: {
    x: 74,
    z: -175,
    w: 48,
    d: 40,
    yaw: -0.55,
  },
  staff1: {
    x: 116,
    z: -151,
    w: 29.8,
    d: 15.24,
    yaw: -0.78,
  },
  staff2: {
    x: 132,
    z: -126,
    w: 29.8,
    d: 15.24,
    yaw: -1.22,
  },
  shed: {
    x: 75,
    z: -87,
    w: 9,
    d: 14,
    yaw: -0.17,
  },
  north: {
    x: -8,
    z: -178,
    w: 16,
    d: 7,
    yaw: 0.55,
  },
} as const;
export const boundary: [number, number][] = [
  [-64, -126],
  [-30, -173],
  [18, -203],
  [72, -209],
  [87, -204],
  [136, -152],
  [146, -136],
  [155, -98],
  [153, -26],
  [133, 4],
  [95, 41],
  [8, 48],
  [7, 59],
  [-8, 57],
  [-43, 42],
  [-60, -1],
  [-65, -40],
  [-44, -115],
];
export type Site = { x: number; z: number; w: number; d: number; yaw: number };
export type Finish =
  | "plaster"
  | "paint"
  | "steel"
  | "glass"
  | "pv"
  | "wood"
  | "road"
  | "earth"
  | "leaf"
  | "light"
  | "tile"
  | "paver"
  | "court"
  | "trim"
  | "pool";
export interface Kit {
  box(
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    finish?: Finish,
    yaw?: number,
    pitch?: number,
    roll?: number,
  ): void;
  pole(
    color: string,
    x: number,
    y: number,
    z: number,
    diameter: number,
    h: number,
    finish?: Finish,
    yaw?: number,
    pitch?: number,
    roll?: number,
  ): void;
  leaf(
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    yaw?: number,
    pitch?: number,
    roll?: number,
  ): void;
  solid(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    yaw?: number,
    pitch?: number,
    roll?: number,
  ): void;
  sign(
    text: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    yaw: number,
    ink?: string,
    paper?: string,
  ): void;
  local(x: number, y: number, z: number, yaw?: number): Kit;
  solar(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    yaw?: number,
  ): void;
}
