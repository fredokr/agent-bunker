// Server room theme: the crew kits (colours only).
// Same 8 variant ids as the bunker (sprites.json names them); the head picks the role (operators.ts).
//
// One company, Ariadne: every kit is cut from the house colours (indigo, cyan, white) plus the everyday greys of a
// data hall (heather, graphite), and every one wears the same marks, painted by operators.ts: the cyan lanyard with
// its white ID badge on the chest, and the cyan square-labyrinth logo on the back.
//
// How operators.ts reads an OpPalette:
//   head    the role. 'helmet' = data-hall technician: zip hoodie with the hood UP, cargo trousers, ESD wrist strap.
//           'cap' = NOC engineer: short-sleeved polo, chinos, cap, headset with a boom mic.
//           'beret' | 'hood' | 'mask' = sysadmins, bare head with headphones, jeans: 'beret' t-shirt and short hair,
//           'hood' open hoodie over a t-shirt and a ponytail, 'mask' t-shirt, curly hair and glasses.
//   uni*    the main garment (hoodie, polo, t-shirt): base, shadow, light.
//   gear*   the second colour: hood strings, polo collar and cap, t-shirt neck rib, the t-shirt under an open hoodie.
//   accent  wrist strap, cap badge, headphone light.
//   boot    shoes (the sole is painted in a contrasting colour).
import type { OpPalette } from '../../art/palette.ts';
import { shade } from '../../iso/isokit.ts';
import { SR } from './palette.ts';

// Skin tones, light to deep: [base, shadow].
const SKIN = {
  fair: ['#f3cfb3', '#d4a687'],
  light: ['#e2b28e', '#bd8a68'],
  olive: ['#c69466', '#a07049'],
  tan: ['#a46c45', '#7f4f31'],
  brown: ['#7b4a2d', '#5d351f'],
  deep: ['#57341f', '#3e2415'],
} as const;
type Skin = keyof typeof SKIN;

const HAIR = {
  black: '#1f1a19', dark: '#3a2a20', brown: '#6a4529', auburn: '#8e4424', blond: '#d9b264', grey: '#a6a7ab',
} as const;

interface Cloth { c: string; d: string; l: string }
const INDIGO: Cloth = { c: SR.indigoL, d: SR.indigo, l: shade(SR.indigoL, 1.22) };
const INK_INDIGO: Cloth = { c: SR.indigo, d: SR.indigoD, l: SR.indigoL };
const WHITE: Cloth = { c: SR.white, d: SR.whiteD, l: '#ffffff' };
const HEATHER: Cloth = { c: SR.steel, d: SR.steelD, l: SR.steelL };            // heather-grey cotton
const TEAL: Cloth = { c: SR.cyanD, d: shade(SR.cyanD, 0.78), l: shade(SR.cyanD, 1.25) };
const CYAN: Cloth = { c: SR.cyan, d: SR.cyanD, l: SR.cyanL };
const GRAPHITE: Cloth = { c: SR.bezelL, d: SR.bezel, l: shade(SR.bezelL, 1.3) };

const kit = (
  id: string, head: OpPalette['head'], uni: Cloth, gear: Cloth, accent: string, boot: string, skin: Skin, hair: keyof typeof HAIR,
): OpPalette => ({
  id, head,
  uni: uni.c, uniD: uni.d, uniL: uni.l,
  gear: gear.c, gearD: gear.d, gearL: gear.l,
  accent, boot, skin: SKIN[skin][0], skinD: SKIN[skin][1], hair: HAIR[hair],
});

export const SERVER_KITS: OpPalette[] = [
  // technician: indigo hoodie, cyan hood strings, green wrist strap
  kit('olive', 'helmet', INDIGO, CYAN, SR.green, SR.rack, 'light', 'dark'),
  // NOC engineer: white polo, indigo collar and cap
  kit('desert', 'cap', WHITE, INK_INDIGO, SR.cyan, SR.rack, 'brown', 'black'),
  // sysadmin (curly hair, glasses): white t-shirt, indigo neck rib
  kit('urban', 'mask', WHITE, INK_INDIGO, SR.cyan, SR.indigoD, 'deep', 'black'),
  // sysadmin (short hair): teal t-shirt, white neck rib
  kit('navy', 'beret', TEAL, WHITE, SR.cyanL, SR.white, 'fair', 'auburn'),
  // NOC engineer: indigo polo, cyan collar and cap
  kit('blackops', 'cap', INK_INDIGO, CYAN, SR.white, SR.white, 'tan', 'black'),
  // technician: heather-grey hoodie, indigo strings, amber wrist strap
  kit('arctic', 'helmet', HEATHER, INK_INDIGO, SR.amber, SR.indigoD, 'olive', 'brown'),
  // sysadmin (ponytail): graphite open hoodie over a white t-shirt
  kit('woodland', 'hood', GRAPHITE, WHITE, SR.cyan, SR.white, 'light', 'blond'),
  // sysadmin (short hair): indigo t-shirt, cyan neck rib
  kit('hazmat', 'beret', INDIGO, CYAN, SR.cyan, SR.rack, 'brown', 'dark'),
];
