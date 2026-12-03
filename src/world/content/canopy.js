import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { SITE } from '../site.js';
import { GROUP } from '../World.js';
import { signTexture } from '../../gfx/CanvasTextures.js';

const C = SITE.canopy;

// Slim vintage pump: tall white cabinet in two pressed sections, small dark display, nozzle
// holster on the narrow side with the hose looping to the ground (like the reference).
function pump(b, x, z, rotY) {
  b.pushTRS(x, 0.18, z, rotY);
  b.box('metalDark', [0, 0.05, 0], [0.56, 0.1, 0.5], { mode: 'vtx', subdiv: 3 });
  b.box('metalWhite', [0, 0.1 + 0.5, 0], [0.5, 1.0, 0.44], { mode: 'vtx', subdiv: 6 });
  b.box('metalDark', [0, 1.115, 0], [0.506, 0.03, 0.446], { mode: 'vtx', subdiv: 3 });
  b.box('metalWhite', [0, 1.13 + 0.33, 0], [0.5, 0.66, 0.44], { mode: 'vtx', subdiv: 6 });
  b.geometry('metalWhite', new RoundedBoxGeometry(0.53, 0.08, 0.47, 2, 0.03).translate(0, 1.83, 0), { mode: 'vtx' });
  for (const s of [1, -1]) {
    b.box('plasticBlack', [s * 0.252, 1.57, 0], [0.008, 0.17, 0.28], { mode: 'vtx', subdiv: 3 });
    b.box('metalCream', [s * 0.253, 1.32, 0], [0.006, 0.12, 0.3], { mode: 'vtx', subdiv: 2 });
    b.box('plasticBlack', [s * 0.254, 1.32, 0], [0.004, 0.035, 0.2], { mode: 'vtx', subdiv: 2 });
  }
  // holster + nozzle on +z
  b.box('metalDark', [0, 1.28, 0.235], [0.12, 0.2, 0.05], { mode: 'vtx', subdiv: 3 });
  b.box('plasticBlack', [0, 1.3, 0.275], [0.05, 0.17, 0.05], { mode: 'vtx', subdiv: 3 });
  b.box('steel', [0, 1.18, 0.29], [0.022, 0.1, 0.022], { mode: 'vtx', subdiv: 2 });
  const pts = [
    new THREE.Vector3(0, 1.62, 0.23), new THREE.Vector3(0.02, 1.45, 0.34), new THREE.Vector3(0.05, 0.7, 0.4),
    new THREE.Vector3(0.06, 0.2, 0.36), new THREE.Vector3(0.04, 0.35, 0.3), new THREE.Vector3(0, 1.2, 0.3),
  ];
  b.geometry('rubber', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, 0.017, 6, false), { mode: 'vtx' });
  b.pop();
  b.boxCollider([x, 1.0, z], [0.62, 2.0, 0.62]);
}

function barrel(b, x, z, y0 = 0.0, colors = ['metalDark', 'metalWhite']) {
  const r = 0.29, H = 0.88;
  b.cylinder(colors[0], [x, y0, z], r, H * 0.3, { segments: 18, caps: [false, false], subdiv: 3 });
  b.cylinder(colors[1], [x, y0 + H * 0.3, z], r, H * 0.38, { segments: 18, caps: [false, false], subdiv: 3 });
  b.cylinder(colors[0], [x, y0 + H * 0.68, z], r, H * 0.32, { segments: 18, caps: [false, true], subdiv: 3 });
  for (const yy of [0.02, H * 0.33, H * 0.66, H - 0.02]) b.cylinder(colors[0], [x, y0 + yy - 0.015, z], r + 0.012, 0.03, { segments: 18, caps: [false, false], subdiv: 1 });
  // trash inside (dark disc slightly below rim)
  b.cylinder('plasticBlack', [x, y0 + H - 0.12, z], r - 0.02, 0.01, { segments: 14, caps: [false, true], subdiv: 1 });
  b.circleCollider([x, y0, z], r + 0.05, y0, y0 + H);
}

export function buildCanopy(ctx) {
  const { b, mats } = ctx;
  const midX = (C.x0 + C.x1) / 2, midZ = (C.z0 + C.z1) / 2;
  const W = C.x1 - C.x0, D = C.z1 - C.z0;
  // slab: underside (concrete), top (roof)
  b.box('canopyUnder', [midX, C.y0 + C.slab / 2, midZ], [W, C.slab, D], { faces: ['ny'], lm: 9 });
  b.box('roof', [midX, C.y0 + C.slab / 2, midZ], [W, C.slab, D], { faces: ['py'], lm: 2 });
  // fascia band (3 open sides)
  // a deep edge beam: hangs well below the slab, so from outside the canopy reads as a thick dark
  // band hiding most of the soffit (reference)
  const fy0 = C.y0 - 0.45, fy1 = C.y0 + C.fasciaH - 0.2;
  const fh = fy1 - fy0, fc = (fy0 + fy1) / 2, ft = 0.14;
  b.box('metalDark', [C.x1 - ft / 2, fc, midZ], [ft, fh, D + ft * 2], { lm: 10, skip: ['px'] });
  b.box('metalDark', [midX - ft / 2, fc, C.z0 - ft / 2], [W + ft, fh, ft], { lm: 10, skip: ['nz'] });
  b.box('metalDark', [midX - ft / 2, fc, C.z1 + ft / 2], [W + ft, fh, ft], { lm: 10, skip: ['pz'] });
  // branded outer faces
  const brand = signTexture('canopyBrand');
  mats.define('signCanopy', { map: brand, roughness: 0.55, porosity: 0.2, wetRough: 0.15, metalness: 0.2 });
  b.quad('signCanopy', [C.x1 + 0.001, fc, midZ], [0, 0, -1], [0, 1, 0], (D + 0.28) / 2, fh / 2, { mode: 'vtx', subdiv: 2, uvFit: true });
  b.quad('signCanopy', [midX - ft / 2, fc, C.z0 - ft - 0.001], [-1, 0, 0], [0, 1, 0], (W + ft) / 2, fh / 2, { mode: 'vtx', subdiv: 2, uvFit: true });
  b.quad('signCanopy', [midX - ft / 2, fc, C.z1 + ft + 0.001], [1, 0, 0], [0, 1, 0], (W + ft) / 2, fh / 2, { mode: 'vtx', subdiv: 2, uvFit: true });

  // pillars with chipped paint, green base band and Y brackets
  for (const [px, pz] of SITE.pillars) {
    const s = 0.46;
    b.box('pillarGreen', [px, 0.55, pz], [s, 1.1, s], { lm: 24, skip: ['ny', 'py'] });
    b.box('pillarWhite', [px, 1.1 + (C.y0 - 1.1) / 2, pz], [s, C.y0 - 1.1, s], { lm: 20, skip: ['ny', 'py'] });
    b.boxCollider([px, 1, pz], [s + 0.05, 2, s + 0.05]);
    // steel Y-bracket arms
    for (const sx of [-1, 1]) {
      b.pushEuler(px + sx * 0.36, C.y0 - 0.36, pz, 0, 0, sx * 0.75);
      b.box('steel', [0, 0, 0], [0.09, 0.95, 0.12], { mode: 'vtx', subdiv: 3 });
      b.pop();
    }
    b.box('steel', [px, C.y0 - 0.04, pz], [1.55, 0.08, 0.16], { mode: 'vtx', subdiv: 3 });
  }

  // pump islands: plain raised concrete slabs; the slim pump stands beside the pillar on the
  // store side, a barrel in front of the pillar (reference)
  for (let i = 0; i < SITE.islands.length; i++) {
    const [ix, iz] = SITE.islands[i];
    const L = 4.0;
    b.box('curb', [ix - 0.42, 0.09, iz + 0.3], [1.9, 0.18, L], { lm: 16, skip: ['ny'] });
    pump(b, ix - 0.72, iz + 1.3, 0);
    barrel(b, ix + 0.2, iz + 1.98, 0.18, i === 0 ? ['metalDark', 'metalWhite'] : ['metalGreen', 'metalWhite']);
  }
  // barrel on the walkway between the ICE chest and the bench (reference)
  barrel(b, 0.6, 6.45, 0.0, ['metalDark', 'metalWhite']);

  // fluorescent tube fixtures (bare tubes in channel housings)
  const fixtures = [
    [4.5, -8.2, 'dead'], [8.9, -8.2, 'flicker'], [4.5, -2.4, 'on'], [8.9, -2.4, 'on'], [4.5, 3.2, 'on'], [8.9, 3.2, 'on'],
  ];
  for (const [fx, fz, state] of fixtures) {
    const y = C.y0 - 0.06;
    // single bare tube on a slim batten (as in the reference)
    b.box('metalWhite', [fx, y + 0.025, fz], [0.06, 0.035, 1.5], { mode: 'vtx', subdiv: 4 });
    const em = state === 'dead' ? 'plasticWhite' : state === 'flicker' ? 'emTubeFlicker' : 'emTube';
    b.pushEuler(fx, y - 0.02, fz, Math.PI / 2, 0, 0);
    b.cylinder(em, [0, -0.71, 0], 0.016, 1.42, { segments: 8, mode: state === 'dead' ? 'vtx' : 'none', caps: [true, true] });
    b.pop();
    if (state === 'dead') continue;
    // up-spill from the open channel lighting the slab around the fixture
    // bare tubes throw as much light up as down: a bright wash on the slab around each fixture
    ctx.light({ kind: 'tube', a: [fx, y - 0.05, fz - 0.55], b: [fx, y - 0.05, fz + 0.55], color: 0xf2efe4, intensity: 6.0, group: state === 'flicker' ? GROUP.FLICKER_EXT : -1, axis: [0, 1, 0], lambert: 0.35, cone: [-0.25, 0.1], range: 9, soft: 0.65 });
    ctx.light({
      kind: 'tube', a: [fx, y - 0.04, fz - 0.6], b: [fx, y - 0.04, fz + 0.6], color: 0xf2efe4, intensity: 24,
      group: state === 'flicker' ? GROUP.FLICKER_EXT : -1, lambert: 0.3, cone: [-0.6, -0.05], range: 20, soft: 0.3,
      glow: { power: 0.7, exterior: true, down: 0.35, color: 0xeeebe2 },
    });
  }
  // fill: light bounced from the lit concrete back onto the canopy underside, pumps and the
  // storefront (the bake is direct-only). Broad, soft, cosine-weighted emitters near the ground.
  for (const [fx, fz] of [[4.4, -7.2], [8.7, -7.2], [4.4, -1.6], [8.7, -1.6], [4.4, 3.6], [8.7, 3.6]]) {
    ctx.light({ kind: 'point', pos: [fx, 0.55, fz], color: 0x8e8c86, intensity: 26.0, axis: [0, 1, 0], lambert: 1.0, cone: [0.15, 0.45], range: 15, radius: 1.4, soft: 1.6 });
  }
}
