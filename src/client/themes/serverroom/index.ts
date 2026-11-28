// Server room theme: a data hall run by an invented company, Ariadne (her thread led the way out of the labyrinth;
// here the labyrinth is the aisles of racks and the thread is the cyan of the fibre). Map:
// public/assets/room-layout-serverroom.json (32 × 25): the break room and the war room under the north wall, three
// halls (COLD AISLE, ARCHIVE, HOT AISLE), the NOC, a glass rail, and the BACKBONE, a glass-covered trench where the
// packets race by (backbone.ts). The HUD becomes a NOC console, and DEFCON the status of the hall (hud.ts).

import './hud.css';
import type { Theme } from '../theme.ts';
import { serverAmbient, watchLevel } from './backbone.ts';
import { applyServerHud, removeServerHud, serverZoneName } from './hud.ts';
import { SERVER_KITS } from './kits.ts';
import { SERVER_ISO, SERVER_OBJECTS, serverEmit } from './objects.ts';
import { buildServerOperatorSheet } from './operators.ts';
import { SR } from './palette.ts';
import { serverBackground, serverOverlay, serverSlab } from './scene.ts';
import { buildServerTileset } from './tiles.ts';
import { buildServerWalls } from './walls.ts';

export const SERVER_ROOM: Theme = {
  id: 'serverroom',
  label: 'SERVER ROOM',
  title: 'Ariadne · Data hall',
  brand: 'ARIADNE',
  sub: 'DATA HALL · NOC',
  layout: 'room-layout-serverroom.json',
  isoOnly: true,
  kits: SERVER_KITS,
  objects: SERVER_OBJECTS,
  isoObjects: SERVER_ISO,
  tiles: buildServerTileset,
  walls: buildServerWalls,
  isoOperator: buildServerOperatorSheet,
  slabEdge: serverSlab,
  zoneLabel: { color: SR.indigo, alpha: 0.5 },
  zoneName: serverZoneName,
  background: serverBackground,
  overlay: (level, pulse) => { watchLevel(level); return serverOverlay(level, pulse); },
  emit: serverEmit,
  ambient: serverAmbient,
  liveObjects: ['srDash', 'srDays', 'srTapeLib', 'srCore'],
  alarmObjects: ['srDash', 'srDays', 'srRack', 'srNetRack', 'srStorage', 'srTapeLib', 'srNocDesk', 'srCore', 'srWarTable'],
  shell: applyServerHud,
  unshell: removeServerHud,
};
