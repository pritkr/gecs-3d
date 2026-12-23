import { buildCampusCar } from './campusCars';
import { buildCampusBike } from './campusBikes';
import { buildBuddhaFountain } from './buddhaFountain';
import * as THREE from 'three';
import { GeometryBatcher, mulberry32 } from './campusGeometry';
import {
  addAcUnit,
  addAshokaTree,
  addBench,
  addBicycle,
  addFossDesk,
  addFossStandee,
  addLampPost,
  addNeemTree,
  addPlanterPot,
  addRoofTankBank,
  addSolarArray,
  addStudent,
} from './campusProps';
import { buildCampusSignage } from './campusSignage';
import { createCampusTextures, type CampusTextureSet } from './campusTextures';

// Core footprint constants — strictly inside x ∈ [-13, 13], z ∈ [-10, 10], flat y = 0
const GROUND_Y = 0.08;
const PLINTH_Y = 0.96; // Tall grey concrete base plinth matching gecblock.png
const FLOOR_H = 2.26;
const MAIN_ROOF_Y = PLINTH_Y + FLOOR_H * 3; // 7.74
const CENTER_FASCIA_TOP = 9.18; // Tall dusty terracotta fascia holding college sign
const FASCIA_DEPTH = 0.58;
const FASCIA_CENTER_Z = -1.20;
const CANOPY_TOP_Y = 4.24;
const CANOPY_SOFFIT_Y = 3.22;
const CANOPY_FRONT_Z = 0.92;
const WING_TOP = 8.42;

interface AnimatedCloth {
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
  positionAttribute: THREE.BufferAttribute;
  array: Float32Array;
  basePositions: Float32Array;
  count: number;
  width: number;
  invWidth: number;
  amplitude: number;
  speed: number;
  freqX: number;
}

function createMaterials(tex: CampusTextureSet) {
  return {
    ivoryConcrete: new THREE.MeshStandardMaterial({
      map: tex.ivoryConcrete,
      roughnessMap: tex.ivoryRoughness,
      roughness: 1.0,
      normalMap: tex.ivoryNormal,
      normalScale: new THREE.Vector2(0.58, 0.58),
      metalness: 0.0,
      envMapIntensity: 0.62,
      vertexColors: true,
    }),
    terracotta: new THREE.MeshStandardMaterial({
      map: tex.terracotta,
      roughnessMap: tex.terracottaRoughness,
      roughness: 1.0,
      normalMap: tex.terracottaNormal,
      normalScale: new THREE.Vector2(0.60, 0.60),
      metalness: 0.0,
      envMapIntensity: 0.58,
      vertexColors: true,
    }),
    burgundy: new THREE.MeshStandardMaterial({
      map: tex.burgundyConcrete,
      roughnessMap: tex.burgundyRoughness,
      roughness: 1.0,
      normalMap: tex.burgundyNormal,
      normalScale: new THREE.Vector2(0.56, 0.56),
      metalness: 0.0,
      envMapIntensity: 0.62,
      vertexColors: true,
    }),
    concreteGrey: new THREE.MeshStandardMaterial({
      map: tex.concreteGrey,
      roughnessMap: tex.concreteGreyRoughness,
      roughness: 1.0,
      normalMap: tex.concreteGreyNormal,
      normalScale: new THREE.Vector2(0.70, 0.70),
      metalness: 0.0,
      envMapIntensity: 0.60,
      vertexColors: true,
    }),
    roofConcrete: new THREE.MeshStandardMaterial({
      map: tex.roofConcrete,
      roughnessMap: tex.roofRoughness,
      roughness: 1.0,
      normalMap: tex.roofNormal,
      normalScale: new THREE.Vector2(0.64, 0.64),
      metalness: 0.0,
      envMapIntensity: 0.58,
      vertexColors: true,
    }),
    forecourt: new THREE.MeshStandardMaterial({
      map: tex.forecourt,
      roughnessMap: tex.forecourtRoughness,
      roughness: 1.0,
      normalMap: tex.forecourtNormal,
      normalScale: new THREE.Vector2(0.58, 0.58),
      metalness: 0.0,
      envMapIntensity: 0.55,
      vertexColors: true,
    }),
    grass: new THREE.MeshStandardMaterial({
      map: tex.grass,
      roughnessMap: tex.grassRoughness,
      roughness: 1.0,
      metalness: 0.0,
      envMapIntensity: 0.48,
      vertexColors: true,
    }),
    darkWindow: new THREE.MeshPhysicalMaterial({
      map: tex.darkWindow,
      roughnessMap: tex.darkWindowRoughness,
      roughness: 1.0,
      normalMap: tex.darkWindowNormal,
      normalScale: new THREE.Vector2(0.65, 0.65),
      emissive: new THREE.Color(0xffc988),
      emissiveMap: tex.darkWindowEmissive,
      emissiveIntensity: 0.24,
      metalness: 0.28,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      ior: 1.52,
      reflectivity: 0.90,
      envMapIntensity: 1.30,
    }),
    blueCurtainGlass: new THREE.MeshPhysicalMaterial({
      map: tex.blueCurtainGlass,
      roughnessMap: tex.blueCurtainRoughness,
      roughness: 1.0,
      normalMap: tex.blueCurtainNormal,
      normalScale: new THREE.Vector2(0.72, 0.72),
      metalness: 0.42,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      ior: 1.52,
      reflectivity: 0.95,
      envMapIntensity: 1.60,
    }),
    darkMetal: new THREE.MeshStandardMaterial({
      roughness: 0.34,
      metalness: 0.82,
      envMapIntensity: 1.05,
      vertexColors: true,
    }),
    brass: new THREE.MeshStandardMaterial({
      roughness: 0.26,
      metalness: 0.88,
      envMapIntensity: 1.38,
      vertexColors: true,
    }),
    foliage: new THREE.MeshStandardMaterial({
      roughness: 0.90,
      metalness: 0.0,
      envMapIntensity: 0.45,
      flatShading: true,
      vertexColors: true,
    }),
    bark: new THREE.MeshStandardMaterial({
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.42,
      vertexColors: true,
    }),
    props: new THREE.MeshStandardMaterial({
      roughness: 0.44,
      metalness: 0.08,
      envMapIntensity: 0.75,
      vertexColors: true,
    }),
    students: new THREE.MeshStandardMaterial({
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.50,
      vertexColors: true,
    }),
    warmGlow: new THREE.MeshStandardMaterial({
      color: 0xffe4b0,
      emissive: new THREE.Color(0xffb45c),
      emissiveIntensity: 0.82,
      roughness: 0.38,
      metalness: 0.04,
    }),
    solarPanel: new THREE.MeshPhysicalMaterial({
      map: tex.solarPanel,
      roughnessMap: tex.solarPanelRoughness,
      color: 0xc2d8fa,
      roughness: 1.0,
      metalness: 0.48,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.15,
    }),
    tiranga: new THREE.MeshPhysicalMaterial({
      map: tex.tiranga,
      roughness: 0.88,
      metalness: 0.0,
      sheen: 0.55,
      sheenRoughness: 0.65,
      sheenColor: new THREE.Color(0xfff0d4),
      envMapIntensity: 0.48,
      side: THREE.DoubleSide,
    }),
    fossStandee: new THREE.MeshStandardMaterial({
      map: tex.fossStandee,
      roughness: 0.68,
      metalness: 0.04,
    }),
    fossDeskBanner: new THREE.MeshStandardMaterial({
      map: tex.fossDeskBanner,
      roughness: 0.68,
      metalness: 0.04,
    }),
  };
}

/** Places a crisp recessed sliding dark window with mitered dark-bronze reveal frame, lintel drip hood & stepped sill. */
function addModernWindow(
  batch: GeometryBatcher,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  rotY = 0,
): void {
  const sin = Math.sin(rotY);
  const cos = Math.cos(rotY);
  const p = (lx: number, ly: number, lz: number): [number, number, number] => [
    x + lx * cos + lz * sin,
    y + ly,
    z - lx * sin + lz * cos,
  ];
  const rot: [number, number, number] = [0, rotY, 0];
  const frameT = 0.042;
  const frameD = 0.068;

  // Recessed glass pane
  batch.add('darkWindow', new THREE.PlaneGeometry(w - frameT * 1.1, h - frameT * 1.1), {
    pos: p(0, 0, 0.018),
    rot,
  });

  // Crisp dark-bronze recessed reveal jambs & rails (mitered look)
  const sideCol = 0x262d36;
  batch.addBox('darkMetal', frameT, h, frameD, ...p(-w * 0.5 + frameT * 0.5, 0, 0.032), {
    rot,
    color: sideCol,
  });
  batch.addBox('darkMetal', frameT, h, frameD, ...p(w * 0.5 - frameT * 0.5, 0, 0.032), {
    rot,
    color: sideCol,
  });
  batch.addBox('darkMetal', w - frameT * 2, frameT, frameD, ...p(0, h * 0.5 - frameT * 0.5, 0.032), {
    rot,
    color: sideCol,
  });
  batch.addBox('darkMetal', w - frameT * 2, frameT, frameD, ...p(0, -h * 0.5 + frameT * 0.5, 0.032), {
    rot,
    color: sideCol,
  });
  // Slender central vertical sliding-track mullion
  batch.addBox('darkMetal', 0.022, h - frameT * 2, 0.032, ...p(0, 0, 0.028), {
    rot,
    color: 0x303842,
  });

  // Projecting ivory lintel drip hood casting a crisp golden-hour brow shadow
  batch.addBox('ivoryConcrete', w + 0.14, 0.056, 0.115, ...p(0, h * 0.5 + 0.028, 0.052), {
    rot,
    color: 0xf1ede2,
    worldUvScale: 0.45,
  });
  // Stepped ivory sill ledge with slight drip overhang
  batch.addBox('ivoryConcrete', w + 0.12, 0.052, 0.105, ...p(0, -h * 0.5 - 0.026, 0.048), {
    rot,
    color: 0xf0ece0,
    worldUvScale: 0.45,
  });
  batch.addBox('concreteGrey', w + 0.08, 0.022, 0.075, ...p(0, -h * 0.5 - 0.062, 0.032), {
    rot,
    color: 0x9c988f,
    worldUvScale: 0.5,
  });
}

/** Builds wide open sandy-concrete forecourt, low unobtrusive perimeter curb & side/rear walls. */
function buildGroundAndPerimeter(batch: GeometryBatcher): void {
  // Base wide forecourt strictly inside [-12.9, 12.9] × [-9.9, 9.9], bottom at y=0
  batch.addBox('forecourt', 25.8, GROUND_Y, 19.8, 0, GROUND_Y * 0.5, 0, {
    color: 0xd8c6aa,
    worldUvScale: 0.14,
  });

  // Subtle paved apron strip running right along frontage & canopy approach
  batch.addBox('forecourt', 12.6, 0.018, 2.2, 0, GROUND_Y + 0.009, 2.0, {
    color: 0xe2d2b8,
    worldUvScale: 0.22,
  });

  // Diagonal terracotta-red paving stripes across the right forecourt (matched to drone shots)
  const stripeMinX = 1.9;
  const stripeMaxX = 10.2;
  const stripeMinZ = 3.15;
  const stripeMaxZ = 8.85;
  const stripeAngle = 0.62;
  const sdx = Math.cos(stripeAngle);
  const sdz = -Math.sin(stripeAngle);
  const snx = Math.sin(stripeAngle);
  const snz = Math.cos(stripeAngle);
  for (let d = 3.8; d <= 12.4; d += 0.92) {
    const ox = snx * d;
    const oz = snz * d;
    let t0 = -20;
    let t1 = 20;
    const clipAxis = (o: number, dir: number, lo: number, hi: number): boolean => {
      if (Math.abs(dir) < 1e-6) return o >= lo && o <= hi;
      let a = (lo - o) / dir;
      let b = (hi - o) / dir;
      if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, b);
      return t0 <= t1;
    };
    if (clipAxis(ox, sdx, stripeMinX, stripeMaxX) && clipAxis(oz, sdz, stripeMinZ, stripeMaxZ)) {
      const len = t1 - t0;
      if (len > 0.35) {
        const tm = (t0 + t1) * 0.5;
        batch.addBox('terracotta', len, 0.012, 0.26, ox + sdx * tm, GROUND_Y + 0.006, oz + sdz * tm, {
          rot: [0, stripeAngle, 0],
          color: 0xaa5a48,
          worldUvScale: 0.45,
        });
      }
    }
  }

  // Tactile side grass strips flanking far edges (leaves entire forecourt clean & wide!)
  const addLawnStrip = (cx: number, cz: number, w: number, d: number): void => {
    batch.addBox('concreteGrey', w + 0.18, 0.06, d + 0.18, cx, GROUND_Y + 0.03, cz, {
      color: 0x99958e,
      worldUvScale: 0.4,
    });
    batch.addBox('grass', w, 0.07, d, cx, GROUND_Y + 0.035, cz, {
      color: 0x8ea962,
      worldUvScale: 0.35,
    });
  };
  addLawnStrip(-11.4, 5.2, 1.9, 5.4);
  addLawnStrip(11.4, 5.2, 1.9, 5.4);
  // Small landscaped pocket bed beneath the Indian flagpole
  addLawnStrip(6.85, 5.55, 2.8, 2.4);

  // Low modern perimeter wall ONLY on back & sides (NO tall gate obscuring the front facade!)
  const wallH = 1.05;
  const sideX = 12.55;
  const backZ = -9.55;
  // Rear wall
  batch.addBox('ivoryConcrete', sideX * 2, wallH, 0.22, 0, GROUND_Y + wallH * 0.5, backZ, {
    color: 0xdfd8c6,
    worldUvScale: 0.3,
  });
  batch.addBox('concreteGrey', sideX * 2 + 0.08, 0.08, 0.28, 0, GROUND_Y + wallH + 0.04, backZ, {
    color: 0x9a968e,
    worldUvScale: 0.4,
  });
  // Side walls (step down low near front so hero +X/+Y/+Z camera sees right in!)
  for (const sx of [-1, 1]) {
    batch.addBox('ivoryConcrete', 0.22, wallH, 13.8, sx * sideX, GROUND_Y + wallH * 0.5, -2.65, {
      color: 0xdfd8c6,
      worldUvScale: 0.3,
    });
    batch.addBox('concreteGrey', 0.28, 0.08, 13.88, sx * sideX, GROUND_Y + wallH + 0.04, -2.65, {
      color: 0x9a968e,
      worldUvScale: 0.4,
    });
    // Low knee curb along front side edges
    batch.addBox('concreteGrey', 0.24, 0.42, 4.9, sx * sideX, GROUND_Y + 0.21, 6.75, {
      color: 0x97938b,
      worldUvScale: 0.4,
    });
    batch.addBox('concreteGrey', 3.4, 0.34, 0.24, sx * 10.85, GROUND_Y + 0.17, 9.25, {
      color: 0x97938b,
      worldUvScale: 0.4,
    });
  }

  // Subtle low concrete entrance bollards along front edge (z = 9.25, max height 0.58 — zero obstruction!)
  for (const bx of [-8.8, -6.2, -3.6, 3.6, 6.2, 8.8]) {
    batch.addCylinder('concreteGrey', 0.15, 0.16, 0.055, 10, bx, GROUND_Y + 0.0275, 9.25, { color: 0x85817a });
    batch.addCylinder('concreteGrey', 0.11, 0.128, 0.50, 10, bx, GROUND_Y + 0.295, 9.25, { color: 0x918d86 });
    batch.addCylinder('brass', 0.116, 0.116, 0.046, 10, bx, GROUND_Y + 0.525, 9.25, { color: 0xcfaa64 });
    batch.addCylinder('darkMetal', 0.085, 0.105, 0.025, 10, bx, GROUND_Y + 0.558, 9.25, { color: 0x2a3036 });
  }
}

/** Builds the REAL modern symmetrical flat-roofed GEC Sheikhpura building (matched to gecblock.png & gecgoogletop.png). */
function buildGecBuilding(batch: GeometryBatcher, rng: () => number): void {
  const plinthH = PLINTH_Y - GROUND_Y;
  const plinthCy = GROUND_Y + plinthH * 0.5;
  const mainBodyH = MAIN_ROOF_Y - PLINTH_Y;

  // =========================================================================
  // 1. ZONE A: CENTRAL TERRACOTTA-FRAMED MAIN BLOCK (x ∈ [-7.2, +7.2])
  //    With open central courtyard lightwell & rear inner blue glass strips
  // =========================================================================
  const courtHalfW = 2.4;
  const courtFrontZ = -3.70;
  const courtBackZ = -6.05;
  const courtDepth = courtFrontZ - courtBackZ; // 2.35
  const courtCenterZ = (courtFrontZ + courtBackZ) * 0.5;

  // Left & right main backing wings flanking the open central courtyard
  for (const sx of [-1, 1]) {
    const sideW = 7.2 - courtHalfW; // 4.8
    const sideCx = sx * (courtHalfW + sideW * 0.5); // ±4.8
    batch.addBox('ivoryConcrete', sideW, mainBodyH, 4.10, sideCx, PLINTH_Y + mainBodyH * 0.5, -5.25, {
      color: 0xe8e2cf,
      worldUvScale: 0.22,
    });
    batch.addBox('concreteGrey', sideW + 0.04, plinthH, 4.18, sideCx, plinthCy, -5.25, {
      color: 0x908d86,
      worldUvScale: 0.3,
    });
  }
  // Front center backing wall behind lobby & blue curtain glazing (keeps front facade solid)
  batch.addBox('ivoryConcrete', courtHalfW * 2, mainBodyH, 0.50, 0, PLINTH_Y + mainBodyH * 0.5, -3.45, {
    color: 0xe8e2cf,
    worldUvScale: 0.22,
  });
  batch.addBox('concreteGrey', courtHalfW * 2 + 0.04, plinthH, 0.58, 0, plinthCy, -3.45, {
    color: 0x908d86,
    worldUvScale: 0.3,
  });
  // Rear inner courtyard wing (holds rear facade & courtyard-facing blue vertical strips)
  batch.addBox('ivoryConcrete', courtHalfW * 2, mainBodyH, 1.25, 0, PLINTH_Y + mainBodyH * 0.5, -6.675, {
    color: 0xe8e2cf,
    worldUvScale: 0.22,
  });
  batch.addBox('concreteGrey', courtHalfW * 2 + 0.04, plinthH, 1.33, 0, plinthCy, -6.675, {
    color: 0x908d86,
    worldUvScale: 0.3,
  });
  // Open courtyard floor slab (visible from aerial drone views)
  batch.addBox('concreteGrey', courtHalfW * 2, plinthH, courtDepth, 0, plinthCy, courtCenterZ, {
    color: 0x9e9a92,
    worldUvScale: 0.32,
  });
  // Rear inner facade facing +Z into courtyard: 2 tall blue vertical glass strips + recessed windows
  for (const sx of [-1, 1]) {
    batch.add('blueCurtainGlass', new THREE.PlaneGeometry(0.62, 5.45), {
      pos: [sx * 1.72, PLINTH_Y + 3.15, courtBackZ + 0.025],
    });
    batch.addBox('darkMetal', 0.70, 5.55, 0.06, sx * 1.72, PLINTH_Y + 3.15, courtBackZ + 0.01, {
      color: 0x26323e,
    });
    // Side courtyard inner wall windows
    for (let floor = 0; floor < 3; floor++) {
      const wy = PLINTH_Y + floor * FLOOR_H + 1.18;
      addModernWindow(batch, sx * courtHalfW, wy, courtCenterZ, 0.92, 0.96, sx > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
    }
  }
  for (let floor = 0; floor < 3; floor++) {
    const wy = PLINTH_Y + floor * FLOOR_H + 1.18;
    for (const wx of [-0.72, 0, 0.72]) {
      addModernWindow(batch, wx, wy, courtBackZ + 0.01, 0.46, 0.92, 0);
    }
  }

  // Left & Right side wing blocks inside the center terracotta rectangle (flush forward to z=-1.42, zero overlap with backing)
  for (const sx of [-1, 1]) {
    const bx = sx * 4.92; // spans ±[2.64 .. 7.20]
    batch.addBox('concreteGrey', 4.56, plinthH, 1.84, bx, plinthCy, -2.28, {
      color: 0x8d8a83,
      worldUvScale: 0.3,
    });
    // Stepped plinth water-table drip trim creating a crisp horizontal shadow line at PLINTH_Y
    batch.addBox('ivoryConcrete', 4.62, 0.09, 0.14, bx, PLINTH_Y + 0.045, -1.36, {
      color: 0xf0ece0,
      worldUvScale: 0.35,
    });
    batch.addBox('ivoryConcrete', 4.56, mainBodyH, 1.78, bx, PLINTH_Y + mainBodyH * 0.5, -2.31, {
      color: 0xeae5d3,
      worldUvScale: 0.25,
    });

    // 3 dark sliding windows per floor across each ivory bay
    const winXs = sx < 0 ? [-5.88, -4.64, -3.38] : [3.38, 4.64, 5.88];
    for (let floor = 0; floor < 3; floor++) {
      const wy = PLINTH_Y + floor * FLOOR_H + 1.18;
      for (const wx of winXs) {
        addModernWindow(batch, wx, wy, -1.42, 0.72, 0.96, 0);
      }
      // Subtle horizontal ivory stringcourse belt separating floors
      if (floor < 2) {
        batch.addBox('ivoryConcrete', 3.68, 0.065, 0.075, sx * 4.46, PLINTH_Y + (floor + 1) * FLOOR_H, -1.40, {
          color: 0xf1ede1,
          worldUvScale: 0.4,
        });
      }
    }

    // 2 projecting vertical dusty terracotta piers separating the 3 window bays (exact gecblock.png rhythm!)
    for (const px of [4.01, 5.26]) {
      batch.addBox('terracotta', 0.44, mainBodyH, 0.44, sx * px, PLINTH_Y + mainBodyH * 0.5, -1.24, {
        color: 0x924f42,
        worldUvScale: 0.32,
      });
      // Stepped base collar & subtle brass reveal band on pier top
      batch.addBox('concreteGrey', 0.50, 0.12, 0.50, sx * px, PLINTH_Y + 0.06, -1.24, {
        color: 0x8a877f,
        worldUvScale: 0.35,
      });
      batch.addBox('brass', 0.47, 0.036, 0.47, sx * px, MAIN_ROOF_Y - 0.13, -1.24, {
        color: 0xc9a35c,
      });
    }

    // Wide outer vertical dusty terracotta frame pier at x = ±6.78
    batch.addBox('terracotta', 0.92, CENTER_FASCIA_TOP - PLINTH_Y, 0.54, sx * 6.78, PLINTH_Y + (CENTER_FASCIA_TOP - PLINTH_Y) * 0.5, -1.20, {
      color: 0x8f4d40,
      worldUvScale: 0.28,
    });
    // Stepped grey plinth shoe wrapping outer pier base
    batch.addBox('concreteGrey', 0.98, 0.14, 0.60, sx * 6.78, PLINTH_Y + 0.07, -1.20, {
      color: 0x89867f,
      worldUvScale: 0.35,
    });
    // Crisp vertical white inner lip framing the inside edge of the terracotta outline
    batch.addBox('ivoryConcrete', 0.14, mainBodyH + 0.04, 0.46, sx * 6.28, PLINTH_Y + mainBodyH * 0.5, -1.21, {
      color: 0xeee9da,
      worldUvScale: 0.35,
    });
  }

  // Wide dusty terracotta TOP FASCIA beam spanning entire central block (x ∈ [-7.26, +7.26], proud of piers to avoid Z-fighting)
  const fasciaH = CENTER_FASCIA_TOP - MAIN_ROOF_Y; // 1.44
  batch.addBox('terracotta', 14.52, fasciaH, FASCIA_DEPTH, 0, MAIN_ROOF_Y + fasciaH * 0.5, FASCIA_CENTER_Z, {
    color: 0x904d40,
    worldUvScale: 0.25,
  });
  // Crisp brass architectural reveal fillet just beneath the cornice coping
  batch.addBox('brass', 14.58, 0.042, FASCIA_DEPTH + 0.04, 0, CENTER_FASCIA_TOP - 0.025, FASCIA_CENTER_Z, {
    color: 0xcfaa64,
  });
  // Stepped double-tier ivory cornice coping band casting crisp golden-hour drip shadow
  batch.addBox('ivoryConcrete', 14.66, 0.10, 0.66, 0, CENTER_FASCIA_TOP + 0.05, FASCIA_CENTER_Z, {
    color: 0xf1ede1,
    worldUvScale: 0.35,
  });
  batch.addBox('ivoryConcrete', 14.76, 0.055, 0.72, 0, CENTER_FASCIA_TOP + 0.125, FASCIA_CENTER_Z, {
    color: 0xf4f0e5,
    worldUvScale: 0.35,
  });
  // Crisp horizontal white inner soffit lip beneath the fascia across the left/right bays
  for (const sx of [-1, 1]) {
    batch.addBox('ivoryConcrete', 3.74, 0.14, 0.46, sx * 4.44, MAIN_ROOF_Y - 0.04, -1.21, {
      color: 0xeee9da,
      worldUvScale: 0.35,
    });
  }

  // White structural frame outlining the recessed center bay (x ∈ [-2.64, +2.64])
  for (const sx of [-1, 1]) {
    batch.addBox('ivoryConcrete', 0.28, mainBodyH + 0.04, 2.02, sx * 2.64, PLINTH_Y + mainBodyH * 0.5, -2.24, {
      color: 0xeee9da,
      worldUvScale: 0.28,
    });
  }
  // White underside lintel spanning center opening
  batch.addBox('ivoryConcrete', 5.56, 0.20, 2.02, 0, MAIN_ROOF_Y - 0.06, -2.24, {
    color: 0xeee9da,
    worldUvScale: 0.28,
  });

  // Recessed upper-center sky-blue reflective 3-bay curtain glazing (exact match to gecblock.png!)
  batch.add('blueCurtainGlass', new THREE.PlaneGeometry(3.46, 2.46), {
    pos: [0, 5.88, -3.17],
  });
  // Subtle recessed dark-bronze perimeter frame, 3-bay mullions & transoms catching golden light
  batch.addBox('darkMetal', 3.60, 0.08, 0.10, 0, 7.12, -3.16, { color: 0x26323e });
  batch.addBox('darkMetal', 3.60, 0.08, 0.10, 0, 4.64, -3.16, { color: 0x26323e });
  for (const mx of [-1.74, -0.58, 0.58, 1.74]) {
    batch.addBox('darkMetal', 0.065, 2.48, 0.085, mx, 5.88, -3.15, { color: 0x26323e });
  }
  for (const ty of [5.46, 6.30]) {
    batch.addBox('darkMetal', 3.48, 0.042, 0.065, 0, ty, -3.152, { color: 0x2e3946 });
  }
  // Subtle brass sill trim beneath the blue curtain glazing
  batch.addBox('brass', 3.64, 0.038, 0.12, 0, 4.585, -3.14, { color: 0xcfaa64 });

  // Ground-floor recessed lobby entrance & double glass doors behind stairs
  batch.addBox('concreteGrey', 5.20, plinthH, 2.35, 0, plinthCy, -2.35, {
    color: 0x8f8c85,
    worldUvScale: 0.3,
  });
  batch.addBox('darkMetal', 2.25, 2.08, 0.10, 0, PLINTH_Y + 1.04, -3.18, { color: 0x21272e });
  batch.add('darkWindow', new THREE.PlaneGeometry(2.04, 1.94), { pos: [0, PLINTH_Y + 1.02, -3.11] });
  // Crisp brass portico pilasters, door center mullion & push-pull handles
  batch.addBox('brass', 0.055, 2.12, 0.12, -1.14, PLINTH_Y + 1.06, -3.15, { color: 0xcfaa64 });
  batch.addBox('brass', 0.055, 2.12, 0.12, 1.14, PLINTH_Y + 1.06, -3.15, { color: 0xcfaa64 });
  batch.addBox('brass', 2.34, 0.055, 0.13, 0, PLINTH_Y + 2.10, -3.14, { color: 0xcfaa64 });
  batch.addBox('darkMetal', 0.038, 1.94, 0.05, 0, PLINTH_Y + 1.02, -3.095, { color: 0x222830 });
  batch.addCylinder('brass', 0.016, 0.016, 0.36, 8, -0.11, PLINTH_Y + 1.02, -3.06, { color: 0xdcb466 });
  batch.addCylinder('brass', 0.016, 0.016, 0.36, 8, 0.11, PLINTH_Y + 1.02, -3.06, { color: 0xdcb466 });
  // Soft recessed porch ceiling glow (restrained intensity, zero bloom blast)
  batch.addBox('warmGlow', 1.36, 0.036, 0.38, 0, 3.16, -1.95);
  batch.addBox('darkMetal', 1.46, 0.02, 0.48, 0, 3.18, -1.95, { color: 0x262d36 });

  // Central grey concrete entrance stairs (6 crisp steps from z=+0.52 up to z=-1.15)
  const stepCount = 6;
  for (let s = 0; s < stepCount; s++) {
    const sh = plinthH / stepCount;
    const sy = GROUND_Y + (s + 0.5) * sh;
    const sz = 0.38 - s * 0.27;
    batch.addBox('concreteGrey', 3.25, sh, 0.31, 0, sy, sz, {
      color: s % 2 === 0 ? 0x9c9890 : 0x908c84,
      worldUvScale: 0.35,
    });
  }
  // Stair dark-metal handrails
  for (const sx of [-1.54, 1.54]) {
    batch.addCylinder('darkMetal', 0.025, 0.025, 0.72, 6, sx, GROUND_Y + 0.44, 0.46, { color: 0x2a3036 });
    batch.addCylinder('darkMetal', 0.025, 0.025, 0.72, 6, sx, PLINTH_Y + 0.36, -1.08, { color: 0x2a3036 });
    batch.addCylinder('darkMetal', 0.028, 0.028, 1.88, 6, sx, (GROUND_Y + PLINTH_Y) * 0.5 + 0.68, -0.32, {
      rot: [1.06, 0, 0],
      color: 0x2a3036,
    });
  }

  // =========================================================================
  // 2. PROJECTING DEEP BURGUNDY/RED 'ADMINISTRATIVE BLOCK' CANOPY
  // =========================================================================
  const canW = 5.66;
  const canFrontZ = CANOPY_FRONT_Z;
  const canBackZ = -1.24;
  const canDepth = canFrontZ - canBackZ;
  const canCenterZ = (canFrontZ + canBackZ) * 0.5;
  const canTopY = CANOPY_TOP_Y;
  const canSoffitY = CANOPY_SOFFIT_Y;
  const pierW = 0.54;
  const burCol = 0x801722;

  // Front burgundy piers with royal plinth shoes & brushed-brass capital bands
  for (const sx of [-1, 1]) {
    const px = sx * (canW * 0.5 - pierW * 0.5);
    batch.addBox('burgundy', pierW, canSoffitY - GROUND_Y, pierW, px, GROUND_Y + (canSoffitY - GROUND_Y) * 0.5, canFrontZ - pierW * 0.5, {
      color: burCol,
      worldUvScale: 0.3,
    });
    // Stepped stone plinth collar at pier base (flush on GROUND_Y)
    batch.addBox('concreteGrey', pierW + 0.09, 0.16, pierW + 0.09, px, GROUND_Y + 0.08, canFrontZ - pierW * 0.5, {
      color: 0x88847d,
      worldUvScale: 0.35,
    });
    batch.addBox('brass', pierW + 0.05, 0.032, pierW + 0.05, px, GROUND_Y + 0.176, canFrontZ - pierW * 0.5, {
      color: 0xcfaa64,
    });
    // Brushed-brass capital collar right beneath canopy soffit
    batch.addBox('brass', pierW + 0.06, 0.046, pierW + 0.06, px, canSoffitY - 0.075, canFrontZ - pierW * 0.5, {
      color: 0xd4ae68,
    });
    // Side beam connecting front pier cleanly back into facade (inset slightly to prevent coplanar Z-fighting)
    batch.addBox('burgundy', 0.28, canTopY - canSoffitY - 0.02, canDepth - 0.02, sx * (canW * 0.5 - 0.15), (canTopY + canSoffitY) * 0.5, canCenterZ, {
      color: 0x76141e,
      worldUvScale: 0.3,
    });
    // Rear return support column hugging the facade
    batch.addBox('burgundy', pierW * 0.72, canSoffitY - PLINTH_Y, 0.34, sx * (canW * 0.5 - pierW * 0.36), PLINTH_Y + (canSoffitY - PLINTH_Y) * 0.5, canBackZ + 0.17, {
      color: 0x74131d,
      worldUvScale: 0.3,
    });
    // Tiny blue metal address plate near pier base (faithful detail from gecblock.png!)
    batch.addBox('darkMetal', 0.24, 0.14, 0.02, px, GROUND_Y + 1.18, canFrontZ + 0.012, { color: 0x1d3f88 });
    // Warm architectural uplight sconce recessed on front face of each pier (gentle glow, zero bloom blast)
    batch.addBox('darkMetal', 0.11, 0.16, 0.045, px, GROUND_Y + 2.08, canFrontZ + 0.018, { color: 0x262c34 });
    batch.addBox('warmGlow', 0.072, 0.028, 0.025, px, GROUND_Y + 2.15, canFrontZ + 0.026);
  }
  // Thick flat projecting burgundy roof slab / fascia beam
  batch.addBox('burgundy', canW, canTopY - canSoffitY, canDepth, 0, (canTopY + canSoffitY) * 0.5, canCenterZ, {
    color: burCol,
    worldUvScale: 0.3,
  });
  // Crisp brass fillet running just beneath the canopy drip coping
  batch.addBox('brass', canW + 0.04, 0.036, canDepth + 0.04, 0, canTopY - 0.02, canCenterZ, {
    color: 0xd4ae68,
  });
  // Thin crisp white drip coping edge around canopy top + weathered grey concrete inset slab
  batch.addBox('ivoryConcrete', canW + 0.10, 0.065, canDepth + 0.10, 0, canTopY + 0.0325, canCenterZ, {
    color: 0xf1ede1,
    worldUvScale: 0.35,
  });
  batch.addBox('roofConcrete', canW - 0.34, 0.018, canDepth - 0.34, 0, canTopY + 0.074, canCenterZ, {
    color: 0x9e988e,
    worldUvScale: 0.28,
  });
  // Subtle recessed warm soffit downlights beneath canopy
  for (const lx of [-1.55, 0, 1.55]) {
    batch.addCylinder('darkMetal', 0.075, 0.075, 0.02, 10, lx, canSoffitY - 0.005, -0.05, { color: 0x252b32 });
    batch.addCylinder('warmGlow', 0.052, 0.052, 0.012, 10, lx, canSoffitY - 0.012, -0.05);
  }

  // =========================================================================
  // 3. RIGHT-SIDE CONCRETE ACCESSIBILITY RAMP & METAL RAILING (exact gecblock.png!)
  // =========================================================================
  const rampStartX = 2.86;
  const rampEndX = 6.52;
  const rampLen = rampEndX - rampStartX;
  const rampRise = PLINTH_Y - GROUND_Y;
  const rampAngle = Math.atan2(rampRise, rampLen);
  const rampZ = -0.32;
  const rampDepth = 1.08;

  // Wedge ramp prism via ExtrudeGeometry
  const rwShape = new THREE.Shape();
  rwShape.moveTo(0, 0);
  rwShape.lineTo(rampLen, 0);
  rwShape.lineTo(0, rampRise);
  rwShape.closePath();
  const rwGeo = new THREE.ExtrudeGeometry(rwShape, { depth: rampDepth, bevelEnabled: false });
  rwGeo.translate(rampStartX, GROUND_Y, rampZ - rampDepth * 0.5);
  batch.add('concreteGrey', rwGeo, { color: 0x8e8b84, worldUvScale: 0.35 });

  // Dark metallic ramp safety rails along front edge
  const railZ = rampZ + rampDepth * 0.5 - 0.06;
  for (let i = 0; i <= 4; i++) {
    const t = i / 4;
    const rx = rampStartX + t * rampLen;
    const ry = PLINTH_Y - t * rampRise;
    batch.addCylinder('darkMetal', 0.022, 0.022, 0.72, 6, rx, ry + 0.36, railZ, { color: 0x2a3036 });
  }
  const railHyp = Math.hypot(rampLen, rampRise);
  for (const hOff of [0.36, 0.68]) {
    batch.addCylinder('darkMetal', 0.024, 0.024, railHyp, 6, (rampStartX + rampEndX) * 0.5, GROUND_Y + rampRise * 0.5 + hOff, railZ, {
      rot: [0, 0, Math.PI * 0.5 - rampAngle],
      color: 0x2a3036,
    });
  }

  // =========================================================================
  // 4. ZONE B: OUTER WHITE-FRAMED WINGS WITH DEEP BURGUNDY RECESSED FINS
  //    (x ∈ [-9.92, -7.24] and [+7.24, +9.92], exact gecblock.png left wing!)
  // =========================================================================
  for (const sx of [-1, 1]) {
    const wx = sx * 8.58; // center of 2.68-wide wing
    const ww = 2.68;
    const wFrontZ = -1.62;
    const wDepth = 6.80; // extends cleanly back to z=-8.42!
    const wCz = wFrontZ - wDepth * 0.5;
    const wh = WING_TOP - PLINTH_Y;

    // Grey concrete base plinth with stepped water-table drip trim
    batch.addBox('concreteGrey', ww + 0.06, plinthH, wDepth + 0.06, wx, plinthCy, wCz, {
      color: 0x8f8b84,
      worldUvScale: 0.3,
    });
    batch.addBox('ivoryConcrete', ww + 0.10, 0.075, wDepth + 0.10, wx, PLINTH_Y + 0.0375, wCz, {
      color: 0xf0ece0,
      worldUvScale: 0.35,
    });
    // Solid ivory-white wing volume
    batch.addBox('ivoryConcrete', ww, wh, wDepth - 0.32, wx, PLINTH_Y + wh * 0.5, wCz - 0.16, {
      color: 0xebe6d4,
      worldUvScale: 0.24,
    });
    // White outer structural frame proud on front face (top, left, right)
    batch.addBox('ivoryConcrete', ww, 0.64, 0.34, wx, WING_TOP - 0.32, wFrontZ - 0.17, {
      color: 0xefeadd,
      worldUvScale: 0.3,
    });
    // Projecting top drip coping along wing front crown
    batch.addBox('ivoryConcrete', ww + 0.10, 0.065, 0.42, wx, WING_TOP + 0.0325, wFrontZ - 0.16, {
      color: 0xf3efe4,
      worldUvScale: 0.35,
    });
    batch.addBox('ivoryConcrete', 0.34, wh, 0.34, wx - ww * 0.5 + 0.17, PLINTH_Y + wh * 0.5, wFrontZ - 0.17, {
      color: 0xefeadd,
      worldUvScale: 0.3,
    });
    batch.addBox('ivoryConcrete', 0.34, wh, 0.34, wx + ww * 0.5 - 0.17, PLINTH_Y + wh * 0.5, wFrontZ - 0.17, {
      color: 0xefeadd,
      worldUvScale: 0.3,
    });

    // Deep recessed burgundy architectural backing panel!
    const burgH = wh - 0.64;
    batch.addBox('burgundy', ww - 0.66, burgH, 0.08, wx, PLINTH_Y + burgH * 0.5, wFrontZ - 0.30, {
      color: 0x73141f,
      worldUvScale: 0.3,
    });
    // Subtle brushed-brass accent fillet beneath the wing crown inside the burgundy recess
    batch.addBox('brass', ww - 0.68, 0.032, 0.08, wx, WING_TOP - 0.655, wFrontZ - 0.23, {
      color: 0xcfaa64,
    });
    // 2 crisp slender ivory vertical fins dividing burgundy recess into 3 vertical bays!
    for (const fx of [-0.34, 0.34]) {
      batch.addBox('ivoryConcrete', 0.13, burgH + 0.02, 0.30, wx + fx, PLINTH_Y + burgH * 0.5, wFrontZ - 0.16, {
        color: 0xefeadd,
        worldUvScale: 0.35,
      });
    }
    // Thin white horizontal spandrel bar above ground floor (matches photo!)
    batch.addBox('ivoryConcrete', ww - 0.64, 0.12, 0.24, wx, PLINTH_Y + FLOOR_H, wFrontZ - 0.18, {
      color: 0xefeadd,
      worldUvScale: 0.4,
    });
    // Crisp dark windows aligned inside the 3 vertical burgundy fin slots
    for (let floor = 0; floor < 3; floor++) {
      const wy = PLINTH_Y + floor * FLOOR_H + 1.15;
      for (const fx of [-0.67, 0, 0.67]) {
        addModernWindow(batch, wx + fx, wy, wFrontZ - 0.26, 0.40, 0.90, 0);
      }
    }

    // Outer side facade windows (+X and -X)
    const sideX = wx + sx * (ww * 0.5);
    const sideRotY = sx > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    for (let floor = 0; floor < 3; floor++) {
      const wy = PLINTH_Y + floor * FLOOR_H + 1.18;
      for (const wz of [-3.4, -5.2, -7.0]) {
        addModernWindow(batch, sideX, wy, wz, 0.88, 1.04, sideRotY);
      }
    }
    // Terracotta accent band on rear outer wing corner (visible in aerial drone shot!)
    batch.addBox('terracotta', ww + 0.08, 0.86, 1.25, wx, WING_TOP - 0.43, -7.80, {
      color: 0x904d40,
      worldUvScale: 0.3,
    });
    // AC units on side wing wall
    addAcUnit(batch, sideX, PLINTH_Y + FLOOR_H + 0.46, -5.2, sideRotY);
    addAcUnit(batch, sideX, PLINTH_Y + FLOOR_H * 2 + 0.46, -7.0, sideRotY);
  }

  // =========================================================================
  // 5. ZONE C: FAR-OUTER OPEN CONCRETE PERGOLA END WINGS (x ∈ [±9.92 .. ±11.62])
  //    (exact match to left edge of gecblock.png and both edges of gecgoogletop.png!)
  // =========================================================================
  for (const sx of [-1, 1]) {
    const px = sx * 10.77;
    const pw = 1.70;
    const pFrontZ = -2.02;
    const pDepth = 3.20;
    const pCz = pFrontZ - pDepth * 0.5;
    const solidH = FLOOR_H * 2; // 2 solid storeys

    batch.addBox('concreteGrey', pw + 0.06, plinthH, pDepth + 0.06, px, plinthCy, pCz, {
      color: 0x8f8b84,
      worldUvScale: 0.3,
    });
    batch.addBox('ivoryConcrete', pw, solidH, pDepth, px, PLINTH_Y + solidH * 0.5, pCz, {
      color: 0xe8e3d1,
      worldUvScale: 0.25,
    });
    // Clean windows on lower 2 storeys facing front
    for (let floor = 0; floor < 2; floor++) {
      addModernWindow(batch, px, PLINTH_Y + floor * FLOOR_H + 1.16, pFrontZ, 0.72, 0.96, 0);
    }
    // OPEN 3rd-storey white concrete pergola beam frame (lets sunset sky shine through!)
    const pTopY = WING_TOP - 0.14;
    const colH = pTopY - (PLINTH_Y + solidH);
    const colCy = PLINTH_Y + solidH + colH * 0.5;
    for (const dx of [-pw * 0.5 + 0.14, pw * 0.5 - 0.14]) {
      for (const dz of [-pDepth * 0.5 + 0.14, pDepth * 0.5 - 0.14]) {
        batch.addBox('ivoryConcrete', 0.26, colH, 0.26, px + dx, colCy, pCz + dz, {
          color: 0xeee9da,
          worldUvScale: 0.35,
        });
      }
    }
    // Open top lintel beams
    batch.addBox('ivoryConcrete', pw, 0.28, 0.28, px, pTopY, pFrontZ - 0.14, { color: 0xeee9da });
    batch.addBox('ivoryConcrete', pw, 0.28, 0.28, px, pTopY, pFrontZ - pDepth + 0.14, { color: 0xeee9da });
    batch.addBox('ivoryConcrete', 0.28, 0.28, pDepth, px + sx * (pw * 0.5 - 0.14), pTopY, pCz, { color: 0xeee9da });
    batch.addBox('ivoryConcrete', 0.28, 0.28, pDepth, px - sx * (pw * 0.5 - 0.14), pTopY, pCz, { color: 0xeee9da });
    // Center cross-rafter
    batch.addBox('ivoryConcrete', pw, 0.18, 0.18, px, pTopY, pCz, { color: 0xe6e0ce });
  }

  // =========================================================================
  // 6. REAR FACADE WINDOWS, BLUE VERTICAL STRIPS & WEATHERED ROOF DECK
  // =========================================================================
  for (let floor = 0; floor < 3; floor++) {
    const wy = PLINTH_Y + floor * FLOOR_H + 1.18;
    for (const rx of [-8.6, -5.8, -3.2, 0, 3.2, 5.8, 8.6]) {
      const rz = Math.abs(rx) > 7.2 ? -8.42 : -7.30;
      addModernWindow(batch, rx, wy, rz, 0.90, 1.04, Math.PI);
    }
  }
  for (const sx of [-1, 1]) {
    batch.add('blueCurtainGlass', new THREE.PlaneGeometry(0.62, 5.45), {
      pos: [sx * 1.72, PLINTH_Y + 3.15, -7.325],
      rot: [0, Math.PI, 0],
    });
    batch.addBox('darkMetal', 0.70, 5.55, 0.06, sx * 1.72, PLINTH_Y + 3.15, -7.31, {
      color: 0x26323e,
    });
  }
  // Weathered flat concrete roof decks split around the open central courtyard
  for (const sx of [-1, 1]) {
    batch.addBox('roofConcrete', 4.75, 0.06, 5.9, sx * 4.775, MAIN_ROOF_Y + 0.03, -4.3, {
      color: 0xa8a399,
      worldUvScale: 0.22,
    });
  }
  batch.addBox('roofConcrete', 4.8, 0.06, 2.35, 0, MAIN_ROOF_Y + 0.03, -2.525, {
    color: 0xa8a399,
    worldUvScale: 0.22,
  });
  batch.addBox('roofConcrete', 4.8, 0.06, 1.2, 0, MAIN_ROOF_Y + 0.03, -6.65, {
    color: 0xa8a399,
    worldUvScale: 0.22,
  });
  // Crisp ivory parapet framing the open central courtyard lightwell with projecting coping caps
  batch.addBox('ivoryConcrete', 5.04, 0.42, 0.18, 0, MAIN_ROOF_Y + 0.21, -3.70, { color: 0xe6e1cf });
  batch.addBox('ivoryConcrete', 5.12, 0.055, 0.26, 0, MAIN_ROOF_Y + 0.445, -3.70, { color: 0xf2eee3 });
  batch.addBox('ivoryConcrete', 5.04, 0.42, 0.18, 0, MAIN_ROOF_Y + 0.21, -6.05, { color: 0xe6e1cf });
  batch.addBox('ivoryConcrete', 5.12, 0.055, 0.26, 0, MAIN_ROOF_Y + 0.445, -6.05, { color: 0xf2eee3 });
  for (const sx of [-1, 1]) {
    batch.addBox('ivoryConcrete', 0.18, 0.42, 2.53, sx * 2.43, MAIN_ROOF_Y + 0.21, -4.875, { color: 0xe6e1cf });
    batch.addBox('ivoryConcrete', 0.26, 0.055, 2.53, sx * 2.43, MAIN_ROOF_Y + 0.445, -4.875, { color: 0xf2eee3 });
  }
  batch.addBox('ivoryConcrete', 14.4, 0.58, 0.22, 0, MAIN_ROOF_Y + 0.29, -7.22, { color: 0xe6e1cf });
  batch.addBox('ivoryConcrete', 14.48, 0.06, 0.30, 0, MAIN_ROOF_Y + 0.61, -7.22, { color: 0xf2eee3 });
  for (const sx of [-1, 1]) {
    // Seated flush on WING_TOP so weathered concrete deck is visible instead of buried inside ivory volume
    batch.addBox('roofConcrete', 2.48, 0.06, 6.46, sx * 8.58, WING_TOP + 0.03, -5.02, {
      color: 0xa8a399,
      worldUvScale: 0.22,
    });
    batch.addBox('ivoryConcrete', 2.68, 0.42, 0.20, sx * 8.58, WING_TOP + 0.21, -8.32, { color: 0xe6e1cf });
    batch.addBox('ivoryConcrete', 2.76, 0.055, 0.28, sx * 8.58, WING_TOP + 0.445, -8.32, { color: 0xf2eee3 });
    batch.addBox('ivoryConcrete', 0.20, 0.42, 6.72, sx * 9.82, WING_TOP + 0.21, -5.02, { color: 0xe6e1cf });
    batch.addBox('ivoryConcrete', 0.28, 0.055, 6.78, sx * 9.82, WING_TOP + 0.445, -5.02, { color: 0xf2eee3 });
  }

  // =========================================================================
  // 7. AERIAL ROOFSCAPE: LONG PARALLEL BLUE TILTED PV ROWS, MUMTIES & TANKS
  //    (matched to drone views in shkDrone9.5/13.5/15.png!)
  // =========================================================================
  const pvRotY = -Math.PI * 0.5;
  // Left & right main roof decks: long parallel rows running front-to-back along Z
  for (const sx of [-1, 1]) {
    addSolarArray(batch, sx * 3.35, MAIN_ROOF_Y + 0.06, -4.25, 5, 1, pvRotY);
    addSolarArray(batch, sx * 4.75, MAIN_ROOF_Y + 0.06, -4.25, 5, 1, pvRotY);
    addSolarArray(batch, sx * 6.15, MAIN_ROOF_Y + 0.06, -3.45, 3, 1, pvRotY);
  }
  // Wing rooftop long parallel PV rows (seated flush on raised roof concrete deck)
  for (const sx of [-1, 1]) {
    addSolarArray(batch, sx * 8.02, WING_TOP + 0.06, -4.95, 6, 1, pvRotY);
    addSolarArray(batch, sx * 9.14, WING_TOP + 0.06, -4.95, 6, 1, pvRotY);
  }

  // Two compact modern stairhead / lift mumty blocks at rear outer corners
  for (const sx of [-1, 1]) {
    const mx = sx * 6.0;
    const mz = -6.15;
    batch.addBox('ivoryConcrete', 2.05, 1.95, 1.85, mx, MAIN_ROOF_Y + 0.975, mz, {
      color: 0xeae5d3,
      worldUvScale: 0.3,
    });
    batch.addBox('terracotta', 2.18, 0.26, 1.98, mx, MAIN_ROOF_Y + 2.02, mz, {
      color: 0x904d40,
      worldUvScale: 0.35,
    });
    batch.addBox('ivoryConcrete', 2.26, 0.055, 2.06, mx, MAIN_ROOF_Y + 2.175, mz, {
      color: 0xf2eee3,
      worldUvScale: 0.35,
    });
  }
  // Ribbed black Sintex water tanks neatly tucked behind the center fascia
  addRoofTankBank(batch, -1.25, MAIN_ROOF_Y + 0.06, -2.55, 2, 0);
  addRoofTankBank(batch, 1.25, MAIN_ROOF_Y + 0.06, -2.55, 2, 0);

  // Students near entrance stairs & ramp
  addStudent(batch, -0.45, PLINTH_Y, -1.65, 0.2, rng);
  addStudent(batch, 1.35, GROUND_Y + 0.018, 1.85, -0.6, rng, { topColor: 0xd85c6b, bottomColor: 0x1e2530 });
  addStudent(batch, 0.25, GROUND_Y + 0.018, 2.55, 0.45, rng, { topColor: 0x929ea6, bottomColor: 0x2d4e80 });
  addStudent(batch, -1.15, GROUND_Y + 0.018, 2.95, -0.2, rng, { topColor: 0xf4f0e6, bottomColor: 0x1c2026 });
  addStudent(batch, 1.92, GROUND_Y + 0.018, 2.05, -1.1, rng, { topColor: 0x2d3238, bottomColor: 0x2a3444 });
}

function buildForecourtLife(
  root: THREE.Group,
  scale: THREE.Vector3,
  batch: GeometryBatcher,
  materials: ReturnType<typeof createMaterials>,
  rng: () => number,
): { cloths: AnimatedCloth[]; updateFountain: (t: number) => void } {
  const cloths: AnimatedCloth[] = [];

  // Cancel the admin block's nonuniform scale before rotating metre-sized models.
  const park = (vehicle: THREE.Group, x: number, z: number, yaw: number) => {
    const bay = new THREE.Group();
    bay.position.set(x, GROUND_Y + (Math.abs(x) < 6.3 ? 0.018 : 0), z);
    bay.scale.set(1 / scale.x, 1 / scale.y, 1 / scale.z);
    vehicle.rotation.y = yaw;
    bay.add(vehicle);
    root.add(bay);
  };
  // Left forecourt cars: three dark cars + white hatchback (matched to shkDrone15.png)
  park(buildCampusCar('sedan', 0x1d2128), -9.55, 1.85, 1.54);
  park(buildCampusCar('hatchback', 0x262a32), -7.68, 1.85, 1.56);
  park(buildCampusCar('sedan', 0x191b20), -5.82, 1.85, 1.52);
  park(buildCampusCar('hatchback', 0xf5f3ec), -7.20, 7.75, 0);

  // Right forecourt motorcycles & scooters (matched to shkDrone9.5/13.5/15.png)
  const bikes = [
    [3.85, 2.15, 0x211e20], [4.62, 2.08, 0x303135], [5.42, 2.12, 0x171b20],
    [6.22, 2.16, 0x222428], [7.02, 2.10, 0x252326], [7.82, 2.18, 0x167c85],
    [8.62, 2.24, 0x242529], [9.42, 2.32, 0x191a1d], [4.25, 3.25, 0x28292d],
  ] as const;
  for (const [x, z, color] of bikes) {
    const yaw = 1.57 + (rng() - 0.5) * 0.42;
    park(buildCampusBike(color === 0x167c85 ? 'scooter' : 'motorcycle', color), x, z, yaw);
  }
  // Two campus bicycles tucked near far-left grass strip
  addBicycle(batch, -10.05, GROUND_Y, 6.25, 0.35, 0x2a7b82);
  addBicycle(batch, -9.55, GROUND_Y, 6.65, 0.18, 0xc84b38);

  // ---- 3. Indian Tiranga Flagpole (right-mid forecourt — unobstructed, never blocks signs!) ----
  const flagX = 6.85;
  const flagZ = 5.55;
  batch.addCylinder('concreteGrey', 0.96, 1.04, 0.16, 12, flagX, GROUND_Y + 0.15, flagZ, { color: 0x9c9890 });
  batch.addCylinder('ivoryConcrete', 0.66, 0.72, 0.18, 12, flagX, GROUND_Y + 0.32, flagZ, { color: 0xeee9da });
  batch.addCylinder('brass', 0.13, 0.16, 0.10, 10, flagX, GROUND_Y + 0.45, flagZ, { color: 0xdcb466 });
  const mastTop = 8.05;
  batch.addCylinder('ivoryConcrete', 0.04, 0.07, mastTop - (GROUND_Y + 0.42), 10, flagX, (mastTop + GROUND_Y + 0.42) * 0.5, flagZ, {
    color: 0xf4f0e4,
  });
  // Brass pulley housing, halyard cord & tie-off cleat along the mast
  batch.addCylinder('brass', 0.082, 0.082, 0.06, 10, flagX + 0.055, mastTop - 0.08, flagZ, { color: 0xd4ad5a });
  batch.addCylinder('concreteGrey', 0.008, 0.008, mastTop - (GROUND_Y + 1.15), 6, flagX + 0.062, (mastTop + GROUND_Y + 1.15) * 0.5, flagZ, {
    color: 0xe6dfd0,
  });
  batch.addBox('brass', 0.03, 0.14, 0.04, flagX + 0.068, GROUND_Y + 1.25, flagZ, { color: 0xc9a04e });
  batch.addSphere('brass', 0.11, 10, 8, flagX, mastTop + 0.08, flagZ, { color: 0xe6bf70 });

  const flagW = 2.25;
  const flagH = 1.50;
  const flagGeo = new THREE.PlaneGeometry(flagW, flagH, 48, 24);
  flagGeo.translate(flagW * 0.5, 0, 0);
  const flagMesh = new THREE.Mesh(flagGeo, materials.tiranga);
  flagMesh.position.set(flagX + 0.042, mastTop - flagH * 0.54, flagZ);
  const mount = new THREE.Group();
  mount.position.copy(flagMesh.position);
  mount.scale.set(scale.y / scale.x, 1, scale.y / scale.z);
  flagMesh.position.set(0, 0, 0);
  mount.add(flagMesh);
  root.add(mount);
  flagMesh.rotation.y = 0.25;
  flagMesh.castShadow = true;
  flagMesh.receiveShadow = false;
  flagMesh.name = 'indian-flag';
  const flagPosAttr = flagGeo.getAttribute('position') as THREE.BufferAttribute;
  const flagArray = flagPosAttr.array as Float32Array;
  cloths.push({
    mesh: flagMesh,
    geometry: flagGeo,
    positionAttribute: flagPosAttr,
    array: flagArray,
    basePositions: new Float32Array(flagArray),
    count: flagPosAttr.count,
    width: flagW,
    invWidth: 1 / flagW,
    amplitude: 0.13,
    speed: 3.1,
    freqX: 4.3,
  });

  // ---- 4. Tasteful Small FOSS Club Corner (left forecourt, clean & unobtrusive!) ----
  addFossDesk(batch, -6.55, GROUND_Y, 5.45, 0.24);
  addFossStandee(batch, -8.05, GROUND_Y, 5.15, 0.38);
  addStudent(batch, -6.35, GROUND_Y, 6.25, Math.PI, rng);
  addStudent(batch, -5.45, GROUND_Y, 5.25, -1.4, rng);
  addStudent(batch, -7.25, GROUND_Y, 4.95, 1.1, rng);

  // ---- 5. Benches, Planters & Lamp Posts ----
  addBench(batch, -10.85, GROUND_Y + 0.07, 4.85, Math.PI * 0.5);
  addBench(batch, 10.85, GROUND_Y + 0.07, 4.85, -Math.PI * 0.5);
  for (const [px, pz] of [
    [-3.05, 0.22],
    [3.05, 0.22],
    [-4.85, 8.75],
    [4.85, 8.75],
  ] as Array<[number, number]>) {
    addPlanterPot(batch, px, GROUND_Y, pz, rng, 1.0);
  }
  for (const [lx, lz] of [
    [-3.2, 6.8],
    [3.2, 6.8],
    [-10.4, 7.6],
    [10.4, 7.6],
  ] as Array<[number, number]>) {
    addLampPost(batch, lx, GROUND_Y, lz, 2.35);
  }

  // ---- 6. Buddha Fountain (immediately left of academic entrance stairs, facing +Z) ----
  // Cancel nonuniform parent scale so the circular basin keeps exact radius 1.55 & height 2.5 in both views.
  const fountainMount = new THREE.Group();
  fountainMount.name = 'campus-buddha-fountain-mount';
  fountainMount.position.set(-3.20, GROUND_Y + 0.018, 2.55);
  fountainMount.scale.set(
    1 / Math.max(0.01, Math.abs(scale.x)),
    1 / Math.max(0.01, Math.abs(scale.y)),
    1 / Math.max(0.01, Math.abs(scale.z)),
  );
  root.add(fountainMount);
  const updateFountain = buildBuddhaFountain(fountainMount);

  // ---- 7. Extra Students strolling wide open forecourt ----
  addStudent(batch, -2.55, GROUND_Y, 5.75, -1.75, rng);
  addStudent(batch, -2.25, GROUND_Y, 5.05, -1.95, rng);
  addStudent(batch, 2.65, GROUND_Y, 5.85, 2.75, rng);
  addStudent(batch, 5.35, GROUND_Y, 4.85, 1.45, rng);
  addStudent(batch, 8.15, GROUND_Y, 3.85, -1.8, rng);

  // ---- 7. Framing Trees tucked along far outer edges (keeps facade 100% open & inside [-13, 13] × [-10, 10]!) ----
  addNeemTree(batch, -11.1, GROUND_Y, -7.25, 3.45, rng);
  addNeemTree(batch, 11.1, GROUND_Y, -7.25, 3.45, rng);
  addAshokaTree(batch, -11.55, GROUND_Y + 0.07, 4.2, 4.8, rng);
  addAshokaTree(batch, -11.55, GROUND_Y + 0.07, 6.6, 4.2, rng);
  addAshokaTree(batch, 11.55, GROUND_Y + 0.07, 4.2, 4.6, rng);
  addAshokaTree(batch, 11.55, GROUND_Y + 0.07, 6.6, 4.1, rng);
  // Subtle low shrubs along side grass strips
  for (const sx of [-11.4, 11.4]) {
    for (const sz of [3.2, 5.6, 7.4]) {
      batch.addSphere('foliage', 0.30, 7, 6, sx, GROUND_Y + 0.25, sz, {
        scale: [1.1, 0.72, 1.1],
        color: 0x4f7d3d,
      });
    }
  }

  return { cloths, updateFountain };
}

/**
 * Builds the faithful modern Government Engineering College, Sheikhpura campus landmark.
 * Strictly contained within local x ∈ [-13, 13], z ∈ [-10, 10], flat y = 0.
 * Returns an animation tick function for the wind-animated Indian Tiranga flag.
 */
export function buildCampus(parent: THREE.Group): (timeSeconds: number) => void {
  const root = new THREE.Group();
  root.name = 'gec-sheikhpura-campus';
  parent.add(root);

  const rng = mulberry32(20260515);
  const textures = createCampusTextures();
  const materials = createMaterials(textures);
  const batch = new GeometryBatcher();

  buildGroundAndPerimeter(batch);
  buildGecBuilding(batch, rng);
  const { cloths, updateFountain } = buildForecourtLife(root, parent.scale, batch, materials, rng);

  const addMerged = (
    bucket: string,
    mat: THREE.Material,
    opts?: { castShadow?: boolean; receiveShadow?: boolean; name?: string },
  ): void => {
    const mesh = batch.buildMesh(bucket, mat, opts);
    if (mesh) root.add(mesh);
  };

  addMerged('forecourt', materials.forecourt, { castShadow: false, receiveShadow: true, name: 'campus-forecourt' });
  addMerged('grass', materials.grass, { castShadow: false, receiveShadow: true, name: 'campus-grass' });
  addMerged('concreteGrey', materials.concreteGrey, { castShadow: true, receiveShadow: true, name: 'campus-concrete-grey' });
  addMerged('roofConcrete', materials.roofConcrete, { castShadow: false, receiveShadow: true, name: 'campus-roof-concrete' });
  addMerged('ivoryConcrete', materials.ivoryConcrete, { castShadow: true, receiveShadow: true, name: 'campus-ivory-concrete' });
  addMerged('terracotta', materials.terracotta, { castShadow: true, receiveShadow: true, name: 'campus-terracotta' });
  addMerged('burgundy', materials.burgundy, { castShadow: true, receiveShadow: true, name: 'campus-burgundy' });
  addMerged('darkWindow', materials.darkWindow, { castShadow: false, receiveShadow: true, name: 'campus-windows' });
  addMerged('blueCurtainGlass', materials.blueCurtainGlass, { castShadow: false, receiveShadow: true, name: 'campus-blue-glazing' });
  addMerged('darkMetal', materials.darkMetal, { castShadow: true, receiveShadow: true, name: 'campus-dark-metal' });
  addMerged('brass', materials.brass, { castShadow: true, receiveShadow: true, name: 'campus-brass' });
  addMerged('foliage', materials.foliage, { castShadow: true, receiveShadow: true, name: 'campus-foliage' });
  addMerged('bark', materials.bark, { castShadow: true, receiveShadow: true, name: 'campus-bark' });
  addMerged('props', materials.props, { castShadow: true, receiveShadow: true, name: 'campus-props' });
  addMerged('students', materials.students, { castShadow: true, receiveShadow: true, name: 'campus-students' });
  addMerged('warmGlow', materials.warmGlow, { castShadow: false, receiveShadow: false, name: 'campus-glow' });
  addMerged('solarPanel', materials.solarPanel, { castShadow: true, receiveShadow: true, name: 'campus-solar-panels' });
  addMerged('fossStandee', materials.fossStandee, { castShadow: true, receiveShadow: true, name: 'campus-foss-standee' });
  addMerged('fossDeskBanner', materials.fossDeskBanner, { castShadow: false, receiveShadow: true, name: 'campus-foss-desk-banner' });

  buildCampusSignage(root, parent, {
    fasciaCenterY: MAIN_ROOF_Y + (CENTER_FASCIA_TOP - MAIN_ROOF_Y) * 0.5,
    fasciaFrontZ: FASCIA_CENTER_Z + FASCIA_DEPTH * 0.5,
    canopyCenterY: (CANOPY_TOP_Y + CANOPY_SOFFIT_Y) * 0.5,
    canopyFrontZ: CANOPY_FRONT_Z,
  });


  return (timeSeconds: number): void => {
    // Wind gust envelope depends only on time: evaluate once per frame, not per vertex.
    const gust = 0.82 + 0.28 * Math.sin(timeSeconds * 0.72) + 0.12 * Math.sin(timeSeconds * 1.9 + 1.3);
    const gustSpeed = 0.94 + 0.08 * gust;
    const droopScale = (1.0 - 0.35 * gust) * -0.105;
    const liftScale = 0.042 * gust;

    for (const c of cloths) {
      const posAttr = c.positionAttribute;
      const arr = c.array;
      const base = c.basePositions;
      const count = c.count;
      const invWidth = c.invWidth;
      const freqX = c.freqX;
      const speedTerm = timeSeconds * c.speed * gustSpeed;
      const ampGust = c.amplitude * gust;
      for (let i = 0; i < count; i++) {
        const idx = i * 3;
        const bx = base[idx] as number;
        const by = base[idx + 1] as number;
        const bz = base[idx + 2] as number;
        const weight = Math.max(0, bx * invWidth);
        const w2 = weight * weight;
        const phase = bx * freqX - speedTerm + by * 0.82;
        const folds =
          Math.sin(phase) +
          0.32 * Math.sin(2.15 * phase - by * 1.9) +
          0.14 * Math.sin(3.6 * phase + by * 2.8) +
          0.07 * weight * Math.sin(5.8 * phase - by * 1.4);
        arr[idx] = bx - 0.085 * w2 * (0.85 + 0.25 * Math.sin(phase * 0.5));
        arr[idx + 1] = by + droopScale * w2 + weight * liftScale * Math.sin(phase + by * 0.9);
        const rawZ = folds * ampGust * weight * (1.28 - 0.5 * weight);
        arr[idx + 2] = bz + Math.max(-0.185, Math.min(0.185, rawZ));
      }
      posAttr.needsUpdate = true;
      c.geometry.computeVertexNormals();
    }
    updateFountain(timeSeconds);
  };
}
