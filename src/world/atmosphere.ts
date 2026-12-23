import * as THREE from 'three';

export const WATER_COLOR_HEX = 0x29656b;
export const WATER_COLOR_CSS = '#29656b';
export const COLLEGE_BG_COLOR_HEX = 0xdce4e6;

export type SceneMode = 'world' | 'college';

export interface AtmosphereRig {
  keyLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  riverBounceLight: THREE.DirectionalLight;
  fog: THREE.Fog;
  setMode: (mode: SceneMode) => void;
  updateFogForDistance: (distance: number) => void;
  dispose: () => void;
}

interface EnvPreset {
  stops: ReadonlyArray<readonly [number, string]>;
  clouds: ReadonlyArray<readonly [number, number, number, number, number, string, string]>;
  keyPos: readonly [number, number, number];
  keyTarget: readonly [number, number, number];
  rimPos: readonly [number, number, number];
  horizonMieAlpha: number;
  sunHaloAlpha: number;
  sunDiscAlpha: number;
  coolLobeAlpha: number;
  coolLobeColor: string;
}

const WORLD_ENV_PRESET: EnvPreset = {
  // Deep cerulean zenith -> airy sky haze -> true-horizon golden glow -> river teal bounce
  stops: [
    [0.0, '#16447c'], // Deep clear zenith
    [0.18, '#2c6aab'], // Rich cerulean upper sky
    [0.34, '#6ca3d6'], // Clear mid-sky bounce
    [0.425, '#b8cfe0'], // Pale atmospheric sky band
    [0.47, '#e6d6c1'], // Soft late-afternoon transition above horizon
    [0.496, '#f0c48d'], // Restrained golden-hour horizon band
    [0.512, '#d6b08a'], // Thin sunlit river-mist lip
    [0.54, '#799294'], // Mist blending into water surface
    [0.62, '#3d747a'], // Distant river sheen
    [0.78, '#29656b'], // River water alignment
    [1.0, '#133136'], // Deep river shadow
  ],
  // [u, v, rx, ry, alpha, litColor, shadowColor]
  clouds: [
    [0.16, 0.34, 0.14, 0.032, 0.20, 'rgba(255, 241, 218, 1)', 'rgba(130, 158, 190, 1)'],
    [0.42, 0.29, 0.15, 0.036, 0.17, 'rgba(244, 247, 251, 1)', 'rgba(116, 149, 184, 1)'],
    [0.63, 0.36, 0.12, 0.028, 0.19, 'rgba(252, 238, 214, 1)', 'rgba(126, 154, 186, 1)'],
    [0.81, 0.32, 0.13, 0.030, 0.22, 'rgba(255, 234, 198, 1)', 'rgba(148, 162, 186, 1)'],
  ],
  keyPos: [-90, 52, 48],
  keyTarget: [0, 0, 8],
  rimPos: [78, 28, -54],
  horizonMieAlpha: 0.34,
  sunHaloAlpha: 0.56,
  sunDiscAlpha: 0.78,
  coolLobeAlpha: 0.44,
  coolLobeColor: '104, 168, 224',
};

const COLLEGE_ENV_PRESET: EnvPreset = {
  // Royal golden-hour Bihar sky: luminous sapphire zenith -> champagne pearl -> honey-apricot horizon
  stops: [
    [0.0, '#16458a'], // Deep royal sapphire zenith
    [0.16, '#3674be'], // Radiant cerulean sky
    [0.31, '#7eb4e6'], // Silky sky-blue fill
    [0.405, '#c5d9ec'], // Soft pearlescent mist
    [0.458, '#ede2d8'], // Champagne-rose transition
    [0.492, '#f9d4a6'], // Royal honey-gold horizon glow
    [0.514, '#e5d3be'], // Warm sunlit silk haze
    [0.565, '#9d917e'], // Warm sandstone & courtyard bounce
    [0.66, '#606d52'], // Lush emerald lawns & canopies
    [0.82, '#5a4e42'], // Terracotta / warm shadow tone
    [1.0, '#362f29'], // Grounded nadir bounce
  ],
  clouds: [
    [0.14, 0.33, 0.14, 0.032, 0.24, 'rgba(255, 246, 224, 1)', 'rgba(156, 174, 210, 1)'],
    [0.36, 0.28, 0.17, 0.040, 0.22, 'rgba(255, 249, 242, 1)', 'rgba(142, 168, 206, 1)'],
    [0.58, 0.35, 0.14, 0.031, 0.24, 'rgba(255, 240, 218, 1)', 'rgba(152, 168, 204, 1)'],
    [0.79, 0.30, 0.13, 0.030, 0.26, 'rgba(255, 232, 196, 1)', 'rgba(168, 166, 198, 1)'],
  ],
  keyPos: [-90, 52, 54],
  keyTarget: [1.5, 0, 1.5],
  rimPos: [78, 32, -56],
  horizonMieAlpha: 0.42,
  sunHaloAlpha: 0.68,
  sunDiscAlpha: 0.88,
  coolLobeAlpha: 0.48,
  coolLobeColor: '124, 180, 238',
};

function directionToEquirectUv(
  from: readonly [number, number, number],
  to: readonly [number, number, number],
): [number, number] {
  const dx = from[0] - to[0];
  const dy = from[1] - to[1];
  const dz = from[2] - to[2];
  const len = Math.hypot(dx, dy, dz) || 1;
  const nx = dx / len;
  const ny = THREE.MathUtils.clamp(dy / len, -1, 1);
  const nz = dz / len;
  // Matches Three.js equirectUv(dir) with CanvasTexture flipY = true
  const u = Math.atan2(nz, nx) / (Math.PI * 2) + 0.5;
  const canvasV = 0.5 - Math.asin(ny) / Math.PI;
  return [u, canvasV];
}

function drawWrappedRadialEllipse(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  u: number,
  v: number,
  rxNorm: number,
  ryNorm: number,
  stops: ReadonlyArray<readonly [number, string]>,
): void {
  const r = width * rxNorm;
  const scaleY = (height * ryNorm) / r;
  const cy = height * v;

  // Repeat across -1, 0, +1 horizontal wraps so u = 0 / 1 seam stays invisible
  for (const wrap of [-1, 0, 1]) {
    const cx = width * (u + wrap);
    if (cx + r < 0 || cx - r > width) continue;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, scaleY);
    const grad = ctx.createRadialGradient(0, 0, r * 0.02, 0, 0, r);
    for (const [offset, color] of stops) {
      grad.addColorStop(offset, color);
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function createGoldenHourEnvMap(
  renderer: THREE.WebGLRenderer,
  preset: EnvPreset,
): THREE.WebGLRenderTarget {
  const width = 1024;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
    for (const [offset, color] of preset.stops) {
      skyGrad.addColorStop(offset, color);
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    const [sunU, sunV] = directionToEquirectUv(preset.keyPos, preset.keyTarget);
    const [rimU, rimV] = directionToEquirectUv(preset.rimPos, preset.keyTarget);

    // Subtle azimuthal Mie scattering glow along the solar horizon
    drawWrappedRadialEllipse(ctx, width, height, sunU, 0.492, 0.42, 0.135, [
      [0.0, `rgba(255, 214, 154, ${preset.horizonMieAlpha})`],
      [0.45, `rgba(244, 196, 142, ${preset.horizonMieAlpha * 0.45})`],
      [1.0, 'rgba(244, 196, 142, 0)'],
    ]);

    // Cool sky counter-glow opposite the sun for balanced cool-shadow glass reflections
    drawWrappedRadialEllipse(ctx, width, height, rimU, Math.min(0.36, rimV), 0.34, 0.24, [
      [0.0, `rgba(${preset.coolLobeColor}, ${preset.coolLobeAlpha})`],
      [0.55, `rgba(${preset.coolLobeColor}, ${preset.coolLobeAlpha * 0.35})`],
      [1.0, `rgba(${preset.coolLobeColor}, 0)`],
    ]);

    // Soft layered cloud wisps with subtle cool undersides & sunlit upper rims
    for (const [cu, cv, rx, ry, alpha, litColor, shadowColor] of preset.clouds) {
      ctx.save();
      ctx.globalAlpha = alpha * 0.72;
      drawWrappedRadialEllipse(ctx, width, height, cu, cv + ry * 0.22, rx * 0.96, ry * 0.85, [
        [0.0, shadowColor],
        [0.55, shadowColor.replace(/, 1\)$/, ', 0.42)')],
        [1.0, shadowColor.replace(/, 1\)$/, ', 0)')],
      ]);
      ctx.globalAlpha = alpha;
      drawWrappedRadialEllipse(ctx, width, height, cu, cv - ry * 0.08, rx, ry, [
        [0.0, litColor],
        [0.5, litColor.replace(/, 1\)$/, ', 0.45)')],
        [1.0, litColor.replace(/, 1\)$/, ', 0)')],
      ]);
      ctx.restore();
    }

    // Restrained warm solar halo aligned to exact keyLight direction
    drawWrappedRadialEllipse(ctx, width, height, sunU, sunV, 0.28, 0.26, [
      [0.0, `rgba(255, 240, 206, ${preset.sunHaloAlpha})`],
      [0.18, `rgba(255, 212, 152, ${preset.sunHaloAlpha * 0.58})`],
      [0.48, `rgba(240, 182, 122, ${preset.sunHaloAlpha * 0.20})`],
      [1.0, 'rgba(240, 182, 122, 0)'],
    ]);

    // Controlled unclipped sun disc for crisp brass, glass & pond specular glints
    drawWrappedRadialEllipse(ctx, width, height, sunU, sunV, 0.028, 0.056, [
      [0.0, `rgba(255, 248, 228, ${preset.sunDiscAlpha})`],
      [0.42, `rgba(255, 226, 178, ${preset.sunDiscAlpha * 0.62})`],
      [1.0, 'rgba(255, 206, 142, 0)'],
    ]);
  }

  const equirect = new THREE.CanvasTexture(canvas);
  equirect.mapping = THREE.EquirectangularReflectionMapping;
  equirect.colorSpace = THREE.SRGBColorSpace;
  equirect.needsUpdate = true;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envTarget = pmrem.fromEquirectangular(equirect);

  equirect.dispose();
  pmrem.dispose();

  return envTarget;
}

export function setupAtmosphere(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  isMobile: boolean,
): AtmosphereRig {
  const worldBgColor = new THREE.Color(WATER_COLOR_HEX);
  const collegeBgColor = new THREE.Color(COLLEGE_BG_COLOR_HEX);
  let activeMode: SceneMode = 'world';

  scene.background = worldBgColor;
  renderer.setClearColor(worldBgColor, 1);

  // Subtle distant atmospheric depth fading seamlessly into the active mode backdrop
  const fog = new THREE.Fog(WATER_COLOR_HEX, 195, 390);
  scene.fog = fog;

  // Mode-tuned procedural Bihar late-afternoon PMREM environments for glass, brass & water
  const worldEnvTarget = createGoldenHourEnvMap(renderer, WORLD_ENV_PRESET);
  const collegeEnvTarget = createGoldenHourEnvMap(renderer, COLLEGE_ENV_PRESET);
  scene.environment = worldEnvTarget.texture;
  scene.environmentIntensity = 0.40;

  // Warm directional key light casting soft crisp late-afternoon shadows
  const keyLight = new THREE.DirectionalLight(0xffd49a, 2.62);
  keyLight.castShadow = true;

  const shadowSize = isMobile ? 1024 : 2048;
  keyLight.shadow.mapSize.set(shadowSize, shadowSize);
  keyLight.shadow.radius = isMobile ? 1.7 : 2.1;

  scene.add(keyLight);
  scene.add(keyLight.target);

  // Cool cerulean sky fill paired with restrained warm earth bounce for crisp warm/cool split
  const hemiLight = new THREE.HemisphereLight(0x85b9eb, 0x5f5348, 0.80);
  scene.add(hemiLight);

  // Cool sky rim light separating silhouettes cleanly against horizon haze
  const rimLight = new THREE.DirectionalLight(0x76b6d8, 0.50);
  rimLight.castShadow = false;
  scene.add(rimLight);

  // Gentle indirect ground / river bounce light
  const riverBounceLight = new THREE.DirectionalLight(0x43828a, 0.24);
  riverBounceLight.castShadow = false;
  scene.add(riverBounceLight);

  const setMode = (mode: SceneMode): void => {
    activeMode = mode;

    if (mode === 'college') {
      scene.background = collegeBgColor;
      renderer.setClearColor(collegeBgColor, 1);
      fog.color.copy(collegeBgColor);
      scene.environment = collegeEnvTarget.texture;
      scene.environmentIntensity = 0.52;
      renderer.toneMappingExposure = 1.03;

      // Royal honey-gold Bihar sun raking across facades with velvety highlight rolloff
      keyLight.color.setHex(0xffdba8);
      keyLight.intensity = 2.85;
      keyLight.position.set(-90, 52, 54);
      keyLight.target.position.set(1.5, 0, 1.5);
      // Tight frustum covering full campus footprint including approach shops with crisp relief
      keyLight.shadow.radius = isMobile ? 1.8 : 2.3;
      keyLight.shadow.camera.near = 22;
      keyLight.shadow.camera.far = 230;
      keyLight.shadow.camera.left = -68;
      keyLight.shadow.camera.right = 68;
      keyLight.shadow.camera.top = 58;
      keyLight.shadow.camera.bottom = -58;
      keyLight.shadow.bias = -0.00018;
      keyLight.shadow.normalBias = 0.025;
      keyLight.shadow.camera.updateProjectionMatrix();

      // Luminous sapphire-lavender sky fill paired with soft champagne-earth bounce
      hemiLight.color.setHex(0x96c6f6);
      hemiLight.groundColor.setHex(0x7c6552);
      hemiLight.intensity = 0.88;

      // Crisp cool cerulean-pearl rim light carving silhouettes like a cinema poster
      rimLight.color.setHex(0x88c6f2);
      rimLight.intensity = 0.62;
      rimLight.position.set(78, 32, -56);

      // Gentle rose-champagne courtyard bounce lifting shaded soffits with warmth
      riverBounceLight.color.setHex(0xdcbca8);
      riverBounceLight.intensity = 0.14;
      riverBounceLight.position.set(14, 12, 74);
    } else {
      scene.background = worldBgColor;
      renderer.setClearColor(worldBgColor, 1);
      fog.color.copy(worldBgColor);
      scene.environment = worldEnvTarget.texture;
      scene.environmentIntensity = 0.40;
      renderer.toneMappingExposure = 0.99;

      // Warm late-afternoon sun preserving highlights on white roofs/water while keeping Chhath diyas vivid
      keyLight.color.setHex(0xffd49a);
      keyLight.intensity = 2.62;
      keyLight.position.set(-90, 52, 48);
      keyLight.target.position.set(0, 0, 8);
      keyLight.shadow.radius = isMobile ? 1.7 : 2.1;
      keyLight.shadow.camera.near = 18;
      keyLight.shadow.camera.far = 235;
      keyLight.shadow.camera.left = -78;
      keyLight.shadow.camera.right = 78;
      keyLight.shadow.camera.top = 66;
      keyLight.shadow.camera.bottom = -66;
      keyLight.shadow.bias = -0.00020;
      keyLight.shadow.normalBias = 0.026;
      keyLight.shadow.camera.updateProjectionMatrix();

      // Cool sky fill contrasting warm sunlight across ghat masonry and campus rooftops
      hemiLight.color.setHex(0x85b9eb);
      hemiLight.groundColor.setHex(0x5f5348);
      hemiLight.intensity = 0.80;

      rimLight.color.setHex(0x76b6d8);
      rimLight.intensity = 0.50;
      rimLight.position.set(78, 28, -54);

      // Cool teal river bounce reflecting off water onto ghat facade and south eaves
      riverBounceLight.color.setHex(0x43828a);
      riverBounceLight.intensity = 0.24;
      riverBounceLight.position.set(6, 6, 82);
    }

    keyLight.target.updateMatrixWorld();
    keyLight.updateMatrixWorld();
  };

  setMode('world');

  const updateFogForDistance = (distance: number): void => {
    if (activeMode === 'college') {
      // Keep core campus razor-sharp; softly separate distant farmland & perimeter edge into sage-gold haze
      fog.near = Math.max(105, distance + 48);
      fog.far = Math.max(290, distance + 235);
    } else {
      // Keep main island crisp; gently layer aerial depth across distant horizon hills & satellites
      fog.near = Math.max(100, distance + 55);
      fog.far = Math.max(265, distance + 250);
    }
  };

  const dispose = (): void => {
    scene.environment = null;
    scene.fog = null;
    worldEnvTarget.dispose();
    collegeEnvTarget.dispose();
    keyLight.shadow.map?.dispose();
    scene.remove(keyLight, keyLight.target, hemiLight, rimLight, riverBounceLight);
  };

  return {
    keyLight,
    hemiLight,
    rimLight,
    riverBounceLight,
    fog,
    setMode,
    updateFogForDistance,
    dispose,
  };
}
