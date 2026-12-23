import { shore } from "./shore";
import { roadY } from "./levels";
import * as T from "three/webgpu";
import {
  abs,
  cameraPosition,
  clamp,
  color,
  dot,
  float,
  floor,
  fract,
  fwidth,
  max,
  min,
  mix,
  normalWorld,
  positionWorld as p,
  reflect,
  reflector,
  sin,
  smoothstep,
  texture,
  time,
  uniform,
  uv,
  vec2,
  vec3,
} from "three/tsl";
import type { Finish } from "./kit";
import { site } from "./kit";
export const night = uniform(0);
export const sunDir = uniform(new T.Vector3());
export const hot = uniform(0);
export const zenith = uniform(new T.Color());
export const horizon = uniform(new T.Color());
const n = 256;
// Tileable octave noise. Red = concrete mottling, green = grain, blue = runoff mask.
function aggregate() {
  const data = new Uint8Array(n * n * 4);
  let seed = 25;
  const rng = () =>
    ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  const fields = Array.from({ length: 7 }, (_, i) => {
    const w = 4 << i,
      grid = Float32Array.from({ length: w * w }, rng);
    return (x: number, y: number) => {
      const X = (x * w) / n,
        Y = (y * w) / n,
        u = Math.floor(X),
        v = Math.floor(Y);
      const at = (a: number, b: number) => grid[(a % w) + (b % w) * w]!;
      const l = (a: number, b: number, t: number) =>
        a + (b - a) * t * t * (3 - 2 * t);
      return l(
        l(at(u, v), at(u + 1, v), X - u),
        l(at(u, v + 1), at(u + 1, v + 1), X - u),
        Y - v,
      );
    };
  });
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = (x + y * n) * 4;
      let sum = 0;
      fields.forEach((f, j) => (sum += f(x, y) / (j + 1)));
      data[i] = Math.min(255, Math.max(0, (sum - 1.29) * 190 + 128));
      data[i + 1] = rng() * 255;
      data[i + 2] = fields[4]!(x, y) * 255;
      data[i + 3] = 255;
    }
  const tex = new T.DataTexture(data, n, n);
  tex.anisotropy = 4;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}
const noise = aggregate();
const direction = p.sub(cameraPosition).normalize();
function skyRay(dir: typeof direction) {
  const y = dir.y.max(0.001);
  const horizonGlow = smoothstep(0.0, 0.30, y).oneMinus().pow(1.9);
  const midGlow = smoothstep(0.02, 0.34, y).mul(
    smoothstep(0.30, 0.84, y).oneMinus(),
  );
  const mu = dot(dir, sunDir).max(0);
  // Warmer Mie forward-scattering aura near the sun + soft golden horizon spread.
  const mieGlow = mu
    .pow(4.5)
    .mul(horizonGlow)
    .mul(mix(0.16, 0.34, hot))
    .add(mu.pow(12).mul(0.075).mul(mix(0.75, 1.25, hot)))
    .mul(night.oneMinus());
  // Golden-hour Belt of Venus: warm peach band near horizon melting into soft twilight violet above.
  const antiSun = mu.oneMinus().clamp(0, 1);
  const peachBand = smoothstep(0.0, 0.22, y)
    .oneMinus()
    .mul(smoothstep(0.0, 0.035, y))
    .mul(hot)
    .mul(night.oneMinus());
  const violetBand = smoothstep(0.06, 0.26, y)
    .mul(smoothstep(0.28, 0.68, y).oneMinus())
    .mul(antiSun.mul(0.62).add(0.38))
    .mul(hot)
    .mul(night.oneMinus());
  const skyBase = mix(horizon, zenith, y.pow(0.45))
    .add(
      mix(horizon, zenith, float(0.26))
        .mul(midGlow)
        .mul(mix(0.035, 0.065, hot))
        .mul(night.mul(0.55).oneMinus()),
    )
    .add(vec3(0.42, 0.22, 0.44).mul(violetBand).mul(0.28))
    .add(vec3(1.0, 0.62, 0.38).mul(peachBand).mul(0.18));
  const sky = skyBase
    .add(
      horizon.mul(
        horizonGlow.mul(mix(0.08, 0.16, hot)).mul(night.mul(0.5).oneMinus()),
      ),
    )
    .add(mix(vec3(1.0, 0.93, 0.78), vec3(1.0, 0.54, 0.20), hot).mul(mieGlow));
  // Dual-altitude slow-drifting volumetric cloud deck with sun-offset self-shadowing.
  const line = dir.xz.div(y.add(0.145));
  const driftLow = time.mul(vec2(0.0085, 0.0032));
  const driftHigh = time.mul(vec2(-0.0042, 0.0058));
  const breathe = sin(time.mul(0.14)).mul(0.015);
  const cBroad = texture(noise, line.mul(vec2(0.13, 0.24)).add(driftLow)).r;
  const cMid = texture(
    noise,
    line.mul(vec2(0.38, 0.58)).sub(driftLow.mul(0.85)).add(vec2(0.17, 0.31)),
  ).r;
  // Directional sample slightly shifted toward sunDir creates lit tops and soft undersides.
  const sunShift = sunDir.xz.mul(0.042);
  const cLit = texture(
    noise,
    line.mul(vec2(0.13, 0.24)).add(driftLow).add(sunShift),
  ).r;
  const cloudDensity = cBroad
    .mul(0.58)
    .add(cMid.mul(0.30))
    .add(breathe)
    .add(0.04);
  const cloudSelfLit = clamp(cloudDensity.sub(cLit).mul(2.4).add(0.52), 0.15, 1.0);
  // High silky cirrus veil drifting gently on a cross-wind.
  const cWispA = texture(
    noise,
    line.mul(vec2(0.92, 1.52)).add(driftHigh),
  ).b;
  const cWispB = texture(
    noise,
    line.mul(vec2(1.65, 2.25)).add(driftHigh.mul(1.35)).add(vec2(0.41, 0.19)),
  ).r;
  const cirrus = smoothstep(0.54, 0.88, cWispA.mul(0.62).add(cWispB.mul(0.38)));
  const cloudThin = smoothstep(0.43, 0.77, cloudDensity);
  const cloudCore = smoothstep(0.58, 0.89, cloudDensity);
  const cloudEdge = cloudThin.sub(cloudCore.mul(0.76)).max(0);
  const altitudeFade = smoothstep(0.015, 0.24, y);
  const haze = max(cloudThin.mul(0.62), cirrus.mul(0.16)).mul(altitudeFade);
  // Warmer golden silver-lining halo around the sun disk, safely below washout.
  const sunDisk = mu
    .pow(360)
    .mul(0.42)
    .add(smoothstep(0.99989, 0.99994, mu).mul(2.8))
    .add(mu.pow(18).mul(0.16))
    .add(mu.pow(6).mul(0.05));
  const rimAmt = mu
    .pow(4.5)
    .mul(0.13)
    .add(mu.pow(20).mul(0.16))
    .mul(cloudEdge.mul(0.95).add(0.30))
    .mul(night.oneMinus());
  const silverLining = mu
    .pow(30)
    .mul(0.20)
    .mul(cloudEdge.add(cirrus.mul(0.35)))
    .mul(night.oneMinus());
  const moonCloudRim = mu
    .pow(7)
    .mul(0.14)
    .mul(cloudEdge.mul(0.85).add(cirrus.mul(0.3)))
    .mul(night);
  const cloudBase = mix(
    horizon,
    mix(vec3(0.97, 0.95, 0.92), vec3(1.0, 0.70, 0.46), hot),
    night.oneMinus().mul(0.34),
  ).mul(mix(1.04, 0.97, hot));
  const cloudShadow = mix(
    cloudBase.mul(mix(0.84, 0.76, hot)),
    vec3(0.34, 0.26, 0.40),
    hot.mul(night.oneMinus()).mul(0.22),
  );
  const cloudLit = mix(cloudShadow, cloudBase, cloudSelfLit);
  const cloudRim = mix(vec3(1.0, 0.95, 0.84), vec3(1.0, 0.60, 0.26), hot)
    .mul(rimAmt.add(silverLining))
    .add(vec3(0.76, 0.86, 1.0).mul(moonCloudRim));
  // Clamp cloud luminance below ~1.20 bloom threshold so highlights stay velvety, never blown white.
  const cloudTint = min(
    mix(cloudLit, cloudShadow, cloudCore.mul(0.26))
      .add(cloudRim)
      .add(
        mix(vec3(0.98, 0.92, 0.86), vec3(1.0, 0.74, 0.56), hot)
          .mul(cirrus)
          .mul(0.08)
          .mul(night.oneMinus()),
      ),
    vec3(1.16, 1.13, 1.10),
  );
  // Dual-layer night stars with gentle per-cell twinkle shimmer.
  const starGrid = dir.xz.div(y.add(0.32)).mul(220);
  const starCell = floor(starGrid);
  const starHash = fract(
    sin(dot(starCell, vec2(127.1, 311.7))).mul(43758.5453),
  );
  const starHash2 = fract(
    sin(dot(starCell, vec2(269.5, 183.3))).mul(43758.5453),
  );
  const starDist = fract(starGrid).sub(0.5).length();
  const starTwinkle = sin(
    time.mul(starHash2.mul(1.8).add(1.1)).add(starHash.mul(6.28318)),
  )
    .mul(0.28)
    .add(0.72);
  const starAlt = smoothstep(0.06, 0.32, y)
    .mul(haze.mul(0.86).oneMinus())
    .mul(night);
  const starMask = smoothstep(0.974, 0.996, starHash)
    .mul(smoothstep(0.21, 0.024, starDist))
    .mul(starAlt)
    .mul(starTwinkle);
  const starColor = mix(
    vec3(0.76, 0.88, 1.0),
    vec3(1.0, 0.95, 0.84),
    starHash2,
  ).mul(starHash2.mul(0.5).add(0.52));
  const fineGrid = dir.xz.div(y.add(0.32)).mul(360);
  const fineCell = floor(fineGrid);
  const fineHash = fract(
    sin(dot(fineCell, vec2(419.2, 371.9))).mul(43758.5453),
  );
  const fineDist = fract(fineGrid).sub(0.5).length();
  const fineTwinkle = sin(
    time.mul(fineHash.mul(2.1).add(0.9)).add(fineHash.mul(6.28318)),
  )
    .mul(0.25)
    .add(0.75);
  const fineStars = smoothstep(0.983, 0.999, fineHash)
    .mul(smoothstep(0.22, 0.04, fineDist))
    .mul(starAlt)
    .mul(fineTwinkle)
    .mul(0.46);
  // Soft atmospheric moonlight veil & crisp pearlescent moon disk at Dandiya night.
  const moonVeil = smoothstep(0.0, 0.36, y)
    .oneMinus()
    .mul(mu.mul(0.55).add(0.45))
    .mul(0.055)
    .mul(night);
  const moonHalo = mu
    .pow(85)
    .mul(0.20)
    .add(mu.pow(16).mul(0.072))
    .add(mu.pow(4.5).mul(0.028));
  const moon = moonHalo
    .add(smoothstep(0.9995, 0.99972, mu).mul(0.95))
    .mul(night);
  // Subtle micro-dither breaks 8-bit gradient banding across smooth sky and horizon transitions.
  const dither = fract(
    sin(dot(dir.xy.add(dir.z.mul(0.37)), vec2(12.9898, 78.233))).mul(43758.5453),
  )
    .sub(0.5)
    .mul(0.005);
  const skyBlended = min(mix(sky, cloudTint, haze), vec3(2.4, 2.2, 2.0));
  return skyBlended
    .add(
      mix(vec3(1, 0.92, 0.74), vec3(1, 0.44, 0.14), hot)
        .mul(sunDisk)
        .mul(night.oneMinus()),
    )
    .add(starColor.mul(starMask))
    .add(vec3(0.78, 0.87, 1.0).mul(fineStars))
    .add(vec3(0.70, 0.82, 0.98).mul(moonVeil))
    .add(vec3(0.80, 0.89, 1.0).mul(moon))
    .add(dither);
}
export function makeSky() {
  const m = new T.MeshBasicNodeMaterial({
    side: T.BackSide,
    depthWrite: false,
    fog: false,
  });
  m.colorNode = skyRay(direction);
  const sky = new T.Mesh(new T.SphereGeometry(430, 32, 22), m);
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  return sky;
}
// Analytic, single-bounce reflection ray against the four finite courtyard walls.
// The reflected pattern is a coarse proxy, not a second render of the entire scene.
function wetReflection() {
  const r = reflect(direction, vec3(0, 1, 0));
  const dist = vec2(26, 9.5)
    .sub(p.xz.clamp(vec2(-26, -9.5), vec2(26, 9.5)).mul(r.xz.sign()))
    .div(max(abs(r.xz), vec2(0.0001)));
  const t = min(dist.x, dist.y);
  const hit = p.add(r.mul(t));
  const wall = smoothstep(12.25, 12.4, hit.y).oneMinus();
  const bayCoord = mix(hit.x, hit.z, dist.x.lessThan(dist.y).select(1, 0))
    .add(2)
    .div(4);
  const bays = fract(bayCoord);
  const floorCoord = hit.y.div(3.75);
  const floorFrac = fract(floorCoord);
  const paneCell = vec2(floor(bayCoord), floor(floorCoord));
  const h1 = fract(sin(dot(paneCell, vec2(12.9898, 78.233))).mul(43758.5453));
  const h2 = fract(sin(dot(paneCell, vec2(39.3468, 11.135))).mul(23421.631));
  const paneMask = smoothstep(0.12, 0.19, bays)
    .mul(smoothstep(0.81, 0.88, bays).oneMinus())
    .mul(smoothstep(0.24, 0.32, floorFrac))
    .mul(smoothstep(0.55, 0.63, floorFrac).oneMinus());
  const lit = paneMask.mul(smoothstep(0.42, 0.58, h1));
  const paneGlow = mix(
    vec3(0.92, 0.48, 0.18),
    vec3(0.3, 0.76, 0.98),
    smoothstep(0.66, 0.86, h2),
  )
    .mul(h2.mul(0.34).add(0.46))
    .mul(mix(1.0, 1.26, night));
  return mix(horizon, mix(vec3(0.045, 0.042, 0.046), paneGlow, lit), wall);
}
export function finish(kind: Finish) {
  const m = new T.MeshStandardNodeMaterial({ roughness: 0.83 });
  const face = abs(normalWorld);
  const ground = face.y.greaterThan(0.7);
  const coord = ground.select(p.xz, face.x.greaterThan(0.7).select(p.zy, p.xy));
  const flakes = texture(noise, coord.mul(0.32));
  const grain = texture(noise, coord.mul(1.6)).g;
  const wear = flakes.r.sub(0.5);
  const ray = reflect(direction, normalWorld);
  if (kind === "glass" || kind === "pv") {
    const isPv = kind === "pv";
    m.metalness = isPv ? 0.36 : 0.18;
    m.roughness = isPv ? 0.16 : 0.06;
    const edge = dot(direction.negate(), normalWorld)
      .saturate()
      .oneMinus()
      .pow(isPv ? 3.5 : 4.2);
    const skyUp = mix(horizon, zenith, ray.y.clamp(0, 1).pow(0.58));
    const groundBounce = mix(vec3(0.09, 0.095, 0.105), horizon.mul(0.65), 0.52);
    const skyRefl = mix(groundBounce, skyUp, smoothstep(-0.18, 0.14, ray.y));
    const reflAmt = edge.mul(0.84).add(0.07);
    const sunSpec = dot(ray, sunDir)
      .max(0)
      .pow(180)
      .mul(0.65)
      .mul(night.oneMinus());
    if (isPv) {
      const cellUv = uv().mul(vec2(10, 6));
      const f = fract(cellUv);
      const id = floor(cellUv);
      const cellVar = fract(
        sin(dot(id, vec2(12.9898, 78.233))).mul(43758.5453),
      );
      const borderX = f.x.lessThan(0.045).or(f.x.greaterThan(0.955));
      const borderY = f.y.lessThan(0.065).or(f.y.greaterThan(0.935));
      const busbar = abs(f.x.sub(0.5)).lessThan(0.012);
      const grid = borderX.or(borderY).or(busbar);
      const silicon = mix(
        vec3(0.065, 0.115, 0.23),
        vec3(0.105, 0.185, 0.35),
        cellVar,
      );
      m.roughnessNode = grid
        .select(float(0.32), float(0.15).add(wear.mul(0.03)))
        .clamp(0.1, 0.4);
      m.colorNode = grid.select(vec3(0.8, 0.84, 0.88), silicon);
      m.emissiveNode = mix(vec3(0.01, 0.018, 0.032), skyRefl, reflAmt)
        .mul(grid.select(0.24, 0.56))
        .add(
          mix(vec3(1.0, 0.94, 0.82), vec3(1.0, 0.64, 0.34), hot)
            .mul(sunSpec)
            .mul(grid.select(0.2, 0.45)),
        );
    } else {
      m.roughnessNode = float(0.055)
        .add(wear.mul(0.02))
        .add(grain.sub(0.5).mul(0.012))
        .clamp(0.04, 0.1);
      const paneCell = floor(p.mul(vec3(0.55, 0.34, 0.55)));
      const h1 = fract(
        sin(dot(paneCell, vec3(12.9898, 78.233, 37.719))).mul(43758.5453),
      );
      const h2 = fract(
        sin(
          dot(
            paneCell.add(vec3(17.1, 3.7, 11.3)),
            vec3(39.3468, 11.135, 83.155),
          ),
        ).mul(23421.631),
      );
      const litMask = smoothstep(0.42, 0.58, h1);
      const interiorColor = mix(
        vec3(0.95, 0.54, 0.22),
        vec3(0.36, 0.78, 1.0),
        smoothstep(0.66, 0.86, h2),
      );
      const interiorGlow = interiorColor
        .mul(litMask)
        .mul(h2.mul(0.34).add(0.2))
        .mul(night);
      // NodeMaterial multiplies colorNode by instanceColor automatically.
      // Darken base heavily toward realistic smoky charcoal-blue interior depth (matches real videos).
      m.colorNode = mix(vec3(0.22, 0.26, 0.31), vec3(0.34, 0.39, 0.45), h1);
      const glassReflAmt = edge.mul(0.82).add(0.04);
      const glassTint = mix(
        vec3(0.88, 0.94, 1.02),
        vec3(1.02, 0.92, 0.82),
        hot.mul(0.45),
      );
      m.emissiveNode = mix(vec3(0.008, 0.012, 0.018), skyRefl.mul(glassTint), glassReflAmt)
        .mul(mix(mix(0.34, 0.48, hot), 0.30, night))
        .add(
          mix(vec3(1.0, 0.95, 0.86), vec3(1.0, 0.68, 0.36), hot)
            .mul(sunSpec)
            .mul(edge.mul(0.6).add(0.4)),
        )
        .add(interiorGlow);
    }
  } else if (kind === "light" || kind === "pool") {
    m.emissiveNode = vec3(1, 0.72, 0.4).mul(night.mul(4).add(hot.mul(1.4)).add(0.06));
  } else if (kind === "steel") {
    const brush = texture(noise, coord.mul(vec2(14.0, 1.6))).g.sub(0.5);
    const steelEdge = dot(direction.negate(), normalWorld)
      .saturate()
      .oneMinus()
      .pow(3.4);
    const steelSun = dot(ray, sunDir)
      .max(0)
      .pow(64)
      .mul(0.28)
      .add(dot(ray, sunDir).max(0).pow(16).mul(0.06))
      .mul(night.oneMinus());
    m.metalness = 0.88;
    m.roughnessNode = float(0.24)
      .add(wear.mul(0.07))
      .add(brush.mul(0.08))
      .add(grain.sub(0.5).mul(0.04))
      .clamp(0.16, 0.36);
    const steelTone = float(1)
      .add(wear.mul(0.06))
      .add(brush.mul(0.055))
      .add(grain.sub(0.5).mul(0.03));
    const steelWarm = mix(
      vec3(1.02, 0.99, 0.95),
      vec3(1.04, 0.96, 0.88),
      hot,
    );
    m.colorNode = vec3(steelTone).mul(mix(steelWarm, vec3(0.98, 0.99, 1.02), night.mul(0.65)));
    m.emissiveNode = mix(
      vec3(1.0, 0.93, 0.82),
      vec3(1.0, 0.68, 0.36),
      hot,
    )
      .mul(steelSun)
      .mul(steelEdge.mul(0.55).add(0.45))
      .add(
        mix(horizon, vec3(0.98, 0.9, 0.78), hot.mul(0.55).add(0.25))
          .mul(steelEdge)
          .mul(mix(0.055, 0.035, night)),
      );
  } else if (kind === "leaf") {
    m.colorNode = vec3(normalWorld.y.mul(0.34).add(0.88)).mul(
      flakes.r.mul(0.52).add(0.73),
    );
  } else {
    const splash = smoothstep(
      roadY,
      wear.mul(0.36).add(roadY + 0.68),
      p.y,
    ).oneMinus();
    const streak = texture(noise, coord.mul(vec2(0.63, 0.042))).b;
    const macro = texture(noise, coord.mul(0.06)).r.sub(0.5);
    let albedo = float(1)
      .add(wear.mul(kind === "earth" ? 0.32 : 0.26))
      .add(macro.mul(kind === "earth" ? 0.1 : 0.12))
      .add(grain.sub(0.5).mul(kind === "earth" ? 0.26 : 0.11))
      .sub(splash.mul(streak.add(0.32)).mul(ground.select(0.025, 0.21)));
    let colorTint: T.Node<"vec3"> = vec3(1);
    if (kind === "tile") {
      // Large rectangular semi-polished Kota stone slabs with light cement grout.
      const slabGrid = coord.div(vec2(0.92, 0.58));
      const slabLine = abs(fract(slabGrid.add(0.5)).sub(0.5));
      const slabD = min(slabLine.x, slabLine.y);
      const slabGap = float(0.009);
      const slabAA = fwidth(slabD).max(0.001);
      const slabSeam = smoothstep(slabGap.sub(slabAA), slabGap.add(slabAA), slabD)
        .oneMinus()
        .mul(clamp(slabGap.div(slabAA), 0, 1));
      const cellId = slabGrid.add(0.5).floor();
      const cellH1 = fract(sin(dot(cellId, vec2(127.1, 311.7))).mul(43758.5453));
      const cellH2 = fract(sin(dot(cellId, vec2(269.5, 183.3))).mul(43758.5453));
      const slabTone = mix(
        vec3(0.92, 0.96, 0.98),
        vec3(0.93, 0.97, 0.92),
        cellH2,
      ).mul(cellH1.sub(0.5).mul(0.12).add(1));
      const terrazzoSpeck = grain.sub(0.5).mul(0.09);
      albedo = mix(
        albedo.add(cellH1.sub(0.5).mul(0.065)).add(terrazzoSpeck),
        float(1.14),
        slabSeam.mul(ground.select(0.62, 0.25)),
      );
      colorTint = ground.select(
        mix(slabTone, vec3(1.02, 1.02, 1.0), slabSeam.mul(0.75)),
        vec3(1),
      );
      const patchA = texture(noise, coord.mul(0.115)).r;
      const patchB = texture(noise, coord.mul(0.28)).b;
      const patch = patchA.mul(0.68).add(patchB.mul(0.32)).add(wear.mul(0.17));
      const wetMood = max(night, hot.mul(0.68)).add(0.12).clamp(0, 1);
      const wet = smoothstep(0.51, 0.67, patch).mul(wetMood);
      // Covered corridors should not mirror the open night sky.
      const damp = wet.mul(0.12);
      const baseRough = float(0.34)
        .add(wear.mul(0.06))
        .add(cellH1.sub(0.5).mul(0.05))
        .add(grain.sub(0.5).mul(0.04))
        .clamp(0.28, 0.42);
      m.roughnessNode = mix(
        mix(baseRough, float(0.28), damp),
        float(0.88),
        slabSeam,
      ).clamp(0.28, 0.92);
      albedo = albedo.mul(damp.mul(0.12).oneMinus());
      const fresnelTile = ray.y.abs().saturate().oneMinus().pow(2.6);
      const daySpec = dot(ray, sunDir)
        .max(0)
        .pow(36)
        .mul(0.26)
        .add(dot(ray, sunDir).max(0).pow(10).mul(0.065));
      const daylightStreak = mix(
        vec3(1.0, 0.97, 0.91),
        vec3(1.0, 0.72, 0.44),
        hot,
      )
        .mul(daySpec)
        .mul(fresnelTile.mul(0.65).add(0.35))
        .mul(night.oneMinus())
        .mul(ground.select(1, 0))
        .mul(slabSeam.oneMinus());
      m.emissiveNode = horizon
        .mul(damp)
        .mul(night.oneMinus())
        .mul(ray.y.abs().saturate().oneMinus().pow(2.2).mul(0.07))
        .add(daylightStreak);
    } else if (kind === "paver" || kind === "road") {
      let seamMask: T.Node<"float">;
      let paverRoughBoost: T.Node<"float"> = float(0);
      if (kind === "paver") {
        // Exact 2:1 interlocking herringbone brick pavers (224mm x 112mm) matching v_entry_1.jpg.
        const u = coord.div(0.112);
        const cell = floor(u);
        const f = fract(u);
        const s = floor(fract(cell.x.add(cell.y).mul(0.25).add(0.001)).mul(4));
        const is0 = s.lessThan(0.5);
        const is1 = s.greaterThan(0.5).and(s.lessThan(1.5));
        const is2 = s.greaterThan(1.5).and(s.lessThan(2.5));
        const brickId = is0.select(
          cell,
          is1.select(
            vec2(cell.x.sub(1), cell.y),
            is2.select(cell, vec2(cell.x, cell.y.sub(1))),
          ),
        );
        const d0 = min(f.x, min(f.y, f.y.oneMinus()));
        const d1 = min(f.x.oneMinus(), min(f.y, f.y.oneMinus()));
        const d2 = min(f.y, min(f.x, f.x.oneMinus()));
        const d3 = min(f.y.oneMinus(), min(f.x, f.x.oneMinus()));
        const edgeDist = is0.select(d0, is1.select(d1, is2.select(d2, d3)));
        // Continuous coordinate derivatives avoid mip flickering across brick boundaries.
        const edgeAA = max(fwidth(u.x), fwidth(u.y)).max(0.0015);
        const gap = float(0.036);
        const bevel = float(0.105);
        const seamFade = clamp(gap.mul(2.45).div(edgeAA), 0, 1);
        const seam = smoothstep(gap.sub(edgeAA), gap.add(edgeAA), edgeDist)
          .oneMinus()
          .mul(seamFade);
        const edgeBevel = smoothstep(gap, bevel, edgeDist)
          .oneMinus()
          .mul(seam.oneMinus())
          .mul(seamFade);
        const bh1 = fract(
          sin(dot(brickId, vec2(127.1, 311.7))).mul(43758.5453),
        );
        const bh2 = fract(
          sin(dot(brickId, vec2(269.5, 183.3))).mul(43758.5453),
        );
        const bh3 = fract(
          sin(dot(brickId, vec2(419.2, 371.9))).mul(43758.5453),
        );
        // Crisp red-tan terracotta palette matching v_entry_1.jpg in bright daylight.
        const terracotta = mix(
          vec3(1.22, 0.81, 0.68),
          vec3(1.14, 0.74, 0.64),
          bh2,
        );
        const warmTan = mix(
          vec3(1.20, 0.98, 0.80),
          vec3(1.14, 0.89, 0.72),
          bh2,
        );
        const dustPatch = smoothstep(0.36, 0.84, flakes.r.add(macro.mul(0.5)));
        const brickBase = mix(terracotta, warmTan, smoothstep(0.18, 0.84, bh1));
        const brickTint = mix(
          brickBase,
          vec3(1.10, 1.01, 0.89),
          dustPatch.mul(0.18),
        );
        const mortarTint = mix(
          vec3(0.95, 0.88, 0.78),
          vec3(1.06, 0.98, 0.88),
          dustPatch,
        );
        albedo = albedo
          .mul(bh3.sub(0.5).mul(0.16).add(1.03))
          .add(grain.sub(0.5).mul(0.075))
          .sub(edgeBevel.mul(0.085));
        albedo = mix(
          albedo,
          float(0.83).add(grain.sub(0.5).mul(0.08)),
          seam.mul(0.80),
        );
        colorTint = mix(brickTint, mortarTint, seam.mul(0.82));
        seamMask = seam;
        paverRoughBoost = bh3.sub(0.5).mul(0.12);
      } else {
        const grid = coord.div(4.2);
        const line = abs(fract(grid.add(0.5)).sub(0.5));
        const d = min(line.x, line.y);
        const gap = float(0.0018);
        const aa = fwidth(d).max(0.001);
        const seam = smoothstep(gap.sub(aa), gap.add(aa), d)
          .oneMinus()
          .mul(clamp(gap.div(aa), 0, 1));
        const fineGrit = texture(noise, coord.mul(3.6)).g.sub(0.5);
        const medAgg = texture(noise, coord.mul(0.85)).r.sub(0.5);
        const trackMask = smoothstep(
          0.32,
          0.78,
          texture(noise, coord.mul(0.09)).r,
        );
        const tireBand = smoothstep(
          0.95,
          0.18,
          abs(abs(coord.x).sub(1.45)),
        ).mul(trackMask.mul(0.65).add(0.35));
        const shoulderMask = smoothstep(2.4, 3.6, abs(coord.x)).mul(
          trackMask.mul(0.55).add(0.45),
        );
        albedo = albedo
          .sub(seam.mul(0.42))
          .sub(tireBand.mul(0.065))
          .add(medAgg.mul(0.09))
          .add(fineGrit.mul(0.085))
          .add(texture(noise, grid.floor().mul(0.087)).g.sub(0.5).mul(0.095));
        colorTint = mix(
          vec3(1.0),
          vec3(1.04, 1.0, 0.94),
          shoulderMask.mul(0.38).mul(ground.select(1, 0)),
        );
        paverRoughBoost = shoulderMask
          .mul(0.12)
          .sub(tireBand.mul(0.16))
          .add(fineGrit.mul(0.06))
          .mul(ground.select(1, 0));
        seamMask = seam;
      }
      const patchA = texture(noise, coord.mul(0.115)).r;
      const patchB = texture(noise, coord.mul(0.28)).b;
      const patch = patchA.mul(0.68).add(patchB.mul(0.32)).add(wear.mul(0.17));
      // Subtle damp traces in bright daylight; vibrant wet-asphalt puddles at Golden hour and Dandiya night.
      const wetMood = max(night, hot.mul(0.68)).add(0.1).clamp(0, 1);
      const nightPatch = patch.add(night.mul(0.05));
      const dampHalo = smoothstep(0.41, 0.56, nightPatch).mul(wetMood);
      const wet = smoothstep(0.51, 0.67, nightPatch).mul(wetMood);
      const baseRough =
        kind === "road"
          ? float(0.78)
              .add(macro.mul(0.18))
              .add(grain.sub(0.5).mul(0.08))
              .add(paverRoughBoost)
          : mix(
              float(0.78)
                .add(wear.mul(0.13))
                .add(grain.sub(0.5).mul(0.08))
                .add(paverRoughBoost),
              float(0.94),
              seamMask,
            );
      const wetGain = kind === "road" ? mix(0.88, 1.0, night) : float(1);
      const wetCore = wet.mul(wetGain);
      const rimDamp = dampHalo.mul(wetGain);
      const fresnelWet = ray.y
        .abs()
        .saturate()
        .oneMinus()
        .pow(mix(2.6, 2.05, night));
      const roughDamp = mix(
        baseRough,
        mix(0.36, 0.19, night),
        rimDamp.mul(mix(0.5, 0.78, night)),
      );
      const puddleRough = mix(0.058, 0.032, night).add(
        grain.sub(0.5).mul(0.022).mul(night),
      );
      m.roughnessNode = mix(roughDamp, puddleRough, wetCore).clamp(
        0.03,
        0.96,
      );
      // Capillary darkening around puddle rims gives wet asphalt/pavers deeper night contrast.
      albedo = albedo
        .mul(rimDamp.mul(mix(0.16, 0.22, night)).oneMinus())
        .mul(wetCore.mul(mix(0.24, 0.34, night)).oneMinus());
      const skyBounce = mix(horizon, zenith, ray.y.clamp(0, 1).pow(0.65));
      const poolRefl =
        kind === "paver"
          ? wetReflection()
          : mix(
              skyBounce.mul(0.86),
              wetReflection(),
              night.mul(0.78).add(hot.mul(0.25)).clamp(0, 1),
            );
      const reflStrength = mix(mix(0.11, 0.6, hot), 0.84, night);
      const shimmer = sin(
        time.mul(1.8).add(coord.x.mul(9.3)).add(coord.y.mul(7.1)),
      )
        .mul(0.18)
        .add(0.82);
      const sparkle = smoothstep(0.58, 0.93, grain)
        .mul(rimDamp.sub(wetCore.mul(0.65)).max(0))
        .mul(
          dot(ray, sunDir)
            .max(0)
            .pow(10)
            .mul(night.oneMinus())
            .add(night.mul(0.42).mul(shimmer)),
        )
        .mul(mix(0.22, 0.34, night));
      const sparkleTint = mix(
        vec3(1.0, 0.78, 0.52),
        mix(
          vec3(1.0, 0.68, 0.34),
          vec3(0.46, 0.84, 1.0),
          smoothstep(0.45, 0.82, patchB),
        ),
        night.mul(0.72),
      );
      m.emissiveNode = poolRefl
        .mul(wetCore)
        .mul(fresnelWet.mul(reflStrength).add(wetCore.mul(mix(0.05, 0.11, night))))
        .add(sparkleTint.mul(sparkle));
    } else if (kind === "plaster" || kind === "trim" || kind === "paint") {
      // Subtle vertical damp runoff, drip streaks, and formwork panel mottling on walls and plinths.
      const vertMask = ground.select(0, 1);
      const broadSeam = texture(noise, coord.mul(vec2(0.21, 0.03))).b;
      const dampBand = texture(noise, coord.mul(vec2(0.48, 0.075))).r;
      const fineDrip = texture(noise, coord.mul(vec2(1.15, 0.09))).b;
      const jointLine = abs(fract(coord.x.div(3.6).add(0.5)).sub(0.5));
      const jointAA = fwidth(jointLine).max(0.001);
      const formSeam = smoothstep(
        float(0.004).sub(jointAA),
        float(0.004).add(jointAA),
        jointLine,
      )
        .oneMinus()
        .mul(0.095);
      const liftLine = abs(fract(coord.y.div(2.4).add(0.5)).sub(0.5));
      const liftAA = fwidth(liftLine).max(0.001);
      const liftSeam = smoothstep(
        float(0.003).sub(liftAA),
        float(0.003).add(liftAA),
        liftLine,
      )
        .oneMinus()
        .mul(0.048);
      const runoff = smoothstep(
        0.44,
        0.82,
        broadSeam.mul(0.55).add(dampBand.mul(0.28)).add(fineDrip.mul(0.17)),
      ).mul(
        smoothstep(roadY + 0.15, roadY + 3.6, p.y)
          .oneMinus()
          .mul(0.65)
          .add(0.35),
      );
      albedo = albedo.sub(
        runoff.mul(0.11).add(formSeam).add(liftSeam).mul(vertMask),
      );
      if (kind === "plaster") {
        // Plaster stays strictly matte with subtle trowel/lime-wash micro-variation.
        m.roughnessNode = float(0.9)
          .add(macro.mul(0.06))
          .add(wear.mul(0.06))
          .add(grain.sub(0.5).mul(0.05))
          .sub(runoff.mul(vertMask).mul(0.04))
          .clamp(0.85, 0.96);
      } else {
        m.roughnessNode = float(0.86)
          .add(macro.mul(0.08))
          .add(wear.mul(0.07))
          .add(grain.sub(0.5).mul(0.04))
          .sub(splash.mul(max(night, hot.mul(0.5))).mul(0.05))
          .sub(runoff.mul(vertMask).mul(0.05))
          .clamp(0.78, 0.94);
      }
    } else if (kind === "wood") {
      // Warm directional satin timber grain for furniture, benches, and joinery.
      const grainBand = texture(noise, coord.mul(vec2(1.4, 8.5))).r;
      const ringWave = sin(
        coord.y.mul(18.0).add(grainBand.mul(6.5)).add(macro.mul(4.0)),
      )
        .mul(0.5)
        .add(0.5);
      const fineFiber = texture(noise, coord.mul(vec2(2.6, 22.0))).g;
      const woodEdge = dot(direction.negate(), normalWorld)
        .saturate()
        .oneMinus()
        .pow(3.2);
      const woodSun = dot(ray, sunDir)
        .max(0)
        .pow(28)
        .mul(0.16)
        .add(dot(ray, sunDir).max(0).pow(8).mul(0.04))
        .mul(night.oneMinus());
      m.metalness = 0.04;
      albedo = float(1)
        .add(ringWave.sub(0.5).mul(0.14))
        .add(fineFiber.sub(0.5).mul(0.09))
        .add(wear.mul(0.08));
      colorTint = mix(
        vec3(0.95, 0.87, 0.78),
        vec3(1.06, 0.98, 0.88),
        ringWave,
      );
      m.roughnessNode = float(0.42)
        .add(ringWave.sub(0.5).mul(0.1))
        .add(fineFiber.sub(0.5).mul(0.06))
        .add(wear.mul(0.05))
        .clamp(0.32, 0.58);
      m.emissiveNode = mix(
        vec3(1.0, 0.90, 0.74),
        vec3(1.0, 0.68, 0.36),
        hot,
      )
        .mul(woodSun)
        .mul(woodEdge.mul(0.6).add(0.4))
        .add(
          mix(vec3(1.0, 0.86, 0.68), vec3(1.0, 0.64, 0.32), hot)
            .mul(woodEdge)
            .mul(0.045)
            .mul(night.oneMinus()),
        );
    } else if (kind !== "earth") {
      // Subtle matte roughness variation for remaining finishes (e.g., courts).
      m.roughnessNode = float(0.84)
        .add(macro.mul(0.1))
        .add(wear.mul(0.08))
        .sub(splash.mul(max(night, hot.mul(0.5))).mul(0.06))
        .clamp(0.76, 0.94);
    }
    if (kind === "earth") {
      const clumps = texture(noise, coord.mul(0.057)).r;
      const tufts = texture(noise, coord.mul(0.38)).b;
      const soil = texture(noise, coord.mul(2.2)).b;
      albedo = albedo
        .mul(clumps.mul(0.24).add(tufts.mul(0.12)).add(0.81))
        .add(soil.sub(0.5).mul(0.16));
      const grassMix = smoothstep(
        0.16,
        0.74,
        clumps.mul(0.78).add(tufts.mul(0.24)).add(soil.mul(0.22)),
      );
      const grass = mix(
        vec3(0.58, 0.82, 0.53),
        vec3(1.08, 1.20, 0.88),
        grassMix,
      );
      // A worn oval on continuous earth rather than four overlapping slabs.
      const g = site.ground,
        delta = coord.sub(vec2(g.x, g.z));
      const c = Math.cos(g.yaw),
        s = Math.sin(g.yaw);
      const local = vec2(dot(delta, vec2(c, -s)), dot(delta, vec2(s, c)));
      const q = max(abs(local).sub(vec2(17, 0)), vec2(0)).length();
      const scatter = clumps
        .sub(0.5)
        .mul(3)
        .add(tufts.sub(0.5).mul(1.8))
        .add(soil.sub(0.5).mul(1.5));
      const track = smoothstep(
        0.35,
        2.3,
        abs(q.add(scatter).sub(18)),
      ).oneMinus();
      const infield = smoothstep(15, 23, q.add(scatter)).oneMinus();
      const dirt = mix(grass, vec3(1.62, 1.38, 1.08), infield.mul(0.72));
      m.roughnessNode = mix(
        float(0.95),
        float(0.86).add(soil.sub(0.5).mul(0.08)),
        max(track.mul(0.7), infield.mul(0.45)),
      ).clamp(0.82, 0.97);
      m.colorNode = mix(dirt, vec3(1.85, 1.56, 1.33), track.mul(0.72)).mul(
        albedo,
      );
      return m;
    }
    m.colorNode = vec3(albedo.max(0.12)).mul(colorTint);
  }
  return m;
}
export function water(scene: T.Scene, high: boolean) {
  const b = site.pond;
  const m = new T.MeshBasicNodeMaterial();
  const waveA = texture(noise, p.xz.mul(0.07).add(time.mul(0.009))).rb.sub(0.5);
  const waveB = texture(noise, p.xz.mul(0.145).sub(time.mul(vec2(0.011, 0.007))))
    .gb.sub(0.5);
  const micro = texture(noise, p.xz.mul(0.62).add(time.mul(vec2(0.021, -0.017))))
    .gr.sub(0.5);
  const waves = waveA.mul(0.62).add(waveB.mul(0.3)).add(micro.mul(0.08)).mul(0.055);
  const waterNormal = vec3(
    waves.x.add(micro.x.mul(0.065)),
    1,
    waves.y.add(micro.y.mul(0.065)),
  ).normalize();
  const waterRay = reflect(direction, waterNormal);
  const specDot = dot(waterRay, sunDir).saturate();
  const sunGlint = specDot
    .pow(420)
    .mul(1.28)
    .add(specDot.pow(84).mul(0.26))
    .add(specDot.pow(18).mul(0.05));
  const glareTint = mix(vec3(1, 0.95, 0.86), vec3(1, 0.56, 0.22), hot);
  const moonGlint = specDot
    .pow(160)
    .mul(0.32)
    .add(specDot.pow(36).mul(0.06))
    .mul(night);
  let image = mix(horizon, zenith, waterRay.y.abs().clamp(0, 1).pow(0.52));
  const isCoarseMobile =
    typeof matchMedia === "function" && matchMedia("(pointer:coarse)").matches;
  if (high && !isCoarseMobile) {
    const mirror = reflector({ resolutionScale: 0.25, bounces: false });
    mirror.target.rotation.x = -Math.PI / 2;
    mirror.target.position.set(b.x, roadY + 0.015, b.z);
    scene.add(mirror.target);
    mirror.uvNode = mirror.uvNode!.add(waves);
    image = mirror.rgb;
  }
  const fresnel = direction.y
    .abs()
    .saturate()
    .oneMinus()
    .pow(5.0)
    .mul(0.96)
    .add(0.02);
  const mottling = texture(noise, p.xz.mul(0.101)).r;
  const causticA = texture(
    noise,
    p.xz.mul(0.34).add(time.mul(vec2(0.018, -0.013))),
  ).r;
  const causticB = texture(
    noise,
    p.xz.mul(0.42).sub(time.mul(vec2(0.015, 0.019))),
  ).b;
  const causticRaw = causticA.mul(0.55).add(causticB.mul(0.45));
  const caustics = smoothstep(0.55, 0.88, causticRaw)
    .mul(0.18)
    .mul(night.mul(0.78).oneMinus());
  const causticSparkle = smoothstep(0.68, 0.93, causticRaw)
    .mul(sin(time.mul(2.1).add(p.x.mul(3.4)).add(p.z.mul(2.9))).mul(0.32).add(0.68))
    .mul(mix(0.20, 0.14, night));
  const bank = uv()
    .y.add(uv().x.sub(0.45).abs().pow(2).mul(0.37))
    .add(mottling.sub(0.5).mul(0.11))
    .add(waves.x);
  // Lush emerald shallow-to-deep pond falloff with subtle animated lotus-tint & caustic sparkle.
  const shallow = smoothstep(0.4, 0.69, bank);
  const shallowEdge = shallow.mul(smoothstep(0.67, 0.77, bank).oneMinus());
  const lotusRipple = texture(
    noise,
    p.xz.mul(0.24).add(time.mul(vec2(-0.011, 0.009))),
  ).r;
  const lotusTint = mix(
    vec3(0.22, 0.34, 0.28),
    vec3(0.42, 0.24, 0.26),
    smoothstep(0.48, 0.86, lotusRipple),
  )
    .mul(shallowEdge)
    .mul(mix(0.26, 0.12, night));
  const shoreDark = smoothstep(0.54, 0.7, bank).mul(0.42).oneMinus();
  const deepTint = mix(
    color("#124452"),
    color("#247567"),
    shallow.mul(0.88),
  )
    .add(vec3(0.09, 0.24, 0.17).mul(caustics).mul(shallow))
    .add(lotusTint)
    .add(
      mix(vec3(0.88, 0.96, 0.88), vec3(0.74, 0.88, 1.0), night)
        .mul(causticSparkle)
        .mul(shallowEdge.mul(0.8).add(shallow.mul(0.2))),
    )
    .mul(night.mul(0.72).oneMinus());
  const open = mix(deepTint, image, fresnel.mul(.82).add(.18).mul(shallow.mul(0.22).oneMinus()))
    .mul(shoreDark)
    .add(glareTint.mul(sunGlint).mul(night.oneMinus()))
    .add(vec3(0.74, 0.85, 1.0).mul(moonGlint));
  const wetRim = smoothstep(0.61, 0.7, bank)
    .mul(smoothstep(0.72, 0.84, bank).oneMinus());
  const wetBankDark = smoothstep(0.62, 0.77, bank).mul(0.44).add(0.56);
  const matBase = color("#527e50")
    .mul(mottling.mul(0.46).add(0.73))
    .mul(night.mul(0.87).oneMinus())
    .mul(wetBankDark);
  const shoreSheen = image
    .mul(fresnel.mul(0.55).add(0.12))
    .mul(wetRim.mul(0.62));
  const mat = matBase.add(shoreSheen);
  m.colorNode = mix(open, mat, smoothstep(0.65, 0.76, bank));
  const geo = new T.PlaneGeometry(b.w, b.d, 1, shore.length - 1);
  const points = geo.getAttribute("position");
  shore.forEach(({ west, east }, i) => {
    points.setX(i * 2, west);
    points.setX(i * 2 + 1, east);
  });
  const surface = new T.Mesh(geo, m);
  surface.rotation.set(-Math.PI / 2, b.yaw, 0, "YXZ");
  surface.position.set(b.x, roadY + 0.015, b.z);
  scene.add(surface);
}
