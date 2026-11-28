// Server room theme: shared colours. Every file of this theme takes its colours from here (never from art/palette.ts).
// The operator is invented: Ariadne, a data hall company. Ariadne's thread led the way out of the labyrinth; here the
// labyrinth is the aisles of racks and the thread is the cyan of the fibre. Logo: a square labyrinth in cyan on
// indigo. House colours: indigo, cyan, white. The hall itself: light raised floor, black racks, status LEDs.

export const SR = {
  // house colours (Ariadne)
  indigo: '#1f2466', indigoD: '#151948', indigoL: '#2e3590',
  cyan: '#2fd4ff', cyanD: '#1491b8', cyanL: '#9beaff',
  white: '#eef2f6', whiteD: '#d3dae2',
  ink: '#0a0d12',

  // hardware
  rack: '#1a1d23', rackD: '#101216', rackL: '#2a2e36',     // rack frames, server faces
  bezel: '#30353f', bezelL: '#454b57',                     // server front plates
  steel: '#8e98a5', steelD: '#636c78', steelL: '#bcc4ce',  // brushed metal, cart frames
  plastic: '#c9ced6', plasticD: '#a9b0ba',                  // monitors, keyboards, office plastics

  // the room
  tile: '#b4bcc6', tileD: '#9da6b1', tileL: '#c9d0d8',      // raised-floor tiles (the halls and the NOC: '~')
  perf: '#8fa9c2', perfD: '#7790a8', perfL: '#a9c0d6',      // perforated cold-air tiles (blue tint)
  carpet: '#3a4152', carpetD: '#323849', carpetL: '#454d61', // break room and war room ('.')
  wall: '#d9dee5', wallD: '#bfc6cf', wallL: '#eef1f5',      // insulated wall panels
  glass: 'rgba(150,200,235,0.35)', glassC: '#96c8eb', glassD: '#6fa3c8',
  trench: '#0b0f16', trenchL: '#141b26', trenchD: '#06080c', // the backbone pit under its glass lid (',')
  wood: '#b0835a', woodD: '#8a6442', woodL: '#c99d72',
  plant: '#3f8f4f', plantL: '#5cb06a', plantD: '#2d6b3a',
  sofa: '#3d4a7a', sofaD: '#2f3a63', sofaL: '#4d5c94',

  // light, LEDs and cables
  green: '#3ddc84', greenD: '#1f8a4f',
  amber: '#ffb020', amberD: '#a86f0c',
  red: '#ff3b4e', redD: '#9c1b28',
  blue: '#4d7cff', violet: '#a26bff', ledW: '#e8f7ff',
  cold: '#5ab8ff', hot: '#ff7a3d',                          // cold-aisle air, hot exhaust
  tray: '#e8c547', trayD: '#b89a2e',                        // yellow fibre trays
  cable: ['#3d7bff', '#ffd23f', '#ff4d5e', '#36c46a', '#ff8c2a', '#9b6bff'] as const, // patch cords
} as const;
