// Christmas theme: Santa's sleigh. Every ROUND seconds it crosses the view (whatever the pan and the zoom), one way
// then the other, four reindeer ahead and star dust behind, and drops up to three presents: they float down on
// parachutes to free spots of the floor and wait there until shortly before the next round.

import { canvas, disc, hashXY, hline, line, px, rect, vline, type G } from '../../art/pixel.ts';
import { outline } from '../../art/operator.ts';
import type { Proj } from '../theme.ts';
import { XM } from './palette.ts';

const FIRST = 3, ROUND = 40, FLIGHT = 11, FALL = 4.5;   // seconds: first pass, between passes, crossing, a present's fall
const STAY = ROUND - 4;                                 // a present's life, its fall included

// ═══ sprites ══════════════════════════════════════════════════════════════════════
const SW = 176, SH = 48;        // one frame, flying right: the sleigh, then the reindeer, the red nose in front

const COAT = { c: '#b98252', d: '#8f5f38', l: '#e0b384' };   // lighter than the planks they fly over

function reindeer(g: G, x: number, y: number, stretch: boolean, lead: boolean) {
  const leg = (x0: number, x1: number, c: string) => { line(g, x0, y + 13, x1, y + 18, c); px(g, x1, y + 18, XM.ink); };
  // far legs, near legs: stretched out, or gathered under the body
  if (stretch) { leg(x + 5, x, COAT.d); leg(x + 14, x + 20, COAT.d); leg(x + 4, x - 1, COAT.c); leg(x + 15, x + 21, COAT.c); }
  else { leg(x + 5, x + 8, COAT.d); leg(x + 14, x + 11, COAT.d); leg(x + 4, x + 7, COAT.c); leg(x + 15, x + 12, COAT.c); }
  rect(g, x + 3, y + 8, 13, 6, COAT.c); hline(g, x + 4, y + 8, 11, COAT.l); hline(g, x + 5, y + 13, 9, COAT.d);
  rect(g, x + 1, y + 7, 3, 2, XM.snow);                                                                        // tail
  rect(g, x + 14, y + 4, 4, 6, COAT.c); rect(g, x + 15, y + 2, 5, 4, COAT.c); rect(g, x + 19, y + 3, 3, 3, COAT.l);
  px(g, x + 18, y + 3, XM.ink); px(g, x + 14, y + 2, COAT.l);                                                 // eye, ear
  if (lead) { rect(g, x + 21, y + 2, 3, 3, '#ff3b44'); px(g, x + 21, y + 2, '#ffc0c0'); } else px(g, x + 22, y + 3, XM.ink);
  vline(g, x + 15, y - 3, 5, COAT.l); hline(g, x + 13, y - 2, 2, COAT.l);                                    // antlers
  for (const [dx, dy] of [[13, -3], [16, -1], [17, -2], [17, -3]]) px(g, x + dx, y + dy, COAT.l);
  vline(g, x + 8, y + 8, 6, XM.red); vline(g, x + 14, y + 6, 5, XM.red); px(g, x + 14, y + 10, XM.gold);       // harness, bell
}

function buildFrame(f: number): HTMLCanvasElement {
  const [c, g] = canvas(SW, SH);
  line(g, 46, 22, 82, 24, XM.goldD); line(g, 82, 24, 168, 20, XM.goldD);                                       // reins
  for (let i = 0; i < 4; i++) reindeer(g, 62 + i * 27, 14 - (i % 2 === f % 2 ? 0 : 1) - (i === 3 ? 2 : 0), (i + f) % 2 === 0, i === 3);
  // the sack, full of presents
  disc(g, 12, 18, 9, '#7a5230'); disc(g, 10, 16, 6, '#946842');
  rect(g, 3, 5, 7, 7, XM.blue); vline(g, 6, 5, 7, XM.gold);
  rect(g, 11, 2, 8, 8, XM.green); vline(g, 14, 2, 8, XM.red); hline(g, 11, 5, 8, XM.red);
  rect(g, 18, 7, 5, 5, XM.gold); vline(g, 20, 7, 5, XM.redD);
  // Santa: coat, face, beard, hat
  rect(g, 27, 14, 12, 13, XM.red); vline(g, 27, 14, 13, XM.redD); hline(g, 27, 23, 12, XM.ink); rect(g, 33, 23, 2, 1, XM.gold); vline(g, 36, 15, 8, XM.snow);
  rect(g, 30, 6, 9, 7, XM.skin); px(g, 36, 8, XM.ink); rect(g, 38, 9, 2, 2, '#e89a88');
  rect(g, 31, 10, 9, 5, XM.snow); rect(g, 32, 15, 7, 3, XM.snow); hline(g, 36, 11, 2, '#b0504a'); rect(g, 29, 6, 2, 6, XM.snow);
  rect(g, 29, 4, 11, 2, XM.snow); rect(g, 30, 1, 8, 3, XM.red); rect(g, 27, 0, 6, 2, XM.red); rect(g, 25, 1, 3, 3, XM.red); rect(g, 23, 3, 3, 3, XM.snow);
  if (f < 2) { line(g, 38, 17, 44, 10, XM.red); line(g, 38, 18, 45, 11, XM.redD); rect(g, 43, 7, 3, 3, XM.snow); }   // he waves
  else { rect(g, 37, 17, 8, 3, XM.red); rect(g, 44, 17, 3, 3, XM.snow); }
  // the sleigh: high back, curled front, gold trim and runners
  rect(g, 3, 25, 42, 11, XM.red); rect(g, 1, 17, 5, 15, XM.red); rect(g, 5, 36, 36, 2, XM.redD); rect(g, 44, 21, 5, 11, XM.red); rect(g, 47, 18, 4, 5, XM.red);
  hline(g, 5, 24, 40, XM.gold); hline(g, 0, 16, 6, XM.gold); hline(g, 46, 17, 6, XM.gold); hline(g, 4, 34, 41, XM.redD);
  for (let x = 9; x < 42; x += 8) { px(g, x, 29, XM.gold); px(g, x - 1, 30, XM.gold); px(g, x + 1, 30, XM.gold); px(g, x, 31, XM.gold); }
  vline(g, 10, 38, 4, XM.goldD); vline(g, 36, 38, 4, XM.goldD);
  hline(g, 2, 42, 48, XM.gold); hline(g, 2, 43, 47, XM.goldD); rect(g, 50, 39, 2, 3, XM.gold); rect(g, 51, 36, 2, 3, XM.gold); hline(g, 48, 35, 4, XM.gold);
  outline(g, SW, SH, SW, SH);     // reads over the plank floor
  return c;
}
let frames: HTMLCanvasElement[] | undefined;

// ═══ presents ═════════════════════════════════════════════════════════════════════
type Wrap = [paper: string, ribbon: string];
const WRAPS: Wrap[] = [[XM.red, XM.gold], [XM.green, XM.red], [XM.blue, XM.snow], [XM.purple, XM.gold]];
// free floor, off the stations and the patrol route (tiles)
const SPOTS: [number, number][] = [
  [7.5, 9.2], [10.6, 14.5], [15.6, 17.4], [24.2, 4.4], [11.6, 4.4], [33.2, 8.6], [22.6, 20.6], [28, 15.6], [16.4, 8.6], [37.2, 16.2],
];
interface Drop { gx: number; gy: number; z0: number; age: number; wrap: Wrap }
let drops: Drop[] = [];

function drawDrop(g: G, d: Drop, t: number, proj: Proj) {
  const k = Math.min(1, d.age / FALL), falling = k < 1;
  const [X, Y] = proj(d.gx, d.gy);
  const x = Math.round(X + (falling ? Math.sin(d.age * 2.4) * 6 * (1 - k) : 0)), y = Math.round(Y - d.z0 * (1 - k));
  const seen = Math.min(1, Math.max(0, (STAY - d.age) / 1.5));                          // fades away at the end
  g.globalAlpha = (0.15 + 0.25 * k) * seen;
  rect(g, Math.round(X) - 6, Math.round(Y) - 2, 13, 4, '#05060f');
  g.globalAlpha = seen;
  if (falling && d.age > 0.35) {                                                        // the parachute
    line(g, x - 9, y - 23, x - 3, y - 10, XM.snowDD); line(g, x + 9, y - 23, x + 3, y - 10, XM.snowDD); vline(g, x, y - 23, 13, XM.snowDD);
    for (let i = -10; i <= 10; i++) {
      const h = Math.round(Math.sqrt(110 - i * i) * 0.95);
      vline(g, x + i, y - 23 - h, h, Math.floor((i + 10) / 4.2) % 2 ? XM.snow : XM.red);
    }
  }
  const [paper, ribbon] = d.wrap;
  rect(g, x - 5, y - 9, 11, 9, XM.ink);
  rect(g, x - 4, y - 8, 9, 7, paper); vline(g, x, y - 8, 7, ribbon); hline(g, x - 4, y - 5, 9, ribbon);
  rect(g, x - 3, y - 10, 3, 2, ribbon); rect(g, x + 1, y - 10, 3, 2, ribbon);
  if (!falling) for (let i = 0; i < 4; i++) {                                           // a sparkle now and then
    if (Math.sin(t * 3 + i * 1.7 + d.gx) > 0.6) px(g, x - 8 + Math.floor(hashXY(i, Math.floor(t / 2), 90) * 16), y - 14 + i * 3, '#fff3b8');
  }
  g.globalAlpha = 1;
}

// ═══ the round ════════════════════════════════════════════════════════════════════
let clock = ROUND - FIRST, round = 0;
const done = new Set<number>();   // spots served this round

/** One frame. (L, T, vw, vh): the part of the isometric plane on screen. */
export function sleigh(g: G, t: number, dt: number, proj: Proj, L: number, T: number, vw: number, vh: number): void {
  clock += Math.min(dt, 0.1);     // a hidden tab does not skip a round
  if (clock >= ROUND) { clock -= ROUND; round++; done.clear(); }
  for (const d of drops) d.age += Math.min(dt, 0.1);
  drops = drops.filter((d) => d.age < STAY);
  for (const d of drops) drawDrop(g, d, t, proj);
  const p = clock / FLIGHT;
  if (!round || p >= 1) return;
  const right = round % 2 === 1;                                                        // there, then back
  const cx = L - SW / 2 + (right ? p : 1 - p) * (vw + SW), sack = cx + (right ? -1 : 1) * (SW / 2 - 12);
  const y = Math.round(T + vh * 0.16 - Math.sin(p * Math.PI) * vh * 0.06 + Math.sin(t * 2.2) * 3);
  // a present leaves the sack as it passes over a spot
  for (let n = 0; n < 3; n++) {
    const s = (round * 3 + n * 4) % SPOTS.length, [gx, gy] = SPOTS[s], [X, Y] = proj(gx, gy);
    if (done.has(s) || Math.abs(sack - X) > 14 || Y < y + 60) continue;
    done.add(s);
    drops.push({ gx, gy, z0: Y - y - 20, age: 0, wrap: WRAPS[(round + n) % WRAPS.length] });
  }
  // star dust
  for (let i = 0; i < 70; i++) {
    const s = i % 6 ? 1 : 2;
    g.globalAlpha = (1 - i / 70) * (0.4 + 0.6 * hashXY(i, Math.floor(t * 9), 91));
    rect(g, Math.round(sack + (right ? -i : i) * 2.2), y + 34 + Math.round(Math.sin(i * 0.35 - t * 5) * 4 + (hashXY(i, 3, 92) - 0.5) * 12), s, s, i % 3 ? '#ffe9a0' : '#ffffff');
  }
  g.globalAlpha = 1;
  frames ??= [0, 1, 2, 3].map(buildFrame);
  const img = frames[Math.floor(t * 6) % 4];
  if (right) { g.drawImage(img, Math.round(cx - SW / 2), y); return; }
  g.save();
  g.translate(Math.round(cx + SW / 2), y); g.scale(-1, 1);
  g.drawImage(img, 0, 0);
  g.restore();
}
