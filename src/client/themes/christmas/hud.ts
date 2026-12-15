// Christmas theme: wording. The states, the zones painted on the floor, and DEFCON as Santa's list (its five
// verdicts are written by hud.css, from the level the HUD puts on <body>).

import { STATE_LABEL } from '../../../shared/protocol.ts';

const ZONES: Record<string, string> = {
  'TERMINAL BAY': 'TOY WORKSHOP', COMMAND: 'THE LIST', 'COMMS UPLINK': 'SLEIGH BAY', 'MESS & SUPPLY': 'COCOA & COOKIES',
  'BRIEFING HALL': 'ELF HALL', 'SERVER ROOM': 'COAL CELLAR',
};
export const christmasZoneName = (name: string) => ZONES[name] ?? name;

// applyUi (themes/index.ts) puts the state names back when another theme comes on screen; the label is undone here
let undo: (() => void) | undefined;

export function applyChristmasHud(): void {
  Object.assign(STATE_LABEL, { IDLE: 'COCOA', SCANNING: 'LIST CHECK', CODING: 'WORKSHOP', DEPLOYING: 'SLEIGH', BRIEFING: 'ELF HUDDLE', ERROR: 'COAL' });
  const label = document.querySelector('.dlabel')?.firstChild;
  if (label?.nodeType !== Node.TEXT_NODE) return;
  const before = label.nodeValue;
  label.nodeValue = 'SANTA’S LIST ';
  undo = () => { label.nodeValue = before; };
}

export function removeChristmasHud(): void {
  undo?.();
  undo = undefined;
}
