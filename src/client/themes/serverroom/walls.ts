// Server room theme: wall sprites.
// Contract: same keys as iso/iso-objects.ts buildWalls(): `${h}:${variant}` for h = WALL_TALL, WALL_MID, WALL_LOW,
// variants plain, bolts, vent, pipe, stripe, lightL, lightR for TALL, plain and bolts for MID and LOW.
//
//   TALL (60 px)  the hall's outer walls (north and west): white insulated panels, an indigo band with a cyan
//                 pinstripe under the steel coping, a graphite kick plate. Variants: plain, bolts (a panel joint with
//                 rivets), vent (a return-air grille), pipe (a vertical yellow fibre tray with its cable bundle),
//                 stripe (the Ariadne logo: a cyan square labyrinth on indigo), lightL / lightR (a slim LED wall lamp
//                 on the south / east face, at the height of the engine's tube glow).
//   MID (20 px)   every inner wall (row 6, the hall partitions, the NOC rail over the backbone): a data-centre cage,
//                 steel wire mesh in a steel frame (plain, see-through), or a glass panel in an aluminium frame
//                 (bolts). Both tops are open, only the frame shows: operators behind stay visible.
//   LOW (5 px)    the east edge: a low steel skirting carrying a yellow cable tray (bolts adds a blue marker post).
// Faces are textures read left→right on screen (u = 0 on the screen-left edge of both visible faces).

import { hline, px, rect, vline, type G } from '../../art/pixel.ts';
import { Iso, shade, tex, type Tex } from '../../iso/isokit.ts';
import { WALL_LOW, WALL_MID, WALL_TALL, type WallSprite } from '../../iso/iso-objects.ts';
import { SR } from './palette.ts';

type Face = 'plain' | 'bolts' | 'vent' | 'pipe' | 'stripe' | 'light';

// ─── shared drawing helpers ──────────────────────────────────────────────────────
const BAYER = [0.125, 0.625, 0.875, 0.375];
const dith = (x: number, y: number) => BAYER[(y & 1) * 2 + (x & 1)];

/** Vertical colour ramp with 2×2 ordered dithering between steps. */
function ramp(g: G, x0: number, y0: number, w: number, h: number, cols: string[]) {
  for (let y = 0; y < h; y++) {
    const p = (y / Math.max(1, h - 1)) * (cols.length - 1);
    const i = Math.min(cols.length - 2, Math.floor(p)), f = p - i;
    for (let x = 0; x < w; x++) px(g, x0 + x, y0 + y, f > dith(x0 + x, y0 + y) ? cols[i + 1] : cols[i]);
  }
}

/** The Ariadne labyrinth: a square spiral in cyan, 11 × 11 px, on whatever is behind it. */
export function labyrinth(g: G, x: number, y: number, c: string) {
  // outer square, open at the top left; then a square open at the bottom right; then the heart
  hline(g, x + 3, y, 8, c); vline(g, x + 10, y, 11, c); hline(g, x, y + 10, 11, c); vline(g, x, y + 2, 9, c);
  hline(g, x + 2, y + 2, 7, c); vline(g, x + 2, y + 2, 7, c); hline(g, x + 2, y + 8, 5, c); vline(g, x + 8, y + 2, 5, c);
  rect(g, x + 4, y + 4, 3, 3, c); px(g, x + 5, y + 5, SR.indigo);
  px(g, x + 6, y + 6, c); px(g, x + 7, y + 6, c);   // the thread leaving the heart
}

/** Cool light wash spreading down from a fixture (drawn once, so translucency is free). */
function wash(g: G, cx: number, y0: number, len: number, a0: number) {
  for (let i = 0; i < len; i++) {
    const a = a0 * (1 - i / len) * (1 - i / len);
    const half = 3 + Math.floor(i / 3);
    rect(g, cx - half, y0 + i, half * 2, 1, `rgba(226,244,255,${a.toFixed(3)})`);
  }
}

// ─── TALL: insulated panels ──────────────────────────────────────────────────────
const PANEL = [SR.wallL, SR.wall, SR.wall, shade(SR.wall, 0.97)];

function panelFace(v: Face): Tex {
  const h = WALL_TALL; // 60: coping 0-1, band 2-9, pinstripe 10, shadow 11, panels 12-55, kick plate 56-59
  return tex(16, h, (g) => {
    hline(g, 0, 0, 16, SR.steelL); hline(g, 0, 1, 16, SR.steel);
    hline(g, 0, 2, 16, SR.indigoL); rect(g, 0, 3, 16, 6, SR.indigo); hline(g, 0, 9, 16, SR.indigoD);
    hline(g, 0, 10, 16, SR.cyan);
    hline(g, 0, 11, 16, SR.wallD);
    ramp(g, 0, 12, 16, 44, PANEL);
    hline(g, 0, 34, 16, SR.wallD); hline(g, 0, 35, 16, SR.wallL);        // horizontal panel joint
    hline(g, 0, 55, 16, SR.wallD);
    hline(g, 0, 56, 16, SR.steelD); rect(g, 0, 57, 16, 2, SR.bezel); hline(g, 0, 59, 16, SR.rack);

    if (v === 'bolts') {
      vline(g, 7, 12, 43, SR.wallD); vline(g, 8, 12, 43, SR.wallL);
      for (const y of [14, 32, 38, 53]) for (const x of [3, 12]) { px(g, x, y, SR.steel); px(g, x + 1, y + 1, SR.wallD); }
    }
    if (v === 'vent') {
      // return-air grille: steel frame, louvres in shadow
      rect(g, 2, 16, 12, 15, SR.steelD); rect(g, 3, 17, 10, 13, SR.rack);
      for (let y = 17; y < 30; y += 2) { hline(g, 3, y, 10, SR.steel); hline(g, 3, y + 1, 10, SR.rackL); }
      hline(g, 2, 16, 12, SR.steelL);
    }
    if (v === 'pipe') {
      // vertical fibre tray (ladder), its cable bundle tied every 6 px
      for (let y = 10; y < 57; y++) {
        px(g, 5, y, SR.tray); px(g, 10, y, SR.trayD);
        for (let x = 6; x < 10; x++) px(g, x, y, SR.cable[(x + (y >> 3)) % SR.cable.length]);
        if (y % 6 === 0) { hline(g, 6, y, 4, SR.white); }
        if (y % 8 === 4) { px(g, 5, y, SR.trayD); px(g, 10, y, shade(SR.trayD, 0.8)); }
      }
    }
    if (v === 'stripe') {
      rect(g, 1, 16, 14, 15, SR.indigo); hline(g, 1, 16, 14, SR.indigoL); hline(g, 1, 30, 14, SR.indigoD);
      labyrinth(g, 2, 18, SR.cyan);
      hline(g, 1, 31, 14, SR.wallD);
    }
    if (v === 'light') {
      // slim LED bar at the height of the engine's tube glow (z = 45 → v = 15)
      hline(g, 2, 13, 12, SR.steelD); hline(g, 2, 14, 12, SR.ledW); hline(g, 2, 15, 12, SR.cyanL); hline(g, 2, 16, 12, SR.steel);
      px(g, 1, 14, SR.steelD); px(g, 14, 14, SR.steelD);
      wash(g, 8, 17, 16, 0.36);
      rect(g, 1, 11, 14, 2, 'rgba(226,244,255,0.18)');
    }
    // panel seams between tiles: 2 px (shadow edge of one tile + lit edge of the next)
    vline(g, 0, 12, 44, SR.wallL); vline(g, 15, 12, 44, SR.wallD);
  });
}

function roof(): Tex {
  return tex(16, 16, (g) => {
    rect(g, 0, 0, 16, 16, SR.wallD);
    for (let i = 0; i < 9; i++) px(g, (i * 7 + 3) % 14 + 1, (i * 5 + 2) % 13 + 1, shade(SR.wallD, 0.96));
    hline(g, 0, 14, 16, SR.steelL); hline(g, 0, 15, 16, SR.steel);    // coping over the south face
    vline(g, 14, 0, 15, SR.steelL); vline(g, 15, 0, 16, SR.steel);    // coping over the east face
    hline(g, 0, 0, 14, shade(SR.wallD, 0.93)); vline(g, 0, 0, 14, shade(SR.wallD, 0.93));
  });
}

// ─── MID: cage mesh and glass panels ─────────────────────────────────────────────
const MESH_WIRE = 'rgba(92,102,116,0.92)';         // from SR.steelD: welded wire, dark against the light floor
const MESH_KNOT = 'rgba(70,78,90,0.95)';
const MESH_HOLE = 'rgba(40,48,60,0.07)';          // a faint tint through the holes
const GLASS_IN = 'rgba(150,200,235,0.28)';        // SR.glass, a little lighter so the floor shows through

function cageFace(glass: boolean): Tex {
  const h = WALL_MID; // 20: top rail 0-1, mesh or glass 2-15, kick plate 16-19
  return tex(16, h, (g) => {
    hline(g, 0, 0, 16, SR.steelL); hline(g, 0, 1, 16, SR.steel);
    if (glass) {
      rect(g, 1, 2, 14, 14, GLASS_IN);
      for (let i = 0; i < 12; i++) { const x = 3 + Math.floor(i * 0.6), y = 14 - i; px(g, x, y, 'rgba(236,248,255,0.55)'); px(g, x + 1, y, 'rgba(236,248,255,0.3)'); }
      for (let i = 0; i < 6; i++) px(g, 9 + Math.floor(i * 0.6), 12 - i, 'rgba(236,248,255,0.3)');
      hline(g, 1, 9, 14, 'rgba(236,248,255,0.22)');                  // a frosted band (people walk into glass)
    } else {
      for (let y = 2; y < 16; y++) for (let x = 1; x < 15; x++) {
        const a = x % 3 === 1, b = y % 3 === 1;
        px(g, x, y, a && b ? MESH_KNOT : a || b ? MESH_WIRE : MESH_HOLE);
      }
      hline(g, 1, 8, 14, 'rgba(120,130,144,0.85)');                  // a stiffening bar
    }
    vline(g, 0, 2, 14, glass ? SR.steelL : SR.steel); vline(g, 15, 2, 14, SR.steelD);   // posts
    hline(g, 0, 16, 16, SR.steelD); rect(g, 0, 17, 16, 2, glass ? SR.steel : SR.bezel); hline(g, 0, 19, 16, SR.rack);
    if (!glass) px(g, 3, 17, SR.tray);                                // the cage's yellow tag
  });
}

/** The top of a cage or glass wall: only the frame (open in the middle), so the wall reads thin. */
function cageTop(): Tex {
  return tex(16, 16, (g) => {
    hline(g, 0, 0, 16, SR.steelD); vline(g, 0, 0, 16, SR.steelD);
    hline(g, 0, 15, 16, SR.steelL); vline(g, 15, 0, 16, SR.steelL);
  });
}

// ─── LOW: steel skirting with a cable tray ───────────────────────────────────────
function skirt(): Tex {
  return tex(16, WALL_LOW, (g) => {
    hline(g, 0, 0, 16, SR.steelL);
    rect(g, 0, 1, 16, 3, SR.steel);
    for (let x = 1; x < 16; x += 4) px(g, x, 2, shade(SR.steel, 0.92));
    hline(g, 0, 4, 16, SR.rack);
  });
}
function skirtTop(): Tex {
  return tex(16, 16, (g) => {
    rect(g, 0, 0, 16, 16, SR.steelD);
    hline(g, 0, 15, 16, SR.steelL); vline(g, 15, 0, 16, SR.steelL);
  });
}

/** A yellow cable tray along y on top of the skirting, cables in it; `post` adds a blue marker post. */
function tray(iso: Iso, post: boolean) {
  const z = WALL_LOW;
  iso.box(4, 0, z, 9, 16, 1, SR.trayD, { bevel: false });                       // tray floor
  iso.box(4, 0, z + 1, 1, 16, 3, SR.tray, { bevel: false });                    // the two rails
  iso.box(12, 0, z + 1, 1, 16, 3, SR.tray, { bevel: false });
  const cords = [SR.cable[0], SR.steelL, SR.cable[0], SR.cable[3], SR.steelL, SR.cable[0]];
  for (let i = 0; i < 6; i++) iso.box(5 + i + (i > 2 ? 1 : 0), 0, z + 1, 1, 16, 1 + (i % 2), shade(cords[i], 0.8), { bevel: false });
  for (const y of [3, 11]) iso.box(5, y, z + 3, 7, 1, 1, SR.white, { bevel: false }); // ties
  if (post) {
    iso.box(13, 6, z, 2, 2, 8, SR.steel, { bevel: false });
    iso.box(13, 6, z + 8, 2, 2, 1, SR.blue, { bevel: false });
  }
}

// ─── assembly ────────────────────────────────────────────────────────────────────
export function buildServerWalls(): Record<string, WallSprite> {
  const out: Record<string, WallSprite> = {};
  const put = (key: string, iso: Iso) => { out[key] = { img: iso.toCanvas(), ax: iso.ox, ay: iso.oy }; };

  const top = roof(), plainFace = panelFace('plain'), lightFace = panelFace('light');
  for (const v of ['plain', 'bolts', 'vent', 'pipe', 'stripe'] as Face[]) {
    const iso = new Iso(16, 16, WALL_TALL, 0);
    const f = v === 'plain' ? plainFace : panelFace(v);
    // the east faces of the west wall get the grille and the tray too; the logo only faces south
    iso.box(0, 0, 0, 16, 16, WALL_TALL, SR.wall, { bevel: false, top, left: f, right: v === 'stripe' ? plainFace : f });
    put(`${WALL_TALL}:${v}`, iso);
  }
  for (const side of ['L', 'R']) {
    const iso = new Iso(16, 16, WALL_TALL, 0);
    iso.box(0, 0, 0, 16, 16, WALL_TALL, SR.wall, { bevel: false, top, left: side === 'L' ? lightFace : plainFace, right: side === 'R' ? lightFace : plainFace });
    put(`${WALL_TALL}:light${side}`, iso);
  }

  const capMid = cageTop();
  for (const v of ['plain', 'bolts']) {
    const iso = new Iso(16, 16, WALL_MID, 0);
    const f = cageFace(v === 'bolts');
    iso.box(0, 0, 0, 16, 16, WALL_MID, SR.steel, { bevel: false, top: capMid, left: f, right: f });
    put(`${WALL_MID}:${v}`, iso);
  }

  const side = skirt(), cap = skirtTop();
  for (const v of ['plain', 'bolts']) {
    const iso = new Iso(16, 16, WALL_LOW, 0, 10);
    iso.box(0, 0, 0, 16, 16, WALL_LOW, SR.steel, { bevel: false, top: cap, left: side, right: side });
    tray(iso, v === 'bolts');
    put(`${WALL_LOW}:${v}`, iso);
  }
  return out;
}
