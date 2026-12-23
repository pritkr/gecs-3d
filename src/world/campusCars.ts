import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type Kind = 'hatchback' | 'sedan';
type Ring = [height: number, rear: number, nose: number, halfWidth: number, radius: number];
type Bucket = 'paint' | 'details' | 'rubber' | 'chrome' | 'headlight' | 'taillight';
const templates = new Map<Kind, THREE.Group>();
const paints = new Map<number, THREE.MeshPhysicalMaterial>();
const trim = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86, metalness: .03, envMapIntensity: .6 });
const rubber = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .94, metalness: 0, envMapIntensity: .45 });
const chrome = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .14, metalness: .96, envMapIntensity: 1.6 });
const headlight = new THREE.MeshPhysicalMaterial({
  vertexColors: true,
  emissive: 0xffe9c2,
  emissiveIntensity: .95,
  roughness: .14,
  metalness: .18,
  clearcoat: 1,
  clearcoatRoughness: .03,
  reflectivity: 1,
  envMapIntensity: 1.6,
});
const taillight = new THREE.MeshPhysicalMaterial({
  vertexColors: true,
  emissive: 0xc9161d,
  emissiveIntensity: .88,
  roughness: .16,
  metalness: .12,
  clearcoat: 1,
  clearcoatRoughness: .04,
  reflectivity: 1,
  envMapIntensity: 1.5,
});
const glass = new THREE.MeshPhysicalMaterial({
  color: 0x081018,
  roughness: .04,
  metalness: .28,
  clearcoat: 1,
  clearcoatRoughness: .02,
  reflectivity: 1,
  envMapIntensity: 1.9,
});
const shade = new THREE.MeshBasicMaterial({ color: 0x17131a, transparent: true, opacity: .13, depthWrite: false });

// Rounded horizontal sections, wound clockwise as viewed from above.
function loft(rows: Ring[]) {
  const xyz: number[] = [], indices: number[] = [];
  const count = 20;
  for (const [y, rear, front, w, r] of rows) {
    const base = xyz.length / 3;
    for (let q = 0; q < 4; q++) {
      for (let i = 0; i <= 4; i++) {
        const a = (q + i / 4) * Math.PI / 2;
        xyz.push((q === 0 || q === 3 ? front - r : rear + r) + r * Math.cos(a),
          y, (q < 2 ? w - r : r - w) + r * Math.sin(a));
      }
    }
    if (base) for (let i = 0; i < count; i++) {
      const a = base + i, b = base + (i + 1) % count;
      indices.push(a - count, a, b, a - count, b, b - count);
    }
  }
  const top = xyz.length / 3 - count;
  for (let i = 1; i < count - 1; i++) indices.push(0, i, i + 1, top, top + i + 1, top + i);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function makeTemplate(kind: Kind, sport = false) {
  // Swift-style upright tail versus the longer boot and lower roof of a Dzire.
  const hatch = kind === 'hatchback';
  const l = hatch ? 1.93 : 2, h = hatch ? 1.49 : 1.42;
  const back = hatch ? -1.78 : -1.47, roof = hatch ? -1.43 : -.91;
  const group = new THREE.Group();
  const paint: THREE.BufferGeometry[] = [];
  const details: THREE.BufferGeometry[] = [];
  const rubberParts: THREE.BufferGeometry[] = [];
  const chromeParts: THREE.BufferGeometry[] = [];
  const headlightParts: THREE.BufferGeometry[] = [];
  const taillightParts: THREE.BufferGeometry[] = [];
  const buckets: Record<Exclude<Bucket, 'paint'>, THREE.BufferGeometry[]> = {
    details,
    rubber: rubberParts,
    chrome: chromeParts,
    headlight: headlightParts,
    taillight: taillightParts,
  };
  function part(g: THREE.BufferGeometry, color?: number, bucket?: Bucket) {
    g.deleteAttribute('uv');
    if (color === undefined) { paint.push(g); return; }
    const c = new THREE.Color(color);
    const rgb = new Float32Array(g.getAttribute('position').count * 3);
    for (let i = 0; i < rgb.length; i += 3) c.toArray(rgb, i);
    g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    buckets[bucket && bucket !== 'paint' ? bucket : 'details'].push(g);
  }
  function box(x:number,y:number,z:number,dx:number,dy:number,dz:number,c?:number,angle=0,bucket?:Bucket) {
    part(new THREE.BoxGeometry(dx,dy,dz).rotateZ(angle).translate(x,y,z),c,bucket);
  }
  const black = 0x14191e, silver = 0xc5cbd0, white = 0xf6f3df;
  part(loft([
    [.19,-l+.13,l-.13,.75,.25],[.26,-l+.035,l-.04,.824,.26],
    [.43,-l,l,.848,.27],[.69,-l+.025,l-.025,.855,.27],
    [.795,-l+.07,l-.095,.841,.29],[.86,-l+.12,l-.29,.815,.3],
    [.925,-l+.22,1.07,.786,.23],[.948,back+.12,.88,.74,.2],
  ]));
  group.add(new THREE.Mesh(loft([
    [.915,back,.995,.79,.19],[.99,back+.045,.916,.776,.18],
    [h-.07,roof-.04,.385,.661,.15],[h,roof,.31,.63,.15],
  ]),glass));
  part(loft([[h-.045,roof-.075,.385,.676,.165],[h+.009,roof-.02,.32,.65,.19],
    [h+.052,roof+.095,.21,.546,.21],[h+.065,roof+.26,.08,.39,.17]]));
  for (const s of [-1,1]) {
    // Pillars rake longitudinally and lean inward with the glass.
    for (const [x,u,width,c] of [[back+.14,roof+.12,hatch?.24:.19,undefined],
      [-.24,-.32,.105,black],[.85,.235,.09,undefined]] as const) {
      const d = h-.96;
      part(new THREE.BoxGeometry(width,Math.hypot(d,u-x,.13)+.045,.052)
        .rotateX(-s*Math.atan2(.13,Math.hypot(d,u-x))).rotateZ(-Math.atan2(u-x,d))
        .translate((x+u)/2,.93+d/2,s*.726),c);
    }
    box(-.19,.927,s*.791,2.12,.022,.022,silver,0,'chrome');
    box(0,.248,s*.823,1.83,.055,.037,black);
    for (const x of [-.24,.815,-.86]) box(x,.594,s*.851,.012,.49,.01,0x394046);
    for (const x of [-.81,-.094]) box(x,.787,s*.849,.156,.031,.034,silver,0,'chrome');
    box(.715,.986,s*.831,.107,.052,.18,black);
    part(new THREE.SphereGeometry(1,10,6).scale(.121,.066,.089).translate(.69,1.035,s*.929));
    box(.607,1.035,s*.934,.018,.077,.122,0x566976,0,'chrome');
    for (const x of [-1.225,1.225]) {
      function disc(r:number,z:number,t:number,c:number,bucket?:Bucket) {
        part(new THREE.CylinderGeometry(r,r,t,24).rotateX(Math.PI/2).translate(x,.307,s*z),c,bucket);
      }
      part(new THREE.CylinderGeometry(.349,.349,.04,16,1,false,-Math.PI/2,Math.PI)
        .rotateX(Math.PI/2).rotateZ(Math.PI).translate(x,.307,s*.838),0x24272a,'rubber');
      if (sport) {
        const pivot = new THREE.Group();
        pivot.name = x > 0 ? "front" : "rear";
        pivot.position.set(x,.307,s*.81);
        const tyre = new THREE.Mesh(new THREE.CylinderGeometry(.307,.307,.205,36)
          .rotateX(Math.PI/2),new THREE.MeshStandardMaterial({color:0x15171a,roughness:.8}));
        const spokes: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(.217,.217,.014,32)
          .rotateX(Math.PI/2).translate(0,0,s*.106)];
        for (let i=0;i<10;i++) {
          const a = i*Math.PI/5;
          for (const side of [-1,1]) spokes.push(new THREE.BoxGeometry(.153,.013,.018)
            .rotateZ(side*.15).translate(.121,side*.018,s*.12).rotateZ(a));
        }
        const disc = new THREE.Mesh(spokes.shift()!,new THREE.MeshStandardMaterial({color:0x252934}));
        const alloy = new THREE.Mesh(mergeGeometries(spokes),new THREE.MeshStandardMaterial({
          color:0xbac3cf,metalness:.65,roughness:.23}));
        tyre.add(disc,alloy);
        pivot.add(tyre);
        group.add(pivot);
        continue;
      }
      disc(.307,.788,.19,0x0d0f12,'rubber');
      disc(.211,.885,.009,silver,'chrome');
      disc(.184,.891,.008,0x41474d,'chrome');
      for (let i=0;i<4;i++) box(x,.307,s*.899,.375,.036,.013,silver,i*Math.PI/4,'chrome');
      disc(.055,.909,.012,0x979fa6,'chrome');
    }
    for (const end of [-1,1]) {
      const lamp = end===1 ? 0xddebfa : 0xb91f25;
      part(new THREE.SphereGeometry(1,12,6).scale(.076,.084,.235)
        .rotateY(end*s*.29).translate(end*(l-.087),.709,s*.566),lamp,end===1?'headlight':'taillight');
      box(end*(l-.041),.69,s*.47,.039,.029,.121,end===1?0xffb340:white);
    }
    box(l-.01,.414,s*.578,.038,.103,.194,black);
    box(l+.011,.418,s*.578,.012,.044,.098,white,0,'headlight');
  }
  box(l-.011,.55,0,.047,.272,.755,black);
  for (const y of [.46,.52,.58,.646]) box(l+.015,y,0,.012,.014,.728,y>.63?silver:0x2b3137,0,y>.63?'chrome':'details');
  box(l+.015,.55,.365,.012,.198,.014,silver,0,'chrome');
  box(l+.015,.55,-.365,.012,.198,.014,silver,0,'chrome');
  box(-l,.622,0,.035,.024,.83,silver,0,'chrome');
  part(new THREE.CylinderGeometry(.032,.034,.11,16).rotateZ(Math.PI/2).translate(-l+.075,.225,.48),silver,'chrome');
  part(new THREE.CylinderGeometry(.023,.023,.02,12).rotateZ(Math.PI/2).translate(-l+.02,.225,.48),0x0c0e11,'details');
  for (const e of [-1,1]) {
    box(e*(l+.022),.49,0,.026,.113,.426,white);
    box(e*(l+.037),.49,-.19,.006,.103,.034,0x245799);
    for (let i=-4;i<=4;i++) box(e*(l+.038),.49,i*.036+.014,.006,.055,.018,black);
  }
  if (sport) {
    box(-1.94,.814,0,.105,.036,1.46,black);
    box(-2.005,.281,0,.053,.133,1.38,black);
    box(1.974,.275,0,.11,.048,1.48,black);
    for (const side of [-1,1]) {
      box(-1.994,.752,side*.5,.055,.037,.49,0xe10e1d,0,'taillight');
      box(1.99,.759,side*.55,.05,.03,.391,0xeafaff,0,'headlight');
      box(2.023,.58,side*.202,.046,.277,.36,black);
      for(let i=0;i<7;i++) box(2.05,.58,side*(.056+i*.047),.018,.247,.011,0x56616e,0,'chrome');
      for (const z of [.44,.56]) {
        part(new THREE.CylinderGeometry(.052,.052,.11,20).rotateZ(Math.PI/2)
          .translate(-2,.236,side*z),silver,'chrome');
        part(new THREE.CylinderGeometry(.042,.042,.012,20).rotateZ(Math.PI/2)
          .translate(-2.056,.236,side*z),black);
      }
    }
  }
  const shell: THREE.Mesh = new THREE.Mesh(mergeGeometries(paint),trim);
  shell.name = 'paint';
  group.add(
    shell,
    new THREE.Mesh(mergeGeometries(details),trim),
    new THREE.Mesh(mergeGeometries(rubberParts),rubber),
    new THREE.Mesh(mergeGeometries(chromeParts),chrome),
    new THREE.Mesh(mergeGeometries(headlightParts),headlight),
    new THREE.Mesh(mergeGeometries(taillightParts),taillight),
  );
  if (sport) {
    shell.material = new THREE.MeshPhysicalMaterial({ color:0x164581, metalness:.47,
      roughness:.21, clearcoat:1, clearcoatRoughness:.07 });
    for (const mesh of group.children) {
      if (!(mesh instanceof THREE.Mesh)) continue;
      if (mesh.material === taillight || mesh.material === glass) {
        mesh.name = mesh.material === glass ? "windows" : "brakes";
        mesh.material = mesh.material.clone();
      }
    }
  }
  for (const mesh of group.children) mesh.castShadow = true;
  for (const k of [1,.84]) group.add(new THREE.Mesh(new THREE.CircleGeometry(1,32)
    .rotateX(-Math.PI/2).scale(l*k,1,.934*k).translate(0,.009,0),shade));
  return group;
}

export function buildCampusCar(kind: Kind, color: number): THREE.Group {
  if (!templates.has(kind)) templates.set(kind,makeTemplate(kind));
  if (!paints.has(color)) paints.set(color,new THREE.MeshPhysicalMaterial({
    color,
    metalness: .5,
    roughness: .2,
    clearcoat: 1,
    clearcoatRoughness: .04,
    reflectivity: 1,
    envMapIntensity: 1.5,
  }));
  const car = templates.get(kind)!.clone();
  (car.getObjectByName('paint') as THREE.Mesh).material = paints.get(color)!;
  return car;
}
export function sportBody() {
  return makeTemplate('sedan', true);
}
