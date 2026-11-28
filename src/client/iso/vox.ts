// Voxel kit for theme furniture (moved here from the paddock theme, so every theme can sculpt with it).
//
// An object is SCULPTED in voxels (class Vox: boxes, cylinders, lines, and decals painted from small flat
// textures, so the 3×5 font and a logo land on any face). One model gives both views:
//   · isometric: one voxel = one pixel at (x − y, (x + y)/2 − z), drawn far → near; each voxel takes the tone of
//     the face the camera sees (top light, south face mid, east face dark); a '!' colour glows (no shading), an
//     rgba colour is see-through (glass);
//   · flat: the same voxels seen from the south at a steep angle.
// voxObject() turns a model into the two definitions the engine needs: the flat ObjDef (editor, FLAT view) and the
// isometric builder, registered in the theme's own isoObjects record.

import type { Glow, ObjDef } from '../art/objects.ts';
import { canvas, type G } from '../art/pixel.ts';
import type { IsoGlow, IsoObjDef } from './iso-objects.ts';
import { rgba, shade, type Iso, type Tex } from './isokit.ts';

type RGBA = [number, number, number, number];
export type Paint = string | null | undefined | ((x: number, y: number, z: number) => string | null | undefined);

// ─── materials ──────────────────────────────────────────────────────────────────
interface Mat { up: RGBA; south: RGBA; east: RGBA; solid: boolean }
const MATS: Mat[] = [{ up: [0, 0, 0, 0], south: [0, 0, 0, 0], east: [0, 0, 0, 0], solid: false }];
const MAT_ID = new Map<string, number>();

/** Material of a colour: shaded '#rrggbb', glowing '!#rrggbb', see-through 'rgba(…)'. */
function mat(c: string): number {
  let id = MAT_ID.get(c);
  if (id === undefined) {
    const lit = c.charCodeAt(0) === 33;
    const base = lit ? c.slice(1) : c;
    const v = rgba(base);
    const tone = (k: number): RGBA => {
      if (lit || k === 1) return [v[0], v[1], v[2], v[3]];
      const t = rgba(shade(base, k));
      return [t[0], t[1], t[2], v[3]];
    };
    MATS.push({ up: tone(1.2), south: tone(1), east: tone(0.72), solid: v[3] > 250 });
    id = MATS.length - 1;
    MAT_ID.set(c, id);
  }
  return id;
}

const hex2 = (n: number) => (n < 16 ? '0' : '') + n.toString(16);

function blend(d: Uint8ClampedArray, o: number, c: RGBA) {
  const a = c[3] / 255;
  if (a >= 1) { d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255; return; }
  const da = d[o + 3] / 255, oa = a + da * (1 - a);
  if (oa <= 0) return;
  for (let k = 0; k < 3; k++) d[o + k] = (c[k] * a + d[o + k] * da * (1 - a)) / oa;
  d[o + 3] = oa * 255;
}

export class Vox {
  readonly w: number;
  readonly d: number;
  readonly h: number;
  private readonly m: number;
  private readonly W: number;
  private readonly D: number;
  private readonly c: Uint16Array;

  /** Footprint w × d flat px, h px tall, with an `m` px margin around for overhangs. */
  constructor(w: number, d: number, h: number, m = 2) {
    this.w = w; this.d = d; this.h = h; this.m = m;
    this.W = w + m * 2; this.D = d + m * 2;
    this.c = new Uint16Array(this.W * this.D * h);
  }

  private at(x: number, y: number, z: number): number {
    const X = Math.floor(x) + this.m, Y = Math.floor(y) + this.m, Z = Math.floor(z);
    if (X < 0 || Y < 0 || Z < 0 || X >= this.W || Y >= this.D || Z >= this.h) return -1;
    return (Z * this.D + Y) * this.W + X;
  }
  has(x: number, y: number, z: number) { const i = this.at(x, y, z); return i >= 0 && this.c[i] !== 0; }
  set(x: number, y: number, z: number, p: Paint) {
    const i = this.at(x, y, z);
    if (i < 0) return;
    const c = typeof p === 'function' ? p(x, y, z) : p;
    if (c === null || c === undefined) return;
    this.c[i] = c === '' ? 0 : mat(c);
  }
  box(x: number, y: number, z: number, w: number, d: number, h: number, p: Paint) {
    for (let k = z; k < z + h; k++) for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) this.set(i, j, k, p);
  }
  /** Upright cylinder, centre (cx, cy) in flat px (a voxel's centre is at +0.5). */
  cylZ(cx: number, cy: number, z: number, h: number, r: number, p: Paint) {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 > r * r) continue;
      for (let k = z; k < z + h; k++) this.set(x, y, k, p);
    }
  }
  /** Cylinder lying along y (wheels), centre (cx, cz). */
  cylY(cx: number, cz: number, y: number, d: number, r: number, p: Paint) {
    for (let z = Math.floor(cz - r); z <= Math.ceil(cz + r); z++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      if ((x + 0.5 - cx) ** 2 + (z + 0.5 - cz) ** 2 > r * r) continue;
      for (let j = y; j < y + d; j++) this.set(x, j, z, p);
    }
  }
  line(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, p: Paint) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), 1);
    for (let i = 0; i <= n; i++) this.set(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), Math.round(z0 + ((z1 - z0) * i) / n), p);
  }
  /**
   * Paints a flat texture on the first surface met along a view axis (transparent pixels leave it alone):
   * 'south' u → +x, v → down from z0, looking north from y0 · 'east' u → north from y0, v → down, looking west
   * from x0 · 'top' u → +x, v → +y, looking down from z0.
   */
  decal(side: 'south' | 'east' | 'top', x0: number, y0: number, z0: number, t: Tex, lit = false, depth = 10) {
    const img = t.getContext('2d')!.getImageData(0, 0, t.width, t.height).data;
    for (let v = 0; v < t.height; v++) for (let u = 0; u < t.width; u++) {
      const o = (v * t.width + u) * 4;
      if (img[o + 3] < 128) continue;
      const c = `${lit ? '!' : ''}#${hex2(img[o])}${hex2(img[o + 1])}${hex2(img[o + 2])}`;
      for (let k = 0; k < depth; k++) {
        const x = side === 'south' ? x0 + u : side === 'east' ? x0 - k : x0 + u;
        const y = side === 'south' ? y0 - k : side === 'east' ? y0 - u : y0 + v;
        const z = side === 'top' ? z0 - k : z0 - v;
        if (this.has(x, y, z)) { this.set(x, y, z, c); break; }
      }
    }
  }

  /** Isometric render into an Iso buffer (the footprint origin is the buffer's). */
  iso(iso: Iso, dz = 0) {
    const { W, D, h, m, c } = this, WD = W * D;
    for (let z = 0; z < h; z++) for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) {
      const i = (z * D + y) * W + x, id = c[i];
      if (!id) continue;
      const M = MATS[id];
      let col: RGBA;
      if (z + 1 >= h || !MATS[c[i + WD]].solid) col = M.up;
      else if (y + 1 >= D || !MATS[c[i + W]].solid) col = M.south;
      else if (x + 1 >= W || !MATS[c[i + 1]].solid) col = M.east;
      else continue;
      const fx = x - m, fy = y - m;
      iso.set(Math.floor(iso.ox + fx - fy), Math.floor(iso.oy + (fx + fy) / 2 - z - dz), col);
    }
  }

  /** Flat view: seen from the south, heights squashed by kz, drawn into a w × (d + top) cell. */
  flat(g: G, top: number, kz: number) {
    const { W, D, h, m, c } = this, WD = W * D, fw = this.w, fh = this.d + top;
    const img = new ImageData(fw, fh), d = img.data;
    for (let z = 0; z < h; z++) for (let y = 0; y < D; y++) for (let x = 0; x < W; x++) {
      const i = (z * D + y) * W + x, id = c[i];
      if (!id) continue;
      const M = MATS[id];
      let col: RGBA;
      if (z + 1 >= h || !MATS[c[i + WD]].solid) col = M.up;
      else if (y + 1 >= D || !MATS[c[i + W]].solid) col = M.south;
      else continue;
      const X = x - m, Y = top + y - m - Math.round(z * kz);
      if (X < 0 || Y < 0 || X >= fw || Y >= fh) continue;
      blend(d, (Y * fw + X) * 4, col);
    }
    const [cv, cg] = canvas(fw, fh);
    cg.putImageData(img, 0, 0);
    g.drawImage(cv, 0, 0);
  }
}

/** Soft contact shadow on the floor (z = 0), under everything drawn later. `tint` = the shadow's RGB. */
export function shadow(iso: Iso, x0: number, y0: number, w: number, d: number, a = 0.2, round = false, tint: [number, number, number] = [10, 24, 44]) {
  const c: RGBA = [tint[0], tint[1], tint[2], Math.round(a * 255)];
  const minX = Math.floor(iso.ox + x0 - (y0 + d)), maxX = Math.ceil(iso.ox + x0 + w - y0);
  const minY = Math.floor(iso.oy + (x0 + y0) / 2), maxY = Math.ceil(iso.oy + (x0 + w + y0 + d) / 2);
  for (let Y = minY; Y <= maxY; Y++) for (let X = minX; X <= maxX; X++) {
    const sx = X + 0.5 - iso.ox, sy = Y + 0.5 - iso.oy;
    const x = sx / 2 + sy, y = sy - sx / 2;
    if (x < x0 || y < y0 || x >= x0 + w || y >= y0 + d) continue;
    if (round) { const u = ((x - x0) / w) * 2 - 1, v = ((y - y0) / d) * 2 - 1; if (u * u + v * v > 1) continue; }
    iso.set(X, Y, c);
  }
}

// ─── object wiring ──────────────────────────────────────────────────────────────
export interface VoxSpec {
  w: number; h: number; top: number; modes: number; label: string; solid?: boolean;
  frames?: number; fps?: number; H: number; extraTop?: number;
  glow?: IsoGlow[]; flatGlow?: Glow[];
  shadow?: [number, number, number, number, number?, boolean?]; // x, y, w, d, alpha, round
  shadow2?: [number, number, number, number, number?, boolean?];
  outline?: boolean;
  model: (mode: number, f: number) => Vox;
}

/** Options shared by one theme's objects: the colour of the 1 px contour and of the contact shadows. */
export interface VoxStyle { outline: string; shadow?: [number, number, number] }

/** A voxel object: registers its isometric builder in `iso` and returns its flat definition. */
export function voxObject(iso: Record<string, IsoObjDef>, style: VoxStyle, type: string, s: VoxSpec): ObjDef {
  const frames = s.frames ?? 1, fps = s.fps ?? 1;
  iso[type] = {
    H: s.H, extraTop: s.extraTop, frames, fps, modes: s.modes, glow: s.glow,
    build(b, f, mode) {
      if (s.shadow2) { const [x, y, w, d, a, r] = s.shadow2; shadow(b, x, y, w, d, a, r, style.shadow); }
      if (s.shadow) { const [x, y, w, d, a, r] = s.shadow; shadow(b, x, y, w, d, a, r, style.shadow); }
      s.model(mode, f).iso(b);
      if (s.outline !== false) b.outline(style.outline);
    },
  };
  const kz = Math.min(1, s.top / s.H);
  return {
    w: s.w, h: s.h, top: s.top, frames, fps, modes: s.modes, solid: s.solid ?? true, label: s.label, glow: s.flatGlow,
    draw(g, f, mode) { s.model(mode, f).flat(g, s.top, kz); },
  };
}

/** A floor marking (painted texture, no volume, walked over): drawn under everyone, in both views. */
export function markingObject(iso: Record<string, IsoObjDef>, type: string, w: number, h: number, label: string, paint: () => Tex): ObjDef {
  let t: Tex | undefined;
  const get = () => (t ??= paint());
  iso[type] = { H: 1, frames: 1, fps: 1, modes: 1, build(b) { b.top(0, 0, 0, w * 16, h * 16, get()); } };
  return { w, h, top: 0, frames: 1, fps: 1, modes: 1, solid: false, label, draw(g) { g.drawImage(get(), 0, 0); } };
}
