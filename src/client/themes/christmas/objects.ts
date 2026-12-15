// Christmas theme: what is added to the bunker's furniture. All voxels (iso/vox.ts).
//   xmTree     the tree, 3 × 3 tiles: snow on the branches, lights that take turns, a gold star, presents at its foot
//   xmGifts    a pile of presents      xmSnowman  a snowman      xmCane  a candy cane with a bow

import type { ObjDef } from '../../art/objects.ts';
import { hashXY } from '../../art/pixel.ts';
import type { IsoObjDef } from '../../iso/iso-objects.ts';
import { Vox, voxObject, type VoxSpec } from '../../iso/vox.ts';
import { BULBS, XM } from './palette.ts';

export const CHRISTMAS_ISO: Record<string, IsoObjDef> = {};
const vox = (type: string, s: VoxSpec): ObjDef => voxObject(CHRISTMAS_ISO, { outline: XM.ink, shadow: [12, 10, 24] }, type, s);

/** A wrapped present: ribbon both ways round, a bow on top. */
function gift(v: Vox, x: number, y: number, z: number, w: number, d: number, h: number, paper: string, ribbon: string) {
  const mx = x + (w >> 1) - 1, my = y + (d >> 1) - 1;
  v.box(x, y, z, w, d, h, (X, Y) => ((X >= mx && X < mx + 2) || (Y >= my && Y < my + 2) ? ribbon : paper));
  v.box(mx - 2, my, z + h, 2, 2, 2, ribbon);
  v.box(mx + 2, my, z + h, 2, 2, 2, ribbon);
}

const STAR = [
  '.......#.......', '.......#.......', '......###......', '......###......', '.....##o##.....', '###############', '.####ooooo####.',
  '...###ooo###...', '....#######....', '....#######....', '...####.####...', '...##.....##...', '..##.......##..',
];

function tree(f: number): Vox {
  const v = new Vox(48, 48, 108), c = 24;
  v.cylZ(c, c, 0, 14, 3.5, XM.furD);
  // five skirts of branches, each a cone; the outer rim carries snow
  const tiers = [[10, 26, 20], [26, 22, 17], [42, 20, 14], [58, 18, 11], [74, 18, 7.5]];
  for (const [z0, h, r0] of tiers) for (let k = 0; k < h; k++) {
    const r = r0 * (1 - k / h) + 0.6;
    for (let y = Math.floor(c - r - 2); y <= c + r + 2; y++) for (let x = Math.floor(c - r - 2); x <= c + r + 2; x++) {
      const dx = x + 0.5 - c, dy = y + 0.5 - c, d = Math.hypot(dx, dy);
      const edge = r + Math.sin(Math.atan2(dy, dx) * 9 + z0) * 1.3;        // ragged
      if (d > edge) continue;
      const n = hashXY(x >> 1, (y >> 1) + k * 3, 51);
      const snowy = k > 0 && k < 5 && d > edge - 2.4 && Math.sin(Math.atan2(dy, dx) * 9 + z0) > 0.1;   // on the tips of the branches
      v.set(x, y, z0 + k, snowy ? XM.snow : n < 0.22 ? XM.greenD : n > 0.9 ? XM.greenL : XM.green);
    }
  }
  // lights spiralling up, set on the surface
  for (let i = 0; i < 64; i++) {
    const a = i * 0.83, z = Math.floor(13 + i * 1.18);
    for (let r = 22; r > 1; r--) {
      const x = Math.floor(c + Math.cos(a) * r), y = Math.floor(c + Math.sin(a) * r);
      if (!v.has(x, y, z)) continue;
      const [lit, off] = BULBS[i % BULBS.length];
      v.box(x, y, z, 2, 2, 2, (i + f) % 4 ? `!${lit}` : off);
      break;
    }
  }
  // the star, a flat shape turned to the camera (one step along +x, then −y = one pixel to the right)
  STAR.forEach((row, i) => [...row].forEach((ch, u) => {
    const k = u - 7;
    if (ch !== '.') v.set(c + Math.ceil(k / 2), c - Math.floor(k / 2), 105 - i, ch === 'o' ? '!#ffffff' : f % 2 ? '!#ffe98f' : '!#ffd04a');
  }));
  // presents at its foot, on the sides the camera sees
  gift(v, 34, 33, 0, 12, 11, 9, XM.red, XM.gold);
  gift(v, 20, 39, 0, 10, 8, 7, XM.blue, XM.snow);
  gift(v, 39, 18, 0, 8, 10, 11, XM.snow, XM.red);
  gift(v, 6, 38, 0, 9, 9, 10, XM.purple, XM.gold);
  return v;
}

export const CHRISTMAS_OBJECTS: Record<string, ObjDef> = {
  xmTree: vox('xmTree', {
    w: 3, h: 3, top: 60, modes: 1, frames: 4, fps: 2, H: 108, label: 'Christmas tree', shadow: [3, 3, 43, 43, 0.35, true],
    glow: [
      { x: 24, y: 24, z: 98, r: 34, color: '#ffe08a', pulse: 0.6 }, { x: 24, y: 24, z: 66, r: 34, color: '#ffc37a' },
      { x: 36, y: 36, z: 34, r: 46, color: '#ffc37a' },
    ],
    model: (_mode, f) => tree(f),
  }),
  xmGifts: vox('xmGifts', {
    w: 2, h: 1, top: 16, modes: 1, H: 24, label: 'Presents', shadow: [1, 1, 30, 14, 0.3],
    glow: [{ x: 16, y: 8, z: 10, r: 22, color: '#ffd9a0' }],
    model: () => {
      const v = new Vox(32, 16, 24);
      gift(v, 1, 2, 0, 14, 12, 10, XM.green, XM.red);
      gift(v, 17, 3, 0, 13, 11, 8, XM.red, XM.snow);
      gift(v, 4, 4, 10, 9, 8, 7, XM.gold, XM.redD);
      gift(v, 19, 5, 8, 8, 7, 6, XM.blue, XM.gold);
      return v;
    },
  }),
  xmSnowman: vox('xmSnowman', {
    w: 1, h: 1, top: 22, modes: 1, H: 40, label: 'Snowman', shadow: [1, 1, 15, 15, 0.3, true],
    glow: [{ x: 8, y: 8, z: 18, r: 24, color: '#dbe9ff' }],
    model: () => {
      const v = new Vox(16, 16, 40, 4);
      // three balls, never wider than what is under them: an overhang would leave gaps in the isometric render
      for (let z = 0; z < 31; z++) {
        const ball = (c: number, r: number) => (z <= c ? r : Math.sqrt(Math.max(0, r * r - (z - c) ** 2)));
        v.cylZ(8, 8, z, 1, Math.max(ball(7, 7.2), ball(17, 5.6), ball(26, 4.6)), XM.snow);
      }
      v.cylZ(8, 8, 21, 2, 5, XM.red); v.box(10, 12, 15, 2, 2, 7, XM.red);                              // scarf
      v.cylZ(8, 8, 31, 1, 4.8, XM.ink); v.cylZ(8, 8, 32, 6, 3.4, '#2b3040'); v.cylZ(8, 8, 32, 2, 3.8, XM.red); // hat
      v.box(12, 8, 27, 1, 2, 2, XM.ink); v.box(8, 12, 27, 2, 1, 2, XM.ink);                            // eyes
      v.line(11, 11, 25, 15, 15, 25, '#f08a2c'); v.line(11, 11, 26, 14, 14, 26, '#f08a2c');            // carrot
      v.line(2, 12, 17, -3, 15, 22, XM.furD); v.line(13, 3, 17, 17, -2, 22, XM.furD);                  // arms
      v.box(12, 12, 17, 1, 1, 1, XM.ink); v.box(13, 13, 9, 1, 1, 1, XM.ink);                           // buttons
      return v;
    },
  }),
  xmCane: vox('xmCane', {
    w: 1, h: 1, top: 22, modes: 1, H: 44, label: 'Candy cane', shadow: [3, 3, 10, 10, 0.3, true],
    glow: [{ x: 8, y: 8, z: 30, r: 22, color: '#ffd0d0' }],
    model: () => {
      const v = new Vox(16, 16, 44);
      const stripe = (x: number, y: number, z: number) => (Math.floor((x - y + z * 1.2 + 40) / 4) % 2 ? XM.red : XM.snow);
      v.cylZ(5, 11, 0, 34, 2.2, stripe);
      for (let a = 0; a <= 24; a++) {                                                                  // the crook
        const t = (a / 24) * Math.PI * 1.15, r = 5;
        v.box(Math.round(8.5 - Math.cos(t) * r) - 1, Math.round(6.5 + Math.cos(t) * r) - 1, Math.round(34 + Math.sin(t) * r * 1.2), 3, 3, 3, stripe);
      }
      v.cylZ(5, 11, 0, 3, 5, XM.snow);                                                                 // snow at its foot
      v.box(6, 12, 20, 3, 3, 3, XM.green); v.box(3, 13, 21, 3, 2, 4, XM.greenL); v.box(8, 10, 21, 3, 3, 4, XM.greenL);
      return v;
    },
  }),
};
