// Site layout (meters). +X = east (toward the highway), -Z = north. Floor level y = 0 everywhere.
// Proportions reconstructed from the reference footage: a short 10 m storefront (solid wall with
// the signs and the lamp at the south end, one big window, a single glass door, a narrow window),
// the gas canopy attached along most of it, and a deep building with the back rooms behind the
// sales floor.
export const SITE = {
  store: { x0: -18.5, x1: 0, z0: -0.4, z1: 9.6, wallT: 0.3, wallH: 4.75, roofY: 4.25, ceilY: 3.0 },
  // sales floor (front) / back rooms (rear): partition wall x in [backX - 0.15, backX]
  backX: -10.0,
  // the back rooms reuse the original layout, rotated a quarter turn behind the sales floor:
  // world = (-oz + bx, y, ox + bz), rotation -90 deg about Y
  backXf: { x: -3.5, z: 9.6, rot: -Math.PI / 2 },
  door: { z0: 2.0, z1: 3.0, h: 2.3 },
  greenDoor: { x0: -3.0, x1: -2.0, h: 2.15 }, // south wall, opens behind the counter
  windows: [[0.0, 2.0], [3.0, 6.0]],
  kneeH: 0.72, windowTop: 2.7,
  canopy: { x0: 0, x1: 10.2, z0: -10.5, z1: 6.4, y0: 3.9, slab: 0.22, fasciaH: 0.75 },
  pillars: [[6.9, -6.2], [6.9, 1.8]],
  islands: [[6.9, -6.2], [6.9, 1.8]],
  road: { x0: 19.9, x1: 27.3, center: 23.6 },
  streetPoleX: 17.0, streetHeadX: 19.2, streetH: 8.6, streetZ0: -8, streetSpacing: 28,
  lot: { x0: -2, x1: 18.3, z0: -30, z1: 34 },
  groundRegion: { x0: -22, z0: -56, x1: 52, z1: 44 },
};

// Map a point / direction from the original back-room frame into the world.
export function backPoint(x, y, z) {
  const T = SITE.backXf;
  return [-z + T.x, y, x + T.z];
}
export function backDir(x, y, z) { return [-z, y, x]; }

// texture tile sizes (meters per repeat)
export const UV = {
  concrete: 4, stucco: 3.2, plaster: 2.5, vct: 1.2192, ceiling: 4.8768, metal: 1.0, wood: 1.6, asphalt: 2.0, groundcover: 6,
};
