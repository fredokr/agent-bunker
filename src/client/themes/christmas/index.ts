// Christmas theme: the bunker, decorated for the season. Its map file is the bunker's plus the decorations
// (public/assets/room-layout-christmas.json): a tree, presents, snowmen and candy canes. Snow falls, string lights
// blink along the walls (sky.ts), and Santa's sleigh flies over every 40 s and drops presents (sleigh.ts).

import './hud.css';
import type { Theme } from '../theme.ts';
import { CHRISTMAS_KITS, buildChristmasOperators } from './crew.ts';
import { applyChristmasHud, christmasZoneName, removeChristmasHud } from './hud.ts';
import { CHRISTMAS_ISO, CHRISTMAS_OBJECTS } from './objects.ts';
import { buildChristmasTiles, buildChristmasWalls, christmasSlab } from './room.ts';
import { christmasAmbient, christmasBackground, christmasOverlay } from './sky.ts';

export const CHRISTMAS: Theme = {
  id: 'christmas',
  label: 'CHRISTMAS',
  title: 'North Pole · Agent Ops',
  brand: 'NORTH POLE',
  sub: 'AGENT OPS · WORKSHOP 24',
  layout: 'room-layout-christmas.json',
  isoOnly: true,
  kits: CHRISTMAS_KITS,
  objects: CHRISTMAS_OBJECTS,
  isoObjects: CHRISTMAS_ISO,
  tiles: buildChristmasTiles,
  walls: buildChristmasWalls,
  isoOperator: buildChristmasOperators,
  slabEdge: christmasSlab,
  zoneLabel: { color: '#fff3d6', alpha: 0.6 },
  zoneName: christmasZoneName,
  background: christmasBackground,
  overlay: christmasOverlay,
  ambient: christmasAmbient,
  shell: applyChristmasHud,
  unshell: removeChristmasHud,
};
