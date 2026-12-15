// Christmas theme: the night around the bunker, and what moves over the room.
//   christmasBackground  stars, the moon, an aurora, snowy hills with pines. Baked once per view size; a frame blits it
//                        and twinkles a few stars.
//   christmasAmbient     the string lights blink along the back walls, snow falls, and Santa passes (sleigh.ts).
// With prefers-reduced-motion the sleigh stays home, the snow hangs still and the lights stay lit.

import { canvas, disc, hashXY, hline, px, rect, vline, type G } from '../../art/pixel.ts';
import type { Proj } from '../theme.ts';
import { BULBS, XM } from './palette.ts';
import { wireZ } from './room.ts';
import { sleigh } from './sleigh.ts';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const mod = (a: number, n: number) => ((a % n) + n) % n;

// ═══ background ═══════════════════════════════════════════════════════════════════
let bg: HTMLCanvasElement | null = null;
const SKY = ['#060a20', '#0a1130', '#101b44', '#1a2a5a', '#2a3f72'];

function pine(g: G, x: number, y: number, h: number, c: string, snow: string) {
  for (let k = 0; k < h; k++) {
    const w = 1 + Math.floor(((k % 6) + k * 0.55) * 0.6);
    hline(g, x - w, y - h + k, w * 2 + 1, c);
    if (k % 6 === 5) { hline(g, x - w, y - h + k, 2, snow); px(g, x + w - 1, y - h + k, snow); }
  }
  rect(g, x - 1, y, 2, 3, '#1b1620');
}

function buildBackground(vw: number, vh: number): HTMLCanvasElement {
  const [c, g] = canvas(vw, vh);
  for (let y = 0; y < vh; y++) {
    const q = (y / vh) * (SKY.length - 1), i = Math.min(SKY.length - 2, Math.floor(q));
    for (let x = 0; x < vw; x += 2) rect(g, x, y, 2, 1, hashXY(x, y, 7) < q - i ? SKY[i + 1] : SKY[i]);
  }
  // aurora: hanging curtains, fainter towards the top
  for (let x = 0; x < vw; x++) {
    const y0 = vh * 0.2 + Math.sin(x * 0.012) * vh * 0.07 + Math.sin(x * 0.031 + 2) * 9;
    const len = 34 + Math.sin(x * 0.05) * 16 + Math.sin(x * 0.17) * 7;
    for (let k = 0; k < len; k += 2) rect(g, x, Math.round(y0 - k), 1, 2, `rgba(${k > len * 0.6 ? '130,110,230' : '80,230,170'},${(0.17 * (1 - k / len)).toFixed(3)})`);
  }
  const mx = Math.round(vw * 0.86), my = Math.round(vh * 0.14);
  for (let r = 34; r > 15; r -= 3) { g.globalAlpha = 0.04; disc(g, mx, my, r, '#cfe0ff'); }
  g.globalAlpha = 1;
  disc(g, mx, my, 14, '#f4f1dc');
  for (const [dx, dy, r] of [[-4, -3, 3], [5, 4, 2], [3, -6, 1]]) disc(g, mx + dx, my + dy, r, '#dcd9c4');
  // three ranges of hills, nearer = lighter, with pines
  const hills: [number, string, string, string][] = [
    [0.7, '#2b3d68', '#1a2647', '#4a608f'], [0.8, '#4a6190', '#16283c', '#8fa6cb'], [0.91, '#8ba3c9', '#14302c', '#dbe7f7'],
  ];
  hills.forEach(([p, ground, tree, cap], n) => {
    const at = (x: number) => Math.round(vh * p + Math.sin(x * (0.011 - n * 0.002) + n * 2.1) * vh * 0.045 + Math.sin(x * 0.037 + n) * 4);
    for (let x = 0; x < vw; x++) { vline(g, x, at(x), vh, ground); px(g, x, at(x), cap); }
    for (let x = 6; x < vw; x += 9 + n * 5) if (hashXY(x, n, 12) < 0.62) pine(g, x, at(x) + 3 + n * 2, 12 + n * 7 + Math.floor(hashXY(x, n, 13) * 8), tree, cap);
  });
  return c;
}

export function christmasBackground(g: G, vw: number, vh: number, t: number): void {
  if (!bg || bg.width !== vw || bg.height !== vh) bg = buildBackground(vw, vh);
  g.drawImage(bg, 0, 0);
  g.fillStyle = '#eaf2ff';
  for (let i = 0; i < 90; i++) {
    g.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin((calm.matches ? 0 : t) * (0.4 + hashXY(i, 1, 5)) + i));
    g.fillRect(Math.floor(hashXY(i, 2, 5) * vw), Math.floor(hashXY(i, 3, 5) * vh * 0.6), i % 11 ? 1 : 2, 1);
  }
  g.globalAlpha = 1;
}

/** Night veil by level: blue and light when calm, so the snow and the lights show; amber, then red as it rises. */
export function christmasOverlay(level: number, pulse: number): string {
  if (level === 1) return `rgba(40,2,8,${(0.5 + pulse * 0.1).toFixed(3)})`;
  if (level === 2) return `rgba(40,4,12,${(0.4 + pulse * 0.05).toFixed(3)})`;
  return level === 3 ? 'rgba(34,20,6,0.36)' : level === 4 ? 'rgba(6,8,34,0.4)' : 'rgba(8,12,44,0.27)';
}

// ═══ string lights ════════════════════════════════════════════════════════════════
const MAP_W = 40, MAP_H = 24;   // the bunker's map (room-layout-christmas.json); its lift is at x 11–12

function lights(g: G, t: number, proj: Proj) {
  const step = Math.floor(t * 1.6);
  let i = 0;
  const bulb = (gx: number, gy: number, z: number) => {
    const [X, Y] = proj(gx, gy, z), [lit, off] = BULBS[i % BULBS.length];
    const on = calm.matches || (i + step) % 3 !== 0, x = Math.round(X), y = Math.round(Y);
    g.fillStyle = on ? lit : off;
    if (on) { g.globalAlpha = 0.28; g.fillRect(x - 2, y - 1, 5, 5); g.globalAlpha = 1; }
    g.fillRect(x - 1, y, 2, 3);
    i++;
  };
  for (let y = MAP_H - 1; y >= 1; y--) for (const u of [13, 8, 3]) bulb(1, y + u / 16, wireZ(u));
  for (let x = 1; x < MAP_W; x++) if (x !== 11 && x !== 12) for (const u of [3, 8, 13]) bulb(x + u / 16, 1, wireZ(u));
}

// ═══ snow ═════════════════════════════════════════════════════════════════════════
function snow(g: G, t: number, L: number, T: number, vw: number, vh: number) {
  const time = calm.matches ? 0 : t, n = Math.min(420, Math.round((vw * vh) / 1500));
  g.fillStyle = XM.snow;
  for (let i = 0; i < n; i++) {
    const near = i % 5 === 0, s = near ? 2 : 1;
    const X = hashXY(i, 1, 81) * 4096 + Math.sin(time * 0.8 + i) * (near ? 7 : 4) + time * 5;
    const Y = hashXY(i, 2, 81) * 4096 + time * (near ? 34 : 15 + (i % 7) * 2);
    g.globalAlpha = near ? 0.95 : 0.6;
    g.fillRect(Math.round(L + mod(X - L, vw)), Math.round(T + mod(Y - T, vh)), s, s);   // wraps round the view
  }
  g.globalAlpha = 1;
}

/** Drawn after the objects and the operators, in isometric pixels. */
export function christmasAmbient(g: G, t: number, dt: number, proj: Proj): void {
  const m = g.getTransform(), L = -m.e, T = -m.f, vw = g.canvas.width, vh = g.canvas.height;   // what the view shows
  lights(g, t, proj);
  if (!calm.matches) sleigh(g, t, dt, proj, L, T, vw, vh);
  snow(g, t, L, T, vw, vh);
}
