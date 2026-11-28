// Server room theme: the BACKBONE, the glass-covered trench along the front of the hall (rows 20-23), and what goes
// by in it (Theme.ambient: drawn after objects and operators; nobody walks there).
//
//   packets   trains of light racing through the fibre under the glass, both ways: every 0.5-2.5 s a train of 3-8
//             packets on one conduit; sometimes two flows side by side, racing; now and then a BURST, a wave on
//             every conduit at once (a backup going out). Each packet is a bright head with a fading trail.
//   robot     every 35-70 s a small inspection robot rides along the lid, stops once to sweep the fibre with its
//             scanner, beacon blinking, and drives on.
// The hall's status (DEFCON, read through Theme.overlay → watchLevel) changes the traffic: NOMINAL and ADVISORY run
// free; DEGRADED turns the packets amber, slows them and drops some (a red flash where one dies); MAJOR INCIDENT
// sends red retransmissions that stall and restart; OUTAGE takes the link down: no traffic, the conduits pulse red.
//
// The conduits: the trench tiles (tiles.ts, grate0/1) carry two per tile row, centred on v = 5 and v = 12, so the
// eight lanes sit at y = row + 5.5/16 and row + 12.5/16 for rows 20-23.
// Sprites are built once; a frame only moves numbers and draws (no allocation).
// ?backbone=15 freezes a scene for screenshots: the robot scanning at x = 15, three trains on the way.

import type { G } from '../../art/pixel.ts';
import { Iso } from '../../iso/isokit.ts';
import { shadow, Vox } from '../../iso/vox.ts';
import { SR } from './palette.ts';

let level = 5;
/** The hall's status, 5 NOMINAL … 1 OUTAGE (called every frame by the theme's overlay). */
export function watchLevel(l: number): void { level = l; }

// world → iso px, learnt once from the engine's projection (affine), so a frame never calls it
let ready = false;
let P0x = 0, P0y = 0, PXx = 0, PXy = 0, PYx = 0, PYy = 0;
const wx = (gx: number, gy: number) => P0x + gx * PXx + gy * PYx;
const wy = (gx: number, gy: number) => P0y + gx * PXy + gy * PYy;

const X0 = 1, X1 = 31, ROW0 = 20, ROWS = 4;
const LANES: number[] = [];
for (let r = 0; r < ROWS; r++) LANES.push(ROW0 + r + 5.5 / 16, ROW0 + r + 12.5 / 16);
const clip = [0, 0, 0, 0, 0, 0, 0, 0];

// ─── packets ─────────────────────────────────────────────────────────────────────
const COLORS = [SR.cyan, SR.cyanL, SR.ledW, SR.violet, SR.green];
interface Packet { on: boolean; lane: number; x: number; dir: 1 | -1; speed: number; trail: number; color: string; drop: number; stall: number }
const packets: Packet[] = Array.from({ length: 96 }, () => ({ on: false, lane: 0, x: 0, dir: 1, speed: 0, trail: 0, color: SR.cyan, drop: -1, stall: 0 }));
interface Flash { on: boolean; x: number; y: number; t: number }
const flashes: Flash[] = Array.from({ length: 8 }, () => ({ on: false, x: 0, y: 0, t: 0 }));

let nextTrain = 1, nextBurst = 14 + Math.random() * 16;

function take(): Packet | undefined { for (const p of packets) if (!p.on) return p; return undefined; }

/** A train of n packets on one lane, all at the same speed, spaced out behind the first (`lead` tiles back). */
function train(lane: number, dir: 1 | -1, n: number, speed: number, color: string, lead = 0) {
  const start = dir === 1 ? X0 - 1 : X1 + 1;
  let gap = lead;
  for (let i = 0; i < n; i++) {
    const p = take();
    if (!p) return;
    p.on = true; p.lane = lane; p.dir = dir; p.speed = speed; p.color = color;
    p.x = start - dir * gap;
    p.trail = 1.2 + Math.random() * 1.6;
    p.stall = 0;
    // DEGRADED: some packets die on the way (the distance they get, from where they entered)
    p.drop = level === 3 && Math.random() < 0.3 ? 4 + Math.random() * (X1 - X0 - 8) : -1;
    gap += 0.5 + Math.random() * 0.9;
  }
}

function spawnTrain() {
  const slow = level === 3 ? 0.55 : level === 2 ? 0.45 : 1;
  const color = level === 3 ? SR.amber : level === 2 ? SR.red : COLORS[Math.floor(Math.random() * COLORS.length)];
  const dir: 1 | -1 = Math.random() < 0.55 ? 1 : -1;
  const lane = Math.floor(Math.random() * LANES.length);
  const speed = ((X1 - X0) / (1.1 + Math.random() * 1.1)) * slow;
  train(lane, dir, 3 + Math.floor(Math.random() * 6), speed, color);
  // two flows side by side, racing (only when the hall is calm)
  if (level >= 4 && Math.random() < 0.3) {
    const other = lane % 2 ? lane - 1 : lane + 1;
    train(other, dir, 3 + Math.floor(Math.random() * 4), speed * (1 + (Math.random() - 0.4) * 0.12), COLORS[Math.floor(Math.random() * COLORS.length)], Math.random() * 1.5);
  }
}

/** A burst: a wave on every lane at once (a backup going out), all one way, the middle lanes ahead. */
function burst() {
  const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
  const speed = (X1 - X0) / 1.4;
  for (let l = 0; l < LANES.length; l++) train(l, dir, 4 + Math.floor(Math.random() * 3), speed * (0.94 + Math.random() * 0.12), l % 3 ? SR.cyan : SR.ledW, Math.abs(l - 3.5) * 0.25);
}

function stepPackets(dt: number) {
  if (level === 1) { for (const p of packets) p.on = false; return; }   // OUTAGE: the link is down
  nextTrain -= dt;
  if (nextTrain <= 0) { spawnTrain(); nextTrain = (level <= 3 ? 1.6 : 0.5) + Math.random() * 2; }
  if (level >= 4) { nextBurst -= dt; if (nextBurst <= 0) { burst(); nextBurst = 20 + Math.random() * 25; } }
  for (const p of packets) {
    if (!p.on) continue;
    if (p.stall > 0) { p.stall -= dt; continue; }
    // MAJOR INCIDENT: retransmissions stall and start again
    if (level === 2 && Math.random() < dt * 0.9) { p.stall = 0.25 + Math.random() * 0.5; continue; }
    p.x += p.dir * p.speed * dt;
    const went = p.dir === 1 ? p.x - X0 : X1 - p.x;
    if (p.drop >= 0 && went >= p.drop) {
      p.on = false;
      const f = flashes.find((q) => !q.on);
      if (f) { f.on = true; f.x = p.x; f.y = LANES[p.lane]; f.t = 0; }
      continue;
    }
    if (p.dir === 1 ? p.x - p.trail > X1 + 1 : p.x + p.trail < X0 - 1) p.on = false;
  }
  for (const f of flashes) if (f.on && (f.t += dt) > 0.4) f.on = false;
}

function drawPackets(g: G) {
  const prev = g.globalCompositeOperation;
  g.globalCompositeOperation = 'lighter';
  for (const p of packets) {
    if (!p.on) continue;
    const y = LANES[p.lane];
    const hx = Math.round(wx(p.x, y)), hy = Math.round(wy(p.x, y));
    // the trail: 2:1 iso steps back along the lane, 2 px thick, fading out, with a faint glow around it
    const steps = Math.round(p.trail * 8);
    g.fillStyle = p.color;
    for (let k = 1; k <= steps; k++) {
      const a = 1 - k / steps, X = hx - p.dir * k * 2, Y = hy - p.dir * k;
      g.globalAlpha = 0.85 * a;
      g.fillRect(X, Y, 2, 2);
      g.globalAlpha = 0.22 * a;
      g.fillRect(X, Y - 1, 2, 1); g.fillRect(X, Y + 2, 2, 1);
    }
    // the head: a soft halo, a bright core, a white-hot centre
    g.globalAlpha = 0.35;
    g.fillRect(hx - 4, hy - 2, 9, 6);
    g.globalAlpha = 1;
    g.fillRect(hx - 2, hy, 5, 2);
    g.fillStyle = '#ffffff';
    g.fillRect(hx - 1, hy, 3, 2);
  }
  for (const f of flashes) {
    if (!f.on) continue;
    const X = Math.round(wx(f.x, f.y)), Y = Math.round(wy(f.x, f.y)), r = Math.round(1 + f.t * 14);
    g.globalAlpha = Math.max(0, 0.8 - f.t * 2.2);
    g.fillStyle = SR.red;
    g.fillRect(X - r, Y, r * 2 + 1, 1);
    g.fillRect(X, Y - Math.ceil(r / 2), 1, r + 1);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = prev;
}

/** OUTAGE: the dead conduits pulse dull red along the whole trench, in broken dashes that crawl. */
function drawDown(g: G, t: number) {
  g.globalAlpha = 0.18 + 0.14 * Math.sin(t * 3);
  g.fillStyle = SR.red;
  const n = Math.round((X1 - X0) * 8), crawl = Math.floor(t * 6);
  for (const y of LANES) {
    const x0 = Math.round(wx(X0, y)), y0 = Math.round(wy(X0, y));
    for (let k = 0; k < n; k++) if ((k + crawl) % 5) g.fillRect(x0 + k * 2, y0 + k, 2, 1);
  }
  g.globalAlpha = 1;
}

// ─── the inspection robot ────────────────────────────────────────────────────────
const BOT_W = 22, BOT_D = 14, BOT_H = 26;
const BOT: HTMLCanvasElement[][] = [[], []];   // [east, west] × 2 frames (beacon on / off)
let botOX = 0, botOY = 0;

/** The robot model; `west` puts its camera on the west end (it drives the other way). */
function buildBot(frame: number, west: boolean): Iso {
  const iso = new Iso(BOT_W, BOT_D, BOT_H, 2);
  shadow(iso, 1, 1, BOT_W - 2, BOT_D - 2, 0.35, false, [4, 8, 16]);
  const v = new Vox(BOT_W, BOT_D, BOT_H, 1);
  const X = (x: number, w = 1) => (west ? BOT_W - x - w : x);       // mirror along x
  for (const [x, y] of [[2, 1], [16, 1], [2, 10], [16, 10]]) {
    const cx = X(x + 2, 0);
    v.cylY(cx, 2, y, 3, 2, (xx, _y, z) => (Math.hypot(xx + 0.5 - cx, z + 0.5 - 2) < 1 ? SR.steel : SR.rackD));
  }
  v.box(1, 2, 2, 20, 10, 7, SR.indigo);
  v.box(1, 2, 9, 20, 10, 1, SR.indigoL);
  for (let x = 1; x < 21; x++) v.set(x, 11, 5, '!' + SR.cyan);                  // light strip along its side
  v.box(X(4, 8), 4, 10, 8, 6, 3, SR.bezel);                                       // a drive caddy on its back
  for (let x = 5; x < 12; x += 2) v.set(X(x), 9, 11, '!' + SR.green);
  v.box(X(15, 2), 6, 10, 2, 2, 9, SR.steelD);                                     // mast, camera head, lens
  v.box(X(13, 6), 4, 19, 6, 6, 4, SR.white);
  v.set(X(18), 7, 21, '!' + SR.cyanL); v.set(X(18), 6, 21, '!' + SR.cyan);
  v.box(X(15, 2), 6, 23, 2, 2, 1, frame ? '!' + SR.amber : SR.amberD);           // beacon
  v.iso(iso);
  iso.outline('rgba(6,10,22,0.55)');
  return iso;
}

const bot = { on: false, x: 0, dir: 1 as 1 | -1, y: 21.55, stopAt: 0, wait: 0, scanned: false };
let nextBot = 18 + Math.random() * 20;

const FREEZE = (() => {
  try { const v = new URLSearchParams(location.search).get('backbone'); return v === null ? -1 : Number(v) || 15; } catch { return -1; }
})();

function stepBot(dt: number) {
  if (!bot.on) {
    nextBot -= dt;
    if (nextBot > 0 || level === 1) return;
    bot.on = true; bot.dir = Math.random() < 0.5 ? 1 : -1;
    bot.x = bot.dir === 1 ? X0 - 2 : X1 + 2;
    bot.stopAt = X0 + 7 + Math.random() * (X1 - X0 - 14);
    bot.wait = 0; bot.scanned = false;
    nextBot = 35 + Math.random() * 35;
    return;
  }
  if (bot.wait > 0) { bot.wait -= dt; return; }
  const before = bot.x;
  bot.x += bot.dir * 2.6 * dt;
  if (!bot.scanned && (before - bot.stopAt) * (bot.x - bot.stopAt) <= 0) { bot.scanned = true; bot.wait = 2.2; }
  if (bot.dir === 1 ? bot.x > X1 + 2.5 : bot.x < X0 - 2.5) bot.on = false;
}

function drawBot(g: G, t: number) {
  // while it scans: a fan of cyan light sweeping the glass ahead of it
  if (bot.wait > 0) {
    const sweep = Math.sin(t * 5) * 0.6, d = bot.dir;
    const hx = wx(bot.x + d * 0.6, bot.y), hy = wy(bot.x + d * 0.6, bot.y);
    const ax = wx(bot.x + d * 2.6, bot.y + sweep - 0.7), ay = wy(bot.x + d * 2.6, bot.y + sweep - 0.7);
    const bx = wx(bot.x + d * 2.6, bot.y + sweep + 0.7), by = wy(bot.x + d * 2.6, bot.y + sweep + 0.7);
    g.globalAlpha = 0.2 + 0.1 * Math.sin(t * 17);
    g.fillStyle = SR.cyan;
    g.beginPath(); g.moveTo(hx, hy); g.lineTo(ax, ay); g.lineTo(bx, by); g.closePath(); g.fill();
    g.globalAlpha = 1;
  }
  const gx = bot.x - BOT_W / 32, gy = bot.y - BOT_D / 32;
  g.drawImage(BOT[bot.dir === 1 ? 0 : 1][Math.floor(t * 3) & 1], Math.round(wx(gx, gy)) - botOX, Math.round(wy(gx, gy)) - botOY);
}

// ─── per frame ──────────────────────────────────────────────────────────────────
/** World-space animation drawn after objects and operators (the backbone is the front-most strip). */
export function serverAmbient(g: G, t: number, dt: number, proj: (gx: number, gy: number, z?: number) => [number, number]): void {
  if (!ready) {
    const o = proj(0, 0, 0), ax = proj(1, 0, 0), ay = proj(0, 1, 0);
    P0x = o[0]; P0y = o[1]; PXx = ax[0] - o[0]; PXy = ax[1] - o[1]; PYx = ay[0] - o[0]; PYy = ay[1] - o[1];
    const corner = (i: number, gx: number, gy: number) => { clip[i] = wx(gx, gy); clip[i + 1] = wy(gx, gy); };
    corner(0, X0, ROW0 - 1); corner(2, X1, ROW0 - 1); corner(4, X1, ROW0 + ROWS + 0.4); corner(6, X0, ROW0 + ROWS + 0.4);
    for (const w of [0, 1]) for (let f = 0; f < 2; f++) { const iso = buildBot(f, w === 1); BOT[w].push(iso.toCanvas()); botOX = iso.ox; botOY = iso.oy; }
    if (FREEZE >= 0) {
      bot.on = true; bot.x = FREEZE; bot.dir = 1; bot.wait = 1e9; bot.scanned = true;
      train(1, 1, 6, 0, SR.cyan, -(FREEZE - 7));
      train(2, 1, 4, 0, SR.violet, -(FREEZE - 8));
      train(6, -1, 5, 0, SR.ledW, -(X1 - FREEZE - 9));
    }
    ready = true;
  }
  if (FREEZE < 0) { stepPackets(dt); stepBot(dt); }
  g.save();
  g.beginPath();
  g.moveTo(clip[0], clip[1]); g.lineTo(clip[2], clip[3]); g.lineTo(clip[4], clip[5]); g.lineTo(clip[6], clip[7]);
  g.closePath();
  g.clip();
  if (level === 1) drawDown(g, t);
  drawPackets(g);
  if (bot.on) drawBot(g, t);
  g.restore();
}
