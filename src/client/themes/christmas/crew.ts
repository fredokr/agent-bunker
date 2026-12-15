// Christmas theme: the crew. The bunker's operators (iso/iso-operator.ts) in winter kits, with a hat and a scarf
// painted over each frame: Santa hats, elf hats with pointed ears, antlers with a red nose, and one full Santa.

import { POSE_LIST, outline } from '../../art/operator.ts';
import type { OpPalette } from '../../art/palette.ts';
import { canvas, hline, px, rect, vline, type G } from '../../art/pixel.ts';
import { drawIsoOperator, ICELL_H, ICELL_W, IFRAMES, IPOSES, irig, IVIEWS } from '../../iso/iso-operator.ts';
import { XM } from './palette.ts';

type Hat = 'santa' | 'elf' | 'antlers';
interface Outfit { hat: Hat; scarf?: [string, string]; beard?: boolean }

const RED = { uni: XM.red, uniD: XM.redD, uniL: XM.redL }, GREEN = { uni: XM.green, uniD: XM.greenD, uniL: XM.greenL };
const BROWN = { uni: XM.fur, uniD: XM.furD, uniL: XM.furL };
const LEATHER = { gear: '#5a3b26', gearD: '#3d2819', gearL: '#7a5438' };
const SKIN = [['#f0c3a0', '#c99573'], ['#c48e66', '#9a6a4a'], ['#8d5a3b', '#6b4229'], ['#5e3a26', '#46291a']];
const skin = (i: number) => ({ skin: SKIN[i][0], skinD: SKIN[i][1] });

/** Same variant ids as the bunker's kits (sprites.json names them). 'beret' = plain hair under the hat. */
export const CHRISTMAS_KITS: OpPalette[] = [
  { id: 'olive', ...GREEN, gear: XM.redD, gearD: '#6a101a', gearL: XM.red, ...skin(0), hair: '#b5622e', boot: '#4a2d1a', accent: XM.gold, head: 'beret' },
  { id: 'desert', ...RED, gear: XM.greenD, gearD: '#14452a', gearL: XM.green, ...skin(1), hair: '#2b211a', boot: '#3b2f22', accent: XM.gold, head: 'beret' },
  { id: 'urban', uni: '#3f6da8', uniD: '#2d5080', uniL: '#5f8dc8', gear: '#d7e2f0', gearD: '#a9b9cf', gearL: '#ffffff', ...skin(2), hair: '#1d1a17', boot: '#2a2f3a', accent: '#8fd0ff', head: 'beret' },
  { id: 'navy', ...RED, gear: XM.red, gearD: '#1c1a1c', gearL: XM.redL, ...skin(0), hair: XM.snow, boot: '#1c1a1c', accent: XM.snow, head: 'beret' },
  { id: 'blackops', ...BROWN, ...LEATHER, ...skin(3), hair: '#121110', boot: '#2a1a10', accent: '#ff5a5f', head: 'beret' },
  { id: 'arctic', uni: '#dfe8f3', uniD: '#b3c2d6', uniL: '#ffffff', gear: XM.red, gearD: XM.redD, gearL: XM.redL, ...skin(1), hair: '#3b2a1e', boot: '#5a4636', accent: XM.gold, head: 'beret' },
  { id: 'woodland', uni: '#a8744a', uniD: '#805433', uniL: '#c9946a', ...LEATHER, ...skin(2), hair: '#1d1712', boot: '#2f1f14', accent: XM.gold, head: 'beret' },
  { id: 'hazmat', uni: '#d9a73a', uniD: '#ad8027', uniL: '#f2c865', gear: XM.greenD, gearD: '#14452a', gearL: XM.green, ...skin(0), hair: '#2b211a', boot: '#4a2d1a', accent: '#ff5a5f', head: 'beret' },
];
const OUTFITS: Record<string, Outfit> = {
  olive: { hat: 'elf' },
  desert: { hat: 'santa', scarf: [XM.snow, XM.green] },
  urban: { hat: 'santa', scarf: [XM.red, XM.snow] },
  navy: { hat: 'santa', beard: true },
  blackops: { hat: 'antlers', scarf: [XM.red, XM.green] },
  arctic: { hat: 'santa', scarf: [XM.green, XM.snow] },
  woodland: { hat: 'antlers', scarf: [XM.gold, XM.red] },
  hazmat: { hat: 'elf' },
};

/** x, y = the head box as iso-operator.ts places it; seen from behind, the tip falls on the other side. */
function hat(g: G, kind: Hat, x: number, y: number, back: boolean, p: OpPalette) {
  const m = (dx: number, w = 1) => (back ? x + 32 - dx - w : x + dx);   // mirrored about the head (x 10–21)
  if (kind === 'antlers') {
    hline(g, x + 10, y + 4, 12, XM.furD);
    for (const ax of [11, 19]) {
      vline(g, x + ax, y - 1, 5, XM.furL); vline(g, x + ax + 1, y + 1, 3, XM.fur);
      for (const [dx, dy] of [[-1, -2], [1, -2], [2, 0], [-1, 1]]) px(g, x + ax + dx, y + dy, XM.furL);
    }
    if (!back) { rect(g, x + 21, y + 10, 2, 2, '#ff4a50'); px(g, x + 21, y + 10, '#ffb0b0'); }   // red nose
    return;
  }
  const santa = kind === 'santa';
  const c = santa ? XM.red : XM.green, d = santa ? XM.redD : XM.greenD, l = santa ? XM.redL : XM.greenL;
  rect(g, x + 10, y + 1, 12, 4, c); rect(g, x + 11, y - 1, 10, 2, c); hline(g, m(12, 7), y - 2, 7, c);
  hline(g, x + 13, y - 1, 5, l); vline(g, back ? x + 10 : x + 21, y + 1, 3, d);
  rect(g, m(8, 4), y - 1, 4, 3, d); rect(g, m(6, 3), y + 1, 3, 4, c);                            // the tip folds over
  if (santa) {
    rect(g, x + 9, y + 4, 14, 3, XM.snow); hline(g, x + 9, y + 6, 14, XM.snowD);
    rect(g, m(5, 4), y + 5, 4, 4, XM.snow); px(g, m(5), y + 8, XM.snowD);
    return;
  }
  hline(g, x + 9, y + 5, 14, XM.red);
  for (let i = 0; i < 14; i += 2) px(g, x + 9 + i, y + 6, XM.red);
  rect(g, m(6, 2), y + 5, 2, 2, XM.gold);                                                        // bell
  if (!back) { px(g, x + 12, y + 8, p.skin); px(g, x + 11, y + 7, p.skin); px(g, x + 10, y + 6, p.skin); px(g, x + 12, y + 9, p.skinD); }
}

export function buildChristmasOperators(p: OpPalette): HTMLCanvasElement {
  const o: Outfit = OUTFITS[p.id] ?? { hat: 'santa' };
  const [c, g] = canvas(ICELL_W * IFRAMES, ICELL_H * POSE_LIST.length * IVIEWS.length);
  POSE_LIST.forEach((pose, pi) => IVIEWS.forEach((view, vi) => {
    for (let f = 0; f < IPOSES[pose].frames; f++) {
      const r = irig(pose, f), back = view === 'back', k = back ? -1 : 1;
      g.save();
      g.translate(f * ICELL_W, (pi * 2 + vi) * ICELL_H);
      g.beginPath(); g.rect(0, 0, ICELL_W, ICELL_H); g.clip();
      drawIsoOperator(g, 0, 0, p, pose, view, f);
      g.translate(r.lean * k, 0);
      const x = Math.max(-1, Math.min(1, r.hx * k)), y = 3 + r.b + r.hy, neck = 17 + r.b;   // as drawIsoOperator
      if (o.scarf) {
        for (let i = 0; i < 12; i++) rect(g, 10 + i, neck, 1, 3, o.scarf[(i >> 1) % 2]);
        if (!back) for (let i = 0; i < 6; i++) hline(g, 12, neck + 3 + i, 3, o.scarf[(i >> 1) % 2]);
      }
      if (o.beard && !back) {
        rect(g, x + 13, y + 11, 9, 4, XM.snow); rect(g, x + 14, y + 15, 7, 3, XM.snow); hline(g, x + 15, y + 18, 4, XM.snowD);
        hline(g, x + 18, y + 12, 2, '#b06a5a');
        vline(g, 16, neck + 4, 9, XM.snow);   // the coat's white trim
      }
      hat(g, o.hat, x, y, back, p);
      g.restore();
    }
  }));
  outline(g, c.width, c.height, ICELL_W, ICELL_H);
  return c;
}
