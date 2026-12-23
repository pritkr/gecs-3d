import {festival} from "./festival";
import { highlands } from "./highlands";
import { constrainedDevice, MobileQuality, preference, type Preset } from "./quality";
import * as T from "three/webgpu";
import { ao } from "three/addons/tsl/display/GTAONode.js";
import { pass, mrt, output, normalView, mix, vec4 } from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import {
  makeSky,
  water,
  zenith,
  horizon,
  night,
  sunDir,
  hot,
} from "./materials";
import { options } from "./places";
import { batches } from "./batch";

const moods = [
  {
    top: 0x397fcb,
    rim: 0xf2f5ed,
    fogColor: 0xd5e9eb,
    sky: 0xbbdfff,
    earth: 0xb6ad83,
    sun: 0xfff0cf,
    dir: [-0.58, 0.78, 0.84],
    power: 3.25,
    fill: 1.08,
    fog: 0.0026,
    exposure: 1,
    env: 0.76,
    bloomStrength: 0.10,
    bloomRadius: 0.36,
    bloomThreshold: 1.45,
  },
  {
    top: 0x273a7e,
    rim: 0xff9c52,
    fogColor: 0xe49c68,
    sky: 0x8c9be6,
    earth: 0xc8743c,
    sun: 0xffa348,
    dir: [-0.95, 0.24, 0.44],
    power: 3.85,
    fill: 0.86,
    fog: 0.0036,
    exposure: 0.97,
    env: 0.82,
    bloomStrength: 0.21,
    bloomRadius: 0.54,
    bloomThreshold: 1.34,
  },
  {
    top: 0x020618,
    rim: 0x161f4d,
    fogColor: 0x10173a,
    sky: 0x4d7de0,
    earth: 0x6e4348,
    sun: 0x9bc2ff,
    dir: [0.34, 0.58, -0.74],
    power: 0.72,
    fill: 0.38,
    fog: 0.0034,
    exposure: 1.08,
    env: 0.62,
    bloomStrength: 0.36,
    bloomRadius: 0.52,
    bloomThreshold: 1.18,
  },
] as const;

type Mood = (typeof moods)[number];

const linearToSrgb = (c: number) => {
  const v = Math.max(0, Math.min(1, c));
  const s = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  return Math.round(Math.min(1, s) * 255);
};

// Module-level blend helper: light() runs every frame, so it must not allocate
// (a closure or a three.js object per frame is garbage for the GC to chase).
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function makeEnvTexture(mode: Mood) {
  const width = 128;
  const height = 64;
  const data = new Uint8Array(width * height * 4);
  const top = new T.Color(mode.top);
  const rim = new T.Color(mode.rim);
  const ground = new T.Color(mode.earth).multiplyScalar(0.5);
  const sunColor = new T.Color(mode.sun);
  const sun = new T.Vector3().fromArray(mode.dir).normalize();
  const sample = new T.Color();
  const ray = new T.Vector3();
  const isGolden = mode === moods[1];
  const belt = new T.Color(0x8e568c);

  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    const phi = (1 - v) * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);

    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;
      const theta = u * Math.PI * 2;
      ray.set(-Math.cos(theta) * sinPhi, cosPhi, Math.sin(theta) * sinPhi);

      if (cosPhi >= 0) {
        sample.copy(rim).lerp(top, Math.pow(cosPhi, 0.48));
        if (isGolden && cosPhi > 0.04 && cosPhi < 0.68) {
          const antiSun = Math.max(0, 1 - Math.max(0, ray.dot(sun)));
          const band = Math.sin(((cosPhi - 0.04) / 0.64) * Math.PI);
          sample.lerp(belt, band * (0.1 + antiSun * 0.14));
        }
      } else {
        sample.copy(rim).lerp(ground, Math.pow(-cosPhi, 0.42));
      }

      const mu = Math.max(0, ray.dot(sun));
      const glow = Math.pow(mu, 14) * 0.24 + Math.pow(mu, 180) * 0.78;
      if (glow > 0.001) {
        sample.r += sunColor.r * glow;
        sample.g += sunColor.g * glow;
        sample.b += sunColor.b * glow;
      }

      const i = (y * width + x) * 4;
      data[i] = linearToSrgb(sample.r);
      data[i + 1] = linearToSrgb(sample.g);
      data[i + 2] = linearToSrgb(sample.b);
      data[i + 3] = 255;
    }
  }

  const tex = new T.DataTexture(data, width, height, T.RGBAFormat);
  tex.mapping = T.EquirectangularReflectionMapping;
  tex.colorSpace = T.SRGBColorSpace;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export async function renderer(canvas: HTMLCanvasElement, lost: () => void) {
  const coarse = matchMedia("(pointer:coarse)");
  const nav = navigator as Navigator & { deviceMemory?: number };
  const lowMem =
    options.has("low") || options.has("fast") ||
    constrainedDevice(coarse.matches, nav.deviceMemory, nav.hardwareConcurrency ?? 6);
  const gpu = new T.WebGPURenderer({
    canvas,
    antialias: !lowMem && !coarse.matches,
    forceWebGL: options.has("forceWebGL"),
    alpha: false,
  });
  gpu.onDeviceLost = lost;
  await gpu.init();
  const high =
    gpu.backend.constructor.name.includes("WebGPU") ||
    "isWebGPUBackend" in gpu.backend;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const rich = high && !options.has("low") && !coarse.matches && !lowMem;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(62, 1, 0.115, 570);
  gpu.toneMapping = T.AgXToneMapping;
  gpu.toneMappingExposure = moods[0].exposure;
  gpu.shadowMap.enabled = !lowMem;
  gpu.shadowMap.type = T.PCFShadowMap;
  gpu.info.autoReset = false;

  // Environments are cached by mood index (moods is a frozen module constant, so
  // there is exactly one bake per mood, ever). Failures are remembered as well
  // so a broken bake cannot be retried — and stall — on every mode switch.
  let pmrem: T.PMREMGenerator | null = null;
  let disposed = false;
  const envCache = new Map<number, T.CubeRenderTarget>();
  const envFailed = new Set<number>();
  if (!lowMem) try {
    const candidate = new T.PMREMGenerator(gpu);
    if (typeof candidate.fromEquirectangular === "function") {
      // compileEquirectangularShader() is async in r187; awaiting it here keeps
      // the equirect pipeline compile from racing the first PMREM bake.
      try {
        await candidate.compileEquirectangularShader?.();
      } catch {
        /* the first bake falls back to lazy compilation */
      }
      pmrem = candidate;
    } else {
      candidate.dispose?.();
    }
  } catch {
    pmrem = null;
  }

  function bakeEnv(id: number): T.CubeRenderTarget | null {
    if (disposed) return null;
    const cached = envCache.get(id);
    if (cached) return cached;
    if (!pmrem || envFailed.has(id)) return null;
    const gen = pmrem;
    let tex: T.DataTexture | null = null;
    try {
      tex = makeEnvTexture(moods[id]!);
      const target = gen.fromEquirectangular(tex);
      envCache.set(id, target);
      return target;
    } catch {
      envFailed.add(id);
      return null;
    } finally {
      tex?.dispose();
    }
  }

  // Bake only mood 0 at boot so startup stays fast; remaining moods are
  // prewarmed lazily one at a time via prewarmEnvs() after #loading hides.
  // A failed bake keeps the previous environment rather than nulling it, which
  // would recompile every material mid-transition.
  bakeEnv(0);

  let prewarmTimer: ReturnType<typeof setTimeout> | null = null;
  let prewarmStarted = false;
  function prewarmEnvs() {
    if (lowMem || disposed || prewarmStarted) return;
    prewarmStarted = true;
    let nextId = 1;
    const step = () => {
      prewarmTimer = null;
      if (disposed) return;
      while (
        nextId < moods.length &&
        (envCache.has(nextId) || envFailed.has(nextId))
      ) {
        nextId++;
      }
      if (nextId >= moods.length) return;
      bakeEnv(nextId++);
      if (nextId < moods.length && !disposed) {
        prewarmTimer = setTimeout(step, 80);
      }
    };
    prewarmTimer = setTimeout(step, 80);
  }

  function updateEnv(id: number) {
    const env = bakeEnv(id);
    if (env) scene.environment = env.texture;
  }

  const sky = makeSky(),
    sun = new T.DirectionalLight(),
    fill = new T.HemisphereLight();
  const hills = highlands();
  scene.add(sky, hills, sun, sun.target, fill);
  const fog = (scene.fog = new T.FogExp2(moods[0].fogColor, moods[0].fog));
  sun.shadow.autoUpdate = false;
  sun.castShadow = !lowMem;
  sun.shadow.mapSize.setScalar(rich ? 2048 : 1024);
  sun.shadow.normalBias = rich ? 0.018 : 0.036;
  sun.shadow.bias = rich ? -0.00016 : -0.00028;
  sun.shadow.radius = rich ? 1.4 : 1.25;
  Object.assign(sun.shadow.camera, {
    left: -42,
    right: 42,
    top: 42,
    bottom: -42,
    near: 18,
    far: 235,
  });
  sun.shadow.camera.updateProjectionMatrix();
  const usePost = rich && !options.has("fast");
  let pipeline: T.RenderPipeline | null = null;
  let bloomNode: ReturnType<typeof bloom> | null = null;
  if (usePost) {
    pipeline = new T.RenderPipeline(gpu);
    const view = pass(scene, camera);
    const frame = view.getTextureNode("output");
    view.setMRT(mrt({ output, normal: normalView }));
    const contact = ao(
      view.getTextureNode("depth"),
      view.getTextureNode("normal"),
      camera,
    );
    contact.resolutionScale = 0.35;
    contact.radius.value = 1.25;
    contact.samples.value = 4;
    contact.thickness.value = 1;
    contact.scale.value = 1.26;
    const occlusion = mix(0.32, 1, contact.getTextureNode().r);
    const image = vec4(frame.rgb.mul(occlusion), frame.a);
    bloomNode = bloom(
      image,
      moods[0].bloomStrength,
      moods[0].bloomRadius,
      moods[0].bloomThreshold,
    );
    pipeline.outputNode = image.add(bloomNode);
  }
  const quality = new MobileQuality(
    options.has("low") || options.has("fast") ? "Performance" : preference(),
    !lowMem,
  );
  const add = batches(scene, rich, !lowMem);
  function resize() {
    camera.fov = innerWidth < innerHeight ? 68 : 62;
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    const performanceMode = quality.preset === "Performance";
    const detail = quality.detail;
    add.density(quality.beautiful);
    const base = lowMem ? .9 : rich ? 1.25 : 1.05;
    const limit = performanceMode ? .8 : detail === 2 ? (lowMem ? 1.12 : 1.65)
      : detail === 1 ? Math.max(base,1.32) : base;
    const pixels = performanceMode ? 420000 : detail === 2 ? (lowMem ? 650000 : 2100000)
      : lowMem ? 480000 : 1600000;
    gpu.setPixelRatio(
      Math.min(
        devicePixelRatio,
        limit,
        Math.sqrt(pixels / (innerWidth * innerHeight)),
      ) * quality.scale,
    );
    gpu.setSize(innerWidth, innerHeight);
  }
  resize();
  addEventListener("resize", resize);
  const pools = new T.Group();
  const spots = [
    [0, 28, 0xffa64a, 0xffad55],
    [-11, 0, 0xf0529c, 0xff9a58],
    [11, 0, 0x68c6ff, 0xffb86c],
    [0, -21, 0xffa84d, 0xffab52],
  ] as const;
  const poolBase: T.Color[] = [];
  const poolWarm: T.Color[] = [];
  for (const [x, z, c, w] of lowMem ? spots.slice(0, 1) : spots) {
    const light = new T.PointLight(c, 0, 19, 1.55);
    light.position.set(x, 3.05, z);
    // Pool lights stay visible for the whole session: daylight simply fades
    // intensity to 0. Toggling Light.visible on a mood change would change the
    // light set and force every lit material to recompile mid-switch.
    pools.add(light);
    poolBase.push(new T.Color(c));
    poolWarm.push(new T.Color(w));
  }
  scene.add(pools);
  const strings = new T.Group(),
    bulbGeo = new T.SphereGeometry(0.075, 7, 5);
  const colors = [0xff4273, 0xffc361, 0x5feaff, 0xffab42];
  const bulbs = new T.InstancedMesh(bulbGeo, new T.MeshBasicMaterial(), 4 * 31);
  const temp = new T.Matrix4();
  const wirePositions: number[] = [];
  for (let row = 0; row < 4; row++) {
    const x = -21 + 14 * row;
    for (let j = 0; j < 31; j++) {
      const y = 7.25 - 1.75 * Math.sin((j * Math.PI) / 30),
        z = -9.5 + (19 * j) / 30;
      if (j > 0) {
        const py = 7.25 - 1.75 * Math.sin(((j - 1) * Math.PI) / 30),
          pz = -9.5 + (19 * (j - 1)) / 30;
        wirePositions.push(x, py, pz, x, y, z);
      }
      bulbs.setMatrixAt(row * 31 + j, temp.makeTranslation(x, y, z));
      bulbs.setColorAt(
        row * 31 + j,
        new T.Color(colors[(j + row) % 4]!).multiplyScalar(5.2),
      );
    }
  }
  const wireGeo = new T.BufferGeometry();
  wireGeo.setAttribute(
    "position",
    new T.Float32BufferAttribute(wirePositions, 3),
  );
  strings.add(
    new T.LineSegments(wireGeo, new T.LineBasicMaterial({ color: 0x171326 })),
  );
  strings.add(bulbs);
  scene.add(strings);
  let celebration:ReturnType<typeof festival>|undefined;

  // Soft radial bokeh sprite texture for photoreal atmospheric motes & fireflies
  function makeMoteTexture() {
    const size = 64;
    const data = new Uint8Array(size * size * 4);
    const half = (size - 1) * 0.5;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = (x - half) / half;
        const dy = (y - half) / half;
        const d = Math.sqrt(dx * dx + dy * dy);
        // Tight luminous core + silky Gaussian halo fading cleanly to 0 at edge
        const core = Math.exp(-d * d * 18);
        const halo = Math.exp(-d * d * 4.2) * 0.55;
        const edge = Math.max(0, 1 - d);
        const a = Math.min(1, (core + halo) * Math.pow(edge, 0.7));
        const i = (y * size + x) * 4;
        data[i] = 255;
        data[i + 1] = 255;
        data[i + 2] = 255;
        data[i + 3] = Math.round(a * 255);
      }
    }
    const tex = new T.DataTexture(data, size, size, T.RGBAFormat);
    tex.magFilter = T.LinearFilter;
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    return tex;
  }

  const moteTex = makeMoteTexture();

  // Layer 1: Sunlit pollen (Daylight), amber sun-flecks (Golden hour), gentle stardust (Night)
  const moteCount = lowMem ? 0 : rich ? 210 : 100;
  const moteGeo = new T.BufferGeometry();
  const motePos = new Float32Array(moteCount * 3);
  const moteCol = new Float32Array(moteCount * 3);
  // [baseX, baseY, baseZ, phase, speed, hueMix]
  const moteSeed = new Float32Array(moteCount * 6);
  for (let i = 0; i < moteCount; i++) {
    const a = (i * 2.399963) % (Math.PI * 2);
    const r = 3.2 + ((i * 19.73) % 35);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = 0.85 + ((i * 3.17) % 10.6);
    motePos[i * 3] = x;
    motePos[i * 3 + 1] = y;
    motePos[i * 3 + 2] = z;
    moteCol[i * 3] = 1;
    moteCol[i * 3 + 1] = 0.96;
    moteCol[i * 3 + 2] = 0.86;
    const s = i * 6;
    moteSeed[s] = x;
    moteSeed[s + 1] = y;
    moteSeed[s + 2] = z;
    moteSeed[s + 3] = (i * 0.73) % (Math.PI * 2);
    moteSeed[s + 4] = 0.18 + ((i * 0.17) % 0.34);
    moteSeed[s + 5] = ((i * 37) % 100) / 100;
  }
  moteGeo.setAttribute("position", new T.BufferAttribute(motePos, 3));
  moteGeo.setAttribute("color", new T.BufferAttribute(moteCol, 3));
  const moteMat = new T.PointsMaterial({
    map: moteTex,
    vertexColors: true,
    size: rich ? 0.24 : 0.2,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.28,
    blending: T.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const motes = new T.Points(moteGeo, moteMat);
  motes.name = "walk-paradise-motes";
  motes.visible = !lowMem;
  scene.add(motes);

  // Layer 2: Delicate twinkling fairy sparks / fireflies near trees & pond (Golden hour & Night)
  const fireflyCount = lowMem ? 0 : rich ? 96 : 48;
  const fireflyGeo = new T.BufferGeometry();
  const fireflyPos = new Float32Array(fireflyCount * 3);
  const fireflyCol = new Float32Array(fireflyCount * 3);
  // [baseX, baseY, baseZ, phase, speed, tone]
  const fireflySeed = new Float32Array(fireflyCount * 6);
  for (let i = 0; i < fireflyCount; i++) {
    // Spread across tree canopy rings and low courtyard / pond banks
    const ring = i % 3 === 0 ? 7.5 + ((i * 5.3) % 12) : 13 + ((i * 11.7) % 21);
    const a = (i * 2.399963 + 0.9) % (Math.PI * 2);
    const x = Math.cos(a) * ring;
    const z = Math.sin(a) * ring;
    const y = 0.55 + ((i * 1.93) % 4.4);
    fireflyPos[i * 3] = x;
    fireflyPos[i * 3 + 1] = y;
    fireflyPos[i * 3 + 2] = z;
    fireflyCol[i * 3] = 1;
    fireflyCol[i * 3 + 1] = 0.85;
    fireflyCol[i * 3 + 2] = 0.45;
    const s = i * 6;
    fireflySeed[s] = x;
    fireflySeed[s + 1] = y;
    fireflySeed[s + 2] = z;
    fireflySeed[s + 3] = (i * 1.6180339) % (Math.PI * 2);
    fireflySeed[s + 4] = 0.45 + ((i * 0.23) % 0.65);
    fireflySeed[s + 5] = ((i * 53) % 100) / 100;
  }
  fireflyGeo.setAttribute("position", new T.BufferAttribute(fireflyPos, 3));
  fireflyGeo.setAttribute("color", new T.BufferAttribute(fireflyCol, 3));
  const fireflyMat = new T.PointsMaterial({
    map: moteTex,
    vertexColors: true,
    size: rich ? 0.22 : 0.18,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0,
    blending: T.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const fireflies = new T.Points(fireflyGeo, fireflyMat);
  fireflies.name = "walk-paradise-fireflies";
  fireflies.visible = false;
  scene.add(fireflies);

  let moteTime = 0,
    particleFrame = 0;
  const tmp = new T.Color(),
    dir = new T.Vector3();
  let last = -1,
    blend = 0,
    shadowTimer = 0,
    shadowFinalized = true;
  function light(id: number, dt: number) {
    if (disposed) return;
    const mode = moods[id]!;
    if (last !== id) {
      sun.shadow.needsUpdate = true;
      updateEnv(id);
      const instant = last === -1 || reducedMotion.matches;
      blend = instant ? 1 : 0;
      shadowTimer = 0;
      shadowFinalized = instant;
      last = id;
    }
    const speed = blend >= 1 ? 1 : Math.min(1, dt / 0.6 / (1 - blend));
    blend += dt / 0.6;
    sunDir.value.lerp(dir.fromArray(mode.dir).normalize(), speed).normalize();
    hot.value = lerp(hot.value, id === 1 ? 1 : 0, speed);
    night.value = lerp(night.value, id === 2 ? 1 : 0, speed);
    zenith.value.lerp(tmp.set(mode.top), speed);
    horizon.value.lerp(tmp.set(mode.rim), speed);
    fill.color.lerp(tmp.set(mode.sky), speed);
    fill.groundColor.lerp(tmp.set(mode.earth), speed);
    sun.color.lerp(tmp.set(mode.sun), speed);
    sun.intensity = lerp(sun.intensity, mode.power, speed);
    fill.intensity = lerp(fill.intensity, mode.fill, speed);
    gpu.toneMappingExposure = lerp(
      gpu.toneMappingExposure,
      mode.exposure,
      speed,
    );
    scene.environmentIntensity = lerp(
      scene.environmentIntensity,
      mode.env,
      speed,
    );
    if (bloomNode) {
      bloomNode.strength.value = lerp(
        bloomNode.strength.value,
        mode.bloomStrength,
        speed,
      );
      bloomNode.radius.value = lerp(
        bloomNode.radius.value,
        mode.bloomRadius,
        speed,
      );
      bloomNode.threshold.value = lerp(
        bloomNode.threshold.value,
        mode.bloomThreshold,
        speed,
      );
    }
    fog.color.lerp(tmp.set(mode.fogColor), speed);
    fog.density = lerp(
      fog.density,
      mode.fog / Math.max(1, camera.position.y / 58),
      speed,
    );
    if(id===2&&!celebration){
      celebration=festival();
      scene.add(celebration.root);
    }
    if(celebration){
      celebration.root.visible=id===2;
      if(id===2)celebration.update(dt,reducedMotion.matches||lowMem);
    }
    strings.visible = hot.value > 0.25 || night.value > 0.15;
    moteTime += Math.min(dt, 0.05);
    const hotMix = hot.value;
    const nightMix = night.value;
    const dayMix = Math.max(0, 1 - hotMix - nightMix);

    const updateParticles = quality.preset !== "Performance" && !lowMem && (rich || particleFrame++ % 3 === 0);

    // Layer 1: Gentle 3D drifting pollen / sun-flecks / faint night stardust
    if (updateParticles) {
      const mPosAttr = moteGeo.getAttribute("position") as T.BufferAttribute;
      const mColAttr = moteGeo.getAttribute("color") as T.BufferAttribute;
      const mPosArr = mPosAttr.array as Float32Array;
      const mColArr = mColAttr.array as Float32Array;
      for (let i = 0; i < moteCount; i++) {
        const s = i * 6;
        const bx = moteSeed[s]!;
        const by = moteSeed[s + 1]!;
        const bz = moteSeed[s + 2]!;
        const ph = moteSeed[s + 3]!;
        const spd = moteSeed[s + 4]!;
        const hue = moteSeed[s + 5]!;
        const t = moteTime * spd;
        const p = i * 3;
        mPosArr[p] = bx + Math.sin(t * 0.9 + ph) * 0.85;
        mPosArr[p + 1] = by + Math.sin(t * 1.35 + ph * 1.3) * 0.55;
        mPosArr[p + 2] = bz + Math.cos(t * 0.78 + ph * 0.8) * 0.85;

        // Subtle atmospheric shimmer (calm in daylight, warmer twinkle at golden hour & night)
        const shimmer = 0.5 + 0.5 * Math.sin(t * 2.1 + ph * 3.7);
        const twinkle =
          dayMix * (0.72 + shimmer * 0.28) +
          hotMix * (0.58 + shimmer * 0.42) +
          nightMix * (0.35 + shimmer * shimmer * 0.65);

        // Base mood tint blended per mote for organic depth
        // Day: soft sunlit ivory/champagne | Golden hour: honey-amber | Night: warm gold & faint moonlit silver
        const dr = 1.0,
          dg = 0.94 + hue * 0.04,
          db = 0.82 + hue * 0.1;
        const hr = 1.0,
          hg = 0.78 + hue * 0.12,
          hb = 0.42 + hue * 0.18;
        const nr = 0.92 + (hue > 0.72 ? -0.06 : 0.08),
          ng = 0.84 + (hue > 0.72 ? 0.06 : -0.04),
          nb = 0.62 + (hue > 0.72 ? 0.34 : -0.14);

        mColArr[p] = (dr * dayMix + hr * hotMix + nr * nightMix) * twinkle;
        mColArr[p + 1] = (dg * dayMix + hg * hotMix + ng * nightMix) * twinkle;
        mColArr[p + 2] = (db * dayMix + hb * hotMix + nb * nightMix) * twinkle;
      }
      mPosAttr.needsUpdate = true;
      mColAttr.needsUpdate = true;
    }
    moteMat.opacity = dayMix * 0.28 + hotMix * 0.44 + nightMix * 0.26;
    moteMat.size = (rich ? 0.24 : 0.2) * (1 + hotMix * 0.22 - nightMix * 0.08);

    // Layer 2: Soft twinkling fairy sparks / fireflies near trees & pond
    motes.visible = !lowMem && quality.preset !== "Performance";
    const firefliesActive = quality.preset !== "Performance" && !lowMem && (hotMix > 0.12 || nightMix > 0.04);
    fireflies.visible = firefliesActive;
    if (firefliesActive) {
      if (updateParticles) {
        const fPosAttr = fireflyGeo.getAttribute(
          "position",
        ) as T.BufferAttribute;
        const fColAttr = fireflyGeo.getAttribute("color") as T.BufferAttribute;
        const fPosArr = fPosAttr.array as Float32Array;
        const fColArr = fColAttr.array as Float32Array;
        for (let i = 0; i < fireflyCount; i++) {
          const s = i * 6;
          const bx = fireflySeed[s]!;
          const by = fireflySeed[s + 1]!;
          const bz = fireflySeed[s + 2]!;
          const ph = fireflySeed[s + 3]!;
          const spd = fireflySeed[s + 4]!;
          const tone = fireflySeed[s + 5]!;
          const t = moteTime * spd;
          const p = i * 3;
          fPosArr[p] = bx + Math.sin(t * 0.65 + ph) * 1.15;
          fPosArr[p + 1] = by + Math.sin(t * 1.1 + ph * 1.7) * 0.62;
          fPosArr[p + 2] = bz + Math.cos(t * 0.58 + ph * 1.1) * 1.15;

          // Slow, natural firefly pulse: rests dark then swells softly to a warm spark
          const wave = 0.5 + 0.5 * Math.sin(t * 1.85 + ph * 5.2);
          const pulse = wave * wave * wave;
          // Warm honey-gold, saffron-amber, and rare soft candle-ivory
          const fr = 1.0;
          const fg = 0.74 + tone * 0.18;
          const fb = 0.34 + tone * 0.32;
          fColArr[p] = fr * pulse;
          fColArr[p + 1] = fg * pulse;
          fColArr[p + 2] = fb * pulse;
        }
        fPosAttr.needsUpdate = true;
        fColAttr.needsUpdate = true;
      }
      fireflyMat.opacity = Math.min(0.72, hotMix * 0.24 + nightMix * 0.7);
      fireflyMat.size = (rich ? 0.22 : 0.18) * (0.9 + nightMix * 0.22);
    }
    const poolsActive = night.value > 0.05 || hot.value > 0.25;
    const poolIntensity = poolsActive ? night.value * 88 + hot.value * 34 : 0;
    const warmPoolMix = Math.min(1, Math.max(0, hot.value * (1 - night.value)));
    for (let i = 0; i < pools.children.length; i++) {
      const point = pools.children[i] as T.PointLight;
      point.intensity = poolIntensity;
      point.color.copy(poolBase[i]!).lerp(poolWarm[i]!, warmPoolMix);
    }
    sky.position.copy(camera.position);
    hills.position.set(camera.position.x, camera.position.y * .87, camera.position.z);
    hills.material.color.setRGB(
      (1 + .32*hotMix)*(1-.967*nightMix),
      (1 - .26*hotMix)*(1-.946*nightMix),
      (1 - .27*hotMix)*(1-.81*nightMix),
    );
    const x = Math.round(camera.position.x / 8) * 8,
      z = Math.round(camera.position.z / 8) * 8;
    const moved = x !== sun.target.position.x || z !== sun.target.position.z;
    if (moved || (!shadowFinalized && blend >= 1)) {
      sun.shadow.needsUpdate = true;
      shadowTimer = 0;
      if (blend >= 1) shadowFinalized = true;
    } else if (blend < 1) {
      shadowTimer += dt;
      if (shadowTimer >= 0.15) {
        sun.shadow.needsUpdate = true;
        shadowTimer = 0;
      }
    }
    sun.target.position.set(x, 3, z);
    sun.position.copy(sun.target.position).addScaledVector(sunDir.value, 130);
  }
  water(scene, rich);
  // Release the renderer-owned GPU resources that are not part of the scene
  // graph: every cached PMREM environment (CubeRenderTargets), the generator's
  // internal cube target and PMREM materials, the resize listener and the
  // environment reference. Idempotent; light()/draw() become no-ops after it.
  function dispose() {
    if (disposed) return;
    disposed = true;
    if (prewarmTimer !== null) {
      clearTimeout(prewarmTimer);
      prewarmTimer = null;
    }
    removeEventListener("resize", resize);
    celebration?.root.traverse(m=>{
      if(m instanceof T.Mesh){
        m.geometry.dispose();
        m.material.map?.dispose();
        m.material.dispose();
        if(m instanceof T.InstancedMesh)m.dispose();
      }
    });
    scene.environment = null;
    for (const target of envCache.values()) target.dispose();
    envCache.clear();
    envFailed.clear();
    pmrem?.dispose();
    pmrem = null;
  }
  return {
    sun,
    gpu,
    scene,
    camera,
    add(plan: Parameters<typeof add>[0]) {
      add(plan);
      add.density(quality.beautiful);
    },
    light,
    high,
    rich,
    lowMem,
    quality,
    select(preset: Preset) {
      const before = quality.preset;
      try {
        quality.select(preset);
        resize();
      } catch (error) {
        quality.select(before);
        resize();
        throw error;
      }
    },
    adapt(fps: number, late: number) {
      if (quality.sample(fps, late)) resize();
    },
    prewarmEnvs,
    dispose,
    draw() {
      if (disposed) return;
      gpu.info.reset();
      if (pipeline && quality.preset !== "Performance") pipeline.render();
      else gpu.render(scene, camera);
    },
  };
}
