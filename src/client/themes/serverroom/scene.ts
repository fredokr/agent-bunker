// Server room theme: what surrounds the map, the veil over it, and the floor slab.
//
//   serverBackground  the dark of the building around the hall: a deep navy-black gradient (dithered), a faint
//                     blueprint grid, and far rows of racks in the gloom whose LEDs blink slowly. Baked once per view
//                     size; a frame blits it and redraws a few LEDs (no allocation per frame).
//   serverOverlay     the veil by status level (the HUD's DEFCON): the hall is brightly lit, so a light cool veil at 5,
//                     cool blue at 4, amber at 3, red pulsing at 2, and at 1 (OUTAGE) the main lights are out: deep
//                     red emergency lighting, pulsing.
//   serverSlab        the raised floor in cross-section along the map's south and east edges: the tile edge, the
//                     plenum under it (steel pedestals, cables), the concrete subfloor. Cleared under empty cells.

import { canvas, hashXY, rect, vline, type G } from '../../art/pixel.ts';
import { rgba, shade, tex } from '../../iso/isokit.ts';
import { SR } from './palette.ts';

// ─── colour helpers (build time only) ────────────────────────────────────────────
function mix(a: string, b: string, t: number): string {
  const A = rgba(a), B = rgba(b);
  const c = (i: number) => Math.round(A[i] + (B[i] - A[i]) * t).toString(16).padStart(2, '0');
  return `#${c(0)}${c(1)}${c(2)}`;
}
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

// ═══ background ═══════════════════════════════════════════════════════════════════
let bg: HTMLCanvasElement | null = null;
let bgW = 0, bgH = 0;
// blinking LEDs of the far racks: x, y (px), colour index, period (s), phase
const LED_X: number[] = [], LED_Y: number[] = [], LED_C: number[] = [], LED_P: number[] = [], LED_F: number[] = [];
const LED_COLS = [SR.green, SR.cyan, SR.amber, SR.ledW];

const SKY_TOP = '#04060a', SKY_MID = mix(SR.trench, SR.indigoD, 0.35), SKY_LOW = '#070a10'; // from SR

function buildBackground(vw: number, vh: number) {
  const [c, g] = canvas(vw, vh);
  const img = g.createImageData(vw, vh);
  const d = img.data;
  const put = (x: number, y: number, col: number[]) => {
    if (x < 0 || y < 0 || x >= vw || y >= vh) return;
    const o = (y * vw + x) * 4;
    d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
  };
  // gradient: near black at the top, a faint indigo glow in the middle band, near black again at the bottom
  const cols = [SKY_TOP, mix(SKY_TOP, SKY_MID, 0.5), SKY_MID, mix(SKY_MID, SKY_LOW, 0.5), SKY_LOW].map(rgba);
  for (let y = 0; y < vh; y++) {
    const p = y / Math.max(1, vh - 1);
    const q = Math.max(0, Math.min(cols.length - 1.001, p * (cols.length - 1)));
    const i = Math.floor(q);
    for (let x = 0; x < vw; x++) put(x, y, q - i > BAYER4[(y & 3) * 4 + (x & 3)] ? cols[i + 1] : cols[i]);
  }
  // blueprint grid: dotted lines every 24 px, brighter crosses every 96
  const grid = rgba(mix(SKY_MID, SR.cyanD, 0.22)), cross = rgba(mix(SKY_MID, SR.cyanD, 0.45));
  for (let y = 0; y < vh; y += 24) for (let x = 0; x < vw; x += 2) put(x, y, grid);
  for (let x = 0; x < vw; x += 24) for (let y = 0; y < vh; y += 2) put(x, y, grid);
  for (let y = 0; y < vh; y += 96) for (let x = 0; x < vw; x += 96) for (let k = -2; k <= 2; k++) { put(x + k, y, cross); put(x, y + k, cross); }
  // far rows of racks in the gloom: dark slabs, a lighter top edge, a few unlit LED sockets
  const rack = rgba(mix(SKY_MID, SR.rackL, 0.12)), rackTop = rgba(mix(SKY_MID, SR.steelD, 0.14)), sock = rgba(mix(SKY_MID, SR.rackL, 0.3));
  LED_X.length = LED_Y.length = LED_C.length = LED_P.length = LED_F.length = 0;
  for (let row = 0; row < 2; row++) {
    const y0 = Math.round(vh * (0.2 + row * 0.55)), hgt = 20 - row * 2;
    for (let x0 = -8 + (row * 37) % 50; x0 < vw; x0 += 13) {
      if (hashXY(x0 >> 6, row, 41) < 0.4) continue;                  // whole runs missing: rows, not a film strip                 // a gap in the row
      for (let y = y0; y < y0 + hgt; y++) for (let x = x0; x < x0 + 11; x++) put(x, y, y === y0 ? rackTop : rack);
      for (let k = 0; k < 4; k++) {
        const lx = x0 + 2 + Math.floor(hashXY(x0, k, 43) * 7), ly = y0 + 3 + Math.floor(hashXY(k, x0, 44) * (hgt - 5));
        put(lx, ly, sock);
        if (hashXY(lx, ly, 45) < 0.5) {
          LED_X.push(lx); LED_Y.push(ly);
          const n = hashXY(lx, ly, 46);
          LED_C.push(n < 0.55 ? 0 : n < 0.8 ? 1 : n < 0.93 ? 2 : 3);
          LED_P.push(1.2 + hashXY(ly, lx, 47) * 4.5);
          LED_F.push(hashXY(lx, 9, 48) * 6.28);
        }
      }
    }
  }
  g.putImageData(img, 0, 0);
  bg = c; bgW = vw; bgH = vh;
}

/** Screen-space background, drawn before the floor (vw × vh pixels of the view). */
export function serverBackground(g: G, vw: number, vh: number, t: number): void {
  if (!bg || bgW !== vw || bgH !== vh) buildBackground(vw, vh);
  g.drawImage(bg!, 0, 0);
  // the far LEDs: dim, each on its own slow blink
  for (let i = 0; i < LED_X.length; i++) {
    const s = Math.sin(t * (6.28 / LED_P[i]) + LED_F[i]);
    if (s < -0.2) continue;
    g.globalAlpha = 0.25 + 0.45 * Math.max(0, s);
    g.fillStyle = LED_COLS[LED_C[i]];
    g.fillRect(LED_X[i], LED_Y[i], 1, 1);
  }
  g.globalAlpha = 1;
}

// ═══ overlay ══════════════════════════════════════════════════════════════════════
const VEIL_5 = 'rgba(226,238,255,0.06)', VEIL_4 = 'rgba(110,160,255,0.08)', VEIL_3 = 'rgba(255,170,40,0.08)';
const VEIL_2: string[] = [], VEIL_1: string[] = [];
for (let i = 0; i <= 16; i++) {
  const p = i / 16;
  VEIL_2.push(`rgba(255,40,60,${(0.13 + p * 0.05).toFixed(3)})`);
  VEIL_1.push(`rgba(64,0,8,${(0.44 + p * 0.1).toFixed(3)})`);
}

/** Veil over the scene by status level (5 nominal … 1 outage). The lights of the layout cut through it. */
export function serverOverlay(level: number, pulse: number): string {
  const k = Math.max(0, Math.min(16, Math.round(pulse * 16)));
  if (level === 1) return VEIL_1[k];
  if (level === 2) return VEIL_2[k];
  if (level === 3) return VEIL_3;
  if (level === 4) return VEIL_4;
  return VEIL_5;
}

// ═══ floor slab ═══════════════════════════════════════════════════════════════════
/** The two visible sides of the floor slab (len × h px): the raised floor in cross-section, left out under empty
 *  cells (the board has no floor there, the background shows through). */
export function serverSlab(len: number, h: number, empty: (cell: number) => boolean): HTMLCanvasElement {
  return tex(len, h, (g) => {
    // tile edge: lit lip, the tile's body, the dark stringer under it
    rect(g, 0, 0, len, 1, SR.tileL);
    rect(g, 0, 1, len, 2, SR.tile);
    rect(g, 0, 3, len, 1, SR.steelD);
    // the plenum: darker towards the subfloor
    const floorY = h - 3;
    for (let y = 4; y < floorY; y++) rect(g, 0, y, len, 1, mix('#1a202a', '#0d1117', (y - 4) / Math.max(1, floorY - 5)));
    // pedestals under every tile joint: a head plate, a post, a base
    for (let x = 0; x < len; x += 16) {
      rect(g, x - 1, 4, 4, 1, SR.steel);
      vline(g, x, 5, floorY - 6, SR.steelD); vline(g, x + 1, 5, floorY - 6, shade(SR.steelD, 0.75));
      rect(g, x - 1, floorY - 1, 4, 1, SR.steelD);
    }
    // cables running through the plenum (dim: no light gets down there), a sag between pedestals
    const cab = SR.cable;
    for (let k = 0; k < 3; k++) {
      const c = shade(cab[(k * 2 + 1) % cab.length], 0.6), y0 = 8 + k * 2;
      for (let x = 0; x < len; x++) {
        const sag = Math.round(Math.sin(((x + k * 5) % 16) / 16 * Math.PI) * 1.2);
        rect(g, x, y0 + sag, 1, 1, c);
      }
    }
    // concrete subfloor
    rect(g, 0, floorY, len, 1, '#4a5059');
    for (let y = floorY + 1; y < h; y++) rect(g, 0, y, len, 1, y === h - 1 ? '#262a31' : '#3a3f47');
    for (let x = 0; x < len; x++) if (hashXY(x, 3, 61) < 0.15) rect(g, x, floorY + 1, 1, 1, '#2e333a');
    for (let c = 0; c * 16 < len; c++) if (empty(c)) g.clearRect(c * 16, 0, 16, h);
  });
}
