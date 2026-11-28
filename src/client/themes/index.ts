// The themes, and installTheme(): it runs once at start-up, before the art is generated.
//
// Only the bunker is in the main bundle. Every other theme is a separate chunk (its art, HUD code and CSS),
// fetched only when it is picked: people who never switch themes never download them.

import { OBJECTS } from '../art/objects.ts';
import { OPERATORS } from '../art/palette.ts';
import { addIsoObjects } from '../iso/iso-objects.ts';
import { BUNKER, setTheme, type Theme } from './theme.ts';

export interface ThemeEntry {
  id: string;
  label: string;                  // on the THEME button, known before the theme is loaded
  load(): Promise<Theme>;
}

export const THEMES: ThemeEntry[] = [
  { id: BUNKER.id, label: BUNKER.label, load: async () => BUNKER },
  { id: 'paddock', label: 'PADDOCK', load: () => import('./paddock/index.ts').then((m) => m.PADDOCK) },
];

const KEY = 'bunker.theme';

/** ?theme=<id>, else the last one picked with the THEME button, else the bunker. Loads it. */
export async function pickTheme(): Promise<Theme> {
  let id: string | null = null;
  try { id = new URLSearchParams(location.search).get('theme') ?? localStorage.getItem(KEY); } catch { /* storage blocked */ }
  const entry = THEMES.find((t) => t.id === id);
  if (!entry) return BUNKER;
  try { return await entry.load(); }
  catch (e) { console.warn(`theme "${entry.id}" failed to load, using the bunker`, e); return BUNKER; }  // offline, or a stale page after an update
}

/** Makes t the active theme: its art joins the catalogues, its texts go on the page. */
export function installTheme(t: Theme): Theme {
  setTheme(t);
  if (t.kits) OPERATORS.splice(0, OPERATORS.length, ...t.kits);
  if (t.objects) Object.assign(OBJECTS, t.objects);
  if (t.isoObjects) addIsoObjects(t.isoObjects);
  document.body.dataset.theme = t.id;
  if (t.title) document.title = t.title;
  const brand = document.querySelector('.brand b'), sub = document.querySelector('.brand small');
  if (brand && t.brand) brand.textContent = t.brand;
  if (sub && t.sub) sub.textContent = t.sub;
  const btn = document.getElementById('btn-theme');
  if (btn) {
    btn.textContent = `THEME: ${t.label}`;
    btn.onclick = () => {
      const i = THEMES.findIndex((e) => e.id === t.id);
      const next = THEMES[(i + 1) % THEMES.length];
      try { localStorage.setItem(KEY, next.id); } catch { /* storage blocked: the ?theme= below still works */ }
      const params = new URLSearchParams(location.search);
      params.set('theme', next.id);
      location.href = `${location.pathname}?${params.toString()}`;
    };
  }
  t.shell?.();
  return t;
}
