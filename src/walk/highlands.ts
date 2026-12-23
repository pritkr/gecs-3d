import * as T from "three/webgpu";

// A continuous distant skyline. Directions repeat exactly at 2π. All layers
// share one opaque draw; the skyline follows camera X/Z, not its pitch.
export function highlands() {
  const uv: number[] = [];
  const points: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const mist = new T.Color(0xd5e9eb);
  const rock = new T.Color(0xb3b4a4);
  const tint = new T.Color();
  let seed = 3482;
  const rand = () =>
    ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const rows = 10,
    count = 512;
  const tau = Math.PI * 2;
  const { sin, cos } = Math;
  const vertex = (a: number, radius: number, height: number) => {
    uv.push((a / tau) * 23, height / 66 + 0.12 * sin(a * 29));
    points.push(sin(a) * radius, height, -cos(a) * radius);
    colors.push(tint.r, tint.g, tint.b);
  };
  for (let layer = 0; layer < 3; layer++) {
    const base = new T.Color([0x37694f, 0x588881, 0x94b6c7][layer]!);
    const radius = 318 + layer * 48;
    const first = points.length / 3;
    const profile = (a: number) => {
      const b = a + 1.83 * layer;
      const valley = Math.pow(Math.abs(cos(a - 0.34)), 18);
      const crest =
        0.117 +
        layer * 0.066 +
        0.035 * sin(3 * b) +
        0.022 * cos(7 * b + 0.6) +
        0.014 * sin(12 * b + 1.8) +
        0.009 * cos(23 * b) +
        0.005 * sin(51 * b) +
        0.002 * cos(97 * b);
      return Math.max(0.044, crest * (1 - 0.77 * valley));
    };
    for (let i = 0; i <= count; i++) {
      const a = (i / count) * tau;
      const top = profile(a);
      for (let j = 0; j <= rows; j++) {
        const t = j / rows;
        const b =
          a + (1 - t) * (0.058 * sin(a * 8 + layer) + 0.035 * sin(a * 19));
        const fold =
          0.5 +
          0.25 * cos(b * 24) +
          0.17 * sin(b * 43 + layer) +
          0.08 * sin(b * 85);
        const slope = (profile(b + 0.008) - profile(b - 0.008)) * 19;
        const r = radius - (1 - t) * (22 + 15 * fold);
        const y = -18 * (1 - t) + radius * t * (top + (1 - t) * 0.043 * fold);
        tint.copy(base);
        if (layer && t > 0.7 && slope > 0.35) tint.lerp(rock, 0.18);
        tint
          .multiplyScalar(
            0.74 + 0.41 * fold + 0.24 * slope + 0.09 * sin(b * 161 + t * 7),
          )
          .lerp(mist, (0.64 - layer * 0.09) * (1 - t) ** 1.7 + 0.04);
        vertex(a, r, y);
        const n = first + i * (rows + 1) + j;
        if (i && j)
          indices.push(n - rows - 2, n - 1, n, n - rows - 2, n, n - rows - 1);
      }
    }
    if (layer === 0) {
      // Uneven groves break the near skyline without transparent cards.
      for (let i = 0; i < 4400; i++) {
        const a = rand() * tau;
        if (sin(a * 21) + cos(a * 13) < -0.65) continue;
        const depth = i < 1600 ? 0 : rand() * 0.55;
        const h = 1.35 + rand() * 4.7,
          y = radius * profile(a) * (1 - depth) - 1.55 - 18 * depth;
        const r = radius - 1 - depth * 48;
        const n = points.length / 3;
        tint
          .copy(base)
          .multiplyScalar(0.48 + rand() * 0.49)
          .lerp(mist, depth * 0.44);
        vertex(a - 0.0035, r, y);
        vertex(a + 0.0035, r, y);
        tint.multiplyScalar(1.3);
        vertex(a, r, y + h);
        indices.push(n, n + 1, n + 2);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  // A tileable canopy grain breaks up long facets without a fragment noise loop.
  const data = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < data.length; i += 4) {
    const x = (((i / 4) % 256) * tau) / 256,
      y = (Math.floor(i / 1024) * tau) / 256;
    const value = Math.min(
      255,
      175 +
        rand() * 64 +
        12 * sin(x * 9 + sin(y * 7) * 3) +
        16 * cos(y * 5 + x * 4),
    );
    data[i] = data[i + 1] = data[i + 2] = value;
    data[i + 3] = 255;
  }
  const map = new T.DataTexture(data, 256, 256);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  const material = new T.MeshBasicMaterial({
    map,
    vertexColors: true,
    side: T.DoubleSide,
    fog: false,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.name = "Highland horizon";
  mesh.frustumCulled = false;
  mesh.renderOrder = -9;
  return mesh;
}
