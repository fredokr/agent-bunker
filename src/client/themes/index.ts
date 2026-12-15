// The themes, and how their art gets built.
//
// Only the bunker is in the main bundle. Every other theme is a separate chunk (its art, HUD code and CSS),
// fetched only when it is picked: people who never switch themes never download them.
//
// Each floor has a theme (building panel, or THEME for the floor on screen), and the whole page follows the floor
// on screen: its map, and the HUD's look and wording (applyUi, switched while the lift hides the view). The theme
// picked last (THEME, ?theme=) is also the default for new floors. Floors can mix themes.
// A theme's art is generated from catalogues (operator kits, objects, isometric builders) that are module-level
// lists. withTheme() puts one theme's catalogues in place while its art is built, then restores the page's.

import { STATE_LABEL } from '../../shared/protocol.ts';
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
  { id: 'serverroom', label: 'SERVER ROOM', load: () => import('./serverroom/index.ts').then((m) => m.SERVER_ROOM) },
  { id: 'christmas', label: 'CHRISTMAS', load: () => import('./christmas/index.ts').then((m) => m.CHRISTMAS) },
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

/** The theme picked last: the default for new floors (THEME button, kept in this browser). */
export function saveDefaultTheme(id: string): void {
  try { localStorage.setItem(KEY, id); } catch { /* storage blocked: ?theme= still works */ }
}

// the page as the bunker has it, taken before any theme changes it
let base: { title: string; brand: string; sub: string; labels: Record<string, string> } | undefined;
let ui: Theme | undefined;

/**
 * Dresses the page in t: catalogues, body[data-theme] (the theme's CSS), tab title, brand, THEME button, and its
 * shell (HUD wording). The previous theme's shell is undone first. Called for the floor on screen (main.ts bind).
 */
export function applyUi(t: Theme): void {
  if (ui === t) return;
  const brand = document.querySelector('.brand b'), sub = document.querySelector('.brand small');
  base ??= { title: document.title, brand: brand?.textContent ?? '', sub: sub?.textContent ?? '', labels: { ...STATE_LABEL } };
  ui?.unshell?.();
  Object.assign(STATE_LABEL, base.labels);
  page = t;
  useCatalogues(t);
  document.body.dataset.theme = t.id;
  document.title = t.title ?? base.title;
  if (brand) brand.textContent = t.brand ?? base.brand;
  if (sub) sub.textContent = t.sub ?? base.sub;
  const btn = document.getElementById('btn-theme');
  if (btn) btn.textContent = `THEME: ${t.label}`;
  ui = t;
  t.shell?.();
}

/** Start-up: dresses the page in t, and wires THEME (next theme for the floor on screen, see main.ts). */
export function installTheme(t: Theme, onNext: () => void): Theme {
  applyUi(t);
  const btn = document.getElementById('btn-theme');
  if (btn) btn.onclick = onNext;
  return t;
}
