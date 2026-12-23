import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** 22500 Varanasi → Deoghar. Local rail height 0, leading cab east (+X). */
export function buildVandeBharat(): THREE.Group {
  const train = new THREE.Group();
  train.name = '22500 · Vande Bharat · Varanasi → Deoghar';
  const white = 0xf6fafc, blue = 0x144aa4, navy = 0x10294e, glass = 0x18384c;
  const black = 0x101921, steel = 0x647282, silver = 0xbfcbd4;
  const parts: THREE.BufferGeometry[] = [];
  const signs: THREE.BufferGeometry[] = [];
  function add(g: THREE.BufferGeometry, tint: number) {
    const color = new THREE.Color(tint);
    const rgb = new Float32Array(g.getAttribute('position').count * 3);
    for (let i = 0; i < rgb.length; i += 3) color.toArray(rgb, i);
    g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    g.deleteAttribute('uv');
    parts.push(g);
  }
  function box(c: number, x: number, y: number, z: number, w: number, h: number, d: number, angle = 0) {
    add(new THREE.BoxGeometry(w, h, d).rotateZ(angle).translate(x, y, z), c);
  }
  const sides = [-1, 1];
  for (const s of sides) {
    // Two driving cars and a centre trailer, with recessed gangways.
    box(black, s * 3.2, .96, 0, .19, 1.18, 1.1);
    for (const offset of [-.05, 0, .05]) box(steel, s * 3.2 + offset, .96, 0, .018, 1.2, 1.14);

    // Cross sections along the cab: distance, roof height, half-width, chin height.
    const sections = [
      [8.6, 1.66, .65, .32], [8.96, 1.63, .636, .32], [9.19, 1.55, .61, .32],
      [9.48, 1.32, .577, .32], [9.77, 1.03, .515, .34], [9.94, .88, .436, .4],
      [10, .72, .32, .49],
    ] as const;
    const rings = sections.map(([x, top, w, low]) => [
      [-.8*w, low], [.8*w, low], [w, low+.12], [w, top-.13],
      [.84*w, top-.025], [.64*w, top], [-.64*w, top], [-.84*w, top-.025],
      [-w, top-.13], [-w, low+.12],
    ].map(([z,y]) => [s*x, y!, z!] as const));
    for (let i = 1; i <= rings.length; i++) {
      const a = rings[i-1]!, b = rings[i];
      for (let j = 0; j < a.length; j++) {
        const k = (j+1) % a.length;
        const points = b ? [a[j]!, a[k]!, b[k]!, b[j]!] : [a[j]!, a[k]!, [10*s,.6,0]];
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
        g.setIndex(b ? [0,1,2,0,2,3] : [0,1,2]);
        g.computeVertexNormals();
        const screen = i >= 3 && i <= 4 && j >= 4 && j <= 6;
        const trim = j === 3 || j === 7;
        add(g, screen ? black : !b || j <= 1 || j === 9 || trim ? blue : white);
      }
    }
    for (const side of sides) {
      box(black, s*9.96,.683,side*.272,.034,.105,.19);
      box(s > 0 ? 0xfff6cb : 0xff3929, s*9.983,.69,side*.272,.018,.05,.145);
      box(glass, s*8.815,1.225,side*.646,.39,.31,.016);
    }
  }

  for (const [start,end] of [[-8.6,-3.28],[-3.12,3.12],[3.28,8.6]] as const) {
    const x = (start+end)/2, length = end-start;
    box(white,x,.965,0,length,1.05,1.3);
    box(blue,x,.415,0,length,.19,1.26);
    box(blue,x,1.515,0,length,.075,1.3);
    box(white,x,1.587,0,length,.095,1.18);
    box(white,x,1.642,0,length,.036,.94);
    box(steel,x,.274,0,length-2.5,.18,.98);
    for (const s of sides) {
      box(blue,x,.52,s*.652,length,.052,.012);
      box(black,x,1.156,s*.652,length,.443,.012);
      const count = x === 0 ? 9 : 7, pitch = (length-1.52)/count;
      for (let i = 0; i < count; i++) {
        const wx = start+.76+pitch*(i+.5);
        box(glass,wx,1.156,s*.66,pitch-.06,.362,.008);
        box(0x426579,wx,1.304,s*.665,pitch-.068,.036,.006);
      }
      for (const dx of [start+.39,end-.39]) {
        box(navy,dx,.962,s*.658,.568,1.086,.016);
        box(blue,dx,.96,s*.667,.51,1.03,.008);
        box(black,dx,1.165,s*.672,.292,.424,.004);
        box(silver,dx,.416,s*.66,.55,.035,.028);
        box(white,dx+.197,.887,s*.672,.025,.126,.004);
      }
      signs.push(new THREE.PlaneGeometry(2.25,.31).rotateY(s < 0 ? Math.PI : 0).translate(x,.744,s*.656));
      const bogie = x+s*(length/2-.77);
      box(black,bogie,.245,0,1.085,.166,1.08);
      for (const wx of [bogie-.342,bogie+.342]) {
        for (const side of sides) {
          add(new THREE.CylinderGeometry(.16,.16,.116,16).rotateX(Math.PI/2).translate(wx,.16,side*.5),black);
          add(new THREE.CylinderGeometry(.087,.087,.03,12).rotateX(Math.PI/2).translate(wx,.16,side*.565),steel);
        }
      }
      const ac = x+s*1.49;
      box(silver,ac,1.718,0,1.29,.132,.82);
      box(steel,ac,1.786,0,.94,.012,.62);
      for (let n=-5;n<=5;n++) box(silver,ac+n*.082,1.797,0,.026,.012,.64);
    }
  }
  // Folded single-arm collector fits beneath the two-unit clearance.
  box(steel,0,1.69,0,1.15,.06,.68);
  for (const s of sides) {
    box(0xa54431,0,1.79,s*.21,.98,.04,.04,.125);
    box(black,.12,1.903,s*.21,.74,.03,.03,-.15);
  }
  box(steel,-.24,1.972,0,.087,.044,1.06);
  const body = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({
    vertexColors:true, side:THREE.DoubleSide, roughness:.46, metalness:.16,
  }));
  body.castShadow = body.receiveShadow = true;
  train.add(body);
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 144;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#f6fafc';
    ctx.fillRect(0,0,1024,144);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#12489c';
    ctx.font = 'italic bold 64px sans-serif';
    ctx.fillText('वंदे भारत   VANDE BHARAT',512,68,990);
    ctx.font = 'bold 45px sans-serif';
    ctx.fillText('22500    VARANASI   →   DEOGHAR',512,128);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    train.add(new THREE.Mesh(mergeGeometries(signs),new THREE.MeshStandardMaterial({map})));
  }
  return train;
}
