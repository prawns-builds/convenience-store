import * as THREE from 'three';
import { SITE } from '../site.js';
import { GROUP } from '../World.js';
import { makeFloorMaterial, makeGlassMaterial } from '../matlib.js';
import { buildDoor } from './doors.js';

// Store building: exterior shell, storefront, roof, parapet, chimney, antenna, partitions,
// ceilings and floors. Walls are emitted as boxes with per-face materials so exterior faces
// get stucco (wet/streaked) and interior faces get plaster.

const S = SITE.store;
const BAND = 0.9; // height of the green base band outside

// Emit a box with explicit per-face material/region. faces: { px: [mat, region] | null, ... }
function wbox(b, x0, x1, y0, y1, z0, z1, faces, opts = {}) {
  const pos = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
  const size = [x1 - x0, y1 - y0, z1 - z0];
  for (const f of ['px', 'nx', 'py', 'ny', 'pz', 'nz']) {
    const spec = faces[f];
    if (!spec) continue;
    b.box(spec[0], pos, size, { faces: [f], region: spec[1], lm: spec[2] ?? opts.lm, mode: opts.mode });
  }
  if (opts.collide !== false && y0 < 1.8 && y1 > 0.3) b.boxCollider(pos, size);
}

// Wall running along Z (thickness along X). extSide: 'px' or 'nx'. openings: [{z0,z1,y0,y1}]
function wallZ(b, { x0, x1, z0, z1, y1, extSide, intRegion, intMat = 'plaster', extMat = 'stuccoWall', band = true, openings = [], ext = true, intMat2 = null, intRegion2 = null }) {
  const cuts = [z0, z1];
  for (const o of openings) cuts.push(o.z0, o.z1);
  const zs = [...new Set(cuts)].sort((a, b) => a - b);
  const intSide = extSide === 'px' ? 'nx' : 'px';
  for (let i = 0; i < zs.length - 1; i++) {
    const a = zs[i], c = zs[i + 1];
    if (c - a < 1e-4) continue;
    const op = openings.find((o) => o.z0 <= a + 1e-4 && o.z1 >= c - 1e-4);
    const spans = op ? [[0, op.y0], [op.y1, y1]] : [[0, y1]];
    for (const [ya, yb] of spans) {
      if (yb - ya < 1e-4) continue;
      const pieces = band && ext && ya < BAND && yb > BAND ? [[ya, BAND], [BAND, yb]] : [[ya, yb]];
      for (const [p0, p1] of pieces) {
        const em = ext ? (p1 <= BAND + 1e-4 && band ? 'stuccoBand' : extMat) : intMat2 ?? intMat;
        const er = ext ? 'ext' : intRegion2 ?? intRegion;
        const faces = {};
        faces[extSide] = [em, er];
        faces[intSide] = [intMat, intRegion];
        if (!op) {
          if (a !== z0) faces.nz = [em, er];
          if (c !== z1) faces.pz = [em, er];
        } else {
          if (p1 === op.y0 && op.y0 > 0) faces.py = [em, er];
          if (p0 === op.y1) faces.ny = [em, er];
        }
        wbox(b, x0, x1, p0, p1, a, c, faces);
      }
    }
  }
}

// Wall running along X (thickness along Z)
function wallX(b, { x0, x1, z0, z1, y1, extSide, intRegion, intMat = 'plaster', extMat = 'stuccoWall', band = true, openings = [], ext = true, intMat2 = null, intRegion2 = null }) {
  const cuts = [x0, x1];
  for (const o of openings) cuts.push(o.x0, o.x1);
  const xs = [...new Set(cuts)].sort((a, b) => a - b);
  const intSide = extSide === 'pz' ? 'nz' : 'pz';
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i], c = xs[i + 1];
    if (c - a < 1e-4) continue;
    const op = openings.find((o) => o.x0 <= a + 1e-4 && o.x1 >= c - 1e-4);
    const spans = op ? [[0, op.y0], [op.y1, y1]] : [[0, y1]];
    for (const [ya, yb] of spans) {
      if (yb - ya < 1e-4) continue;
      const pieces = band && ext && ya < BAND && yb > BAND ? [[ya, BAND], [BAND, yb]] : [[ya, yb]];
      for (const [p0, p1] of pieces) {
        const em = ext ? (p1 <= BAND + 1e-4 && band ? 'stuccoBand' : extMat) : intMat2 ?? intMat;
        const er = ext ? 'ext' : intRegion2 ?? intRegion;
        const faces = {};
        faces[extSide] = [em, er];
        faces[intSide] = [intMat, intRegion];
        if (!op) {
          if (a !== x0) faces.nx = [em, er];
          if (c !== x1) faces.px = [em, er];
        } else {
          if (p1 === op.y0 && op.y0 > 0) faces.py = [em, er];
          if (p0 === op.y1) faces.ny = [em, er];
        }
        wbox(b, a, c, p0, p1, z0, z1, faces);
      }
    }
  }
}

// A locked steel door that never opens: static and baked (the wall lamp lights it like the wall
// around it), with a LOCKED interaction. Local +z is the door's outward normal.
function lockedDoor(ctx, { x, z, rotY, w, h, mat, name }) {
  const { b } = ctx;
  b.pushTRS(x, 0, z, rotY);
  b.box(mat, [0, h / 2, 0], [w, h, 0.045], { lm: 28, region: 'ext' });
  for (const sz of [1, -1]) b.box('chrome', [w / 2 - 0.12, 1.02, sz * 0.053], [0.14, 0.025, 0.03], { mode: 'vtx', subdiv: 3, region: sz > 0 ? 'ext' : 'int' });
  b.box('steel', [w / 2 - 0.06, 1.02, 0], [0.06, 0.1, 0.075], { mode: 'vtx', subdiv: 2, region: 'ext' });
  b.box('steel', [-w / 2 + 0.03, 1.75, 0.03], [0.03, 0.12, 0.02], { mode: 'vtx', subdiv: 2, region: 'ext' }); // hinge
  b.box('steel', [-w / 2 + 0.03, 0.4, 0.03], [0.03, 0.12, 0.02], { mode: 'vtx', subdiv: 2, region: 'ext' });
  b.boxCollider([0, h / 2, 0], [w, h, 0.12]);
  b.pop();
  const n = new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
  const pos = new THREE.Vector3(x, 1.25, z).addScaledVector(n, 0.25);
  ctx.interact({ name, pos, radius: Math.max(0.85, w * 0.95), prompt: () => 'LOCKED', action: (g) => { g.audio?.play('locked', pos); g.hud?.subtitle('It\'s locked.'); } });
}

export function buildStore(ctx) {
  const { b, mats } = ctx;
  const T = S.wallT;
  const H = S.wallH;
  const BX = SITE.backX;          // partition face on the sales-floor side
  const BXm = BX - 0.075;         // split line between the sales block and the back block
  const XF = SITE.backXf;
  const CZ = SITE.canopy.z1;      // canopy south edge
  // original back-room frame (the back block below is authored in it and rotated into place)
  const PZ = 6.5, PT = 0.15, OX0 = -10, OZ1 = 15;

  // ------------------------------------------------------------------ floors (planar mapped, ground LM)
  mats.registerShared('floorVCT', makeFloorMaterial(ctx.tex));
  mats.registerShared('floorConc', makeFloorMaterial({ vct: ctx.tex.concrete }, { color: 0x8a8a86, variant: 'conc' }));
  mats.registerShared('glass', makeGlassMaterial({ opacity: 0.1 }));
  mats.registerShared('glassCooler', makeGlassMaterial({ opacity: 0.06, frost: true, color: 0xc8d8e0 }));
  const floorQuad = (mat, x0, x1, z0, z1, region) => b.quad(mat, [(x0 + x1) / 2, 0.0, (z0 + z1) / 2], [1, 0, 0], [0, 0, -1], (x1 - x0) / 2, (z1 - z0) / 2, { mode: 'ground', region, uvScale: mat === 'floorVCT' ? 1.2192 : 4 });
  floorQuad('floorVCT', BXm, 0.02, S.z0 - 0.02, S.z1 + 0.02, 'int');
  // back block: stockroom (concrete) + office/restroom strip along the north wall (tile)
  const divZ = -6.94 + XF.z;
  floorQuad('floorConc', S.x0 - 0.02, BXm, divZ, S.z1 + 0.02, 'back');
  floorQuad('floorVCT', S.x0 - 0.02, BXm, S.z0 - 0.02, divZ, 'back');

  // ------------------------------------------------------------------ exterior walls (sales block)
  const winOpen = SITE.windows.map(([z0, z1]) => ({ z0, z1, y0: SITE.kneeH, y1: SITE.windowTop }));
  const doorOpen = { z0: SITE.door.z0, z1: SITE.door.z1, y0: 0, y1: SITE.windowTop };
  const GD = SITE.greenDoor;
  // front (east) wall: x in [-T, 0]. The storefront under the canopy wears darker weathered
  // paint; the solid south end with the signs and the lamp is the pale stucco.
  const splitZ = Math.max(CZ, SITE.windows[SITE.windows.length - 1][1]);
  wallZ(b, { x0: -T, x1: 0, z0: S.z0, z1: splitZ, y1: H, extSide: 'px', intRegion: 'int', extMat: 'stuccoDark', openings: [...winOpen, doorOpen] });
  wallZ(b, { x0: -T, x1: 0, z0: splitZ, z1: S.z1, y1: H, extSide: 'px', intRegion: 'int' });
  // north + south walls of the sales block
  wallX(b, { x0: BXm, x1: 0, z0: S.z0, z1: S.z0 + T, y1: H, extSide: 'nz', intRegion: 'int', extMat: 'stuccoRear' });
  wallX(b, { x0: BXm, x1: 0, z0: S.z1 - T, z1: S.z1, y1: H, extSide: 'pz', intRegion: 'int', openings: [{ x0: GD.x0, x1: GD.x1, y0: 0, y1: GD.h }] });

  // ------------------------------------------------------------------ back block (rotated original layout)
  b.pushTRS(XF.x, 0, XF.z, XF.rot);
  // (old front wall back section -> south wall of the back block)
  wallZ(b, { x0: -T, x1: 0, z0: PZ + 0.075, z1: OZ1, y1: H, extSide: 'px', intRegion: 'back', intMat: 'plasterBack' });
  // (old west wall back section -> north wall of the back block)
  wallZ(b, { x0: OX0, x1: OX0 + T, z0: PZ + 0.075, z1: OZ1, y1: H, extSide: 'nx', intRegion: 'back', intMat: 'plasterBack', extMat: 'stuccoRear' });
  // (old south wall -> west wall: a high stockroom window and the steel back door)
  wallX(b, { x0: OX0, x1: 0, z0: OZ1 - T, z1: OZ1, y1: H, extSide: 'pz', intRegion: 'back', intMat: 'plasterBack', extMat: 'stuccoRear', openings: [{ x0: -4.2, x1: -3.2, y0: 1.9, y1: 2.5 }, { x0: -2.6, x1: -1.6, y0: 0, y1: 2.15 }] });
  b.quad('glass', [-3.7, 2.2, OZ1 - T / 2], [1, 0, 0], [0, 1, 0], 0.5, 0.3, { mode: 'none', region: 'back' });
  b.box('frame', [-2.1, 2.15 + 0.03, OZ1 + 0.02], [1.12, 0.06, 0.06], { mode: 'vtx', subdiv: 2 });
  b.box('frame', [-2.63, 2.15 / 2, OZ1 + 0.02], [0.06, 2.15, 0.06], { mode: 'vtx', subdiv: 2 });
  b.box('frame', [-1.57, 2.15 / 2, OZ1 + 0.02], [0.06, 2.15, 0.06], { mode: 'vtx', subdiv: 2 });
  // sales floor / back partition with the restroom + stockroom doors
  wallX(b, { x0: OX0 + T, x1: -T, z0: PZ, z1: PZ + PT, y1: S.ceilY, extSide: 'pz', ext: false, intMat: 'plaster', intRegion: 'int', intMat2: 'plasterBack', intRegion2: 'back', band: false,
    openings: [{ x0: -9.25, x1: -8.35, y0: 0, y1: 2.1 }, { x0: -6.2, x1: -5.3, y0: 0, y1: 2.1 }] });
  // restroom / office block divider
  wallZ(b, { x0: -7.0, x1: -6.88, z0: PZ + PT, z1: OZ1 - T, y1: S.ceilY, extSide: 'px', ext: false, intMat: 'plasterBack', intRegion: 'back', band: false,
    openings: [{ z0: 12.0, z1: 12.9, y0: 0, y1: 2.1 }] });
  // restroom/office split
  wallX(b, { x0: OX0 + T, x1: -7.0, z0: 10.4, z1: 10.52, y1: S.ceilY, extSide: 'pz', ext: false, intMat: 'wallTile', intRegion: 'back', intMat2: 'plasterBack', intRegion2: 'back', band: false });
  // door trims
  const trim = (x, z, w, axis, region) => {
    if (axis === 'x') b.box('frame', [x + w / 2, 2.13, z], [w + 0.12, 0.06, PT + 0.04], { mode: 'vtx', subdiv: 1, region });
    else b.box('frame', [x, 2.13, z + w / 2], [0.16, 0.06, w + 0.12], { mode: 'vtx', subdiv: 1, region });
  };
  trim(-9.25, PZ + PT / 2, 0.9, 'x', 'int'); trim(-6.2, PZ + PT / 2, 0.9, 'x', 'int'); trim(-6.94, 12.0, 0.9, 'z', 'back');
  // back ceilings
  const ceilB = (x0, x1, z0, z1) => b.quad('ceilingTile', [(x0 + x1) / 2, S.ceilY, (z0 + z1) / 2], [1, 0, 0], [0, 0, 1], (x1 - x0) / 2, (z1 - z0) / 2, { region: 'back', lm: 14 });
  ceilB(-6.88, -T, PZ + PT, OZ1 - T);
  ceilB(OX0 + T, -7.0, PZ + PT, 10.4);
  ceilB(OX0 + T, -7.0, 10.52, OZ1 - T);
  b.pop();
  // sales floor / back office partition (the bottle shelving stands on its north face)
  const OZ = SITE.officeZ, OD = SITE.officeDoor;
  wallX(b, { x0: BX, x1: -T, z0: OZ, z1: OZ + PT, y1: S.ceilY, extSide: 'pz', ext: false, intMat: 'plaster', intRegion: 'int', intRegion2: 'int', band: false,
    openings: [{ x0: OD.x0, x1: OD.x1, y0: 0, y1: 2.1 }] });
  b.box('frame', [(OD.x0 + OD.x1) / 2, 2.13, OZ + PT / 2], [OD.x1 - OD.x0 + 0.12, 0.06, PT + 0.04], { mode: 'vtx', subdiv: 1, region: 'int' });
  buildDoor(ctx, { kind: 'wood', hinge: [OD.x1, 0, OZ + PT / 2], width: OD.x1 - OD.x0, height: 2.1, axis: 'x', swing: 1, mirror: true, region: 'int', name: 'counterDoor', sign: 'employees' });
  // interior doors (dynamic; authored directly in world space)
  buildDoor(ctx, { kind: 'wood', hinge: [BX - 0.075, 0, 0.35], width: 0.9, height: 2.1, axis: 'z', swing: -1, region: 'int', name: 'restroomDoor', sign: 'restroom' });
  buildDoor(ctx, { kind: 'wood', hinge: [BX - 0.075, 0, 4.3], width: 0.9, height: 2.1, axis: 'z', swing: -1, mirror: true, region: 'int', name: 'stockDoor', sign: 'employees' });
  buildDoor(ctx, { kind: 'wood', hinge: [-12.0 + XF.x, 0, -6.94 + XF.z], width: 0.9, height: 2.1, axis: 'x', swing: -1, mirror: true, region: 'back', name: 'officeDoor' });
  // steel back door (locked) on the west wall
  lockedDoor(ctx, { x: S.x0 + 0.06, z: -2.1 + XF.z, rotY: -Math.PI / 2, w: 1.0, h: 2.15, mat: 'steel', name: 'backDoor' });

  // projecting roof eave / cornice band (the strong dark line along the top of the walls in the
  // reference). The storefront under the canopy slab is skipped.
  {
    const ch = 0.34, co = 0.32, y = H - ch / 2 - 0.02;
    const zf0 = CZ + 0.16; // clear of the canopy fascia
    b.box('concreteDark', [co / 2, y, (zf0 + S.z1 + co) / 2], [co, ch, S.z1 + co - zf0], { lm: 8 });
    b.box('concreteDark', [S.x0 - co / 2, y, (S.z0 + S.z1) / 2], [co, ch, S.z1 - S.z0 + 2 * co], { lm: 8 });
    b.box('concreteDark', [(S.x0 + co) / 2, y, S.z1 + co / 2], [-S.x0 + co, ch, co], { lm: 8 });
    b.box('concreteDark', [S.x0 / 2, y, S.z0 - co / 2], [-S.x0, ch, co], { lm: 8 });
  }
  // parapet cap (metal flashing) on top of walls
  const capH = 0.06;
  const cap = (x0, x1, z0, z1) => b.box('metalDark', [(x0 + x1) / 2, H + capH / 2, (z0 + z1) / 2], [x1 - x0 + 0.06, capH, z1 - z0 + 0.06], { mode: 'vtx', subdiv: 1, skip: ['ny'] });
  cap(-T, 0, S.z0, S.z1); cap(S.x0, S.x0 + T, S.z0, S.z1); cap(S.x0, 0, S.z0, S.z0 + T); cap(S.x0, 0, S.z1 - T, S.z1);
  // roof slab + membrane (only top visible)
  b.box('roof', [(S.x0 + 0) / 2, S.roofY + 0.1, (S.z0 + S.z1) / 2], [Math.abs(S.x0) - 2 * T, 0.2, S.z1 - S.z0 - 2 * T], { faces: ['py'], lm: 4 });
  // inner faces of parapet above roof
  b.box('stuccoRear', [-T - 0.005, (S.roofY + 0.2 + H) / 2, (S.z0 + S.z1) / 2], [0.01, H - S.roofY - 0.2, S.z1 - S.z0 - 2 * T], { faces: ['nx'], lm: 4 });
  b.box('stuccoRear', [S.x0 + T + 0.005, (S.roofY + 0.2 + H) / 2, (S.z0 + S.z1) / 2], [0.01, H - S.roofY - 0.2, S.z1 - S.z0 - 2 * T], { faces: ['px'], lm: 4 });
  b.box('stuccoRear', [S.x0 / 2, (S.roofY + 0.2 + H) / 2, S.z0 + T + 0.005], [-S.x0 - 2 * T, H - S.roofY - 0.2, 0.01], { faces: ['pz'], lm: 4 });
  b.box('stuccoRear', [S.x0 / 2, (S.roofY + 0.2 + H) / 2, S.z1 - T - 0.005], [-S.x0 - 2 * T, H - S.roofY - 0.2, 0.01], { faces: ['nz'], lm: 4 });

  // chimney (brick) + cap just behind the front parapet near the south-east corner (reference),
  // roof vent, AC unit, antenna
  const chX = -0.75, chZ = 8.0;
  b.box('brick', [chX, H + 0.8, chZ], [0.75, 1.6 + 0.6, 0.75], { skip: ['ny'], lm: 10 });
  b.box('metalDark', [chX, H + 1.95, chZ], [0.95, 0.1, 0.95], { mode: 'vtx', subdiv: 1 });
  b.cylinder('steel', [chX, H + 2.0, chZ], 0.12, 0.35, { segments: 10, mode: 'vtx' });
  b.box('metalWhite', [-7.5, S.roofY + 0.2 + 0.45, 3.5], [1.6, 0.9, 1.2], { mode: 'vtx', subdiv: 2 });
  b.box('metalDark', [-7.5, S.roofY + 0.2 + 0.92, 3.5], [1.4, 0.04, 1.0], { mode: 'vtx', subdiv: 1 });
  // antenna mast beside the chimney
  const anX = -1.9, anZ = 7.2;
  b.cylinder('steel', [anX, S.roofY + 0.2, anZ], 0.03, 3.6, { segments: 6, mode: 'vtx', caps: [false, true] });
  for (let i = 0; i < 5; i++) {
    const y = S.roofY + 2.2 + i * 0.32, len = 1.6 - i * 0.22;
    b.pushTRS(anX, y, anZ, 0.4);
    b.box('steel', [0, 0, 0], [len, 0.018, 0.018], { mode: 'vtx', subdiv: 2 });
    b.pop();
  }

  // ------------------------------------------------------------------ storefront glazing
  const fz = (z0, z1, y0, y1) => b.quad('glass', [-0.12, (y0 + y1) / 2, (z0 + z1) / 2], [0, 0, -1], [0, 1, 0], (z1 - z0) / 2, (y1 - y0) / 2, { mode: 'none', region: 'ext' });
  for (const [z0, z1] of SITE.windows) {
    // mullions every ~2m
    const n = Math.max(1, Math.round((z1 - z0) / 2.0));
    for (let i = 0; i < n; i++) {
      const za = z0 + ((z1 - z0) * i) / n, zb = z0 + ((z1 - z0) * (i + 1)) / n;
      fz(za + 0.03, zb - 0.03, SITE.kneeH + 0.04, SITE.windowTop - 0.04);
    }
    for (let i = 0; i <= n; i++) {
      const z = z0 + ((z1 - z0) * i) / n;
      b.box('frame', [-0.12, (SITE.kneeH + SITE.windowTop) / 2, z], [0.1, SITE.windowTop - SITE.kneeH, 0.07], { mode: 'vtx', subdiv: 2 });
    }
    b.box('frame', [-0.12, SITE.kneeH + 0.02, (z0 + z1) / 2], [0.12, 0.05, z1 - z0], { mode: 'vtx', subdiv: 2 });
    b.box('frame', [-0.12, SITE.windowTop - 0.02, (z0 + z1) / 2], [0.12, 0.05, z1 - z0], { mode: 'vtx', subdiv: 2 });
    // window sill outside
    b.box('metalDark', [0.04, SITE.kneeH - 0.015, (z0 + z1) / 2], [0.1, 0.03, z1 - z0], { mode: 'vtx', subdiv: 2 });
    // warm light spilling out through the glass onto the walkway, bench and van (sales-floor
    // circuit: it goes dark with the store)
    // one emitter per glazed section so samples stay dense and the mullions cast shadows
    const wy = SITE.windowTop - SITE.kneeH;
    for (let i = 0; i < n; i++) {
      const za = z0 + ((z1 - z0) * i) / n, zb = z0 + ((z1 - z0) * (i + 1)) / n;
      ctx.light({ kind: 'rect', group: GROUP.STORE, pos: [0.06, SITE.kneeH + wy / 2, (za + zb) / 2], u: [0, 0, 1], v: [0, 1, 0], size: [zb - za - 0.12, wy - 0.1], color: 0xffc48a, intensity: 11.0 * (zb - za), axis: [1, 0, 0], lambert: 1.0, cone: [-0.05, 0.2], range: 11, soft: 0.6 });
    }
  }
  // door frame + transom
  const D = SITE.door;
  b.box('frame', [-0.12, SITE.door.h + 0.03, (D.z0 + D.z1) / 2], [0.12, 0.06, D.z1 - D.z0], { mode: 'vtx', subdiv: 2 });
  b.box('frame', [-0.12, SITE.windowTop / 2, D.z0 + 0.035], [0.12, SITE.windowTop, 0.07], { mode: 'vtx', subdiv: 2 });
  b.box('frame', [-0.12, SITE.windowTop / 2, D.z1 - 0.035], [0.12, SITE.windowTop, 0.07], { mode: 'vtx', subdiv: 2 });
  fz(D.z0 + 0.07, D.z1 - 0.07, SITE.door.h + 0.06, SITE.windowTop - 0.03);
  // entrance: single glass door (CLOSED sign, long pull bar), hinged on the south jamb, opening out
  buildDoor(ctx, { kind: 'glassDouble', hinge: [-0.12, 0, D.z1 - 0.07], width: D.z1 - D.z0 - 0.14, height: SITE.door.h, axis: 'z', swing: 1, mirror: true, region: 'ext', name: 'entrance', chime: true });
  // green steel side door (south face, behind the counter)
  b.box('frame', [(GD.x0 + GD.x1) / 2, GD.h + 0.03, S.z1 + 0.02], [GD.x1 - GD.x0 + 0.12, 0.06, 0.06], { mode: 'vtx', subdiv: 2 });
  b.box('frame', [GD.x0 - 0.03, GD.h / 2, S.z1 + 0.02], [0.06, GD.h, 0.06], { mode: 'vtx', subdiv: 2 });
  b.box('frame', [GD.x1 + 0.03, GD.h / 2, S.z1 + 0.02], [0.06, GD.h, 0.06], { mode: 'vtx', subdiv: 2 });
  lockedDoor(ctx, { x: (GD.x0 + GD.x1) / 2, z: S.z1 - 0.06, rotY: 0, w: GD.x1 - GD.x0, h: GD.h, mat: 'metalGreen', name: 'sideDoor' });

  // rolled shutter housing above storefront
  b.box('headerWood', [0.18, 2.98, (SITE.windows[0][0] + SITE.windows[1][1]) / 2], [0.36, 0.42, SITE.windows[1][1] - SITE.windows[0][0] + 0.2], { lm: 12 });
  b.box('metalDark', [0.05, 3.32, (S.z0 + S.z1) / 2], [0.1, 0.08, S.z1 - S.z0], { mode: 'vtx', subdiv: 1 });

  // store porch: a low dark timber eave along the whole storefront walkway (under the gas canopy
  // and on past it over the signs), on slim posts, with one bare tube. The walkway is lit mostly
  // by the shop windows.
  {
    const px1 = 2.3, py = 3.3, pz0 = S.z0 - 0.1, pz1 = SITE.windows[SITE.windows.length - 1][1] + 0.1;
    b.box('headerWood', [px1 / 2, py + 0.06, (pz0 + pz1) / 2], [px1, 0.12, pz1 - pz0], { lm: 6 });
    b.box('headerWood', [px1 - 0.03, py - 0.08, (pz0 + pz1) / 2], [0.06, 0.28, pz1 - pz0], { lm: 6 });
    // over the solid south section only a narrow drip eave runs on to the corner (reference)
    const ez = S.z1 + 0.1, ew = 0.45;
    b.box('headerWood', [ew / 2, py + 0.25, (pz1 + ez) / 2], [ew, 0.1, ez - pz1], { lm: 6 });
    b.box('headerWood', [ew - 0.03, py + 0.15, (pz1 + ez) / 2], [0.06, 0.22, ez - pz1], { lm: 6 });
    for (const pz of [3.05, 6.05]) {
      b.box('headerWood', [px1 - 0.08, py / 2, pz], [0.12, py, 0.12], { mode: 'vtx', subdiv: 3 });
      b.circleCollider([px1 - 0.08, 0, pz], 0.1, 0, 2);
    }
    const tz = 4.6;
    b.box('metalWhite', [1.5, py - 0.03, tz], [0.06, 0.035, 1.3], { mode: 'vtx', subdiv: 3 });
    b.pushEuler(1.5, py - 0.065, tz, Math.PI / 2, 0, 0);
    b.cylinder('emTube', [0, -0.6, 0], 0.014, 1.2, { segments: 8, mode: 'none', caps: [true, true] });
    b.pop();
    ctx.light({ kind: 'tube', a: [1.5, py - 0.09, tz - 0.55], b: [1.5, py - 0.09, tz + 0.55], color: 0xe4eeff, intensity: 2.5, lambert: 0.4, cone: [-0.6, -0.05], range: 12, soft: 0.25, glow: { power: 0.35, exterior: true, down: 0.3, color: 0xdfe8ff } });
  }

  // downspouts + conduit
  for (const [x, z] of [[0.12, S.z0 + 0.15], [0.12, S.z1 - 0.15]]) {
    b.cylinder('metalDark', [x, 0.05, z], 0.05, H - 0.05, { segments: 8, mode: 'vtx', subdiv: 1 });
    b.box('metalDark', [x, 0.05, z], [0.16, 0.08, 0.12], { mode: 'vtx', subdiv: 1 });
  }
  b.cylinder('steel', [0.05, 0.4, 6.3], 0.018, 3.4, { segments: 6, mode: 'vtx', subdiv: 1 });
  b.box('steel', [0.05, 3.8, 7.95], [0.03, 0.03, 3.3], { mode: 'vtx', subdiv: 1 });

  // ------------------------------------------------------------------ ceilings (drop ceiling, faces down)
  const ceil = (x0, x1, z0, z1, region, mat = 'ceilingTile') => b.quad(mat, [(x0 + x1) / 2, S.ceilY, (z0 + z1) / 2], [1, 0, 0], [0, 0, 1], (x1 - x0) / 2, (z1 - z0) / 2, { region, lm: 14 });
  // sales floor ceiling with 2 missing tiles (open to dark plenum)
  const missing = [[-7.62, -7.01, 3.66, 4.27], [-3.05, -2.44, 5.49, 6.10]];
  const cx0 = BX, cx1 = -T, cz0 = S.z0 + T, cz1 = SITE.officeZ;
  // split ceiling into strips around missing tiles (simple: cut along x at the missing tiles)
  const xsCut = [cx0, cx1];
  for (const m of missing) xsCut.push(m[0], m[1]);
  xsCut.sort((a, b) => a - b);
  for (let i = 0; i < xsCut.length - 1; i++) {
    const xa = xsCut[i], xb = xsCut[i + 1];
    const ms = missing.filter((m) => m[0] <= xa + 1e-3 && m[1] >= xb - 1e-3);
    let zcuts = [cz0, cz1];
    for (const m of ms) zcuts.push(m[2], m[3]);
    zcuts.sort((a, b) => a - b);
    for (let j = 0; j < zcuts.length - 1; j++) {
      const za = zcuts[j], zb = zcuts[j + 1];
      if (ms.some((m) => m[2] <= za + 1e-3 && m[3] >= zb - 1e-3)) continue;
      ceil(xa, xb, za, zb, 'int');
    }
  }
  for (const m of missing) {
    // plenum void: black inward-facing box above the hole
    b.box('emBlack', [(m[0] + m[1]) / 2, S.ceilY + 0.5, (m[2] + m[3]) / 2], [m[1] - m[0], 1.0, m[3] - m[2]], { faces: ['py', 'px', 'nx', 'pz', 'nz'], region: 'int', mode: 'none', flip: true });
  }
  // back office ceiling
  ceil(BX, -T, SITE.officeZ + 0.15, S.z1 - T, 'int');
  // T-bar wall angle trim
  b.box('plasticWhite', [(cx0 + cx1) / 2, S.ceilY - 0.01, cz0 + 0.01], [cx1 - cx0, 0.02, 0.02], { mode: 'vtx', subdiv: 1, region: 'int' });

  // interior baseboards (rubber cove base)
  const base = (x0, x1, z0, z1, region) => b.box('plasticBlack', [(x0 + x1) / 2, 0.05, (z0 + z1) / 2], [x1 - x0, 0.1, z1 - z0], { mode: 'vtx', subdiv: 1, region, skip: ['ny'] });
  // along the partition (between its two doors), the north wall and the south wall
  const zs = S.z1 - T, oz = SITE.officeZ, od = SITE.officeDoor;
  base(BX, BX + 0.012, cz0, 0.35, 'int'); base(BX, BX + 0.012, 1.25, 3.4, 'int'); base(BX, BX + 0.012, 4.3, zs, 'int');
  base(BX, -T, cz0, cz0 + 0.012, 'int');
  base(BX, od.x0, oz - 0.012, oz, 'int'); base(od.x1, -T, oz - 0.012, oz, 'int');
  base(BX, GD.x0, zs - 0.012, zs, 'int'); base(GD.x1, -T, zs - 0.012, zs, 'int');
}
