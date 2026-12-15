// Christmas theme: the room. The bunker's own tiles and walls, redecorated: plank floors, an ice floor in the sleigh
// bay, dark stone in the coal cellar, candy-cane stripes at the door, snow on every wall, wires for the string lights
// (their bulbs blink in sky.ts), and icicles under the floor slab.

import { TILE_NAMES, buildTileset } from '../../art/tiles.ts';
import { hashXY, hline, px, rect, vline, type G } from '../../art/pixel.ts';
import { WALL_TALL, buildWalls, type WallSprite } from '../../iso/iso-objects.ts';
import { tex, type Tex } from '../../iso/isokit.ts';
import { XM } from './palette.ts';

const T = 16;

// ─── floor ──────────────────────────────────────────────────────────────────────
function planks(g: G, seed: number) {
  for (let r = 0; r < 4; r++) {
    const y = r * 4;
    rect(g, 0, y, T, 4, r % 2 ? XM.wood : '#805a3d');
    hline(g, 0, y, T, XM.woodD);
    for (let x = 0; x < T; x++) if (hashXY(x, y, seed + 70) < 0.16) px(g, x, y + 2, XM.woodL);
    vline(g, (r * 7 + seed * 5 + 3) % T, y, 4, XM.woodD);   // plank ends
  }
  if (seed === 1) { rect(g, 9, 5, 3, 2, XM.woodD); px(g, 10, 5, XM.woodL); }               // a knot
  if (seed === 2) for (const [x, y] of [[3, 6], [12, 2], [8, 13]]) px(g, x, y, XM.gold);    // confetti
  if (seed === 3) for (let i = 0; i < 9; i++) px(g, (i * 5 + 2) % T, (i * 7 + 4) % T, i % 2 ? XM.snowD : XM.snow);   // snow off the boots
}

function tile(g: G, name: string) {
  switch (name) {
    case 'floor0': planks(g, 0); break;
    case 'floor1': planks(g, 1); break;
    case 'floor2': planks(g, 2); break;
    case 'floor3': planks(g, 3); break;
    case 'grate0': case 'grate1': {
      rect(g, 0, 0, T, T, XM.ice);
      const s = name === 'grate0' ? 0 : 5;
      for (let i = 0; i < 10; i++) px(g, (i * 7 + s) % T, (i * 11 + 3) % T, XM.iceD);
      for (let i = 0; i < 6; i++) { px(g, 3 + i + s, 11 - i, XM.iceL); if (i < 3) px(g, 8 + i - s, 14 - i, XM.iceL); }   // shine
      hline(g, 0, 0, T, XM.iceD); vline(g, 0, 0, T, XM.iceD);
      break;
    }
    case 'plate':
      rect(g, 0, 0, T, T, XM.coalD); rect(g, 1, 1, 14, 14, XM.coal); hline(g, 1, 1, 14, XM.coalL);
      for (let i = 0; i < 7; i++) px(g, (i * 5 + 4) % T, (i * 7 + 5) % T, XM.coalD);
      px(g, 1, 14, XM.snowDD); px(g, 2, 14, XM.snowDD); px(g, 1, 13, XM.snowDD);
      break;
    case 'hazard':
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) px(g, x, y, ((x + y) >> 2) % 2 ? XM.red : XM.snow);
      break;
    case 'doorFloor':
      rect(g, 0, 0, T, T, XM.red);
      for (let y = 1; y < T; y += 3) for (let x = y % 2; x < T; x += 4) px(g, x, y, XM.redD);
      break;
  }
}

export function buildChristmasTiles(): HTMLCanvasElement {
  const c = buildTileset(), g = c.getContext('2d')!;
  TILE_NAMES.forEach((n, i) => {
    g.save(); g.translate(i * T, 0);
    g.beginPath(); g.rect(0, 0, T, T); g.clip();
    tile(g, n);
    g.restore();
  });
  return c;
}

// ─── walls ──────────────────────────────────────────────────────────────────────
const DRIP = [2, 3, 4, 3, 2, 2, 3, 4, 6, 4, 3, 2, 2, 3, 3, 2];
/** Height of the string lights' wire on a tall wall, u = 0 … 16 px along the tile (it sags between two tiles). */
export const wireZ = (u: number) => Math.round(WALL_TALL - 8 - 4 * (1 - ((u - 8) / 8) ** 2));

/** The bunker's walls in burgundy, snow along the top and dripping over the edge, a wire on the tall ones. */
export function buildChristmasWalls(): Record<string, WallSprite> {
  const walls = buildWalls();
  for (const [key, w] of Object.entries(walls)) {
    const h = Number(key.split(':')[0]), g = w.img.getContext('2d')!;
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = key.includes('light') ? 'rgba(150,24,40,0.16)' : 'rgba(150,24,40,0.34)';
    g.fillRect(0, 0, w.img.width, w.img.height);
    g.globalCompositeOperation = 'source-over';
    const put = (x: number, y: number, z: number, c: string) => px(g, Math.floor(w.ax + x - y), Math.floor(w.ay + (x + y) / 2 - z), c);
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) put(x, y, h, hashXY(x, y, 21) < 0.12 ? XM.snowD : XM.snow);
    for (let u = 0; u < T; u++) {
      const d = Math.min(DRIP[u], h - 2);
      for (let k = 0; k < d; k++) {
        put(u, T - 1, h - 1 - k, k === d - 1 ? XM.snowD : XM.snow);          // south face
        put(T - 1, u, h - 1 - k, k === d - 1 ? XM.snowDD : XM.snowD);        // east face, in shade
      }
      if (h === WALL_TALL) { put(u, T - 1, wireZ(u), XM.greenD); put(T - 1, u, wireZ(u), XM.greenD); }
    }
  }
  return walls;
}

// ─── floor slab ─────────────────────────────────────────────────────────────────
/** The two visible sides of the slab: a snowy lip with icicles over blue ice. */
export function christmasSlab(len: number, h: number, empty: (cell: number) => boolean): Tex {
  return tex(len, h, (g) => {
    for (let y = 0; y < h; y++) rect(g, 0, y, len, 1, y < h / 2 ? '#39557c' : '#2a4064');
    for (let x = 0; x < len; x++) {
      if (hashXY(x, 5, 31) < 0.2) vline(g, x, 5 + Math.floor(hashXY(x, 6, 31) * 6), 4, '#4c6c96');
      const ice = x % 5 === 2;   // an icicle, else the snowy lip
      vline(g, x, 0, ice ? 5 + Math.floor(hashXY(x, 1, 32) * 8) : 3 + Math.floor(hashXY(x >> 1, 2, 33) * 2), ice ? XM.iceL : XM.snow);
    }
    hline(g, 0, 0, len, '#ffffff');
    for (let c = 0; c * T < len; c++) if (empty(c)) g.clearRect(c * T, 0, T, h);
  });
}
