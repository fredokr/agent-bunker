// The themes, and how their art gets built.
//
// Only the bunker is in the main bundle. Every other theme is a separate chunk (its art, HUD code and CSS),
// fetched only when it is picked: people who never switch themes never download them.
//
// Two levels of theme:
// - the page theme (THEME button, ?theme=): the HUD wording and look, and the default for new floors;
// - each floor's theme (building panel): the art of that floor's map. Floors can mix themes.
// A theme's art is generated from catalogues (operator kits, objects, isometric builders) that are module-level
// lists. withTheme() puts one theme's catalogues in place while its art is built, then restores the page theme.

import { loadAssets, type Assets, type SpriteManifest } from '../assets.ts';
import { OBJECTS } from '../art/objects.ts';
import { OPERATORS } from '../art/palette.ts';
import { loadLocalLayout } from '../editor.ts';
import { useIsoObjects } from '../iso/iso-objects.ts';
import type { IsoArt } from '../iso/iso-render.ts';
import type { Layout } from '../world.ts';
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

// the bunker's catalogues, taken before any theme changes them
const BASE_KITS = [...OPERATORS];
const BASE_OBJECTS = { ...OBJECTS };

let page: Theme = BUNKER;

/** Puts t's catalogues in place: the bunker's, plus what t brings (it may replace some). */
function useCatalogues(t: Theme): void {
  setTheme(t);
  OPERATORS.splice(0, OPERATORS.length, ...(t.kits ?? BASE_KITS));
  for (const k of Object.keys(OBJECTS)) delete OBJECTS[k];
  Object.assign(OBJECTS, BASE_OBJECTS, t.objects ?? {});
  useIsoObjects(t.isoObjects);
}

/** Runs fn with t's catalogues in place (art built inside it is t's art), then puts the page theme back. */
export function withTheme<T>(t: Theme, fn: () => T): T {
  if (t === page) return fn();
  useCatalogues(t);
  try { return fn(); } finally { useCatalogues(page); }
}

async function loadTheme(id: string | null): Promise<Theme> {
  const entry = THEMES.find((t) => t.id === id);
  if (!entry) return BUNKER;
  try { return await entry.load(); }
  catch (e) { console.warn(`theme "${entry.id}" failed to load, using the bunker`, e); return BUNKER; }  // offline, or a stale page after an update
}

/** ?theme=<id>, else the last one picked with the THEME button, else the bunker. Loads it. */
export async function pickTheme(): Promise<Theme> {
  let id: string | null = null;
  try { id = new URLSearchParams(location.search).get('theme') ?? localStorage.getItem(KEY); } catch { /* storage blocked */ }
  return loadTheme(id);
}

// ─── kits: a theme's generated art and map, built once and shared by its floors ─────────────────────────────
/** iso: the isometric sheets, filled by the first floor of this theme that is shown (floors.ts). */
export interface Kit { theme: Theme; assets: Assets; layout: Layout; iso?: IsoArt }

const kits = new Map<string, Promise<Kit>>();
let manifest: Promise<SpriteManifest> | undefined;
let queue: Promise<unknown> = Promise.resolve();   // one theme's art at a time: the catalogues are shared

/** The art and map of theme `id` (loaded and generated on first use). */
export function themeKit(id: string): Promise<Kit> {
  let kit = kits.get(id);
  if (!kit) {
    kit = (async () => {
      const t = await loadTheme(id);
      manifest ??= fetch('/assets/sprites.json').then((r) => r.json() as Promise<SpriteManifest>);
      const [m, file] = await Promise.all([
        manifest,
        fetch(`/assets/${t.layout ?? 'room-layout.json'}`).then((r) => r.json() as Promise<Layout>),
      ]);
      const build = queue.then(async () => {
        if (t === page) return loadAssets(m);
        useCatalogues(t);
        try { return await loadAssets(m); } finally { useCatalogues(page); }
      });
      queue = build.catch(() => {});
      return { theme: t, assets: await build, layout: loadLocalLayout(t.id) ?? file };
    })();
    kits.set(id, kit);
  }
  return kit;
}

/** Makes t the page theme: its catalogues by default, its texts on the page. */
export function installTheme(t: Theme): Theme {
  page = t;
  useCatalogues(t);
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
