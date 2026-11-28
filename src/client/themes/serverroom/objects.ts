// Server room theme: the object catalogue.
//
// CONTRACT, do not change: the type names, w, h (footprint in tiles), solid, wall and modes.
// public/assets/room-layout-serverroom.json places these objects and its stations face them.
//   modes 1 = one look · 3 = 0 idle, 1 in use (an engineer works at it), 2 alert (an engineer in ERROR there,
//   or the whole hall at OUTAGE for the types in Theme.alarmObjects)
//   wall: true = decor on the TALL north wall (row 0): drawn flat by `draw`, then sheared onto the wall.
// Every floor object is sculpted in voxels (iso/vox.ts) and gives both views from one model.
//
// The hall of Ariadne (an invented data hall company; logo = a cyan square labyrinth on indigo):
//   break room   coffee counter, vending machine, water cooler, an arcade cabinet, sofa, bistro tables, plants
//   war room     the incident table (live network map in its top), a sofa, a printer
//   cold aisle   two rows of racks face to face over perforated cold-air tiles: compute racks and network racks
//                (patch cords) on the north row, the backs of the south row (fans, power supplies, cable bundles)
//   archive      a tape library (its picker runs along the slots), two storage arrays, two desks
//   hot aisle    the racks that break, a repair bench with an opened server, fire-suppression cylinders
//   NOC          two consoles facing the backbone, the core switch, the UPS
//   north wall   the Ariadne sign, "days without incident", the status wall, a whiteboard; the secure entrance
//                (blastDoor) and the freight lift with its scissor gate (lift)
// LEDs are glowing voxels ('!' colours); they blink by frame, and each placed object starts on its own frame.

import type { ObjDef } from '../../art/objects.ts';
import { hashXY, hline, px, rect, rng, text, textWidth, vline, type G } from '../../art/pixel.ts';
import type { IsoObjDef } from '../../iso/iso-objects.ts';
import { shade, tex, type Tex } from '../../iso/isokit.ts';
import { markingObject, Vox, voxObject, type VoxSpec } from '../../iso/vox.ts';
import { SR } from './palette.ts';

const L = (c: string) => '!' + c;                 // a glowing voxel
const GLASS = 'rgba(150,200,235,0.38)';
const GLASS_HI = 'rgba(214,236,250,0.6)';
const CABLE = SR.cable;

// ─── wiring ─────────────────────────────────────────────────────────────────────
const ISO: Record<string, IsoObjDef> = {};
const STYLE = { outline: 'rgba(6,10,22,0.5)', shadow: [8, 14, 30] as [number, number, number] };
const vox = (type: string, s: VoxSpec): ObjDef => voxObject(ISO, STYLE, type, s);

// ─── flat helpers: logo, words ──────────────────────────────────────────────────
/**
 * Ariadne's labyrinth: concentric squares, each open on alternate sides, a dot in the middle (n odd ≥ 5).
 * `bg` paints the openings (else they stay transparent).
 */
function labyrinth(g: G, x: number, y: number, n: number, c: string, bg?: string) {
  for (let k = 0; 2 * k < n; k += 2) {
    const s = n - 2 * k, x0 = x + k, y0 = y + k;
    if (s <= 1) { px(g, x0, y0, c); break; }
    hline(g, x0, y0, s, c); hline(g, x0, y0 + s - 1, s, c);
    vline(g, x0, y0, s, c); vline(g, x0 + s - 1, y0, s, c);
    const mid = Math.floor(s / 2), gy = (k / 2) % 2 === 0 ? y0 : y0 + s - 1;
    if (bg) px(g, x0 + mid, gy, bg); else g.clearRect(x0 + mid, gy, 1, 1);
  }
}
/** The logo on an indigo plate (for decals); without the plate, the openings show the surface under it. */
const logoTex = (n: number, plate = true) => tex(n + (plate ? 2 : 0), n + (plate ? 2 : 0), (g) => {
  if (plate) rect(g, 0, 0, n + 2, n + 2, SR.indigo);
  labyrinth(g, plate ? 1 : 0, plate ? 1 : 0, n, SR.cyan, plate ? SR.indigo : undefined);
});
/** The 3×5 font at k× scale. */
function bigText(g: G, s: string, x: number, y: number, c: string, k = 2) {
  const w = textWidth(s);
  const t = tex(w, 5, (tg) => text(tg, s, 0, 0, '#fff'));
  const d = t.getContext('2d')!.getImageData(0, 0, w, 5).data;
  for (let j = 0; j < 5; j++) for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3] > 128) rect(g, x + i * k, y + j * k, k, k, c);
}
const textTex = (s: string, c: string) => tex(textWidth(s), 5, (g) => text(g, s, 0, 0, c));

// ─── LEDs ───────────────────────────────────────────────────────────────────────
/** One status LED: steady, blinking (by hash and frame), or the alarm. */
function led(mode: number, f: number, seed: number, calm: string, busy: string = SR.cyan): string {
  const h = hashXY(seed, 3, 11);
  if (mode === 2) return h < 0.6 ? (f % 2 ? L(SR.red) : SR.redD) : h < 0.8 ? L(SR.amber) : SR.rackD;
  if (mode === 1) return ((Math.floor(h * 7) + f) % 3) ? L(busy) : L(calm);
  return h < 0.18 && f % 2 ? SR.rackD : L(calm);
}

// ─── racks ──────────────────────────────────────────────────────────────────────
// Units stacked in a rack, top down, with their height in px (1 U ≈ 3 px).
type Unit = 'srv1' | 'srv2' | 'blank' | 'switch' | 'patch' | 'disks' | 'gap';
const UNIT_H: Record<Unit, number> = { srv1: 3, srv2: 6, blank: 3, switch: 3, patch: 3, disks: 9, gap: 3 };
const COMPUTE: Unit[] = ['switch', 'blank', 'srv1', 'srv1', 'srv2', 'srv1', 'srv2', 'gap', 'srv1', 'srv1', 'srv2', 'blank', 'disks'];
const NETWORK: Unit[] = ['patch', 'switch', 'blank', 'patch', 'switch', 'gap', 'patch', 'switch', 'blank', 'srv1', 'srv2', 'gap', 'srv1'];
const RACK_Z0 = 3, RACK_TOP = 49;          // units fill z 3..48, under the header

type Row = (z: number, p: string | ((x: number) => string), x0?: number, x1?: number) => void;

/** A rack cabinet 16 px wide: its front on the south face (y = 14) or, `rear`, its back there. */
function rackModel(units: Unit[], mode: number, f: number, seed: number, rear: boolean, cords = false): Vox {
  const v = new Vox(16, 16, 54);
  // casters, body, roof with the yellow fibre tray dropping in, front posts, header and kick plate
  for (const [x, y] of [[2, 2], [12, 2], [2, 12], [12, 12]]) v.box(x, y, 0, 2, 2, 1, SR.rackD);
  v.box(1, 1, 1, 14, 13, 51, SR.rack);
  v.box(1, 1, 52, 14, 14, 1, SR.rackL);
  v.box(5, 4, 53, 6, 3, 1, SR.tray);
  v.box(1, 14, 1, 1, 1, 51, SR.rackD); v.box(14, 14, 1, 1, 1, 51, SR.rackD);
  v.box(2, 14, RACK_TOP, 12, 1, 3, SR.rackD);
  v.box(2, 14, 1, 12, 1, 2, SR.rackD);
  v.set(3, 14, RACK_TOP + 1, L(mode === 2 ? (f % 2 ? SR.red : SR.amber) : SR.cyan));
  for (let z = 6; z < 46; z += 2) v.set(14, 4, z, SR.rackL);                 // vent strip on the side panel
  const row: Row = (zz, p, x0 = 2, x1 = 13) => { for (let x = x0; x <= x1; x++) v.set(x, 14, zz, typeof p === 'string' ? p : p(x)); };
  const pulled = mode === 1 && !rear ? units.indexOf('srv2') : -1;
  let top = RACK_TOP - 1;
  units.forEach((u, i) => {
    const h = UNIT_H[u], s = seed * 31 + i * 7;
    if (top - h + 1 < RACK_Z0) return;
    if (rear) rearUnit(v, u, top, h, mode, f, s, row);
    else if (u === 'gap') row(top - 1, SR.rackD);
    else if (u === 'blank') { row(top, SR.bezelL); row(top - 1, SR.bezel); row(top - 2, SR.rackD); }
    else if (u === 'srv1') {
      row(top, SR.bezelL); row(top - 1, (x) => (x < 9 && x % 2 ? SR.rackD : SR.bezel)); row(top - 2, SR.rackD);
      v.set(12, 14, top - 1, led(mode, f, s, SR.green)); v.set(13, 14, top - 1, led(mode, f + 1, s + 1, SR.green, SR.blue));
    } else if (u === 'srv2') {
      for (let k = 0; k < h - 1; k++) row(top - k, k === 0 ? SR.bezelL : SR.bezel);
      row(top - h + 1, SR.rackD);
      for (let b = 0; b < 4; b++) {                       // four drive bays, a LED under each
        for (let k = 1; k < 4; k++) v.set(3 + b * 2, 14, top - k, SR.rackL);
        v.set(3 + b * 2, 14, top - 4, led(mode, f + b, s + b, SR.green));
      }
      v.set(12, 14, top - 1, led(mode, f, s + 9, SR.green, SR.blue));
      v.set(13, 14, top - 1, L(mode === 2 ? SR.red : SR.green));
      if (i === pulled) {                                // an engineer has this one out on its rails
        v.box(2, 15, top - h + 2, 12, 3, h - 2, SR.steel);
        v.box(3, 15, top - h + 3, 10, 2, h - 3, SR.rackL);
        v.box(2, 17, top - h + 2, 12, 1, h - 2, SR.bezelL);
        v.set(12, 17, top - 1, L(SR.cyan));
      }
    } else if (u === 'switch') {
      row(top, SR.rackL); row(top - 1, (x) => (x % 2 ? SR.rackD : SR.steelD)); row(top - 2, SR.rackL);
      for (let x = 2; x <= 13; x += 2) v.set(x, 14, top, led(mode, f + x, s + x, SR.green, SR.amber));
    } else if (u === 'patch') {
      row(top, SR.rackD); row(top - 1, (x) => (x % 2 ? SR.steelL : SR.rackD)); row(top - 2, SR.rackD);
      if (cords) for (let x = 3; x <= 12; x += 2) {        // patch cords loop down to the cable managers
        const c = CABLE[(x + i * 2) % CABLE.length], side = x < 8 ? 1 : 14, drop = 3 + ((x * 3 + i) % 5);
        v.line(x, 15, top - 1, x, 15, top - 1 - drop, c);
        v.line(x, 15, top - 1 - drop, side, 15, top - 3 - drop, c);
      }
    } else if (u === 'disks') {
      for (let k = 0; k < h; k++) row(top - k, k === 0 || k === h - 1 ? SR.bezelL : (x) => (x % 2 ? SR.bezel : SR.rackL));
      for (let x = 2; x <= 13; x++) v.set(x, 14, top - h + 2, led(mode, f + x, s + x * 3, SR.green, SR.cyan));
    }
    top -= h;
  });
  if (cords) for (const x of [1, 14]) v.box(x, 15, 4, 1, 1, 44, SR.rackD);
  if (rear) {
    // the cable bundle down the left, the PDU strip on the right
    for (let z = 4; z < 48; z++) for (let x = 2; x <= 4; x++) v.set(x, 15, z, CABLE[(x * 5 + Math.floor(z / 4)) % CABLE.length]);
    v.box(12, 15, 4, 2, 1, 44, SR.rackD);
    for (let z = 7; z < 46; z += 4) v.set(13, 15, z, L(mode === 2 && f % 2 ? SR.red : SR.blue));
  }
  return v;
}

/** The back of a unit: power supply with its LED, a fan, a cord into the bundle, a power cord to the PDU. */
function rearUnit(v: Vox, u: Unit, top: number, h: number, mode: number, f: number, s: number, row: Row) {
  if (u === 'gap' || u === 'blank') { row(top - 1, SR.rackD, 5, 11); return; }
  for (let k = 0; k < h; k++) row(top - k, k === 0 ? SR.rackL : (x) => (x >= 9 && x <= 11 && k % 2 ? SR.rackD : SR.bezel), 5, 11);
  v.set(10, 14, top - 1, led(mode, f, s, SR.green));
  if (h >= 6) { v.set(6, 14, top - 2, SR.rackD); v.set(7, 14, top - 3, SR.rackD); v.set(6, 14, top - 3, SR.steelD); }
  v.line(5, 15, top - 1, 3, 15, top - 2, CABLE[s % CABLE.length]);
  v.set(12, 15, top - 1, SR.rackD);
}

const RACK_GLOW = [
  { x: 8, y: 16, z: 26, r: 14, color: SR.cyan, modes: [1] },
  { x: 8, y: 16, z: 26, r: 18, color: SR.red, modes: [2], pulse: 2 },
];

const srRack = vox('srRack', {
  w: 1, h: 1, top: 40, modes: 3, label: 'COMPUTE RACK', frames: 4, fps: 3, H: 54, glow: RACK_GLOW,
  shadow: [0, 1, 16, 16, 0.25],
  model: (mode, f) => rackModel(COMPUTE, mode, f, 1, false),
});
const srNetRack = vox('srNetRack', {
  w: 1, h: 1, top: 40, modes: 3, label: 'NETWORK RACK', frames: 4, fps: 4, H: 54, glow: RACK_GLOW,
  shadow: [0, 1, 16, 16, 0.25],
  model: (mode, f) => rackModel(NETWORK, mode, f, 2, false, true),
});
const srRackRear = vox('srRackRear', {
  w: 1, h: 1, top: 40, modes: 3, label: 'RACK (REAR)', frames: 4, fps: 2, H: 54,
  glow: [{ x: 8, y: 16, z: 26, r: 18, color: SR.red, modes: [2], pulse: 2 }],
  shadow: [0, 1, 16, 16, 0.25],
  model: (mode, f) => rackModel(COMPUTE, mode, f, 3, true),
});

// ─── storage and the archive ────────────────────────────────────────────────────
const srStorage = vox('srStorage', {
  w: 2, h: 1, top: 40, modes: 3, label: 'STORAGE ARRAY', frames: 4, fps: 4, H: 54,
  glow: [{ x: 16, y: 16, z: 30, r: 20, color: SR.cyan, modes: [1] }, { x: 16, y: 16, z: 30, r: 22, color: SR.red, modes: [2], pulse: 2 }],
  shadow: [0, 1, 32, 16, 0.25],
  model: (mode, f) => {
    const v = new Vox(32, 16, 54);
    v.box(1, 1, 0, 30, 13, 52, SR.rackL);
    v.box(1, 1, 52, 30, 14, 1, SR.bezelL);
    v.box(1, 14, 0, 30, 1, 52, SR.rack);
    // two columns of drive shelves, a LED per drive (failed drives at an alert)
    for (let col = 0; col < 2; col++) for (let sh = 0; sh < 4; sh++) {
      const x0 = 3 + col * 14, z0 = 8 + sh * 10;
      for (let x = 0; x < 12; x++) for (let k = 0; k < 8; k++) v.set(x0 + x, 14, z0 + k, k === 7 ? SR.bezelL : x % 2 ? SR.bezel : SR.rackL);
      for (let x = 0; x < 12; x += 2) {
        const s = col * 100 + sh * 10 + x;
        const failed = mode === 2 && hashXY(s, 1, 5) < 0.35;
        v.set(x0 + x, 14, z0 + 1, failed ? (f % 2 ? L(SR.red) : L(SR.amber)) : led(mode === 2 ? 0 : mode, f + x, s, SR.green, SR.cyan));
      }
    }
    // the controller: a small LCD and the logo
    v.box(11, 15, 48, 10, 1, 3, SR.rackD);
    for (let x = 12; x < 20; x++) v.set(x, 15, 49, mode === 2 ? (x % 2 && f % 2 ? L(SR.red) : SR.redD) : x < 14 + ((f * 2) % 6) ? L(SR.cyan) : L(SR.cyanD));
    v.decal('south', 2, 15, 51, logoTex(5));
    return v;
  },
});

/** The tape library: a long cabinet, cartridges behind a window, the picker running along them. */
const srTapeLib = vox('srTapeLib', {
  w: 4, h: 1, top: 44, modes: 3, label: 'TAPE LIBRARY', frames: 8, fps: 3, H: 58,
  glow: [{ x: 30, y: 16, z: 30, r: 26, color: SR.cyanL, modes: [0, 1] }, { x: 30, y: 16, z: 30, r: 28, color: SR.red, modes: [2], pulse: 2 }],
  shadow: [0, 1, 64, 16, 0.25],
  model: (mode, f) => {
    const v = new Vox(64, 16, 58);
    v.box(1, 1, 0, 62, 13, 56, SR.wall);
    v.box(1, 1, 56, 62, 14, 1, SR.wallD);
    v.box(1, 14, 0, 62, 1, 4, SR.rack);
    // the window: a dark bay, columns of slots with coloured labels, glints on the glass
    v.box(4, 13, 10, 44, 1, 40, SR.rackD);
    const r = rng(7);
    for (let c = 0; c < 10; c++) for (let s = 0; s < 9; s++) {
      const x = 6 + c * 4, z = 12 + s * 4;
      v.box(x, 13, z, 3, 1, 3, SR.rack);
      const n = r();
      v.set(x + 1, 14, z + 1, n < 0.15 ? SR.rackD : n < 0.4 ? CABLE[1] : n < 0.6 ? SR.white : n < 0.8 ? CABLE[0] : CABLE[3]);
    }
    // the picker: a carriage on its rail, at a column given by the frame (parked when idle)
    v.box(4, 14, 49, 44, 1, 1, SR.steelD);
    const col = mode === 0 ? 0 : [0, 2, 5, 7, 9, 6, 3, 1][f];
    const px0 = 5 + col * 4, pz = mode === 0 ? 30 : 16 + ((f * 5) % 28);
    v.box(px0, 14, 11, 1, 1, 38, SR.steel);
    v.box(px0 - 1, 15, pz, 4, 1, 4, mode === 2 ? SR.redD : SR.indigoL);
    v.set(px0 + 1, 15, pz + 2, L(mode === 2 ? SR.red : SR.cyan));
    for (let x = 4; x < 48; x++) for (let z = 10; z < 50; z++) if ((x + z) % 23 === 0) v.set(x, 15, z, GLASS_HI);
    // the control panel on the right: screen, the logo, a label, door handles
    v.box(51, 14, 30, 9, 1, 12, SR.rack);
    for (let k = 0; k < 4; k++) {
      const w = mode === 2 ? (f % 2 ? 7 : 0) : 2 + ((k * 3 + f) % 6);
      for (let x = 0; x < w; x++) v.set(52 + x, 15, 39 - k * 2, L(mode === 2 ? SR.red : k ? SR.cyan : SR.green));
    }
    v.decal('south', 51, 15, 54, logoTex(7));
    v.decal('south', 6, 15, 8, textTex('TAPE LIBRARY', SR.indigo));
    for (const x of [52, 57]) v.box(x, 15, 6, 2, 1, 10, SR.steel);
    return v;
  },
});

const srShelf = vox('srShelf', {
  w: 1, h: 1, top: 30, modes: 1, label: 'SPARES SHELF', H: 40, shadow: [1, 2, 14, 13],
  model: () => {
    const v = new Vox(16, 16, 41);
    for (const x of [1, 14]) for (const y of [2, 13]) v.box(x, y, 0, 1, 1, 40, SR.steelD);
    for (const z of [2, 14, 26, 38]) v.box(1, 2, z, 14, 12, 1, SR.steel);
    // cardboard boxes, a cable reel, drive cases
    v.box(2, 4, 3, 6, 8, 6, SR.woodL); v.box(2, 4, 9, 6, 8, 1, SR.wood); v.decal('south', 3, 11, 7, textTex('HDD', SR.indigo));
    v.box(9, 5, 3, 5, 6, 4, SR.woodL);
    v.cylY(7.5, 20.5, 4, 8, 5, (x, _y, z) => (Math.hypot(x + 0.5 - 7.5, z + 0.5 - 20.5) < 2 ? SR.rackD : CABLE[1]));
    for (let i = 0; i < 4; i++) v.box(2 + i * 3, 4, 27, 2, 9, 7, i % 2 ? SR.rack : SR.bezelL);
    return v;
  },
});

// ─── desks and consoles ─────────────────────────────────────────────────────────
/** One monitor screen (10 × 7 px): code, a graph or hosts; red at an alert. */
function screenTex(kind: number, mode: number, f: number): Tex {
  return tex(10, 7, (g) => {
    rect(g, 0, 0, 10, 7, SR.rackD);
    rect(g, 1, 1, 8, 5, mode === 2 ? '#3a0b12' : mode === 1 ? '#0b1a33' : '#0d1420');
    if (mode === 0) { px(g, 2, 2, '#22324a'); return; }
    if (mode === 2) { if (f % 2) text(g, '!', 4, 1, SR.red); else hline(g, 1, 3, 8, SR.red); return; }
    if (kind === 0) for (let k = 0; k < 2; k++) hline(g, 1 + ((k + f) % 2), 2 + k * 2, 2 + ((k * 3 + f) % 6), k ? SR.cyan : SR.white);
    else if (kind === 1) for (let x = 1; x < 9; x++) px(g, x, 4 - Math.round(1.6 * Math.sin((x + f * 1.3) * 0.9)), SR.green);
    else for (let i = 0; i < 6; i++) px(g, 2 + (i % 3) * 3, 2 + Math.floor(i / 3) * 2, (i + f) % 5 === 0 ? SR.amber : SR.cyan);
  });
}

const srDesk = vox('srDesk', {
  w: 2, h: 1, top: 18, modes: 3, label: 'DESK', frames: 6, fps: 4, H: 30,
  glow: [{ x: 16, y: 4, z: 23, r: 22, color: SR.cyan, modes: [1] }, { x: 16, y: 4, z: 23, r: 22, color: SR.red, modes: [2], pulse: 2 }],
  shadow: [0, 2, 32, 13],
  model: (mode, f) => {
    const v = new Vox(32, 16, 31);
    v.box(1, 3, 0, 3, 11, 12, SR.steelD); v.box(28, 3, 0, 3, 11, 12, SR.steelD);
    v.box(4, 3, 4, 24, 2, 8, SR.steel);
    v.box(0, 2, 12, 32, 13, 2, (_x, y, z) => (z === 12 ? SR.steelD : y === 14 ? SR.whiteD : SR.white));
    for (let i = 0; i < 3; i++) {                         // three monitors facing the engineer (south)
      const x = 1 + i * 10;
      v.box(x + 4, 4, 14, 2, 2, 3, SR.rack);
      v.box(x, 3, 17, 10, 2, 8, SR.rack);
      v.decal('south', x, 4, 24, screenTex(i, mode, f), true);
    }
    v.box(6, 9, 14, 9, 3, 1, SR.plasticD);             // keyboard, mouse, a mug
    v.box(18, 10, 14, 2, 2, 1, SR.plasticD);
    v.cylZ(27.5, 11.5, 14, 3, 1.4, SR.white);
    v.set(27, 11, 16, SR.indigo);
    return v;
  },
});

/** The NOC consoles: the engineers sit on the north side and face the backbone; we see the backs of the screens. */
const srNocDesk = vox('srNocDesk', {
  w: 4, h: 1, top: 22, modes: 3, label: 'NOC CONSOLE', frames: 4, fps: 4, H: 32,
  glow: [{ x: 32, y: 6, z: 26, r: 30, color: SR.cyan, modes: [1] }, { x: 32, y: 10, z: 22, r: 32, color: SR.red, modes: [2], pulse: 2 }],
  shadow: [0, 2, 64, 14],
  model: (mode, f) => {
    const v = new Vox(64, 16, 33);
    v.box(0, 4, 0, 64, 11, 2, SR.rackD);
    v.box(0, 3, 2, 64, 13, 11, SR.indigo);
    // the front facing the camera: a link-status strip running along it, the logo, the name
    for (let x = 0; x < 64; x++) {
      const on = mode === 2 ? f % 2 === 0 : ((x >> 1) + f * 3) % 9 < (mode === 1 ? 4 : 2);
      v.set(x, 15, 4, on ? L(mode === 2 ? SR.red : SR.cyan) : mode === 2 ? SR.redD : SR.indigoD);
    }
    v.decal('south', 3, 15, 11, logoTex(5));
    v.decal('south', 12, 15, 10, textTex('NOC', SR.cyanL));
    v.box(0, 2, 13, 64, 14, 1, SR.whiteD);
    v.box(0, 2, 13, 64, 1, 1, SR.white);
    // screens on arms, their backs to us, a lit edge on top; keyboards on the engineers' side
    for (let i = 0; i < 4; i++) {
      const x = 2 + i * 16;
      v.box(x + 5, 9, 14, 2, 2, 3, SR.steelD);
      v.box(x, 8, 17, 12, 2, 10, SR.rackL);
      v.box(x, 7, 17, 12, 1, 10, mode === 2 ? L(SR.redD) : mode === 1 ? L('#123c66') : '#16202e');
      v.box(x, 7, 27, 12, 3, 1, mode === 2 ? L(SR.red) : mode === 1 ? L(SR.cyan) : SR.bezelL);
      v.set(x + 10, 10, 18, led(mode, f + i, 40 + i, SR.green));
      v.box(x + 2, 3, 14, 8, 3, 1, SR.plasticD);
    }
    return v;
  },
});

/** The core switch: a modular chassis full of line cards, fibre jumpers looping down to a tray. */
const srCore = vox('srCore', {
  w: 2, h: 1, top: 40, modes: 3, label: 'CORE SWITCH', frames: 4, fps: 5, H: 52,
  glow: [{ x: 16, y: 16, z: 28, r: 20, color: SR.cyan, modes: [1] }, { x: 16, y: 16, z: 28, r: 22, color: SR.red, modes: [2], pulse: 2 }],
  shadow: [0, 1, 32, 16, 0.25],
  model: (mode, f) => {
    const v = new Vox(32, 16, 53);
    v.box(1, 1, 0, 30, 13, 51, SR.rack);
    v.box(1, 1, 51, 30, 14, 1, SR.rackL);
    v.box(3, 14, 8, 26, 1, 38, SR.rackD);
    for (let c = 0; c < 8; c++) {                         // eight line cards: ports and LEDs
      const z = 42 - c * 4;
      for (let x = 4; x < 28; x++) v.set(x, 14, z, x % 2 ? SR.steelD : SR.bezel);
      for (let x = 4; x < 28; x += 3) v.set(x, 14, z + 1, led(mode, f + x + c, c * 40 + x, SR.green, SR.amber));
    }
    for (let x = 5; x < 28; x += 3) {
      const z = 42 - ((x * 7) % 8) * 4;
      v.line(x, 15, z, x, 16, 4, x % 2 ? SR.tray : SR.cyanD);
    }
    v.box(3, 15, 2, 26, 2, 2, SR.trayD);
    v.decal('south', 3, 15, 50, logoTex(5));
    v.decal('south', 12, 15, 49, textTex('CORE', SR.cyan));
    return v;
  },
});

const srUps = vox('srUps', {
  w: 2, h: 1, top: 34, modes: 1, label: 'UPS', frames: 4, fps: 1, H: 46,
  glow: [{ x: 22, y: 16, z: 36, r: 8, color: SR.green }], shadow: [0, 1, 32, 16, 0.25],
  model: (_m, f) => {
    const v = new Vox(32, 16, 47);
    v.box(1, 1, 0, 14, 13, 46, SR.steelL); v.box(16, 1, 0, 15, 13, 46, SR.steelL);
    v.box(1, 14, 0, 30, 1, 2, SR.rack);
    for (const x0 of [1, 16]) for (let z = 4; z < 30; z += 2) for (let x = x0 + 2; x < x0 + 12; x++) v.set(x, 14, z, SR.steel);
    // the display: battery bars filling up, a green LED, the high-voltage mark
    v.box(19, 14, 33, 10, 1, 7, SR.rackD);
    for (let k = 0; k < 4; k++) for (let x = 0; x < 2; x++) v.set(20 + k * 2 + x, 15, 35, k <= f ? L(SR.green) : SR.greenD);
    v.decal('south', 20, 15, 39, textTex('UPS', SR.cyan));
    v.set(27, 15, 36, L(SR.green));
    v.decal('south', 5, 15, 40, tex(5, 7, (g) => { rect(g, 0, 0, 5, 7, SR.amber); for (const [x, y] of [[2, 1], [1, 2], [2, 3], [3, 3], [2, 4], [2, 5]]) px(g, x, y, SR.ink); }));
    return v;
  },
});

/** Precision cooling: a tall cabinet, a big grille, the temperature on its display, chill out of the top. */
const srCrac = vox('srCrac', {
  w: 2, h: 1, top: 36, modes: 1, label: 'COOLING UNIT', frames: 4, fps: 3, H: 48,
  glow: [{ x: 16, y: 16, z: 40, r: 10, color: SR.cold }], shadow: [0, 1, 32, 16, 0.25],
  model: (_m, f) => {
    const v = new Vox(32, 16, 49);
    v.box(1, 1, 0, 30, 13, 47, SR.white);
    v.box(1, 1, 47, 30, 14, 1, SR.whiteD);
    v.box(1, 14, 0, 30, 1, 2, SR.steelD);
    for (let z = 5; z < 30; z += 2) for (let x = 4; x < 28; x++) v.set(x, 14, z, SR.steel);
    v.box(4, 14, 33, 12, 1, 8, SR.rackD);
    v.decal('south', 5, 15, 39, textTex(['21C', '21C', '22C', '21C'][f], SR.cyan));
    v.set(14, 15, 35, L(SR.cold));
    v.decal('south', 20, 15, 40, logoTex(5));
    for (let x = 4; x < 28; x += 4) v.set(x, 14, 44, L(SR.cold));
    return v;
  },
});

// ─── the hot aisle ──────────────────────────────────────────────────────────────
const srBench = vox('srBench', {
  w: 2, h: 1, top: 22, modes: 3, label: 'REPAIR BENCH', frames: 4, fps: 6, H: 34,
  glow: [{ x: 14, y: 8, z: 20, r: 12, color: SR.ledW, modes: [0, 1] }, { x: 12, y: 8, z: 18, r: 22, color: SR.hot, modes: [2], pulse: 3 }],
  shadow: [0, 2, 32, 13],
  model: (mode, f) => {
    const v = new Vox(32, 16, 35);
    for (const x of [1, 28]) v.box(x, 3, 0, 3, 11, 13, SR.steelD);
    v.box(4, 12, 2, 24, 1, 9, SR.steel);
    v.box(0, 2, 13, 32, 13, 1, SR.steelL);
    v.box(1, 3, 14, 30, 11, 1, SR.indigo);                // anti-static mat
    // a server on its back, lid off: board, memory, cables, the heatsink (glowing when it fails)
    v.box(3, 4, 15, 18, 9, 3, SR.steel);
    v.box(4, 5, 17, 16, 7, 1, mode === 2 ? '#3c1a14' : '#173a2a');
    for (let k = 0; k < 4; k++) v.box(5 + k * 2, 5, 18, 1, 7, 1, SR.rackD);
    for (let k = 0; k < 3; k++) v.box(14, 6 + k * 2, 18, 4, 1, 1, CABLE[k]);
    v.box(11, 7, 18, 3, 3, 2, mode === 2 ? (f % 2 ? L('#ffb347') : L(SR.hot)) : SR.steelL);
    // a screwdriver, a drive, the lamp on its arm
    v.line(23, 6, 15, 28, 8, 15, SR.cyan); v.box(23, 6, 15, 2, 1, 1, SR.rackD);
    v.box(23, 10, 15, 4, 3, 1, SR.bezelL);
    v.box(29, 3, 14, 2, 2, 1, SR.rack);
    v.line(30, 4, 15, 30, 4, 28, SR.steelD); v.line(30, 4, 28, 22, 7, 31, SR.steelD);
    v.box(20, 6, 29, 4, 3, 2, SR.rack); v.set(21, 7, 28, L(SR.ledW));
    return v;
  },
});

const srGas = vox('srGas', {
  w: 1, h: 1, top: 26, modes: 1, label: 'FIRE SUPPRESSION', H: 36, shadow: [1, 2, 14, 12, 0.22],
  model: () => {
    const v = new Vox(16, 16, 37);
    for (const cx of [5, 11]) {
      v.cylZ(cx, 8, 0, 30, 3.2, (_x, _y, z) => (z >= 22 && z <= 23 ? SR.white : SR.red));
      v.cylZ(cx, 8, 30, 2, 2, SR.red);
      v.box(cx - 1, 7, 32, 2, 2, 2, SR.steel);
      v.set(cx, 11, 26, SR.white); v.set(cx, 11, 27, SR.green);
    }
    v.line(5, 8, 34, 11, 8, 34, SR.steelD); v.line(8, 8, 34, 8, 1, 36, SR.steelD);
    v.box(2, 12, 12, 12, 1, 2, SR.steelD);
    return v;
  },
});

const srCrashCart = vox('srCrashCart', {
  w: 1, h: 1, top: 22, modes: 3, label: 'CRASH CART', frames: 4, fps: 4, H: 34,
  glow: [{ x: 8, y: 9, z: 26, r: 10, color: SR.cyan, modes: [1] }],
  shadow: [1, 2, 14, 13],
  model: (mode, f) => {
    const v = new Vox(16, 16, 35);
    for (const [x, y] of [[2, 3], [12, 3], [2, 12], [12, 12]]) { v.box(x, y, 0, 2, 2, 1, SR.rackD); v.box(x, y, 1, 1, 1, 18, SR.steel); }
    v.box(2, 3, 6, 11, 10, 1, SR.steelD);
    v.box(2, 3, 18, 12, 11, 1, SR.steelL);
    v.box(3, 9, 19, 9, 3, 1, SR.plasticD);
    v.box(5, 5, 19, 2, 2, 3, SR.rack);
    v.box(2, 4, 22, 11, 2, 9, SR.rack);
    v.decal('south', 2, 5, 30, tex(11, 8, (g) => { rect(g, 0, 0, 11, 8, SR.rackD); g.drawImage(screenTex(0, mode, f), 0, 0); }), true);
    v.line(12, 6, 22, 15, 2, 12, CABLE[0]);
    v.box(3, 5, 7, 8, 6, 4, SR.bezel);
    return v;
  },
});

// ─── the break room ─────────────────────────────────────────────────────────────
const coffee = vox('coffee', {
  w: 2, h: 1, top: 16, modes: 1, label: 'COFFEE BAR', frames: 2, fps: 1, H: 28, shadow: [0, 1, 32, 15],
  model: (_m, f) => {
    const v = new Vox(32, 16, 29);
    v.box(1, 2, 0, 30, 13, 1, SR.rackD);
    v.box(0, 1, 1, 32, 15, 12, SR.white);
    v.decal('south', 0, 15, 12, tex(32, 12, (g) => {
      rect(g, 0, 0, 32, 12, SR.wall); hline(g, 0, 0, 32, SR.indigo); hline(g, 0, 11, 32, SR.cyanD);
      vline(g, 15, 1, 10, SR.wallD); rect(g, 6, 4, 4, 1, SR.steelD); rect(g, 21, 4, 4, 1, SR.steelD);
    }));
    v.box(0, 1, 13, 32, 15, 1, (x, y) => ((x * 3 + y * 5) % 19 === 0 ? SR.bezelL : SR.rackL));
    // the machine with two cups under it, mugs, a kettle
    v.box(2, 2, 14, 12, 7, 11, SR.steelL);
    v.box(2, 2, 25, 12, 7, 1, SR.rack);
    v.decal('south', 2, 8, 24, tex(12, 10, (g) => {
      rect(g, 0, 0, 12, 10, SR.steelL); hline(g, 0, 0, 12, SR.white);
      rect(g, 2, 2, 5, 2, SR.rackD); px(g, 3, 2, f ? SR.cyan : SR.cyanD);
      rect(g, 2, 6, 3, 2, SR.rack); rect(g, 7, 6, 3, 2, SR.rack);
    }));
    for (const x of [3, 8]) v.box(x, 9, 14, 2, 2, 2, SR.white);
    for (const x of [17, 20, 23]) { v.box(x, 3, 14, 2, 2, 3, x === 20 ? SR.indigo : SR.white); v.set(x, 3, 16, '#4a2c1a'); }
    v.cylZ(28, 6, 14, 5, 2.4, SR.rack);
    v.box(27, 6, 19, 2, 1, 1, SR.rackD);
    return v;
  },
});

const srVending = vox('srVending', {
  w: 1, h: 1, top: 36, modes: 1, label: 'VENDING MACHINE', frames: 2, fps: 1, H: 50,
  glow: [{ x: 8, y: 15, z: 30, r: 14, color: SR.ledW }], shadow: [0, 1, 16, 16, 0.24],
  model: (_m, f) => {
    const v = new Vox(16, 16, 51);
    v.box(1, 2, 0, 14, 12, 49, SR.indigo);
    v.box(1, 2, 49, 14, 13, 1, SR.indigoD);
    // the window: four shelves of snacks and cans, lit from inside
    v.box(2, 14, 14, 9, 1, 32, SR.ledW);
    const r = rng(23);
    for (let s = 0; s < 4; s++) for (let x = 0; x < 4; x++) {
      const c = [SR.red, SR.amber, SR.green, SR.cyan, SR.white, SR.violet][Math.floor(r() * 6)];
      v.box(3 + x * 2, 14, 17 + s * 8, 1, 1, 4, L(c));
    }
    for (let x = 2; x < 11; x++) for (let z = 14; z < 46; z++) if ((x + z) % 17 === 0) v.set(x, 15, z, GLASS_HI);
    v.box(11, 14, 14, 3, 1, 32, SR.indigoL);
    v.set(12, 15, 36, L(f ? SR.green : SR.cyan)); v.box(12, 15, 28, 1, 1, 4, SR.rackD);
    v.box(2, 14, 4, 9, 1, 6, SR.rackD);
    v.decal('south', 4, 15, 48, logoTex(5));
    return v;
  },
});

const srCooler = vox('srCooler', {
  w: 1, h: 1, top: 22, modes: 1, label: 'WATER COOLER', H: 34, shadow: [3, 3, 11, 11, 0.22, true],
  model: () => {
    const v = new Vox(16, 16, 35);
    v.box(4, 5, 0, 8, 7, 20, SR.white);
    v.box(5, 11, 12, 2, 2, 1, SR.cyan); v.box(9, 11, 12, 2, 2, 1, SR.red);
    v.box(5, 11, 6, 6, 1, 2, SR.steelD);
    v.cylZ(8, 8.5, 20, 12, 3.6, 'rgba(120,190,240,0.75)');
    v.cylZ(8, 8.5, 32, 2, 1.6, SR.cyanD);
    v.box(12, 6, 10, 2, 3, 8, SR.whiteD);
    return v;
  },
});

/** An arcade cabinet of no known game: a few abstract blocks dance on its screen. */
const srArcade = vox('srArcade', {
  w: 1, h: 1, top: 34, modes: 1, label: 'ARCADE', frames: 8, fps: 4, H: 46,
  glow: [{ x: 8, y: 14, z: 34, r: 12, color: SR.violet }, { x: 8, y: 14, z: 43, r: 8, color: SR.cyan }], shadow: [0, 1, 16, 16, 0.24],
  model: (_m, f) => {
    const v = new Vox(16, 16, 47);
    v.box(2, 2, 0, 12, 11, 44, SR.indigo);
    for (const x of [2, 13]) v.box(x, 2, 0, 1, 13, 46, SR.indigoL);
    v.box(3, 12, 18, 10, 3, 4, SR.rack);
    v.box(5, 13, 22, 1, 1, 2, SR.rackD); v.set(5, 13, 24, SR.red);
    v.set(9, 14, 22, SR.cyan); v.set(11, 13, 22, SR.amber);
    v.box(3, 12, 24, 10, 1, 13, SR.rackD);
    v.decal('south', 4, 13, 35, tex(8, 10, (g) => {
      rect(g, 0, 0, 8, 10, '#0b0f24');
      const r = rng(f + 3);
      for (let i = 0; i < 5; i++) rect(g, Math.floor(r() * 7), Math.floor(r() * 7), 1, 1, [SR.cyan, SR.violet, SR.amber, SR.green][i % 4]);
      rect(g, (f * 2) % 7, 8, 2, 1, SR.white);
    }), true);
    v.box(3, 13, 39, 10, 2, 5, SR.cyanD);
    v.decal('south', 4, 15, 43, tex(8, 3, (g) => { rect(g, 0, 0, 8, 3, SR.cyan); hline(g, 1, 1, 6, SR.white); }), true);
    return v;
  },
});

const srSofa = vox('srSofa', {
  w: 2, h: 1, top: 10, modes: 1, label: 'SOFA', H: 16, shadow: [0, 1, 32, 15],
  model: () => {
    const v = new Vox(32, 16, 17);
    v.box(1, 2, 0, 30, 13, 2, SR.rackD);
    v.box(1, 3, 2, 30, 12, 5, SR.sofaD);
    v.box(1, 1, 2, 30, 4, 13, SR.sofaD);
    for (const x of [0, 28]) v.box(x, 1, 2, 4, 14, 9, (_x, _y, z) => (z === 10 ? SR.sofaL : SR.sofa));
    for (const x of [4, 16]) { v.box(x, 5, 7, 12, 9, 1, SR.sofa); v.box(x, 4, 8, 12, 2, 6, SR.sofa); }
    v.box(6, 6, 8, 4, 2, 4, SR.cyan);
    v.box(22, 6, 8, 4, 2, 4, SR.white);
    return v;
  },
});

const srTable = vox('srTable', {
  w: 1, h: 1, top: 14, modes: 1, label: 'TABLE', H: 18, shadow: [2, 2, 13, 13, 0.2, true],
  model: () => {
    const v = new Vox(16, 16, 19);
    v.cylZ(8, 8, 0, 1, 3, SR.steelD);
    v.box(7, 7, 1, 2, 2, 13, SR.steel);
    v.cylZ(8, 8, 14, 1, 6, SR.wood);
    v.cylZ(8, 8, 15, 1, 6, SR.woodL);
    v.cylZ(5.5, 9.5, 16, 2, 1.3, SR.white); v.set(5, 9, 17, '#4a2c1a');
    v.box(9, 5, 16, 4, 3, 1, SR.rack);
    return v;
  },
});

const srPlant = vox('srPlant', {
  w: 1, h: 1, top: 18, modes: 1, label: 'PLANT', H: 32, shadow: [2, 2, 13, 13],
  model: () => {
    const v = new Vox(16, 16, 33);
    v.cylZ(8, 8, 0, 10, 5, SR.white);
    v.cylZ(8, 8, 10, 1, 5, SR.whiteD);
    v.cylZ(8, 8, 10, 1, 4, '#3a2a1c');
    v.box(7, 7, 11, 2, 2, 5, SR.plantD);
    const r = rng(29);
    for (let z = 14; z < 32; z++) for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 8, (z + 0.5 - 22) * 1.1);
      if (d > 7) continue;
      const n = r();
      if (n < 0.12) continue;
      v.set(x, y, z, n < 0.4 ? SR.plantL : n < 0.55 ? SR.plantD : SR.plant);
    }
    return v;
  },
});

const srPrinter = vox('srPrinter', {
  w: 1, h: 1, top: 18, modes: 1, label: 'PRINTER', frames: 2, fps: 1, H: 28, shadow: [1, 1, 15, 15],
  model: (_m, f) => {
    const v = new Vox(16, 16, 29);
    v.box(1, 2, 0, 14, 12, 14, SR.steelL);
    v.box(2, 13, 3, 12, 1, 9, SR.steel);
    v.box(1, 2, 14, 14, 12, 9, SR.plastic);
    v.box(3, 12, 17, 10, 3, 1, SR.white);
    v.box(2, 3, 23, 12, 10, 1, SR.plasticD);
    v.box(10, 12, 20, 3, 1, 2, SR.rackD); v.set(11, 13, 21, L(f ? SR.green : SR.greenD));
    return v;
  },
});

// ─── the war room ───────────────────────────────────────────────────────────────
/** The live network map in the incident table (36 × 20): sites linked by fibre, packets moving along. */
const mapTex = (mode: number, f: number) => tex(36, 20, (g) => {
  const hot = mode === 2;
  rect(g, 0, 0, 36, 20, hot ? '#2a0a10' : '#0a1428');
  for (let x = 2; x < 36; x += 6) for (let y = 2; y < 20; y += 6) px(g, x, y, hot ? '#4a1418' : '#16304f');
  const nodes: [number, number][] = [[4, 4], [15, 3], [29, 5], [8, 14], [21, 11], [32, 16]];
  const links: [number, number][] = [[0, 1], [1, 2], [0, 3], [1, 4], [3, 4], [4, 2], [4, 5]];
  const col = hot ? (f % 2 ? SR.red : '#7a2026') : mode === 1 ? SR.cyanD : '#2a4a6a';
  for (const [a, b] of links) {
    const [x0, y0] = nodes[a], [x1, y1] = nodes[b], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) px(g, Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), col);
    if (mode === 1) { const k = ((f + a) % 8) / 8; px(g, Math.round(x0 + (x1 - x0) * k), Math.round(y0 + (y1 - y0) * k), SR.white); }
  }
  nodes.forEach(([x, y], i) => rect(g, x - 1, y - 1, 3, 3, hot && i === 4 ? (f % 2 ? SR.red : SR.amber) : mode ? SR.green : '#3d5a7a'));
  if (hot && f % 2 === 0) { rect(g, 4, 7, 28, 7, SR.red); text(g, 'OUTAGE', 6, 8, SR.white); }
});
const srWarTable = vox('srWarTable', {
  w: 4, h: 2, top: 14, modes: 3, label: 'INCIDENT TABLE', frames: 8, fps: 3, H: 20,
  glow: [{ x: 32, y: 16, z: 16, r: 30, color: SR.cyan, modes: [1], pulse: 0.6 }, { x: 32, y: 16, z: 16, r: 36, color: SR.red, modes: [2], pulse: 2 }],
  shadow: [1, 1, 62, 30, 0.16],
  model: (mode, f) => {
    const v = new Vox(64, 32, 21);
    for (const x of [10, 46]) v.box(x, 10, 0, 8, 12, 12, SR.steelD);
    v.box(0, 0, 12, 64, 32, 2, (_x, y, z) => (z === 12 ? (y === 31 ? SR.cyanD : SR.steelD) : SR.white));
    v.box(13, 5, 13, 38, 22, 1, SR.rackD);
    v.decal('top', 14, 6, 13, mapTex(mode, f), true);
    // laptops: the north ones show their backs (a cyan mark), the south ones their screens
    for (const x of [5, 37]) { v.box(x, 5, 14, 7, 4, 1, SR.steelD); v.box(x, 4, 14, 7, 1, 6, SR.steel); v.set(x + 3, 4, 17, SR.cyan); }
    for (const x of [21, 53]) {
      v.box(x, 24, 14, 7, 4, 1, SR.steelD);
      v.box(x, 28, 14, 7, 1, 6, SR.rack);
      v.decal('south', x, 28, 19, tex(7, 6, (g) => {
        rect(g, 0, 0, 7, 6, SR.rack);
        rect(g, 1, 1, 5, 4, mode === 2 ? '#3a0b12' : mode === 1 ? '#0b1a33' : '#0d1420');
        if (mode) for (let k = 0; k < 2; k++) hline(g, 1, 2 + k * 2, 2 + ((k + f + x) % 4), mode === 2 ? SR.red : k ? SR.amber : SR.cyan);
      }), true);
    }
    // the conference phone, sticky notes, mugs
    v.box(2, 6, 14, 6, 6, 1, SR.rack);
    v.set(4, 8, 15, L(mode === 2 ? SR.red : mode === 1 ? SR.green : SR.greenD));
    for (const [x, y, c] of [[56, 19, SR.amber], [58, 21, SR.cyanL], [8, 22, SR.amber]] as [number, number, string][]) v.box(x, y, 14, 3, 3, 1, c);
    for (const [x, y] of [[14, 2], [44, 3], [30, 28], [61, 12]]) { v.box(x, y, 14, 1, 1, 2, SR.white); v.set(x, y, 15, '#4a2c1a'); }
    return v;
  },
});

// ─── floor marking: the perforated cold-air tiles of the cold aisle ─────────────
const srPerf = markingObject(ISO, 'srPerf', 10, 3, 'PERFORATED TILES', () => tex(160, 48, (g) => {
  for (let ty = 0; ty < 3; ty++) for (let tx = 0; tx < 10; tx++) {
    const x0 = tx * 16, y0 = ty * 16;
    rect(g, x0, y0, 16, 16, SR.perf);
    hline(g, x0, y0, 16, SR.perfD); vline(g, x0, y0, 16, SR.perfD);
    hline(g, x0 + 1, y0 + 1, 15, SR.perfL); vline(g, x0 + 1, y0 + 1, 15, SR.perfL);
    for (let y = 3; y < 15; y += 2) for (let x = 3; x < 15; x += 2) px(g, x0 + x, y0 + y, shade(SR.perfD, 0.85));
  }
}));

// ─── floor marking: the backbone's name, stencilled on the glass lid in cyan ────
const srSpine = markingObject(ISO, 'srSpine', 8, 1, 'BACKBONE STENCIL', () => tex(128, 16, (g) => {
  g.globalAlpha = 0.7;
  bigText(g, 'BACKBONE', 2, 3, SR.cyan);
  g.globalAlpha = 1;
}));

// ─── the north wall: decor drawn flat, sheared onto the wall ────────────────────
const srSign: ObjDef = {
  w: 3, h: 1, top: 16, frames: 1, fps: 1, modes: 1, solid: false, wall: true, label: 'ARIADNE SIGN',
  draw(g) {
    rect(g, 1, 4, 46, 24, SR.indigo);
    hline(g, 1, 4, 46, SR.indigoL); hline(g, 1, 27, 46, SR.indigoD);
    labyrinth(g, 4, 9, 13, SR.cyan, SR.indigo);
    text(g, 'ARIADNE', 20, 10, SR.white);
    text(g, 'HALL 3', 20, 17, SR.cyanL);
    hline(g, 20, 24, 25, SR.cyan);
  },
};

const srDays: ObjDef = {
  w: 3, h: 1, top: 16, frames: 4, fps: 1, modes: 3, solid: false, wall: true, label: 'DAYS WITHOUT AN INCIDENT',
  glow: [{ x: 24, y: 22, r: 12, color: SR.red, modes: [2], pulse: 2 }],
  draw(g, f, mode) {
    rect(g, 0, 1, 48, 30, SR.white);
    hline(g, 0, 1, 48, SR.whiteD); hline(g, 0, 30, 48, SR.steelD);
    text(g, 'DAYS WITHOUT', 1, 3, SR.ink);
    text(g, 'AN INCIDENT', 3, 9, SR.redD);
    rect(g, 11, 16, 26, 13, SR.ink);
    if (mode !== 2 || f % 2 === 0) bigText(g, mode === 2 ? '000' : '042', 13, 18, mode === 2 ? SR.red : SR.green);
  },
};

const srDash: ObjDef = {
  w: 3, h: 1, top: 24, frames: 8, fps: 3, modes: 3, solid: false, wall: true, label: 'STATUS WALL',
  glow: [{ x: 24, y: 22, r: 26, color: SR.cyan, modes: [0, 1] }, { x: 24, y: 22, r: 28, color: SR.red, modes: [2], pulse: 2 }],
  draw(g, f, mode) {
    const hot = mode === 2;
    rect(g, 0, 4, 48, 34, SR.rackD);
    rect(g, 2, 6, 44, 30, '#081226');
    rect(g, 2, 6, 44, 7, hot ? SR.red : SR.indigo);
    labyrinth(g, 3, 7, 5, hot ? SR.white : SR.cyan, hot ? SR.red : SR.indigo);
    text(g, hot ? 'OUTAGE' : 'STATUS', 10, 7, SR.white);
    // a traffic graph, the hosts as a grid of lights, a load bar
    for (let x = 0; x < 20; x++) {
      const y = 22 - Math.round(4 + 3 * Math.sin((x + f * 2) * 0.55) + 2 * Math.sin((x + f) * 1.7));
      vline(g, 4 + x, y, 24 - y, hot ? '#5a1a1e' : '#123c66');
      px(g, 4 + x, y, hot ? SR.red : SR.cyan);
    }
    for (let i = 0; i < 24; i++) {
      const x = 27 + (i % 6) * 3, y = 15 + Math.floor(i / 6) * 3;
      const bad = hot ? hashXY(i, f >> 1, 3) < 0.7 : i === (f * 5) % 24 && f % 4 === 0;
      rect(g, x, y, 2, 2, bad ? (hot && f % 2 ? SR.amber : SR.red) : SR.green);
    }
    rect(g, 4, 27, 40, 1, '#16304f');
    rect(g, 4, 30, 40, 4, '#0b1a33');
    rect(g, 4, 30, hot ? 40 : 10 + ((f * 3) % 30), 4, hot ? SR.red : SR.cyanD);
    rect(g, 10, 38, 2, 2, SR.steelD); rect(g, 36, 38, 2, 2, SR.steelD);
  },
};

const srBoard: ObjDef = {
  w: 2, h: 1, top: 16, frames: 1, fps: 1, modes: 1, solid: false, wall: true, label: 'WHITEBOARD',
  draw(g) {
    rect(g, 0, 3, 32, 25, SR.steelL);
    rect(g, 1, 4, 30, 22, SR.white);
    const B = SR.blue, R = SR.red;
    // a network diagram in marker: a box, two switches, links, one crossed out
    rect(g, 12, 6, 8, 4, B); rect(g, 13, 7, 6, 2, SR.white);
    rect(g, 4, 15, 7, 4, B); rect(g, 5, 16, 5, 2, SR.white);
    rect(g, 21, 15, 7, 4, B); rect(g, 22, 16, 5, 2, SR.white);
    for (let i = 0; i < 5; i++) { px(g, Math.round(14 - i * 1.4), 10 + i, B); px(g, Math.round(18 + i * 1.4), 10 + i, B); }
    hline(g, 11, 17, 10, R); px(g, 15, 16, R); px(g, 16, 18, R); px(g, 16, 16, R); px(g, 15, 18, R);
    text(g, 'TODO', 3, 21, SR.green);
    hline(g, 19, 23, 9, B);
    rect(g, 2, 27, 28, 1, SR.steelD);
    rect(g, 24, 26, 4, 1, R); rect(g, 6, 26, 3, 1, B);
  },
};

// ─── the secure entrance (spawn door): steel and glass leaves, a badge reader, the airlock behind ──
const lintelTex = () => tex(32, 12, (g) => {
  rect(g, 0, 0, 32, 12, SR.indigo);
  hline(g, 0, 0, 32, SR.cyan); hline(g, 0, 11, 32, SR.indigoD);
  labyrinth(g, 1, 2, 7, SR.cyan, SR.indigo);
  text(g, 'SECURE', 9, 4, SR.white);
});
function doorModel(f: number): Vox {
  const v = new Vox(32, 16, 61, 0);
  const s = Math.round((f / 5) * 13);
  v.box(3, 0, 0, 26, 2, 48, (_x, _y, z) => (z >= 45 ? L(SR.ledW) : z < 2 ? SR.rack : SR.wallD));
  v.box(10, 1, 2, 12, 1, 36, SR.steel);
  v.box(3, 2, 0, 26, 12, 1, SR.indigoD);
  v.box(0, 0, 0, 3, 16, 48, SR.steelL);
  v.box(29, 0, 0, 3, 16, 48, SR.steelL);
  v.box(0, 0, 48, 32, 16, 12, SR.indigo);
  v.decal('south', 0, 15, 59, lintelTex());
  // the badge reader on the right jamb: red while shut, green when open
  v.box(30, 15, 22, 2, 1, 5, SR.rack);
  v.set(30, 15, 25, L(f > 0 ? SR.green : SR.red));
  v.box(3, 14, 0, 26, 2, 1, SR.steelD);
  const leaf = (x0: number, x1: number) => {
    for (let x = Math.max(3, x0); x < Math.min(29, x1); x++) for (let z = 0; z < 48; z++) {
      const edge = x === x0 || x === x1 - 1 || z === 0 || z === 47;
      v.set(x, 13, z, edge ? SR.steelL : z >= 20 && z <= 22 ? SR.cyanD : z < 20 ? SR.steel : (x + z) % 19 < 2 ? GLASS_HI : GLASS);
    }
  };
  leaf(3 - s, 16 - s);
  leaf(16 + s, 29 + s);
  return v;
}
const DOOR: IsoObjDef = {
  H: 60, frames: 6, fps: 0, modes: 1,
  glow: [{ x: 16, y: 6, z: 32, r: 20, color: SR.ledW }],
  build(iso, f) { doorModel(f).iso(iso); },
};

// The lift between floors (floors.ts): a freight lift. The cab glows behind a folding scissor gate; yellow
// jambs with black safety stripes; an indigo lintel with the cyan up/down lamps. Same footprint and frames as the
// bunker's lift (art/objects.ts).
function liftModel(f: number): Vox {
  const v = new Vox(32, 16, 61, 0);
  const open = f / 5;
  v.box(3, 0, 0, 26, 2, 46, (_x, _y, z) => (z >= 43 ? L(SR.ledW) : z === 20 ? SR.steelL : z === 19 ? SR.steelD : z < 1 ? SR.rack : SR.wallD));
  v.box(3, 2, 0, 26, 12, 1, (x, y) => ((x + y) % 4 === 0 ? SR.steelD : SR.steel));   // checker-plate floor
  v.box(0, 0, 0, 3, 16, 46, SR.tray);
  v.box(29, 0, 0, 3, 16, 46, SR.tray);
  for (let z = 2; z < 46; z += 6) { v.box(0, 15, z, 3, 1, 3, SR.ink); v.box(29, 15, z, 3, 1, 3, SR.ink); }
  v.box(0, 0, 46, 32, 16, 14, SR.indigo);
  for (let x = 9; x < 23; x++) for (let z = 49; z < 58; z++) v.set(x, 15, z, SR.ink);
  for (const [x, z] of [[13, 55], [12, 54], [13, 54], [14, 54]]) v.set(x, 15, z, L(SR.cyan));      // ▲
  for (const [x, z] of [[17, 54], [18, 54], [19, 54], [18, 53]]) v.set(x, 15, z, SR.cyanD);        // ▼
  // the scissor gate folds to the left: its lattice tightens as it opens
  const w = Math.round(26 * (1 - open)), pitch = 2 + (1 - open) * 4;
  if (w > 0) for (let x = 3; x < 3 + w; x++) for (let z = 0; z < 44; z++) {
    const u = (x - 3) / pitch, a = (u + z / 8) % 2, b = (u - z / 8 + 100) % 2;
    if (z === 0 || z === 43 || x === 2 + w || a < 0.28 || b < 0.28) v.set(x, 13, z, x === 2 + w ? SR.steelL : SR.steel);
  }
  else v.box(3, 13, 0, 2, 1, 44, SR.steel);
  v.box(3, 14, 0, 26, 2, 1, SR.steelD);
  return v;
}
const LIFT: IsoObjDef = {
  H: 60, frames: 6, fps: 0, modes: 1,
  glow: [{ x: 16, y: 15, z: 54, r: 10, color: SR.cyan, pulse: 1.2 }, { x: 16, y: 6, z: 30, r: 20, color: SR.ledW }],
  build(iso, f) { liftModel(f).iso(iso); },
};

// ─── catalogue ──────────────────────────────────────────────────────────────────
export const SERVER_OBJECTS: Record<string, ObjDef> = {
  // break room (IDLE)
  coffee, srVending, srCooler, srArcade, srSofa, srTable, srPlant,  // 'coffee' keeps its type: the engine adds steam
  // war room (BRIEFING)
  srWarTable, srPrinter,
  // cold aisle (CODING)
  srRack, srNetRack, srRackRear, srCrashCart, srCrac, srPerf,
  // backbone
  srSpine,
  // archive (SCANNING)
  srTapeLib, srStorage, srDesk, srShelf,
  // hot aisle (ERROR)
  srBench, srGas,
  // NOC (DEPLOYING)
  srNocDesk, srCore, srUps,
  // north wall (decor)
  srSign, srDays, srDash, srBoard,
};

/** Isometric builders (non-wall types), plus 'blastDoor' (the secure entrance) and the lift. */
export const SERVER_ISO: Record<string, IsoObjDef> = { ...ISO, blastDoor: DOOR, lift: LIFT };

/** Particles per object and mode: a failing rack sparks and smokes, the bench smokes, cooling units breathe. */
export function serverEmit(
  type: string, mode: number, o: { x: number; y: number }, dt: number,
  emit: (gx: number, gy: number, z: number, n: number, kind: 'spark' | 'steam' | 'smoke') => void,
): void {
  const R = Math.random;
  if (type === 'srRack' || type === 'srNetRack' || type === 'srRackRear') {
    if (mode !== 2) return;
    if (R() < dt * 4) emit(o.x + 0.5 + (R() - 0.5) * 0.5, o.y + 1, 10 + R() * 36, 1, 'smoke');
    if (R() < dt * 2.5) emit(o.x + 0.5, o.y + 1.05, 14 + R() * 30, 3, 'spark');
  } else if (type === 'srBench' && mode === 2) {
    if (R() < dt * 9) emit(o.x + 0.6 + R() * 0.5, o.y + 0.5, 20 + R() * 3, 1, 'smoke');
    if (R() < dt * 1.5) emit(o.x + 0.75, o.y + 0.5, 20, 3, 'spark');
  } else if (type === 'srCrac' && R() < dt * 0.9) emit(o.x + 0.4 + R() * 1.2, o.y + 0.6, 48, 1, 'steam');
}
