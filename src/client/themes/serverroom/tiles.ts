// Server room theme: floor tileset.
// Contract: same as art/tiles.ts buildTileset(): one row of 16×16 tiles in TILE_NAMES order.
//
// A bright modern data hall: blue-grey carpet tiles in the break room and the war room (floor0-3), light grey
// raised-floor tiles in the halls and the NOC (plate: one 600 mm tile per map tile, so it repeats on its seams),
// the BACKBONE trench under a glass lid (grate0-1), a steel kerb with a safety stripe along its south lip (hazard),
// and an anti-static mat at the entrance and the lift (doorFloor). In the iso view a texel becomes 2×1 px, so seams
// are 1 texel and patterns stay simple. `void` is transparent: the background shows through the trench's ends.
//
// CONTRACT with backbone.ts (the packets): every grate tile carries two fibre conduits along +x, 3 texels wide
// (v 4-6 and v 11-13), with a faint core line on v = 5 and v = 12, continuous from one tile to the next. The packets
// are drawn over those cores.

import { canvas, hashXY, hline, px, rect, vline, type G } from '../../art/pixel.ts';
import { TILE_NAMES, type TileName } from '../../art/tiles.ts';
import { shade } from '../../iso/isokit.ts';
import { SR } from './palette.ts';

const T = 16;

// ─── carpet tiles (break room, war room) ─────────────────────────────────────────
// Quarter-turned carpet tiles: the tufting runs along x on one tile and along y on the next (floor1), as real carpet
// tiles are laid. Seams are barely there; floor2 is a touch lighter (a newer tile), floor3 has a worn path.
function carpet(g: G, seed: number) {
  const base = seed === 2 ? shade(SR.carpet, 1.03) : SR.carpet;
  const rib = shade(base, 0.9), fleck = shade(base, 1.1), seam = shade(SR.carpetD, 0.92);
  rect(g, 0, 0, T, T, base);
  const across = seed === 1;
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const n = hashXY(x, y, 120 + seed);
    if ((across ? x : y) % 2 === 1 && n < 0.55) px(g, x, y, rib);     // tufting rows
    else if (n > 0.965) px(g, x, y, fleck);
  }
  if (seed === 3) {
    // a worn track: the pile lies flatter and catches more light
    for (let y = 0; y < T; y++) for (let x = 5; x < 11; x++) if (hashXY(x, y, 130) < 0.4) px(g, x, y, shade(base, 1.06));
  }
  hline(g, 0, 0, T, seam); vline(g, 0, 0, T, seam);
}

// ─── raised floor (halls, NOC) ───────────────────────────────────────────────────
// High-pressure laminate on a steel pedestal grid: a light top, a 1-texel dark joint on the north and west edges,
// a lit lip just inside, a darker bevel on the south and east edges, a pedestal head showing in the corner joint,
// and the two dimples where the suction lifter goes.
function raised(g: G) {
  rect(g, 0, 0, T, T, SR.tileL);
  const speck = shade(SR.tileL, 0.95), speckL = shade(SR.tileL, 1.05);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const n = hashXY(x, y, 140);
    if (n < 0.06) px(g, x, y, speck);
    else if (n > 0.96) px(g, x, y, speckL);
  }
  hline(g, 0, 0, T, SR.tileD); vline(g, 0, 0, T, SR.tileD);                   // joints
  hline(g, 1, 1, T - 1, shade(SR.tileL, 1.08)); vline(g, 1, 1, T - 1, shade(SR.tileL, 1.06)); // lit lip
  hline(g, 1, T - 1, T - 1, SR.tile); vline(g, T - 1, 1, T - 1, SR.tile);    // bevel in shade
  px(g, 0, 0, SR.steelD);                                                      // pedestal head in the corner
  px(g, 5, 8, SR.tile); px(g, 10, 8, SR.tile);                                 // lifter dimples
  px(g, 5, 7, shade(SR.tile, 1.04)); px(g, 10, 7, shade(SR.tile, 1.04));
}

// ─── the backbone: a glass lid over the fibre trench ─────────────────────────────
const GLASS_FRAME = shade(SR.steelD, 0.42);       // from SR: the lid's steel frame, dimmed by the glass
const CONDUIT_WALL = '#1f2c3d';                    // from SR.trench → SR.cyanD: the duct wall under glass
const CONDUIT_IN = '#121c29';                      // from SR.trench: inside the duct
const CORE = '#1f5a6e';                            // from SR.cyanD: the fibre core, unlit (the packets light it up)
const TRAY_D = shade(SR.trayD, 0.17);              // yellow tray edges, under glass
const BUNDLE_A = shade(SR.cable[0], 0.13);         // fibre bundles, barely lit down there
const BUNDLE_B = shade(SR.cable[0], 0.1);
const TIE = shade(SR.white, 0.18);

function trench(g: G, alt: boolean) {
  rect(g, 0, 0, T, T, SR.trench);
  // the pit floor: a faint concrete grain far below
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const n = hashXY(x, y, alt ? 151 : 150);
    if (n < 0.08) px(g, x, y, SR.trenchD);
    else if (n > 0.97) px(g, x, y, SR.trenchL);
  }
  // a support strut across the trench, under the conduits
  if (alt) { rect(g, 7, 0, 2, T, shade(SR.steelD, 0.42)); vline(g, 7, 0, T, shade(SR.steelD, 0.55)); }
  // yellow tray edges either side of each conduit, two dim fibre bundles between them
  hline(g, 0, 7, T, TRAY_D); hline(g, 0, 10, T, TRAY_D);
  hline(g, 0, 8, T, BUNDLE_A); hline(g, 0, 9, T, BUNDLE_B);
  for (let x = 2; x < T; x += 8) { px(g, x, 8, TIE); px(g, x, 9, TIE); }                           // cable ties
  // the two ducts: walls, inside, a faint core
  for (const c of [5, 12]) {
    hline(g, 0, c - 1, T, CONDUIT_WALL);
    hline(g, 0, c, T, CONDUIT_IN);
    hline(g, 0, c + 1, T, shade(CONDUIT_WALL, 0.8));
    for (let x = 0; x < T; x++) if (hashXY(x, c, 160) < 0.7) px(g, x, c, CORE);
  }
  if (alt) {
    // junction box on the bundles, a green status LED
    rect(g, 11, 7, 4, 4, shade(SR.bezel, 0.7)); hline(g, 11, 7, 4, shade(SR.bezelL, 0.7));
    px(g, 12, 8, SR.greenD); px(g, 13, 9, shade(SR.steel, 0.5));
  }
  // the glass lid: a thin steel frame on the north and west edges (the duct cores stay clear), and a sheen
  hline(g, 0, 0, T, GLASS_FRAME);
  for (let y = 1; y < T; y++) if (y !== 5 && y !== 12) px(g, 0, y, GLASS_FRAME);
  hline(g, 1, 1, T - 1, '#1a2330');
  // two faint diagonal glints (period 16, so they run on from tile to tile)
  for (let i = 0; i < T; i++) {
    const y = T - 1 - i;
    if (y <= 1 || y === 5 || y === 12) continue;
    px(g, (i + 3) % T, y, 'rgba(170,210,240,0.10)');
    px(g, (i + 6) % T, y, 'rgba(170,210,240,0.06)');
  }
}

// ─── the trench's south lip: brushed steel kerb with a yellow-black safety stripe ─
function kerb(g: G) {
  rect(g, 0, 0, T, 2, SR.trenchD);                                  // gap shadow between the glass and the kerb
  for (let y = 2; y < 10; y++) for (let x = 0; x < T; x++) {
    const n = hashXY(x, y, 170);
    px(g, x, y, y === 2 ? SR.steelL : n < 0.3 ? shade(SR.steel, 0.94) : n > 0.85 ? shade(SR.steel, 1.08) : SR.steel); // brushed along x
  }
  hline(g, 0, 9, T, SR.steelD);
  for (let y = 10; y < 14; y++) for (let x = 0; x < T; x++) px(g, x, y, ((x - y + 32) >> 2) % 2 ? SR.ink : SR.tray);
  hline(g, 0, 14, T, SR.steelD); hline(g, 0, 15, T, SR.rack);
}

// ─── entrance and lift: anti-static mat (continuous across a 2-tile door) ────────
function mat(g: G) {
  rect(g, 0, 0, T, 2, SR.rack);
  hline(g, 0, 2, T, SR.steelL); hline(g, 0, 3, T, SR.steel); hline(g, 0, 4, T, SR.steelD);   // threshold
  rect(g, 0, 5, T, 11, SR.indigo);
  for (let x = 0; x < T; x += 2) vline(g, x, 7, 7, SR.indigoL);                                // ribs
  hline(g, 0, 6, T, SR.cyan); hline(g, 0, 14, T, SR.cyanD);                                    // cyan rims
  hline(g, 0, 15, T, SR.indigoD);
}

// ─── wall tiles ──────────────────────────────────────────────────────────────────
// The theme is iso-only, and in the iso view these tiles show only through the see-through inner walls (cage mesh,
// glass): raised floor with the steel base channel the partition stands in.
function wallBase(g: G) {
  raised(g);
  rect(g, 0, 0, T, T, 'rgba(60,70,84,0.18)');
  hline(g, 0, 1, T, SR.steelD); hline(g, 0, 14, T, SR.steelD); vline(g, 1, 0, T, SR.steelD); vline(g, 14, 0, T, SR.steelD);
  hline(g, 0, 2, T, SR.steel); vline(g, 2, 0, T, SR.steel);
}

function draw(g: G, name: TileName) {
  switch (name) {
    case 'floor0': carpet(g, 0); break;
    case 'floor1': carpet(g, 1); break;
    case 'floor2': carpet(g, 2); break;
    case 'floor3': carpet(g, 3); break;
    case 'grate0': trench(g, false); break;
    case 'grate1': trench(g, true); break;
    case 'hazard': kerb(g); break;
    case 'plate': raised(g); break;
    case 'doorFloor': mat(g); break;
    case 'wallCap': case 'wallFace0': case 'wallFace1': case 'wallFace2': case 'wallFace3': wallBase(g); break;
    case 'void': break; // transparent: the background shows through
  }
}

export function buildServerTileset(): HTMLCanvasElement {
  const [c, g] = canvas(T * TILE_NAMES.length, T);
  TILE_NAMES.forEach((n, i) => {
    g.save(); g.translate(i * T, 0); draw(g, n); g.restore();
  });
  return c;
}
