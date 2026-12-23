import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type Point = [number, number, number];
type Bucket = 'paint' | 'trim' | 'rubber' | 'vinyl' | 'chrome' | 'headlight' | 'taillight';
const prototypes = new Map<string, THREE.Group>();
const materials: Record<Bucket, THREE.Material> = {
  paint: new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    metalness: .38,
    roughness: .22,
    clearcoat: 1,
    clearcoatRoughness: .045,
    reflectivity: 1,
    envMapIntensity: 1.45,
  }),
  trim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .66, metalness: .14, envMapIntensity: .75 }),
  rubber: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .94, metalness: 0, envMapIntensity: .45 }),
  vinyl: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: .02, envMapIntensity: .65 }),
  chrome: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .14, metalness: .96, envMapIntensity: 1.6 }),
  headlight: new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    emissive: 0xffe8be,
    emissiveIntensity: .95,
    roughness: .14,
    metalness: .18,
    clearcoat: 1,
    clearcoatRoughness: .03,
    reflectivity: 1,
    envMapIntensity: 1.6,
  }),
  taillight: new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    emissive: 0xc9161d,
    emissiveIntensity: .88,
    roughness: .16,
    metalness: .12,
    clearcoat: 1,
    clearcoatRoughness: .04,
    reflectivity: 1,
    envMapIntensity: 1.5,
  }),
};
const shade = new THREE.MeshBasicMaterial({ color: 0x1d1714, transparent: true, opacity: .32, depthWrite: false });

/** Rear axle at -X, front at +X. Clones share the baked meshes' resources. */
export function buildCampusBike(kind: 'motorcycle' | 'scooter', color: number): THREE.Group {
  const key = `${kind}:${color}`;
  const cached = prototypes.get(key);
  if (cached) return cached.clone();

  const scooter = kind === 'scooter';
  const rubberColor = 0x121418, vinyl = 0x29282b, steel = 0xaeb6bd, dark = 0x40444b;
  const chromeColor = 0xd7dfe3, amber = 0xff931b;
  const lampFront = 0xfff4ce, lampRear = 0xbf191b;
  const buckets: Record<Bucket, THREE.BufferGeometry[]> = {
    paint: [],
    trim: [],
    rubber: [],
    vinyl: [],
    chrome: [],
    headlight: [],
    taillight: [],
  };
  const bucketFor = (tint: number): Bucket => {
    if (tint === color) return 'paint';
    if (tint === rubberColor) return 'rubber';
    if (tint === vinyl) return 'vinyl';
    if (tint === chromeColor || tint === steel) return 'chrome';
    if (tint === lampFront) return 'headlight';
    if (tint === lampRear) return 'taillight';
    return 'trim';
  };
  const add = (g: THREE.BufferGeometry, tint: number, x: number, y: number, z: number) => {
    const c = new THREE.Color(tint);
    const rgb = new Float32Array(g.getAttribute('position').count * 3);
    for (let i = 0; i < rgb.length; i += 3) c.toArray(rgb, i);
    g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    buckets[bucketFor(tint)].push(g.translate(x, y, z));
  };
  const rubber = rubberColor;
  const chrome = chromeColor;
  const box = (c: number, x: number, y: number, z: number, l: number, h: number, w: number, tilt = 0) =>
    add(new THREE.BoxGeometry(l, h, w).rotateZ(tilt), c, x, y, z);
  // Squared-off ellipsoids give the pressed panels rounded shoulders.
  function panel(c: number, x: number, y: number, z: number, l: number, h: number, w: number, tilt = 0) {
    const g = new THREE.SphereGeometry(1, 12, 8);
    const p = g.getAttribute('position');
    const curve = (v: number) => Math.sign(v) * Math.abs(v) ** .65;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, curve(p.getX(i)), curve(p.getY(i)), curve(p.getZ(i)));
    g.computeVertexNormals();
    add(g.scale(l/2, h/2, w/2).rotateZ(tilt), c, x, y, z);
  }
  function tube(c: number, radius: number, a: Point, b: Point, sides = 8) {
    const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    const g = new THREE.CylinderGeometry(radius, radius, v.length(), sides);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()));
    add(g, c, (a[0]+b[0])/2, (a[1]+b[1])/2, (a[2]+b[2])/2);
  }

  const axle = scooter ? .695 : .66;
  const r = scooter ? .235 : .305;
  const tire = scooter ? .056 : .047;
  const rim = r - 2*tire;
  for (const x of [-axle, axle]) {
    add(new THREE.TorusGeometry(r-tire, tire, 8, 32), rubber, x, r, 0);
    add(new THREE.TorusGeometry(rim, .016, 6, 24).scale(1,1,2), dark, x, r, 0);
    for (const s of [-1,1]) add(new THREE.TorusGeometry(rim, .006, 4, 24), steel, x,r,s*.029);
    for (let i = 0; i < 5; i++) {
      const a = i*Math.PI*2/5;
      const end: Point = [x+rim*Math.cos(a), r+rim*Math.sin(a), 0];
      tube(dark,.017,[x,r,0],end,5);
      tube(steel,.008,[x+.05*Math.cos(a+.65),r+.05*Math.sin(a+.65),0],end,5);
    }
    tube(steel,.055,[x,r,-.052],[x,r,.052],16);
    tube(dark,.021,[x,r,-.093],[x,r,.093]);
    if (x > 0) {
      tube(steel,r*.355,[x,r,.039],[x,r,.047],24);
      box(rubber,x-.065,r+.042,.055,.046,.075,.035,-.4);
    }
    add(new THREE.TorusGeometry(r+.034,.018,6,18,2.25).scale(1,1,3.8).rotateZ(.61),
      x > 0 ? color : rubber,x,r,0);
  }

  const head = scooter ? .49 : .425;
  for (const s of [-1,1]) {
    const z = s*.077;
    tube(steel,.024,[axle,r,z],[head,.87,z]);
    tube(dark,.035,[axle,r,z],[(axle+head)/2,(r+.87)/2,z]);
    tube(dark,.027,[-axle,r,z],[-.12,.31,z]);
    tube(chrome,.022,[-axle,r,s*.102],[-.47,.68,s*.102]);
    for (let i=0; i<7; i++) {
      const t = .38+i*.078;
      box(dark,-axle+(axle-.47)*t,r+(.68-r)*t,s*.102,.062,.014,.06,-.49);
    }
    tube(steel,.016,[-.84,.79,s*.145],[-.58,.735,s*.145]);
    tube(dark,.016,[head,.94,0],[head-.09,1,s*.255]);
    tube(rubber,.022,[head-.09,1,s*.245],[head-.115,1,s*.35]);
    tube(chrome,.006,[head-.045,.99,s*.23],[head-.065,.98,s*.348]);
    tube(steel,.009,[head-.07,1,s*.22],[head,1.17,s*.309]);
    panel(rubber,head,1.18,s*.31,.049,.082,.13);
    panel(steel,head-.018,1.18,s*.31,.022,.065,.112);
    for (const x of [head+.054,-.83]) {
      tube(rubber,.012,[x,.705+(x>0?.18:0),0],[x,.705+(x>0?.18:0),s*.177]);
      panel(amber,x,x>0?.885:.705,s*.177,.081,.057,.063);
    }
  }
  tube(steel,.016,[-.84,.79,-.145],[-.84,.79,.145]);
  if (scooter) {
    panel(color,-.456,.536,0,.916,.38,.437,.095);
    panel(dark,-.482,.274,.114,.61,.167,.112,.06);
    panel(color,.123,.257,0,.65,.112,.41);
    box(rubber,.14,.313,0,.476,.026,.386);
    panel(color,.454,.586,0,.188,.715,.445,-.218);
    panel(vinyl,.386,.615,0,.107,.55,.386,-.218);
    panel(color,.482,.951,0,.256,.18,.49);
    for (const s of [-1,1]) {
      box(chrome,-.495,.56,s*.218,.211,.022,.009,.14);
      panel(amber,.556,.711,s*.158,.043,.148,.054,-.22);
    }
  } else {
    tube(rubber,.043,[-.4,.67,0],[.395,.72,0]);
    tube(dark,.029,[.36,.71,0],[.133,.265,0]);
    tube(dark,.033,[.133,.265,0],[-.34,.366,0]);
    panel(color,-.391,.634,0,.841,.164,.291,-.09);
    panel(color,-.19,.522,0,.355,.237,.278);
    panel(color,.151,.734,0,.516,.285,.365,.118);
    tube(steel,.048,[.154,.865,0],[.154,.884,0],12);
    panel(dark,-.018,.343,0,.344,.219,.29);
    for (let i=0; i<7; i++) box(i%2 ? dark : steel,.078+i*.009,.429+i*.025,0,.184,.025,.25,-.31);
    for (const s of [-1,1]) {
      tube(steel,.086,[-.039,.347,s*.124],[-.039,.347,s*.159],16);
      tube(rubber,.022,[-.153,.279,s*.108],[-.153,.279,s*.24]);
      box(chrome,.165,.751,s*.181,.126,.034,.008,.12);
      box(amber,.133,.719,s*.181,.182,.009,.008,.12);
      box(steel,-.205,.54,s*.139,.185,.017,.008,-.19);
    }
    panel(color,.466,.893,0,.221,.243,.287,-.16);
    box(rubber,.446,1.008,0,.112,.083,.249,.27);
  }
  panel(vinyl,-.398,.742,0,.793,.13,scooter?.406:.324,-.068);
  box(rubber,-.455,.803,0,.039,.029,scooter?.373:.298);
  panel(chrome,head+.132,.923,0,.064,.144,.226);
  panel(0xfff4ce,head+.146,.925,0,.055,.119,.204);
  panel(0xbf191b,-.867,.676,0,.119,.096,.229);
  box(rubber,-.893,.498,0,.04,.347,.149,.22);
  for (const s of [-1,1]) {
    const x = s>0 ? head+.135 : -.935;
    const y = s>0 ? .798 : .539;
    box(0xf0eee2,x,y,0,.016,.069,.213);
    box(0x255ba1,x+s*.009,y,s*.091,.004,.054,.018);
    for (let i=0;i<9;i++) box(rubber,x+s*.009,y,.069-i*.018,.004,.032,i%3?.011:.006);
  }
  tube(dark,.024,[.107,.39,-.11],[.031,.203,-.16]);
  tube(dark,.024,[.031,.203,-.16],[-.39,.221,-.167]);
  tube(rubber,.064,[-.344,.218,-.167],[-.845,.321,-.167],12);
  tube(steel,.048,[-.38,.235,-.196],[-.794,.32,-.196],12);
  tube(dark,.029,[-.825,.32,-.167],[-.881,.333,-.167]);
  tube(chrome,.032,[-.872,.331,-.167],[-.886,.334,-.167],12);
  tube(dark,.014,[-.145,.262,.127],[-.288,.016,.295]);
  box(rubber,-.288,.009,.295,.072,.018,.043);

  const group = new THREE.Group();
  group.name = kind;
  const bodyMeshes: THREE.Mesh[] = [];
  const bounds = new THREE.Box3();
  for (const [bucket, list] of Object.entries(buckets) as [Bucket, THREE.BufferGeometry[]][]) {
    if (!list.length) continue;
    const mesh = new THREE.Mesh(mergeGeometries(list), materials[bucket]);
    mesh.castShadow = mesh.receiveShadow = true;
    bounds.union(new THREE.Box3().setFromObject(mesh, true));
    bodyMeshes.push(mesh);
    group.add(mesh);
  }
  const contacts = [-axle,0,axle].map(x => new THREE.CircleGeometry(1,20)
    .rotateX(-Math.PI/2).scale(x ? .194 : .751,1,x ? .098 : .245).translate(x,.003,0));
  const shadow = new THREE.Mesh(mergeGeometries(contacts), shade);
  group.add(shadow);
  const centerX = -(bounds.min.x + bounds.max.x)/2;
  const scaleX = 2/(bounds.max.x - bounds.min.x);
  for (const mesh of [...bodyMeshes, shadow]) {
    mesh.geometry.translate(centerX, 0, 0);
    mesh.geometry.scale(scaleX, 1, 1);
  }
  prototypes.set(key,group);
  return group.clone();
}