import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { signTexture } from '../../gfx/CanvasTextures.js';

// Old full-size cargo van parked in front of the store: one continuous rounded body with a
// raked windshield, a short sloping hood, chrome bumpers, windowless rear doors with tall tail
// lamps, dark wheel arches. Vertex-lit.
export function buildVan(ctx) {
  const { b, mats } = ctx;
  const X = 2.85, Z = -0.83, ROT = -0.384; // in front of the north end of the store, nose angled out toward the pumps (reference)
  b.pushTRS(X, 0, Z, ROT);
  const W = 2.0;
  const yB = 0.44;           // body bottom (above the sills)
  const roof = 2.18;         // roof height
  const zWs = -1.2;          // windshield top / roof front
  const zCowl = -1.78;       // windshield base
  const yCowl = 1.36;
  const zNose = -2.78;       // front of the hood
  const zRear = 2.78;
  const put = (mat, geo) => b.geometry(mat, geo, { mode: 'vtx' });
  const rb = (w, h, d, r, seg = 4) => new RoundedBoxGeometry(w, h, d, seg, r);

  // ---- main body: cargo box + cab under one roof
  put('vanPaint', rb(W, roof - yB, zRear - zWs, 0.15, 5).translate(0, (yB + roof) / 2, (zWs + zRear) / 2));
  // cab front below the windshield (cowl / dash)
  put('vanPaint', rb(W - 0.02, yCowl - yB + 0.02, zWs - zCowl + 0.12, 0.1, 4).translate(0, (yB + yCowl) / 2, (zWs + zCowl) / 2 - 0.04));
  // raked windshield wedge: triangular prism between the roof front and the cowl
  {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0); sh.lineTo(zWs - zCowl + 0.02, 0); sh.lineTo(0, roof - yCowl - 0.04); sh.lineTo(0, 0);
    const g = new THREE.ExtrudeGeometry(sh, { depth: W - 0.08, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.035, bevelSegments: 2, steps: 1 });
    // shape x -> world -z (forward), shape y -> up, extrude -> world x
    g.rotateY(Math.PI / 2);
    g.translate(-(W - 0.08) / 2, yCowl, zWs);
    g.computeVertexNormals();
    put('vanPaint', g);
    // windshield glass on the slanted face
    const run = zWs - zCowl, rise = roof - yCowl - 0.04;
    const ang = Math.atan2(run, rise), hyp = Math.hypot(run, rise);
    b.pushEuler(0, yCowl + rise / 2 + (run / hyp) * 0.045, zCowl + run / 2 - (rise / hyp) * 0.045, ang, 0, 0);
    b.box('plasticBlack', [0, 0, 0], [W - 0.26, Math.hypot(run, rise) - 0.14, 0.02], { mode: 'vtx', subdiv: 4 });
    b.pop();
  }
  // front end from one side profile (cowl -> sloping hood -> rounded nose -> grille), extruded
  // across the width with a bevel so every edge is rounded like a pressed-steel van nose
  {
    const fw = W - 0.12;
    // (inset by the 5 cm bevel so the finished surface lands on zNose / yB)
    const n = zNose + 0.05, lo = yB + 0.05;
    const prof = [
      [zCowl + 0.08, lo], [zCowl + 0.08, yCowl - 0.07], [zCowl - 0.18, yCowl - 0.11], [n + 0.3, 1.05],
      [n + 0.09, 1.01], [n + 0.02, 0.96], [n, 0.88], [n, 0.52], [n + 0.06, lo],
    ];
    const sh = new THREE.Shape();
    // shape x = -z (forward), shape y = up
    prof.forEach(([zz, yy], i) => (i ? sh.lineTo(-zz, yy) : sh.moveTo(-zz, yy)));
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: fw, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3, steps: 1, curveSegments: 4 });
    g.rotateY(Math.PI / 2);          // shape x -> world -z, extrude -> world +x
    g.translate(-fw / 2, 0, 0);
    g.computeVertexNormals();
    put('vanPaint', g);
  }
  // grille + headlamps + turn lamps on the front face
  b.box('plasticBlack', [0, 0.78, zNose - 0.01], [1.08, 0.24, 0.02], { mode: 'vtx', subdiv: 5 });
  for (let i = 0; i < 4; i++) b.box('chrome', [0, 0.69 + i * 0.06, zNose - 0.022], [1.06, 0.012, 0.01], { mode: 'vtx', subdiv: 3 });
  for (const s of [-1, 1]) {
    b.box('chrome', [s * 0.72, 0.8, zNose - 0.01], [0.28, 0.18, 0.02], { mode: 'vtx', subdiv: 2 });
    b.box('porcelain', [s * 0.72, 0.8, zNose - 0.022], [0.23, 0.13, 0.006], { mode: 'vtx', subdiv: 2 });
    b.box('plasticRed', [s * 0.9, 0.6, zNose - 0.01], [0.12, 0.06, 0.02], { mode: 'vtx', subdiv: 1 });
  }
  put('chrome', rb(W + 0.06, 0.18, 0.16, 0.05, 2).translate(0, 0.5, zNose - 0.05));
  put('chrome', rb(W + 0.04, 0.17, 0.16, 0.05, 2).translate(0, 0.5, zRear + 0.06));
  // rocker / sills
  put('metalDark', rb(W - 0.08, 0.14, zRear - zNose - 0.6, 0.04, 2).translate(0, 0.4, (zRear + zNose) / 2 + 0.1));

  // ---- cab glass, mirrors, door seams, handles, body crease
  for (const s of [-1, 1]) {
    const sx = s * (W / 2 + 0.003);
    b.box('plasticBlack', [sx, 1.72, -0.85], [0.012, 0.5, 0.7], { mode: 'vtx', subdiv: 4 });             // door window
    // front side glass filling the windshield wedge's side (a real cab has a window here)
    {
      const xg = s * (W / 2 + 0.006);
      const p0 = [xg, yCowl + 0.1, zCowl + 0.16], p1 = [xg, yCowl + 0.1, zWs - 0.03], p2 = [xg, roof - 0.13, zWs - 0.03];
      const tri = new THREE.BufferGeometry();
      const verts = s > 0 ? [...p0, ...p2, ...p1] : [...p0, ...p1, ...p2]; // CCW seen from outside
      tri.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      tri.setAttribute('normal', new THREE.Float32BufferAttribute([s, 0, 0, s, 0, 0, s, 0, 0], 3));
      tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1], 2));
      put('plasticBlack', tri);
    }
    b.box('metalDark', [s * (W / 2 + 0.2), 1.6, -1.42], [0.04, 0.26, 0.17], { mode: 'vtx', subdiv: 3 });   // mirror
    b.box('steel', [s * (W / 2 + 0.1), 1.5, -1.42], [0.18, 0.02, 0.02], { mode: 'vtx', subdiv: 1 });
    b.box('metalDark', [sx, 1.18, -0.47], [0.006, 1.25, 0.012], { mode: 'vtx', subdiv: 4 });             // cab door rear seam
    b.box('metalDark', [sx, 1.18, -1.17], [0.006, 0.8, 0.012], { mode: 'vtx', subdiv: 3 });
    b.box('chrome', [s * (W / 2 + 0.012), 1.32, -0.6], [0.02, 0.03, 0.14], { mode: 'vtx', subdiv: 1 });   // handle
    b.box('metalDark', [sx, 1.22, 0.9], [0.006, 0.012, 3.5], { mode: 'vtx', subdiv: 3 });                 // body crease
  }
  // right-side cargo doors (twin): seams + handle
  b.box('metalDark', [W / 2 + 0.003, 1.25, 0.35], [0.006, 1.6, 0.012], { mode: 'vtx', subdiv: 4 });
  b.box('metalDark', [W / 2 + 0.003, 1.25, -0.35 + 0.02], [0.006, 1.6, 0.012], { mode: 'vtx', subdiv: 4 });
  b.box('chrome', [W / 2 + 0.012, 1.3, 0.25], [0.02, 0.03, 0.14], { mode: 'vtx', subdiv: 1 });

  // ---- rear: windowless twin doors, tall tail lamps, plate
  b.box('metalDark', [0, 1.28, zRear + 0.002], [0.012, 1.58, 0.008], { mode: 'vtx', subdiv: 4 });
  for (const s of [-1, 1]) {
    b.box('metalDark', [s * 0.48, 1.78, zRear + 0.002], [0.74, 0.008, 0.006], { mode: 'vtx', subdiv: 2 });
    b.box('metalDark', [s * 0.48, 0.86, zRear + 0.002], [0.74, 0.008, 0.006], { mode: 'vtx', subdiv: 2 });
    b.box('plasticRed', [s * 0.9, 1.06, zRear + 0.004], [0.13, 0.44, 0.03], { mode: 'vtx', subdiv: 3 });
    b.box('plasticWhite', [s * 0.9, 0.79, zRear + 0.004], [0.13, 0.09, 0.03], { mode: 'vtx', subdiv: 2 });
  }
  b.box('chrome', [0.16, 1.22, zRear + 0.01], [0.14, 0.03, 0.02], { mode: 'vtx', subdiv: 2 });
  if (!mats.custom.plate) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const x = c.getContext('2d'); x.fillStyle = '#e8e4d8'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#1a2a6a'; x.font = 'bold 54px Arial, sans-serif'; x.textAlign = 'center'; x.fillText('7KX 419', 128, 84);
    x.font = 'bold 16px Arial'; x.fillText('HOLLOW COUNTY', 128, 24);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    mats.define('plate', { map: t, roughness: 0.4, porosity: 0.1, wetRough: 0.1 });
  }
  b.quad('plate', [0, 0.74, zRear + 0.15], [1, 0, 0], [0, 1, 0], 0.15, 0.075, { mode: 'vtx', subdiv: 2, uvFit: true });
  // roof antenna
  b.cylinder('steel', [0.72, roof - 0.02, -0.9], 0.006, 0.9, { segments: 4, mode: 'vtx', subdiv: 2 });

  // ---- wheels under dark arches
  const wheelZ = [-1.98, 1.82];
  for (const wz of wheelZ) for (const s of [-1, 1]) {
    const wx = s * (W / 2 - 0.12);
    // arch: dark half-disc just outside the body side, behind the tyre
    b.pushEuler(s * (W / 2 + 0.004), 0.38, wz, 0, 0, s * Math.PI / 2);
    b.cylinder('plasticBlack', [0, -0.006, 0], 0.46, 0.012, { segments: 18, arc: Math.PI, arcStart: s > 0 ? -Math.PI / 2 : Math.PI / 2, mode: 'vtx', caps: [true, true], subdiv: 1 });
    b.pop();
    b.pushEuler(wx, 0.37, wz, 0, 0, Math.PI / 2);
    b.cylinder('rubber', [0, -0.12, 0], 0.37, 0.24, { segments: 22, mode: 'vtx', subdiv: 2 });
    // hubcap on the outer face (local +y maps to world -x on the right side, +x on the left)
    b.cylinder('chrome', [0, s > 0 ? -0.132 : 0.12, 0], 0.19, 0.012, { segments: 18, mode: 'vtx', subdiv: 1 });
    b.cylinder('metalDark', [0, s > 0 ? -0.136 : 0.122, 0], 0.06, 0.014, { segments: 10, mode: 'vtx', subdiv: 1 });
    b.pop();
  }

  // ---- decals (sides)
  const dec = signTexture('vanDecal');
  if (!mats.custom.vanDecal) mats.define('vanDecal', { map: dec, roughness: 0.4, porosity: 0.1, wetRough: 0.08, alphaTest: 0.4 });
  b.quad('vanDecal', [W / 2 + 0.009, 1.45, 1.15], [0, 0, -1], [0, 1, 0], 1.42, 0.36, { mode: 'vtx', subdiv: 6, uvFit: true });
  b.quad('vanDecal', [-W / 2 - 0.009, 1.45, 1.15], [0, 0, 1], [0, 1, 0], 1.42, 0.36, { mode: 'vtx', subdiv: 6, uvFit: true });
  b.pop();
  b.boxCollider([X, 1.1, Z], [W + 0.1, 2.2, zRear - zNose + 0.2]);
  ctx.interact({
    name: 'van', pos: new THREE.Vector3(X - W / 2, 1.5, Z - 0.9), radius: 0.9,
    prompt: () => '[E] LOOK INSIDE',
    action: (g) => g.events?.van?.(),
  });
}
