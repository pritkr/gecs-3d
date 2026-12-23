import * as T from "three/webgpu";
import { mergeStaticMeshes } from "./rigid";

// Gloss-black Royal Enfield Bullet 350 with brushed alloy, heat-blued chrome header,
// detailed cockpit dials, stitched ribbed seats, helical shocks, and retro BR 52 plates.
// Facing -Z to match visitor(); wheel radius ~0.335m seated flush at y = 0.000.

function createTankBadgeTexture(): T.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 256, 64);

    // Subtle ivory + metallic gold double pinstripe framing
    ctx.strokeStyle = "#f2e7c9";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(9, 49.5);
    ctx.lineTo(247, 49.5);
    ctx.stroke();

    ctx.strokeStyle = "#d9b05a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(11, 45.5);
    ctx.lineTo(245, 45.5);
    ctx.stroke();

    // Stylized RE side wing plates flanking the wordmark
    ctx.fillStyle = "#c99a3e";
    for (const dir of [-1, 1] as const) {
      const cx = dir === -1 ? 33 : 223;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        const y0 = 19 + i * 7;
        const len = 23 - i * 4;
        ctx.moveTo(cx, y0);
        ctx.lineTo(cx + dir * len, y0 - 2.5);
        ctx.lineTo(cx + dir * (len - 3.5), y0 + 2.5);
        ctx.lineTo(cx, y0 + 3.5);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Drop shadow for crisp metallic plate legibility
    ctx.font = "bold 20.5px Georgia, serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.fillText("ROYAL ENFIELD", 129, 29.5, 170);

    const grad = ctx.createLinearGradient(0, 16, 0, 40);
    grad.addColorStop(0, "#f5e3aa");
    grad.addColorStop(0.5, "#d8ac4e");
    grad.addColorStop(1, "#a97d2c");
    ctx.fillStyle = grad;
    ctx.fillText("ROYAL ENFIELD", 128, 28.5, 170);

    // Subtle crest diamond above wordmark
    ctx.fillStyle = "#f2e7c9";
    ctx.beginPath();
    ctx.moveTo(128, 8);
    ctx.lineTo(132.5, 12);
    ctx.lineTo(128, 16);
    ctx.lineTo(123.5, 12);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createPlateTexture(text: string): T.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 80;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // Clean retro amber-yellow enamel field with subtle vertical shading
    const bg = ctx.createLinearGradient(0, 0, 0, 80);
    bg.addColorStop(0, "#f4cf58");
    bg.addColorStop(1, "#dfb136");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 80);

    // Crisp black retro border bezel
    ctx.strokeStyle = "#16181c";
    ctx.lineWidth = 7;
    ctx.strokeRect(5, 5, 246, 70);

    ctx.strokeStyle = "#3a321e";
    ctx.lineWidth = 2;
    ctx.strokeRect(12, 12, 232, 56);

    // Corner mounting bolt dots
    ctx.fillStyle = "#2b2d30";
    for (const [rx, ry] of [
      [24, 24],
      [232, 24],
      [24, 56],
      [232, 56],
    ] as const) {
      ctx.beginPath();
      ctx.arc(rx, ry, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "#141619";
    ctx.font = "bold 40px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 128, 43, 180);
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createSpeedoDialTexture(): T.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const cx = 128;
    const cy = 128;
    // Deep matte charcoal dial face with soft warm backlight vignette
    const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, 122);
    bg.addColorStop(0, "#24211b");
    bg.addColorStop(0.75, "#15171b");
    bg.addColorStop(1, "#0b0d10");
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(cx, cy, 126, 0, Math.PI * 2);
    ctx.fill();

    // Subtle amber backlight outer ring
    ctx.strokeStyle = "rgba(255, 190, 96, 0.52)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 114, 0, Math.PI * 2);
    ctx.stroke();

    // Speedometer scale ticks (0..160 km/h)
    const startAng = Math.PI * 0.78;
    const sweep = Math.PI * 1.44;
    for (let i = 0; i <= 32; i++) {
      const t = i / 32;
      const a = startAng + t * sweep;
      const major = i % 4 === 0;
      const rOut = 104;
      const rIn = major ? 85 : 94;
      ctx.strokeStyle = t > 0.78 ? "#e86342" : major ? "#f6e7c4" : "#b8ab8c";
      ctx.lineWidth = major ? 3.5 : 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
      ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
      ctx.stroke();

      if (major) {
        const val = String(i * 5);
        ctx.fillStyle = t > 0.78 ? "#f07c58" : "#f5ebd2";
        ctx.font = "bold 17px Arial, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(val, cx + Math.cos(a) * 69, cy + Math.sin(a) * 69);
      }
    }

    // Subtle odometer readout window
    ctx.fillStyle = "#0e1114";
    ctx.fillRect(88, 168, 80, 22);
    ctx.strokeStyle = "#8a7a58";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(88, 168, 80, 22);
    ctx.fillStyle = "#e6d8b8";
    ctx.font = "bold 13px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("00428", 128, 179);

    // Classic dial micro-text
    ctx.fillStyle = "#d9b05a";
    ctx.font = "bold 11px Georgia, serif";
    ctx.fillText("ROYAL ENFIELD", 128, 92);
    ctx.fillStyle = "#9da5b0";
    ctx.font = "bold 10px Arial, sans-serif";
    ctx.fillText("km/h", 128, 149);

    // Neutral & high-beam jewel indicator dots
    ctx.fillStyle = "#48d679";
    ctx.beginPath();
    ctx.arc(106, 202, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#5aaeff";
    ctx.beginPath();
    ctx.arc(150, 202, 5, 0, Math.PI * 2);
    ctx.fill();

    // Glowing orange-red needle at rest
    const needleAng = startAng + 0.08 * sweep;
    ctx.strokeStyle = "#ff5b2e";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx - Math.cos(needleAng) * 14, cy - Math.sin(needleAng) * 14);
    ctx.lineTo(cx + Math.cos(needleAng) * 82, cy + Math.sin(needleAng) * 82);
    ctx.stroke();

    // Brushed center cap
    ctx.fillStyle = "#c8ccd2";
    ctx.beginPath();
    ctx.arc(cx, cy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#181a1f";
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createTripperDialTexture(): T.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#0e1217";
    ctx.beginPath();
    ctx.arc(64, 64, 62, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#4fa8d8";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(64, 64, 53, 0, Math.PI * 2);
    ctx.stroke();

    // Clean stylized turn-by-turn arrow
    ctx.fillStyle = "#e8f4ff";
    ctx.beginPath();
    ctx.moveTo(64, 28);
    ctx.lineTo(80, 50);
    ctx.lineTo(70, 50);
    ctx.lineTo(70, 84);
    ctx.lineTo(58, 84);
    ctx.lineTo(58, 50);
    ctx.lineTo(48, 50);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#8bc8eb";
    ctx.font = "bold 14px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("N", 64, 102);
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createPlateGlowTexture(): T.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 6, 4, 64, 18, 56);
    grad.addColorStop(0, "rgba(255, 248, 224, 0.85)");
    grad.addColorStop(0.45, "rgba(255, 242, 204, 0.32)");
    grad.addColorStop(1, "rgba(255, 240, 200, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 64);
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function createCoilSpringGeometry(
  radius: number,
  height: number,
  turns: number,
  wireRadius: number,
): T.TubeGeometry {
  const pts: T.Vector3[] = [];
  const steps = turns * 8;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * turns * Math.PI * 2;
    pts.push(
      new T.Vector3(
        Math.cos(angle) * radius,
        (t - 0.5) * height,
        Math.sin(angle) * radius,
      ),
    );
  }
  const curve = new T.CatmullRomCurve3(pts);
  return new T.TubeGeometry(curve, steps, wireRadius, 5, false);
}

// Merge static child meshes sharing the same opaque material + shadow flags into one geometry
// relative to `group`, skipping dynamic child groups and transparent/special objects.
export function royalEnfieldBullet() {
  const root = new T.Group();
  root.name = "royal-enfield-bullet";
  const body = new T.Group();
  root.add(body);

  // ---- Materials ----
  const blackGloss = new T.MeshPhysicalMaterial({
    color: 0x0d0f13,
    roughness: 0.13,
    metalness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  const blackMatte = new T.MeshStandardMaterial({
    color: 0x22252b,
    roughness: 0.76,
    metalness: 0.08,
  });
  const rubber = new T.MeshStandardMaterial({
    color: 0x191b1f,
    roughness: 0.94,
    metalness: 0.02,
  });
  const cableMat = new T.MeshStandardMaterial({
    color: 0x17191d,
    roughness: 0.58,
    metalness: 0.06,
  });
  const rubberGrip = new T.MeshStandardMaterial({
    color: 0x262930,
    roughness: 0.88,
    metalness: 0.03,
  });
  const leather = new T.MeshPhysicalMaterial({
    color: 0x1b1d22,
    roughness: 0.74,
    metalness: 0.04,
    sheen: 0.14,
    sheenRoughness: 0.82,
    sheenColor: new T.Color(0x2f3238),
  });
  const seatStitch = new T.MeshStandardMaterial({
    color: 0xc2b294,
    roughness: 0.65,
    metalness: 0.05,
  });
  const chrome = new T.MeshStandardMaterial({
    color: 0xe7e9ed,
    roughness: 0.13,
    metalness: 0.96,
    envMapIntensity: 1.26,
  });
  const chromePolished = new T.MeshStandardMaterial({
    color: 0xf4f6fa,
    roughness: 0.05,
    metalness: 1.0,
    envMapIntensity: 1.26,
  });
  const chromeHeatBlue = new T.MeshPhysicalMaterial({
    color: 0x7e8fb8,
    roughness: 0.11,
    metalness: 0.96,
    iridescence: 0.85,
    iridescenceIOR: 1.35,
  });
  const chromeHeatStraw = new T.MeshStandardMaterial({
    color: 0xd9c28a,
    roughness: 0.13,
    metalness: 0.95,
  });
  const goldAccent = new T.MeshStandardMaterial({
    color: 0xd9b05a,
    roughness: 0.26,
    metalness: 0.88,
  });
  const ivoryPinstripe = new T.MeshStandardMaterial({
    color: 0xefe5c8,
    roughness: 0.32,
    metalness: 0.18,
  });
  const brushedAlloy = new T.MeshStandardMaterial({
    color: 0xc8ccd3,
    roughness: 0.34,
    metalness: 0.86,
  });
  const alloy = new T.MeshStandardMaterial({
    color: 0xc0c4ca,
    roughness: 0.28,
    metalness: 0.84,
  });
  const rotorSteel = new T.MeshStandardMaterial({
    color: 0xb6bcc6,
    roughness: 0.22,
    metalness: 0.92,
  });
  const darkIron = new T.MeshStandardMaterial({
    color: 0x2e3238,
    roughness: 0.44,
    metalness: 0.78,
  });
  const ceramicWhite = new T.MeshStandardMaterial({
    color: 0xebeae4,
    roughness: 0.22,
    metalness: 0.02,
  });
  const switchRed = new T.MeshStandardMaterial({
    color: 0xc92e28,
    roughness: 0.38,
    metalness: 0.05,
  });
  const amber = new T.MeshPhysicalMaterial({
    color: 0xf4921c,
    roughness: 0.16,
    metalness: 0.04,
    clearcoat: 0.8,
    emissive: 0xcf6a08,
    emissiveIntensity: 0.42,
  });
  const tailRed = new T.MeshStandardMaterial({
    color: 0xc41a24,
    roughness: 0.2,
    metalness: 0.04,
    emissive: 0xe6202a,
    emissiveIntensity: 1.45,
  });
  const headlampLens = new T.MeshPhysicalMaterial({
    color: 0xfff4d6,
    roughness: 0.06,
    metalness: 0.0,
    clearcoat: 1.0,
    emissive: 0xffe29e,
    emissiveIntensity: 1.75,
  });
  const pilotGlow = new T.MeshStandardMaterial({
    color: 0xfff0c8,
    roughness: 0.12,
    emissive: 0xffd584,
    emissiveIntensity: 1.15,
  });
  const dialGlass = new T.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.05,
    metalness: 0.0,
    transparent: true,
    opacity: 0.22,
    clearcoat: 1.0,
  });
  const speedoGlowRing = new T.MeshStandardMaterial({
    color: 0xffcf86,
    emissive: 0xffb14d,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });
  const tripperGlowRing = new T.MeshStandardMaterial({
    color: 0x7ac7f0,
    emissive: 0x3b9cd6,
    emissiveIntensity: 0.75,
    roughness: 0.2,
  });
  const plateLightLens = new T.MeshStandardMaterial({
    color: 0xfff8e6,
    roughness: 0.14,
    emissive: 0xfff1cc,
    emissiveIntensity: 1.35,
  });
  const plateGlowMat = new T.MeshBasicMaterial({
    map: createPlateGlowTexture(),
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const badgeMat = new T.MeshBasicMaterial({
    map: createTankBadgeTexture(),
    transparent: true,
    depthWrite: false,
  });
  const plateMat = new T.MeshStandardMaterial({
    map: createPlateTexture("BR 52"),
    roughness: 0.4,
    metalness: 0.06,
  });
  const speedoTex = createSpeedoDialTexture();
  const tripperTex = createTripperDialTexture();
  const speedoDialMat = new T.MeshStandardMaterial({
    map: speedoTex,
    emissive: 0xffb45a,
    emissiveMap: speedoTex,
    emissiveIntensity: 0.34,
    roughness: 0.35,
    metalness: 0.05,
  });
  const tripperDialMat = new T.MeshStandardMaterial({
    map: tripperTex,
    emissive: 0x5fb4e6,
    emissiveMap: tripperTex,
    emissiveIntensity: 0.45,
    roughness: 0.3,
    metalness: 0.05,
  });

  // ---- Shared Lightweight Geometries ----
  const boxGeo = new T.BoxGeometry(1, 1, 1);
  const cylGeo = new T.CylinderGeometry(0.5, 0.5, 1, 12);
  const sphereGeo = new T.SphereGeometry(0.5, 14, 10);
  const discFaceGeo = new T.CircleGeometry(0.5, 14);
  const torusThinGeo = new T.TorusGeometry(0.5, 0.055, 6, 14);
  const tireGeo = new T.TorusGeometry(0.268, 0.068, 10, 26);
  const rimGeo = new T.TorusGeometry(0.212, 0.018, 8, 26);
  const rimBeadGeo = new T.TorusGeometry(0.2, 0.0045, 6, 24);
  const discGeo = new T.CylinderGeometry(0.138, 0.138, 0.012, 14);
  const discCarrierGeo = new T.CylinderGeometry(0.082, 0.082, 0.015, 12);
  const spokeGeo = new T.CylinderGeometry(0.0022, 0.0022, 1, 5);
  const nippleGeo = new T.CylinderGeometry(0.0055, 0.0055, 0.014, 6);
  const hexNutGeo = new T.CylinderGeometry(0.015, 0.015, 0.016, 6);
  const gaiterRibGeo = new T.TorusGeometry(0.029, 0.0085, 6, 12);
  const heatShieldGeo = new T.CylinderGeometry(
    0.052,
    0.052,
    0.46,
    10,
    1,
    true,
    Math.PI * 0.16,
    Math.PI * 0.68,
  );
  const shockCoilGeo = createCoilSpringGeometry(0.029, 0.21, 7, 0.0055);
  const grabGeo = new T.TorusGeometry(0.118, 0.0115, 6, 14, Math.PI);

  // Smooth curved exhaust header & spark plug wire geometries
  const headerCurve = new T.CatmullRomCurve3([
    new T.Vector3(0.045, 0.645, -0.155),
    new T.Vector3(0.138, 0.59, -0.255),
    new T.Vector3(0.168, 0.465, -0.275),
    new T.Vector3(0.174, 0.34, -0.18),
  ]);
  const headerTubeGeo = new T.TubeGeometry(headerCurve, 14, 0.023, 10, false);

  const plugWireCurve = new T.CatmullRomCurve3([
    new T.Vector3(-0.095, 0.695, -0.09),
    new T.Vector3(-0.132, 0.745, -0.095),
    new T.Vector3(-0.105, 0.79, -0.125),
    new T.Vector3(-0.045, 0.81, -0.14),
  ]);
  const plugWireGeo = new T.TubeGeometry(plugWireCurve, 10, 0.0045, 5, false);

  const brakeHoseCurve = new T.CatmullRomCurve3([
    new T.Vector3(0.245, 1.075, -0.40),
    new T.Vector3(0.18, 0.96, -0.49),
    new T.Vector3(0.13, 0.72, -0.575),
    new T.Vector3(0.088, 0.44, -0.605),
  ]);
  const brakeHoseGeo = new T.TubeGeometry(brakeHoseCurve, 12, 0.0045, 5, false);

  const clutchCableCurve = new T.CatmullRomCurve3([
    new T.Vector3(-0.265, 1.064, -0.395),
    new T.Vector3(-0.195, 0.995, -0.47),
    new T.Vector3(-0.105, 0.88, -0.43),
    new T.Vector3(-0.085, 0.71, -0.315),
    new T.Vector3(-0.118, 0.56, -0.175),
  ]);
  const clutchCableGeo = new T.TubeGeometry(clutchCableCurve, 12, 0.004, 5, false);

  const throttleCableCurve = new T.CatmullRomCurve3([
    new T.Vector3(0.285, 1.068, -0.382),
    new T.Vector3(0.205, 1.005, -0.455),
    new T.Vector3(0.11, 0.905, -0.415),
    new T.Vector3(0.072, 0.76, -0.29),
    new T.Vector3(0.095, 0.67, -0.15),
  ]);
  const throttleCableGeo = new T.TubeGeometry(throttleCableCurve, 12, 0.0038, 5, false);

  const valveStemGeo = new T.CylinderGeometry(0.0042, 0.0052, 0.028, 6);
  const pegGripRingGeo = new T.TorusGeometry(0.0145, 0.0032, 5, 10);

  function add(
    parent: T.Group,
    geo: T.BufferGeometry,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    sx = 1,
    sy = 1,
    sz = 1,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  // ---- Rotating spoked wire wheels (center at y = 0.335 -> bottom flush on y = 0.000) ----
  function makeWheel(z: number, isFront: boolean) {
    const pivot = new T.Group();
    pivot.position.set(0, 0.335, z);
    body.add(pivot);

    add(pivot, tireGeo, rubber, 0, 0, 0, 1, 1, 1, 0, Math.PI / 2, 0);
    add(pivot, rimGeo, chromePolished, 0, 0, 0, 1, 1, 1, 0, Math.PI / 2, 0);
    // Gold spoked rim pinstripe accents on both flanks
    add(pivot, rimBeadGeo, goldAccent, 0.016, 0, 0, 1, 1, 1, 0, Math.PI / 2, 0);
    add(pivot, rimBeadGeo, goldAccent, -0.016, 0, 0, 1, 1, 1, 0, Math.PI / 2, 0);
    // Rim valve stem + chrome cap emerging radially inward from inner rim bed
    const valveAng = isFront ? 0.42 : -0.55;
    const vr = 0.186;
    add(
      pivot,
      valveStemGeo,
      rubber,
      0,
      Math.cos(valveAng) * vr,
      Math.sin(valveAng) * vr,
      1,
      1,
      1,
      valveAng,
      0,
      0,
    );
    add(
      pivot,
      cylGeo,
      chromePolished,
      0,
      Math.cos(valveAng) * (vr - 0.015),
      Math.sin(valveAng) * (vr - 0.015),
      0.01,
      0.008,
      0.01,
      valveAng,
      0,
      0,
    );
    // Hub drum with distinct brushed flange rings contrasting against polished rim
    add(pivot, cylGeo, brushedAlloy, 0, 0, 0, 0.142, 0.112, 0.142, 0, 0, Math.PI / 2);
    add(pivot, cylGeo, alloy, 0.052, 0, 0, 0.158, 0.012, 0.158, 0, 0, Math.PI / 2);
    add(pivot, cylGeo, alloy, -0.052, 0, 0, 0.158, 0.012, 0.158, 0, 0, Math.PI / 2);
    // Lace each spoke to the opposite edge of its hub flange.
    for (let i=0;i<28;i++) {
      const a = i*Math.PI/14, side = i%2 ? -1 : 1;
      const b = a + (i%4 < 2 ? .54 : -.54);
      const hub = new T.Vector3(side*.046,.072*Math.cos(b),.072*Math.sin(b));
      const rim = new T.Vector3(side*.009,.202*Math.cos(a),.202*Math.sin(a));
      const mid = hub.clone().lerp(rim,.5);
      const wire = add(pivot,spokeGeo,chrome,mid.x,mid.y,mid.z,1,hub.distanceTo(rim),1);
      wire.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),rim.clone().sub(hub).normalize());
      add(pivot,nippleGeo,alloy,rim.x,rim.y,rim.z,1,1,1,a,0,0);
    }
    if (isFront) {
      // Front disc brake rotor (brushed steel track + matte dark inner carrier + 6 bolts)
      add(pivot, discGeo, rotorSteel, 0.064, 0, 0, 1, 1, 1, 0, 0, Math.PI / 2);
      add(pivot, discCarrierGeo, darkIron, 0.065, 0, 0, 1, 1, 1, 0, 0, Math.PI / 2);
      for (let b = 0; b < 6; b++) {
        const ba = (b * Math.PI) / 3;
        add(
          pivot,
          hexNutGeo,
          chrome,
          0.072,
          Math.cos(ba) * 0.062,
          Math.sin(ba) * 0.062,
          0.45,
          0.45,
          0.45,
          0,
          0,
          Math.PI / 2,
        );
      }
    } else {
      // Rear sprocket ring & right drum brake cover plate
      add(pivot, discGeo, darkIron, -0.066, 0, 0, 0.92, 1.0, 0.92, 0, 0, Math.PI / 2);
      add(pivot, cylGeo, brushedAlloy, 0.062, 0, 0, 0.165, 0.032, 0.165, 0, 0, Math.PI / 2);
    }
    return pivot;
  }

  const frontWheel = makeWheel(-0.7, true);
  const rearWheel = makeWheel(0.68, false);

  // ---- Non-rotating front disc brake caliper, fork bracket & braided brake hose ----
  add(body, boxGeo, blackMatte, 0.066, 0.405, -0.585, 0.044, 0.088, 0.068, 0.55, 0, 0);
  add(body, boxGeo, darkIron, 0.086, 0.415, -0.608, 0.026, 0.048, 0.062, 0.34, 0, 0);
  // Twin recessed caliper piston caps, banjo fitting, bleeder nipple & pad pin
  add(body, cylGeo, brushedAlloy, 0.097, 0.422, -0.614, 0.02, 0.008, 0.02, 0, 0, Math.PI / 2);
  add(body, cylGeo, brushedAlloy, 0.097, 0.403, -0.601, 0.02, 0.008, 0.02, 0, 0, Math.PI / 2);
  add(body, hexNutGeo, goldAccent, 0.088, 0.442, -0.606, 0.42, 0.52, 0.42, 0.34, 0, 0);
  add(body, cylGeo, rubber, 0.088, 0.452, -0.586, 0.01, 0.018, 0.01, 0.34, 0, 0);
  add(body, hexNutGeo, chrome, 0.092, 0.422, -0.582, 0.45, 0.55, 0.45, 0, 0, Math.PI / 2);
  add(body, hexNutGeo, chrome, 0.092, 0.388, -0.592, 0.45, 0.55, 0.45, 0, 0, Math.PI / 2);
  add(body, brakeHoseGeo, cableMat, 0, 0, 0);
  add(body, clutchCableGeo, cableMat, 0, 0, 0);
  add(body, throttleCableGeo, cableMat, 0, 0, 0);
  // Subtle chrome cable guide loops on lower triple tree
  add(body, torusThinGeo, chromePolished, -0.095, 0.745, -0.515, 0.024, 0.024, 0.18, Math.PI / 2 + 0.34, 0, 0);
  add(body, torusThinGeo, chromePolished, 0.095, 0.745, -0.515, 0.024, 0.024, 0.18, Math.PI / 2 + 0.34, 0, 0);

  // ---- Telescopic chrome front forks + ribbed black rubber gaiters ----
  for (const s of [-1, 1] as const) {
    const fx = s * 0.102;
    add(body, cylGeo, chrome, fx, 0.67, -0.585, 0.042, 0.72, 0.042, 0.34, 0, 0);
    // Ribbed black rubber fork gaiters (stacked accordion bellows rings)
    for (let g = 0; g < 6; g++) {
      const t = (g - 2.5) * 0.026;
      add(
        body,
        gaiterRibGeo,
        rubber,
        fx,
        0.56 + Math.cos(0.34) * t,
        -0.625 + Math.sin(0.34) * t,
        1,
        1,
        1,
        Math.PI / 2 + 0.34,
        0,
        0,
      );
    }
    add(body, cylGeo, rubber, fx, 0.56, -0.625, 0.046, 0.165, 0.046, 0.34, 0, 0);
    add(body, cylGeo, blackGloss, fx, 0.42, -0.675, 0.054, 0.24, 0.054, 0.34, 0, 0);
    // Axle nut cap at bottom fork slider
    add(body, hexNutGeo, chromePolished, fx + s * 0.032, 0.335, -0.7, 0.9, 0.9, 0.9, 0, 0, Math.PI / 2);
  }
  // Fork yokes / triple clamps + steering stem nut + side pinch bolts
  add(body, boxGeo, brushedAlloy, 0, 0.9, -0.5, 0.255, 0.034, 0.088, 0.34, 0, 0);
  add(body, cylGeo, chromePolished, 0, 0.922, -0.493, 0.036, 0.018, 0.036, 0.34, 0, 0);
  add(body, boxGeo, blackGloss, 0, 0.74, -0.558, 0.248, 0.038, 0.082, 0.34, 0, 0);
  for (const s of [-1, 1] as const) {
    add(body, hexNutGeo, chromePolished, s * 0.128, 0.9, -0.5, 0.48, 0.55, 0.48, 0, 0, Math.PI / 2);
    add(body, hexNutGeo, chromePolished, s * 0.125, 0.74, -0.558, 0.48, 0.55, 0.48, 0, 0, Math.PI / 2);
  }

  // ---- Curved gloss-black front mudguard + sleek chrome fender stays + retro BR 52 plate ----
  function fender(z: number, width: number) {
    const g = new T.PlaneGeometry(1,1,6,22);
    const p = g.getAttribute("position");
    for (let i=0;i<p.count;i++) {
      const x = p.getX(i)*2, a = -.32 + p.getY(i)*1.65;
      const radius = .373 - .026*x*x;
      p.setXYZ(i,x*width,.335+radius*Math.cos(a),z-radius*Math.sin(a));
    }
    g.computeVertexNormals();
    add(body,g,blackGloss,0,0,0);
  }
  fender(-.7,.078);
  // Sleek chrome fender stays flanking front wheel
  for (const s of [-1, 1] as const) {
    add(body, cylGeo, chromePolished, s * 0.092, 0.445, -0.605, 0.01, 0.255, 0.01, 0.95, 0, -s * 0.06);
    add(body, cylGeo, chromePolished, s * 0.092, 0.495, -0.78, 0.01, 0.285, 0.01, -0.82, 0, -s * 0.06);
  }
  // Iconic Bullet front mudguard number plate (generic BR 52 retro bezel)
  add(body, boxGeo, blackMatte, 0, 0.694, -0.83, 0.228, 0.066, 0.012, -0.36, 0, 0);
  add(body, boxGeo, plateMat, 0, 0.695, -0.836, 0.22, 0.058, 0.01, -0.36, 0, 0);
  add(body, cylGeo, chrome, 0, 0.665, -0.824, 0.014, 0.045, 0.014, -0.36, 0, 0);

  // ---- Classic round chrome headlamp nacelle ("casquette"), pilot lamps, speedo & tripper ----
  add(body, sphereGeo, blackGloss, 0, 0.94, -0.53, 0.22, 0.21, 0.24, 0.14, 0, 0);
  add(body, sphereGeo, blackGloss, 0, 0.94, -0.49, 0.21, 0.19, 0.26);
  // Subtle chrome headlamp visor lip + main bezel ring
  add(body, cylGeo, chromePolished, 0, 0.92, -0.648, 0.198, 0.05, 0.198, Math.PI / 2, 0, 0);
  add(body, cylGeo, chrome, 0, 0.985, -0.662, 0.14, 0.042, 0.065, Math.PI / 2 + 0.18, 0, 0);
  add(body, cylGeo, headlampLens, 0, 0.92, -0.668, 0.168, 0.022, 0.168, Math.PI / 2, 0, 0);
  // Twin classic "tiger-eye" pilot lamps on nacelle forehead
  for (const s of [-1, 1] as const) {
    add(body, cylGeo, chrome, s * 0.072, 1.005, -0.618, 0.028, 0.032, 0.028, Math.PI / 2 + 0.12, 0, 0);
    add(body, sphereGeo, pilotGlow, s * 0.072, 1.005, -0.632, 0.02, 0.02, 0.018);
  }

  // Main speedometer dial housing with CanvasTexture face, backlit ring & domed lens
  const speedoGroup = new T.Group();
  speedoGroup.position.set(0, 1.052, -0.472);
  speedoGroup.rotation.x = 0.56;
  body.add(speedoGroup);
  add(speedoGroup, cylGeo, chromePolished, 0, 0, 0, 0.098, 0.044, 0.098);
  add(speedoGroup, cylGeo, blackMatte, 0, 0.004, 0, 0.088, 0.04, 0.088);
  const speedoFace = new T.Mesh(discFaceGeo, speedoDialMat);
  speedoFace.scale.set(0.082, 0.082, 1);
  speedoFace.rotation.x = -Math.PI / 2;
  speedoFace.position.y = 0.0255;
  speedoGroup.add(speedoFace);
  // Subtle amber backlight ring & chrome top bezel
  add(speedoGroup, torusThinGeo, speedoGlowRing, 0, 0.0255, 0, 0.081, 0.081, 0.06, Math.PI / 2, 0, 0);
  add(speedoGroup, torusThinGeo, chromePolished, 0, 0.027, 0, 0.094, 0.094, 0.11, Math.PI / 2, 0, 0);
  const speedoLens = new T.Mesh(discFaceGeo, dialGlass);
  speedoLens.scale.set(0.086, 0.086, 1);
  speedoLens.rotation.x = -Math.PI / 2;
  speedoLens.position.y = 0.029;
  speedoGroup.add(speedoLens);

  // Compact offset Tripper navigation mini-dial pod (right of speedo)
  const tripperGroup = new T.Group();
  tripperGroup.position.set(0.082, 1.036, -0.464);
  tripperGroup.rotation.set(0.56, -0.16, 0);
  body.add(tripperGroup);
  add(tripperGroup, cylGeo, chromePolished, 0, 0, 0, 0.046, 0.036, 0.046);
  const tripperFace = new T.Mesh(discFaceGeo, tripperDialMat);
  tripperFace.scale.set(0.038, 0.038, 1);
  tripperFace.rotation.x = -Math.PI / 2;
  tripperFace.position.y = 0.019;
  tripperGroup.add(tripperFace);
  add(tripperGroup, torusThinGeo, tripperGlowRing, 0, 0.019, 0, 0.038, 0.038, 0.06, Math.PI / 2, 0, 0);
  add(tripperGroup, torusThinGeo, chromePolished, 0, 0.02, 0, 0.045, 0.045, 0.11, Math.PI / 2, 0, 0);

  // Twin amber bullet front turn signals with chrome shells
  for (const s of [-1, 1] as const) {
    add(body, cylGeo, chrome, s * 0.165, 0.89, -0.59, 0.016, 0.085, 0.016, 0, 0, Math.PI / 2);
    add(body, sphereGeo, chromePolished, s * 0.205, 0.89, -0.585, 0.048, 0.048, 0.055);
    add(body, torusThinGeo, chrome, s * 0.205, 0.89, -0.602, 0.046, 0.046, 0.11);
    add(body, sphereGeo, amber, s * 0.205, 0.89, -0.608, 0.044, 0.044, 0.044);
  }

  // ---- Wide chrome handlebars, switch cubes, lever blades, master cylinder & mirrors ----
  add(body, cylGeo, chrome, 0, 1.075, -0.405, 0.026, 0.54, 0.026, 0, 0, Math.PI / 2);
  // Handlebar risers seated on upper yoke
  for (const s of [-1, 1] as const) {
    add(body, cylGeo, brushedAlloy, s * 0.058, 0.99, -0.445, 0.028, 0.175, 0.028, 0.34, 0, 0);
  }
  for (const s of [-1, 1] as const) {
    add(body, cylGeo, chrome, s * 0.3, 1.075, -0.365, 0.024, 0.16, 0.024, 0.12, s * 0.38, Math.PI / 2);
    // Ribbed rubber grip
    add(body, cylGeo, rubber, s * 0.36, 1.068, -0.335, 0.036, 0.125, 0.036, 0.1, s * 0.38, Math.PI / 2);
    add(body, cylGeo, chromePolished, s * 0.418, 1.064, -0.312, 0.034, 0.018, 0.034, 0.1, s * 0.38, Math.PI / 2);
    // Handlebar switch cube housing (left / right)
    add(body, boxGeo, blackMatte, s * 0.282, 1.074, -0.376, 0.044, 0.05, 0.046, 0.1, s * 0.38, 0);
    if (s === 1) {
      // Right switch cube: red engine kill rocker + starter button
      add(body, boxGeo, switchRed, s * 0.282, 1.084, -0.352, 0.018, 0.014, 0.01, 0.1, s * 0.38, 0);
      add(body, boxGeo, darkIron, s * 0.282, 1.062, -0.352, 0.016, 0.012, 0.01, 0.1, s * 0.38, 0);
      // Front brake master cylinder reservoir (right side +X)
      add(body, boxGeo, blackMatte, 0.238, 1.096, -0.398, 0.046, 0.034, 0.034, 0, -0.25, 0);
      add(body, boxGeo, brushedAlloy, 0.238, 1.114, -0.398, 0.048, 0.006, 0.036, 0, -0.25, 0);
    } else {
      // Left switch cube: turn-signal slider + horn button
      add(body, boxGeo, brushedAlloy, s * 0.282, 1.066, -0.352, 0.018, 0.01, 0.01, 0.1, s * 0.38, 0);
      add(body, boxGeo, darkIron, s * 0.282, 1.085, -0.352, 0.014, 0.012, 0.01, 0.1, s * 0.38, 0);
    }
    // Hand lever perch + contoured lever blade + ball-end tip
    add(body, boxGeo, blackMatte, s * 0.265, 1.064, -0.395, 0.028, 0.026, 0.032, 0, -s * 0.25, 0);
    add(body, boxGeo, brushedAlloy, s * 0.332, 1.055, -0.394, 0.122, 0.01, 0.015, 0, -s * 0.32, 0);
    add(body, sphereGeo, brushedAlloy, s * 0.39, 1.055, -0.376, 0.017, 0.017, 0.017);
    // Stalk mirror with chrome stem
    add(body, cylGeo, chrome, s * 0.275, 1.175, -0.38, 0.009, 0.18, 0.009, 0, 0, -s * 0.24);
    add(body, cylGeo, blackMatte, s * 0.312, 1.258, -0.375, 0.095, 0.018, 0.072, Math.PI / 2, 0, 0);
    add(body, cylGeo, chromePolished, s * 0.312, 1.258, -0.369, 0.088, 0.008, 0.064, Math.PI / 2, 0, 0);
  }

  // ---- Tubular black cradle chassis & heavy chrome leg/crash guard ----
  add(body, cylGeo, blackMatte, 0, 0.78, -0.28, 0.044, 0.52, 0.044, 0.85, 0, 0);
  add(body, cylGeo, blackMatte, 0, 0.56, -0.36, 0.038, 0.5, 0.038, -0.24, 0, 0);
  add(body, boxGeo, blackMatte, 0, 0.34, -0.02, 0.14, 0.044, 0.62);
  // Wide signature Bullet chrome crash guard (butterfly bar)
  add(body, cylGeo, chrome, 0, 0.58, -0.44, 0.032, 0.64, 0.032, 0, 0, Math.PI / 2);
  for (const s of [-1, 1] as const) {
    add(body, cylGeo, chrome, s * 0.31, 0.48, -0.43, 0.03, 0.22, 0.03, 0, 0, s * 0.18);
  }
  // Classic round chrome horn mounted on front-left cradle downtube bracket
  add(body, boxGeo, darkIron, -0.056, 0.618, -0.378, 0.068, 0.016, 0.012, 0, 0.25, 0);
  add(body, cylGeo, blackMatte, -0.086, 0.618, -0.39, 0.086, 0.032, 0.086, Math.PI / 2, 0, 0);
  add(body, cylGeo, chromePolished, -0.086, 0.618, -0.408, 0.09, 0.008, 0.09, Math.PI / 2, 0, 0);
  add(body, torusThinGeo, chromePolished, -0.086, 0.618, -0.413, 0.062, 0.062, 0.09);
  add(body, hexNutGeo, chrome, -0.086, 0.618, -0.414, 0.42, 0.45, 0.42, Math.PI / 2, 0, 0);

  // ---- Gloss jet-black teardrop fuel tank with gold/ivory pinstripes, RE wing badges & knee pads ----
  // Tapered tank: nine transverse sections with a continuous enamel crown.
  const radii = [0,.119,.163,.171,.163,.149,.126,.088,0];
  function tankPoint(t: number, a: number, offset = 0) {
    const k = Math.min(7, Math.floor(t*8));
    const radius = T.MathUtils.lerp(radii[k]!,radii[k+1]!,t*8-k);
    return new T.Vector3((radius+offset)*Math.cos(a),
      .901-.039*t*t+(.77*radius+offset)*Math.sin(a),-.435+.575*t);
  }
  const tank = new T.PlaneGeometry(1,1,16,8);
  const surface = tank.getAttribute("position");
  for(let i=0;i<surface.count;i++) {
    const p = tankPoint(Math.floor(i/17)/8,-(i%17)*Math.PI/8);
    surface.setXYZ(i,p.x,p.y,p.z);
  }
  tank.computeVertexNormals();
  add(body,tank,blackGloss,0,0,0);
  // Raised chrome fuel filler cap with flip-latch bar
  add(body, cylGeo, chromePolished, 0, 1.028, -0.19, 0.074, 0.024, 0.074);
  add(body, cylGeo, brushedAlloy, 0, 1.041, -0.19, 0.056, 0.008, 0.056);
  add(body, boxGeo, darkIron, 0, 1.046, -0.19, 0.012, 0.006, 0.042);

  // Side RE wing badge plates + gold/ivory pinstripe accents + matte knee pads
  for (const s of [-1, 1] as const) {
    const panel = new T.PlaneGeometry(1,1,12,4);
    const pos = panel.getAttribute("position");
    for(let i=0;i<pos.count;i++) {
      const p = tankPoint(.4-s*pos.getX(i)*.44, pos.getY(i)*.53, .004);
      pos.setXYZ(i,s*p.x,p.y,p.z);
    }
    body.add(new T.Mesh(panel,badgeMat));
    for (const [angle,material] of [[.56,goldAccent],[.48,ivoryPinstripe]] as const) {
      const curve = new T.CatmullRomCurve3(Array.from({length:13},(_,i)=>{
        const p = tankPoint(.09+i*.061,angle,.002);
        p.x *= s;
        return p;
      }));
      add(body,new T.TubeGeometry(curve,20,.0024,5),material,0,0,0);
    }

    // Matte rubber tank knee pad contour with ribbed grip strips & slim chrome edge bead
    add(body, sphereGeo, rubber, s * 0.144, 0.865, -0.02, 0.024, 0.088, 0.165, -0.12, 0, 0);
    for (const ky of [-0.018, 0, 0.018] as const) {
      add(body, boxGeo, rubberGrip, s * 0.157, 0.865 + ky, -0.022, 0.005, 0.007, 0.118, -0.12, 0, 0);
    }
    add(body, boxGeo, brushedAlloy, s * 0.152, 0.903, -0.024, 0.004, 0.004, 0.122, -0.12, 0, 0);
  }

  // ---- Finned chrome/aluminum single-cylinder Bullet 350 engine stack ----
  add(body, cylGeo, darkIron, 0, 0.605, -0.09, 0.172, 0.255, 0.184, -0.1, 0, 0);
  // 8 stacked horizontal cooling fins (cylinder barrel + wider cylinder head)
  for (let i = 0; i < 8; i++) {
    const isHead = i >= 5;
    add(
      body,
      cylGeo,
      chrome,
      0,
      0.51 + i * 0.0255,
      -0.095 - (i - 3.5) * 0.0025,
      isHead ? 0.232 : 0.206,
      0.009,
      isHead ? 0.244 : 0.214,
      -0.1,
      0,
      0,
    );
  }
  // Brushed aluminum rocker box head cover + hex bolts
  add(body, cylGeo, brushedAlloy, 0, 0.728, -0.105, 0.175, 0.044, 0.195, -0.1, 0, 0);

  // Twin chrome pushrod tubes on right side (+X)
  for (const pz of [-0.072, -0.118] as const) {
    add(body, cylGeo, chromePolished, 0.106, 0.605, pz, 0.017, 0.215, 0.017, -0.1, 0, 0);
    add(body, cylGeo, brushedAlloy, 0.106, 0.505, pz + 0.01, 0.024, 0.018, 0.024, -0.1, 0, 0);
    add(body, cylGeo, brushedAlloy, 0.106, 0.704, pz - 0.01, 0.024, 0.018, 0.024, -0.1, 0, 0);
  }

  // Spark plug ceramic insulator, angled boot & curving wire (left side -X)
  add(body, cylGeo, ceramicWhite, -0.088, 0.685, -0.088, 0.014, 0.038, 0.014, 0, 0, 0.68);
  add(body, cylGeo, rubber, -0.104, 0.698, -0.088, 0.018, 0.034, 0.018, 0, 0, 0.68);
  add(body, plugWireGeo, rubber, 0, 0, 0);

  // Brushed aluminum crankcase & clutch/timing covers with perimeter bolt rings
  add(body, cylGeo, brushedAlloy, 0, 0.425, -0.06, 0.238, 0.278, 0.258, 0, 0, Math.PI / 2);
  // Right-side timing/clutch cover + oil filler cap + 6 bolts
  add(body, cylGeo, chromePolished, 0.146, 0.425, -0.115, 0.145, 0.056, 0.145, 0, 0, Math.PI / 2);
  add(body, cylGeo, brushedAlloy, 0.175, 0.425, -0.115, 0.058, 0.01, 0.058, 0, 0, Math.PI / 2);
  add(body, cylGeo, darkIron, 0.155, 0.478, -0.03, 0.026, 0.022, 0.026, 0, 0, Math.PI / 2);
  for (let b = 0; b < 6; b++) {
    const ba = (b * Math.PI) / 3;
    add(
      body,
      hexNutGeo,
      chrome,
      0.175,
      0.425 + Math.cos(ba) * 0.058,
      -0.115 + Math.sin(ba) * 0.058,
      0.34,
      0.34,
      0.34,
      0,
      0,
      Math.PI / 2,
    );
  }
  // Left-side primary chaincase cover + inspection cap
  add(body, cylGeo, brushedAlloy, -0.142, 0.425, -0.02, 0.15, 0.048, 0.22, 0, 0, Math.PI / 2);
  add(body, cylGeo, chromePolished, -0.168, 0.425, -0.08, 0.072, 0.01, 0.072, 0, 0, Math.PI / 2);

  // Kick-starter lever & ribbed rubber peg (right side +X)
  add(body, cylGeo, chromePolished, 0.178, 0.445, 0.05, 0.016, 0.05, 0.016, 0, 0, Math.PI / 2);
  add(body, cylGeo, chromePolished, 0.2, 0.515, 0.11, 0.015, 0.165, 0.015, 0.65, 0, -0.1);
  add(body, cylGeo, rubber, 0.236, 0.578, 0.162, 0.024, 0.072, 0.024, 0, 0, Math.PI / 2);

  // Rear brake pedal (right side +X)
  add(body, cylGeo, chrome, 0.185, 0.345, -0.08, 0.012, 0.185, 0.012, Math.PI / 2 + 0.06, 0, 0);
  add(body, boxGeo, darkIron, 0.212, 0.352, -0.168, 0.052, 0.012, 0.032);

  // Side toolboxes / battery boxes (gloss black oval covers below seat with chrome keyholes)
  for (const s of [-1, 1] as const) {
    add(body, sphereGeo, blackGloss, s * 0.128, 0.63, 0.2, 0.11, 0.19, 0.28);
    add(body, cylGeo, chromePolished, s * 0.182, 0.66, 0.22, 0.018, 0.008, 0.018, 0, 0, Math.PI / 2);
  }

  // ---- Iconic Bullet chrome exhaust with heat-blued bend, flange collar & bracket ----
  // Finned exhaust flange collar at cylinder head port
  add(body, cylGeo, brushedAlloy, 0.065, 0.642, -0.175, 0.078, 0.028, 0.078, 0.92, 0.25, 0);
  // Smooth sweeping header pipe (heat-blued chrome near port)
  add(body, headerTubeGeo, chromeHeatBlue, 0, 0, 0);
  // Subtle warm straw transition collar before lower straight pipe
  add(body, cylGeo, chromeHeatStraw, 0.174, 0.33, -0.145, 0.05, 0.095, 0.05, Math.PI / 2 + 0.12, 0, 0);
  // Lower straight downpipe & bottle silencer
  add(body, cylGeo, chrome, 0.175, 0.32, 0.1, 0.048, 0.56, 0.048, Math.PI / 2, 0, 0);
  add(body, cylGeo, chrome, 0.178, 0.33, 0.64, 0.088, 0.62, 0.088, Math.PI / 2 - 0.05, 0, 0);
  // Polished chrome muffler heat shield along outer (+X) face + slotted vents + clamp bands + standoffs
  const shield = add(body, heatShieldGeo, chromePolished, 0.181, 0.329, 0.6, 1, 1, 1, Math.PI / 2 - 0.05, 0, 0);
  shield.receiveShadow = true;
  for (const lz of [0.46, 0.54, 0.62, 0.7] as const) {
    add(body, boxGeo, blackMatte, 0.233, 0.33 + (lz - 0.6) * 0.05, lz, 0.004, 0.011, 0.054, -0.05, 0, 0);
  }
  for (const sz of [0.41, 0.79] as const) {
    add(body, torusThinGeo, brushedAlloy, 0.178, 0.33 + (sz - 0.6) * 0.05, sz, 0.092, 0.092, 0.16, -0.05, 0, 0);
  }
  for (const sz of [0.46, 0.74] as const) {
    add(body, hexNutGeo, chrome, 0.233, 0.329 + (sz - 0.6) * 0.05, sz, 0.48, 0.45, 0.48, 0, 0, Math.PI / 2);
  }
  // Clean exhaust bracket mount joining silencer to frame/swingarm area
  add(body, boxGeo, chromePolished, 0.158, 0.395, 0.47, 0.012, 0.125, 0.026, -0.25, 0, 0);
  add(body, hexNutGeo, chrome, 0.168, 0.445, 0.455, 0.45, 0.45, 0.45, 0, 0, Math.PI / 2);
  add(body, cylGeo, darkIron, 0.178, 0.346, 0.955, 0.058, 0.025, 0.058, Math.PI / 2 - 0.05, 0, 0);
  add(body, torusThinGeo, chromePolished, 0.178, 0.347, 0.967, 0.064, 0.064, 0.18, -0.05, 0, 0);

  // ---- Twin black stitched split seats with leather ribbing bands, piping & slim chrome grab rail ----
  for (const [z,y,width,length] of [[.22,.792,.30,.37],[.56,.828,.265,.32]] as const) {
    const cushion = new T.SphereGeometry(.5,20,12);
    const p = cushion.getAttribute("position");
    for (let i=0;i<p.count;i++) {
      const x = p.getX(i)*2, h = p.getY(i)*2, d = p.getZ(i)*2;
      const round = (n:number) => Math.sign(n)*Math.pow(Math.abs(n),.56);
      p.setXYZ(i,round(x)*width/2,round(h)*.048+.013*d*d,round(d)*length/2);
    }
    cushion.computeVertexNormals();
    add(body,cushion,leather,0,y,z);
  }
  // Subtle stitched ribbing bands + perimeter side welt piping across rider saddle & pillion pad
  for (const rz of [0.12, 0.17, 0.22, 0.27, 0.32] as const) {
    add(body, boxGeo, rubberGrip, 0, 0.84, rz, 0.21, 0.008, 0.008);
  }
  for (const pz of [0.46, 0.52, 0.58, 0.64] as const) {
    add(body, boxGeo, rubberGrip, 0, 0.876, pz, 0.2, 0.008, 0.008);
  }
  for (const s of [-1, 1] as const) {
    add(body, boxGeo, seatStitch, s * 0.108, 0.836, 0.22, 0.007, 0.007, 0.22);
    add(body, boxGeo, seatStitch, s * 0.102, 0.878, 0.55, 0.007, 0.007, 0.2);
    // Pillion grab-strap side rivet studs
    add(body, cylGeo, chromePolished, s * 0.132, 0.822, 0.55, 0.014, 0.008, 0.014, 0, 0, Math.PI / 2);
  }
  // Center pillion strap band
  add(body, boxGeo, rubber, 0, 0.88, 0.55, 0.236, 0.008, 0.022);
  // Iconic slim chrome rear pillion grab rail loop (clean, NO oversized donut)
  const grab = new T.Mesh(grabGeo, chromePolished);
  grab.position.set(0, 0.855, 0.66);
  grab.rotation.set(-Math.PI / 2 - 0.12, 0, Math.PI);
  grab.castShadow = true;
  grab.receiveShadow = true;
  body.add(grab);

  // ---- Rear swingarm, enclosed chain guard, dual helical coil shocks, fender & tail lamp ----
  for (const s of [-1, 1] as const) {
    add(body, boxGeo, blackGloss, s * 0.112, 0.36, 0.44, 0.026, 0.044, 0.52);
    // Crisp rear axle washer + chrome hex axle nut at swingarm end
    add(body, cylGeo, brushedAlloy, s * 0.126, 0.335, 0.68, 0.036, 0.008, 0.036, 0, 0, Math.PI / 2);
    add(body, hexNutGeo, chromePolished, s * 0.134, 0.335, 0.68, 1.0, 1.0, 1.0, 0, 0, Math.PI / 2);

    // Dual rear shock absorbers with real helical chrome coil springs
    const shockGroup = new T.Group();
    shockGroup.position.set(s * 0.132, 0.56, 0.56);
    shockGroup.rotation.x = -0.36;
    body.add(shockGroup);
    add(shockGroup, cylGeo, blackMatte, 0, 0, 0, 0.032, 0.35, 0.032);
    add(shockGroup, cylGeo, chromePolished, 0, 0.14, 0, 0.06, 0.055, 0.06);
    add(shockGroup, cylGeo, brushedAlloy, 0, -0.115, 0, 0.054, 0.022, 0.054);
    add(shockGroup, shockCoilGeo, chromePolished, 0, 0.0, 0);
    add(shockGroup, hexNutGeo, chrome, s * 0.022, 0.165, 0, 0.65, 0.65, 0.65, 0, 0, Math.PI / 2);
    add(shockGroup, hexNutGeo, chrome, s * 0.022, -0.165, 0, 0.65, 0.65, 0.65, 0, 0, Math.PI / 2);

    // Rider footpegs with rubber grip rings & chrome end cap
    add(body, cylGeo, rubber, s * 0.22, 0.35, -0.02, 0.028, 0.13, 0.028, 0, 0, Math.PI / 2);
    for (let r = 0; r < 4; r++) {
      add(
        body,
        pegGripRingGeo,
        rubberGrip,
        s * (0.175 + r * 0.026),
        0.35,
        -0.02,
        1,
        1,
        1,
        0,
        Math.PI / 2,
        0,
      );
    }
    add(body, cylGeo, chromePolished, s * 0.285, 0.35, -0.02, 0.024, 0.01, 0.024, 0, 0, Math.PI / 2);
    // Passenger footpegs with rubber grip rings & chrome end cap
    add(body, cylGeo, rubber, s * 0.185, 0.38, 0.44, 0.024, 0.095, 0.024, 0, 0, Math.PI / 2);
    for (let r = 0; r < 3; r++) {
      add(
        body,
        pegGripRingGeo,
        rubberGrip,
        s * (0.155 + r * 0.024),
        0.38,
        0.44,
        0.84,
        0.84,
        0.84,
        0,
        Math.PI / 2,
        0,
      );
    }
    add(body, cylGeo, chromePolished, s * 0.233, 0.38, 0.44, 0.02, 0.008, 0.02, 0, 0, Math.PI / 2);
  }

  // Enclosed chain guard (left side -X)
  add(body, boxGeo, blackGloss, -0.104, 0.375, 0.36, 0.044, 0.095, 0.72, -0.02, 0, 0);
  add(body, cylGeo, blackGloss, -0.104, 0.335, 0.68, 0.22, 0.046, 0.22, 0, 0, Math.PI / 2);
  add(body, boxGeo, chromePolished, -0.127, 0.395, 0.36, 0.005, 0.012, 0.46, -0.02, 0, 0);

  // Curved gloss-black rear mudguard + chrome support stays
  fender(.68,.088);
  for (const s of [-1, 1] as const) {
    add(body, cylGeo, chromePolished, s * 0.095, 0.54, 0.74, 0.01, 0.29, 0.01, 0.85, 0, 0);
  }

  // Rear saree guard cage on left side (-X)
  add(body, cylGeo, blackMatte, -0.165, 0.44, 0.62, 0.016, 0.38, 0.016, 0.55, 0, 0);
  add(body, cylGeo, blackMatte, -0.165, 0.54, 0.72, 0.016, 0.38, 0.016, 1.35, 0, 0);
  add(body, cylGeo, blackMatte, -0.165, 0.38, 0.72, 0.014, 0.34, 0.014, Math.PI / 2, 0, 0);
  add(body, cylGeo, blackMatte, -0.165, 0.47, 0.68, 0.011, 0.22, 0.011, 0, 0, 0);
  add(body, cylGeo, blackMatte, -0.165, 0.47, 0.76, 0.011, 0.2, 0.011, 0, 0, 0);

  // Classic rear brake lamp with recessed chrome bezel depth & downward plate micro-light
  add(body, boxGeo, blackGloss, 0, 0.66, 0.99, 0.11, 0.088, 0.095);
  // Crisp chrome lens bezel frame creating recessed depth around red lens
  add(body, boxGeo, chromePolished, 0, 0.706, 1.005, 0.114, 0.008, 0.08);
  add(body, boxGeo, chromePolished, 0, 0.691, 1.044, 0.098, 0.009, 0.022);
  add(body, boxGeo, chromePolished, 0, 0.629, 1.044, 0.098, 0.009, 0.022);
  add(body, boxGeo, chromePolished, -0.046, 0.66, 1.044, 0.009, 0.068, 0.022);
  add(body, boxGeo, chromePolished, 0.046, 0.66, 1.044, 0.009, 0.068, 0.022);
  add(body, boxGeo, darkIron, 0, 0.66, 1.036, 0.086, 0.056, 0.012);
  add(body, boxGeo, tailRed, 0, 0.66, 1.042, 0.078, 0.048, 0.016);
  // Downward-facing white micro-light window illuminating rear BR 52 plate bezel
  add(body, boxGeo, plateLightLens, 0, 0.614, 1.012, 0.046, 0.006, 0.018);
  for (const s of [-1, 1] as const) {
    add(body, cylGeo, chrome, s * 0.105, 0.635, 0.96, 0.014, 0.075, 0.014, 0, 0, Math.PI / 2);
    add(body, sphereGeo, chromePolished, s * 0.145, 0.635, 0.96, 0.044, 0.044, 0.052);
    add(body, sphereGeo, amber, s * 0.145, 0.635, 0.978, 0.04, 0.04, 0.04);
  }

  // Rear number-plate bracket + retro yellow/black bezel (generic BR 52)
  add(body, boxGeo, blackMatte, 0, 0.59, 1.005, 0.055, 0.09, 0.014, 0.28, 0, 0);
  add(body, boxGeo, blackGloss, 0, 0.55, 1.014, 0.228, 0.068, 0.014, 0.28, 0, 0);
  add(body, boxGeo, plateMat, 0, 0.55, 1.022, 0.22, 0.06, 0.01, 0.28, 0, 0);
  // Subtle additive downward glow wash over the upper BR 52 plate bezel at night
  const plateGlow = new T.Mesh(new T.PlaneGeometry(0.18, 0.072), plateGlowMat);
  plateGlow.position.set(0, 0.562, 1.031);
  plateGlow.rotation.x = 0.28;
  body.add(plateGlow);

  // Side kickstand pivoted cleanly from left frame rail (folds neatly rearward when moving)
  const standPivot = new T.Group();
  standPivot.position.set(-0.118, 0.29, 0.055);
  body.add(standPivot);
  add(body, boxGeo, darkIron, -0.106, 0.295, 0.055, 0.036, 0.042, 0.042);
  add(body, hexNutGeo, chromePolished, -0.128, 0.29, 0.055, 0.55, 0.45, 0.55, 0, 0, Math.PI / 2);
  add(standPivot, cylGeo, chrome, -0.046, -0.142, 0.012, 0.016, 0.305, 0.016, 0.08, 0, -0.32);
  add(standPivot, boxGeo, darkIron, -0.095, -0.284, 0.025, 0.044, 0.008, 0.056);
  // Subtle kickstand return spring tucked above pivot leg
  add(standPivot, cylGeo, brushedAlloy, -0.018, -0.068, 0.022, 0.011, 0.095, 0.011, 0.14, 0, -0.28);

  // Merge static same-material meshes inside each moving rigid group to slash draw calls
  mergeStaticMeshes(frontWheel);
  mergeStaticMeshes(rearWheel);
  mergeStaticMeshes(standPivot);
  mergeStaticMeshes(body, new Set([frontWheel, rearWheel, standPivot]));

  let previousSpeed = 0;
  function update(distance: number, speed: number, turnRate: number, dt = 1/60) {
    tailRed.emissiveIntensity = speed < previousSpeed - .1 ? 3.6 : .85;
    previousSpeed = speed;
    const wheelAngle = -distance / 0.335;
    frontWheel.rotation.x = wheelAngle;
    rearWheel.rotation.x = wheelAngle;
    // Slight banking lean on turns when riding fast
    const targetLean = Math.max(-0.24, Math.min(0.24, turnRate * Math.min(1, speed / 12) * 0.18));
    body.rotation.z += (targetLean - body.rotation.z) * (1-Math.exp(-10*dt));
    // Smoothly fold kickstand rearward & horizontal along left frame rail when rolling
    const targetStand = speed > 0.3 ? -Math.PI * 0.48 : 0;
    standPivot.rotation.x += (targetStand - standPivot.rotation.x) * (1-Math.exp(-15*dt));
    return body.rotation.z;
  }

  return { root, update };
}
