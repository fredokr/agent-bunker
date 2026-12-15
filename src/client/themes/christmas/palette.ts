// Christmas theme: shared colours. Every file of this theme takes its colours from here.

export const XM = {
  red: '#c8242f', redD: '#8e1622', redL: '#e8505a',
  green: '#2f8f4a', greenD: '#1d5f33', greenL: '#57b86f',
  gold: '#f2c14e', goldD: '#b5832a',
  snow: '#f2f7ff', snowD: '#c3d3ea', snowDD: '#93aacb',
  wood: '#7b5539', woodD: '#5d3f2a', woodL: '#94694a',
  ice: '#86b4d2', iceD: '#6596b8', iceL: '#b9dcef',
  coal: '#343844', coalD: '#262934', coalL: '#464c5b',
  fur: '#8a5a36', furD: '#653f25', furL: '#b48257',
  blue: '#3f74c8', purple: '#8a4fc0',
  skin: '#f0c3a0', ink: '#141722',
} as const;

/** Colours of the string lights, in the order they hang: [lit, unlit]. */
export const BULBS: [string, string][] = [
  ['#ff5a5f', '#5e2a33'], ['#ffd35c', '#5f5230'], ['#63e08a', '#2a5540'], ['#66b8ff', '#2b4463'], ['#ff8fd0', '#5d3450'],
];
