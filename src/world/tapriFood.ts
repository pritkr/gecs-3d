import * as THREE from 'three';

const gold = 0xf69e24, crust = 0xa54b19, bread = 0xffe5a9, potato = 0xffcc36;
const leaf = 0x66803a, onion = 0xda6992, cream = 0xfffaf0, iron = 0x302e30;

export function tapriKitchen() {
  const palette = new Map<number, THREE.MeshStandardMaterial>();
  function place(parent: THREE.Group, geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number) {
    let mat = palette.get(color);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({ color, roughness: 0.85 });
      palette.set(color, mat);
    }
    geo.groups.length = 0;
    const part = new THREE.Mesh(geo, mat);
    part.position.set(x, y, z);
    parent.add(part);
    return part;
  }

  function samosa(parent: THREE.Group, x: number, y: number, z: number) {
    place(parent, new THREE.CylinderGeometry(0.009, 0.095, 0.147, 3), gold, x, y+0.0735, z).rotation.y = Math.PI;
    const seam = place(parent, new THREE.BoxGeometry(0.012,0.151,0.009), crust,x+0.013,y+0.074,z+0.026);
    seam.rotation.x = -0.286;
    seam.rotation.z = 0.17;
  }

  function serve(parent: THREE.Group, sx: number, sz: number) {
    const display = new THREE.Group();
    display.position.set(sx, 1.005, sz);
    parent.add(display);
    function box(x:number,y:number,z:number,w:number,h:number,d:number,c:number) {
      return place(display,new THREE.BoxGeometry(w,h,d),c,x,y,z);
    }
    function round(x:number,y:number,z:number,r:number,h:number,c:number,bottom=r) {
      return place(display,new THREE.CylinderGeometry(r,bottom,h,16),c,x,y,z);
    }
    box(-0.78,0.006,0.765,0.85,0.012,0.21,iron);
    for (const x of [-1.11,-0.94,-0.77]) samosa(display,x,0.012,0.78);

    // The long cut edges of both pakoda halves face the customer.
    for (const x of [-0.61,-0.451]) {
      let y = 0.012;
      for (const [h,c] of [[0.009,gold],[0.017,bread],[0.026,potato],[0.017,bread],[0.01,gold]] as const) {
        place(display,new THREE.CylinderGeometry(0.087,0.087,h,3),c,x,y+h/2,0.765).rotation.y = Math.PI;
        y += h;
      }
      for (const dx of [-0.032,0.014,0.035]) round(x+dx,0.051,0.807,0.006,0.009,leaf);
    }

    // Leaf donas with yogurt, tamarind, green chutney, onion and sev.
    for (const x of [-0.21,0.015]) {
      const z = 0.767;
      round(x,0.033,z,0.103,0.066,leaf,0.065);
      round(x,0.067,z,0.092,0.01,crust);
      for (let i=0;i<9;i++) {
        const a = i*2.4;
        round(x+0.058*Math.cos(a),0.075,z+0.058*Math.sin(a),0.029,0.012,i%3===0?leaf:cream);
        box(x+0.04*Math.sin(a),0.082,z+0.04*Math.cos(a),0.016,0.012,0.014,onion).rotation.y=a;
      }
      round(x,0.076,z,0.036,0.01,cream);
      for (let i=0;i<24;i++) {
        const a=i*2.4, radius=0.014+0.011*(i%6);
        box(x+radius*Math.cos(a),0.081,z+radius*Math.sin(a),0.026,0.004,0.005,potato).rotation.y=a*3;
      }
    }

    // Tawa and toast with omelette extending past the crust.
    round(1.31,0.025,0.35,0.155,0.05,iron);
    round(1.31,0.061,0.35,0.204,0.022,iron,0.17);
    box(1.56,0.061,0.35,0.17,0.02,0.037,iron);
    round(1.31,0.079,0.35,0.157,0.014,potato);
    box(1.31,0.096,0.35,0.19,0.02,0.19,crust);
    box(1.31,0.107,0.35,0.163,0.004,0.163,bread);
    for (let i=0;i<16;i++) {
      const a=i*Math.PI/8;
      round(1.31+0.141*Math.cos(a),0.087,0.35+0.141*Math.sin(a),0.009,0.005,i%2?leaf:onion);
    }
    for (const dx of [-0.046,0,0.046]) box(1.31+dx,0.11,0.35,0.009,0.002,0.112,gold);

    // Plain pack and two unlit cigarettes flat on the far right shelf.
    box(1.29,0.599,-0.68,0.068,0.028,0.102,cream);
    box(1.29,0.6,-0.648,0.069,0.028,0.022,iron);
    for (const x of [1.231,1.244]) {
      round(x,0.59,-0.69,0.005,0.067,cream).rotation.x=Math.PI/2;
      round(x,0.59,-0.645,0.005,0.023,gold).rotation.x=Math.PI/2;
    }
  }
  return { serve, samosa };
}
