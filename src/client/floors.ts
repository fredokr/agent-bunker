// Floors: the building. One floor per project (the roster's squad key: the repo, else the project), each with
// its own map, operators, camera and theme. Sub-agents work on their lead's floor.
//
// Every floor keeps running (operators walk, book stations, debrief), but only the floor on screen is drawn,
// and a floor's renderers are built the first time it is shown. Floors of one theme share its art and map
// (themes/index.ts kits), so editing the map changes all of them. An empty floor closes after a while.
// With one project there is one floor and nothing changes on screen; "one room" puts everyone on one floor.
// Every change of what is on screen rides the lift (lift.ts): the doors shut, the next floor is built behind them.

import type { AgentInfo } from '../shared/protocol.ts';
import { STATE_LABEL } from '../shared/protocol.ts';
import { STATE_COLOR } from './art/palette.ts';
import { IsoRenderer } from './iso/iso-render.ts';
import { Lift, type Ride } from './lift.ts';
import { Operator } from './operators.ts';
import { Renderer } from './render.ts';
import { rootOf } from './teams.ts';
import { THEMES, saveDefaultTheme, themeKit, withTheme, type Kit } from './themes/index.ts';
import { World } from './world.ts';

const THEMES_KEY = 'bunker.floorThemes';   // floor name → theme id, in this browser
const SPLIT_KEY = 'bunker.floors';         // 'off' = one room for everyone
const EMPTY_MS = 20_000;                   // an empty floor closes after this (the last one stays)
const ALL = '*';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const load = <T>(k: string, fallback: T): T => { try { const s = localStorage.getItem(k); return s ? (JSON.parse(s) as T) : fallback; } catch { return fallback; } };
const save = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } };

export class Floor {
  key: string;
  label: string;
  readonly kit: Kit;
  readonly world: World;
  ops = new Map<string, Operator>();
  emptySince = 0;
  private v?: { flat: Renderer; iso: IsoRenderer };

  constructor(key: string, label: string, kit: Kit) {
    this.key = key;
    this.label = label;
    this.kit = kit;
    this.world = new World(kit.layout, kit.assets);
  }

  get theme() { return this.kit.theme; }
  get shown() { return !!this.v; }

  /** The floor's renderers, built with its theme's art on first use. */
  view(): { flat: Renderer; iso: IsoRenderer } {
    this.v ??= withTheme(this.theme, () => {
      const flat = new Renderer(this.world);
      flat.bakeFloor(this.world, this.kit.assets);
      const iso = new IsoRenderer(this.world, this.kit.assets, flat.floor, this.kit.iso);
      this.kit.iso ??= iso.art();   // the next floor of this theme reuses the sheets
      return { flat, iso };
    });
    return this.v;
  }

  /** The map changed (editor): walkable grid and isometric caches. */
  relayout() {
    this.world.rebuild();
    const v = this.v;
    if (v) withTheme(this.theme, () => v.iso.rebuild());
  }

  /** Operators on this floor that have not left. */
  present(): AgentInfo[] { return [...this.ops.values()].map((o) => o.info).filter((a) => !a.leaving); }
}

export class Building {
  floors: Floor[] = [];
  current: Floor;
  split: boolean;
  /** agent id → its floor (an agent stays on the floor it arrived on) */
  where = new Map<string, Floor>();
  /** Another floor is on screen (or the floor on screen was rebuilt with another theme). Runs with the lift shut. */
  onSwitch: (f: Floor) => void = () => {};
  /** Every change of what is on screen rides the lift (lift.ts): doors shut while the next floor is built. */
  readonly lift = new Lift();
  /**
   * The ride through the maps' own lifts (main.ts): returns how to ride from one floor to the other, or nothing
   * when it cannot (flat view, a floor not built yet, a map without a lift): the doors on screen take over.
   */
  travel?: (from: Floor, to: Floor) => ((r: Ride) => Promise<void>) | undefined;
  /** A ride is under way: other moves wait for it. */
  busy = false;
  private next?: Floor;                 // asked for during a ride: gone to when the doors open
  private heading?: Floor;              // where the lift is going now
  private refits = new Set<Promise<void>>();   // saved floor themes being applied
  private pageKit: Kit;
  private themes: Record<string, string> = load(THEMES_KEY, {});
  private want?: string;
  private panelHtml = '';

  constructor(pageKit: Kit, opts: { split?: boolean; floor?: string } = {}) {
    this.pageKit = pageKit;
    this.split = opts.split ?? load<string>(SPLIT_KEY, 'on') !== 'off';
    this.want = opts.floor?.toLowerCase();
    this.current = this.add('', '');      // the lobby: adopted by the first project that arrives
  }

  /** Floor number shown for f (1 = lowest). */
  number(f: Floor) { return this.floors.indexOf(f) + 1; }

  private keyOf(a: AgentInfo, agents: Map<string, AgentInfo>): string {
    if (!this.split) return ALL;
    const root = rootOf(a, agents);
    return root.repo ?? (root.project && root.project !== 'unknown' ? root.project : 'unknown');
  }

  private add(key: string, label: string): Floor {
    const f = new Floor(key, label, this.pageKit);
    this.floors.push(f);
    this.sort();
    this.applySavedTheme(f);
    return f;
  }

  private sort() {
    this.floors.sort((a, b) => (a.key === ALL ? -1 : b.key === ALL ? 1 : a.label.localeCompare(b.label)));
  }

  private applySavedTheme(f: Floor) {
    const id = f.key ? this.themes[f.label] : undefined;
    if (!id || id === f.theme.id) return;
    const p = this.retheme(f, id).finally(() => this.refits.delete(p));
    this.refits.add(p);
  }

  /** The floor an agent works on: where it already is, else its lead's, else its project's (created if new). */
  floorFor(a: AgentInfo, agents: Map<string, AgentInfo>): Floor {
    const known = this.where.get(a.id) ?? (a.parentId ? this.where.get(a.parentId) : undefined);
    if (known) { this.where.set(a.id, known); return known; }
    const key = this.keyOf(a, agents);
    let f = this.floors.find((x) => x.key === key);
    if (!f) {
      const lobby = this.floors.find((x) => x.key === '' && !x.ops.size);
      if (lobby) {
        lobby.key = key; lobby.label = key === ALL ? 'ALL' : key; lobby.emptySince = 0;
        this.sort();
        this.applySavedTheme(lobby);
        f = lobby;
      } else f = this.add(key, key);
      if (this.want && f.label.toLowerCase() === this.want) { this.want = undefined; this.go(f); }
    }
    this.where.set(a.id, f);
    return f;
  }

  /** Rides the lift, then goes on to a floor asked for meanwhile. */
  private ride(r: Ride, via?: (r: Ride) => Promise<void>) {
    this.busy = true;
    (via ? via(r) : this.lift.ride(r))
      .catch((e) => console.error('[floors]', e))
      .finally(() => { this.busy = false; this.heading = undefined; const n = this.next; this.next = undefined; if (n) this.go(n); });
  }

  /** Shows floor f: the lift takes you there. */
  go(f: Floor) {
    if (!this.floors.includes(f)) return;
    if (this.busy) { this.next = f; return; }
    if (f === this.current) return;
    this.heading = f;
    this.ride({
      from: this.number(this.current), to: this.number(f), label: f.label,
      note: f.shown ? '' : `${f.present().length} on this floor`,
      work: () => { this.current = f; this.onSwitch(f); this.renderPanel(); },
    }, this.travel?.(this.current, f));   // through the maps' lifts when it can, else the doors on screen
  }

  /** One floor up (+1) or down (−1), from where the lift is going. */
  step(d: number) {
    const i = this.floors.indexOf(this.next ?? this.heading ?? this.current) + d;
    if (i >= 0 && i < this.floors.length) this.go(this.floors[i]);
  }

  /** Rebuilds floor f with theme `id` (its operators are placed again, instantly). */
  async retheme(f: Floor, id: string) {
    const kit = await themeKit(id);
    const i = this.floors.indexOf(f);
    if (i < 0 || kit.theme.id === f.theme.id) return;
    const g = new Floor(f.key, f.label, kit);
    for (const [aid, op] of f.ops) {
      g.ops.set(aid, new Operator(op.info, g.world, true));
      this.where.set(aid, g);
    }
    this.floors[i] = g;
    if (this.next === f) this.next = g;
    if (this.current === f) { this.current = g; this.onSwitch(g); }
    this.renderPanel();
  }

  /**
   * Next theme for floor f, remembered in this browser by the floor's name. The floor on screen rides the lift.
   * asDefault (THEME button): new floors get it too.
   */
  cycleTheme(f: Floor, asDefault = false) {
    const i = THEMES.findIndex((t) => t.id === f.theme.id);
    const next = THEMES[(i + 1) % THEMES.length];
    if (f.key && f.key !== ALL) { this.themes[f.label] = next.id; save(THEMES_KEY, this.themes); }
    if (asDefault) { saveDefaultTheme(next.id); void themeKit(next.id).then((k) => { this.pageKit = k; }); }
    if (f !== this.current) { void this.retheme(f, next.id); return; }
    if (this.busy) return;
    const n = this.number(f);
    this.ride({ from: n, to: n, label: f.label, note: `refitting: ${next.label}`, work: () => this.retheme(f, next.id) });
  }

  /**
   * One floor per project, or one room for everyone. With regroup (main.ts), everyone goes by the lifts: this
   * floor's operators board, and the new floor's arrive wave by wave. Without it, they are placed again, instantly.
   */
  setSplit(on: boolean, agents: Map<string, AgentInfo>) {
    if (this.busy) return;
    const via = this.regroup?.(on);
    this.ride({
      from: this.number(this.current), to: 1, label: on ? 'FLOORS' : 'ONE ROOM',
      note: on ? 'one floor per project' : 'everyone in one room',
      work: () => this.rehouse(on, agents, !!via),
    }, via);
  }

  /** The regrouping by the lifts (main.ts), or nothing when it cannot run (flat view, no lift, reduced motion). */
  regroup?: (on: boolean) => ((r: Ride) => Promise<void>) | undefined;
  /** Agents not on the map for now: boarding a lift, or waiting for their wave (main.ts sync skips them). */
  waiting = new Set<string>();
  /** Operators use the lift even on a single floor (the one room filling up by the lift). */
  liftHold = false;

  /** Builds the new arrangement. hold: the floor on screen stays empty, its agents wait for admit(). */
  private rehouse(on: boolean, agents: Map<string, AgentInfo>, hold: boolean) {
    this.split = on;
    save(SPLIT_KEY, on ? 'on' : 'off');
    const infos = [...agents.values()].filter((a) => !a.leaving);
    this.floors = [];
    this.where.clear();
    this.waiting.clear();
    this.next = undefined;
    const lobby = this.add('', '');
    const placed = infos.map((a) => [a, this.floorFor(a, agents)] as const);
    this.current = this.floors.includes(lobby) ? lobby : this.floors[0];
    for (const [a, f] of placed) {
      if (hold && f === this.current) this.waiting.add(a.id);
      else f.ops.set(a.id, new Operator(a, f.world, true));
    }
    this.onSwitch(this.current);
    this.renderPanel();
    return Promise.all([...this.refits]);   // floors with a saved theme: refitted before the doors open
  }

  /** Brings a waiting agent onto its floor: it walks in by the lift (or the entrance). */
  admit(id: string, agents: Map<string, AgentInfo>, rush = 1) {
    if (!this.waiting.delete(id)) return;
    const a = agents.get(id);
    if (!a || a.leaving) return;
    const f = this.floorFor(a, agents);
    const op = new Operator(a, f.world, false);
    op.rush = rush;
    f.ops.set(id, op);
  }

  /** Moves every floor's operators; closes floors that stayed empty. */
  update(dt: number, t: number, now: number) {
    for (const f of this.floors) {
      for (const [id, op] of f.ops) {
        op.update(dt, t, f.world, f.ops);
        if (op.gone) { f.ops.delete(id); f.world.release(id); this.where.delete(id); }
      }
      f.emptySince = f.ops.size ? 0 : f.emptySince || now;
    }
    if (this.busy) return;   // the building changes shape only with the doors open
    const stale = this.floors.filter((f) => f.emptySince && now - f.emptySince > EMPTY_MS);
    for (const f of stale) {
      if (this.floors.length < 2) break;
      if (f === this.next) this.next = undefined;
      if (f !== this.current) { this.floors.splice(this.floors.indexOf(f), 1); this.renderPanel(); continue; }
      // the floor on screen closes: the lift takes you to its neighbour
      const i = this.floors.indexOf(f);
      const to = this.floors[i > 0 ? i - 1 : i + 1];
      this.ride({
        from: i + 1, to: i > 0 ? i : 1, label: to.label, note: `${f.label}: floor closed, nobody left`,
        work: () => { this.floors.splice(this.floors.indexOf(f), 1); this.current = to; this.onSwitch(to); this.renderPanel(); },
      });
      break;
    }
  }

  // ─── building panel: the floors as a stack, top floor first ───────────────────────────────────────────────
  renderPanel() {
    const el = document.getElementById('building');
    if (!el) return;
    const floors = this.floors.filter((f) => f.key !== '');
    el.hidden = this.split ? floors.length < 2 : false;
    // several floors: operators come and go by the lift (one floor: the entrance, as in a single room)
    for (const f of this.floors) f.world.viaLift = this.liftHold || (this.split && floors.length > 1);
    const rows = [...floors].reverse().map((f) => {
      const here = f.present();
      const waiting = here.filter((a) => a.attention).length;
      const dots = here.slice(0, 14).map((a) => `<i style="--c:${STATE_COLOR[a.state]}" title="${esc(a.callsign)} · ${esc(STATE_LABEL[a.state])}"></i>`).join('') +
        (here.length > 14 ? `<small>+${here.length - 14}</small>` : '');
      const th = THEMES.length > 1 ? `<button class="th" data-th title="Theme of this floor (click for the next one)">${esc(f.theme.label)}</button>` : '';
      return `<li data-k="${esc(f.key)}" class="${f === this.current ? 'cur' : ''}" title="${esc(f.label)}: ${here.length} on this floor">` +
        `<span class="no">${this.number(f)}</span><span class="nm">${esc(f.label)}</span><span class="dots">${dots}</span>` +
        `${waiting ? `<em title="${waiting} waiting on you">${waiting}</em>` : ''}${th}</li>`;
    }).join('');
    const head = `<header><b>FLOORS</b><span>${this.split ? floors.length : 'OFF'}</span>` +
      `<button data-split title="${this.split ? 'Everyone in one room' : 'One floor per project'}">${this.split ? 'ONE ROOM' : 'SPLIT'}</button></header>`;
    const html = head + (this.split ? `<ol>${rows}</ol>` : '');
    if (html !== this.panelHtml) { el.innerHTML = html; this.panelHtml = html; }
    const tag = document.getElementById('floor-tag');
    if (tag) {
      tag.hidden = el.hidden || !this.split;
      tag.textContent = `FLOOR ${this.number(this.current)} · ${this.current.label}`;
    }
  }

  /** Clicks in the building panel. */
  bindPanel(agents: () => Map<string, AgentInfo>) {
    const el = document.getElementById('building');
    if (!el) return;
    el.onclick = (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('[data-split]')) { this.setSplit(!this.split, agents()); return; }
      const li = t.closest<HTMLElement>('li[data-k]');
      const f = li && this.floors.find((x) => x.key === li.dataset.k);
      if (!f) return;
      if (t.closest('[data-th]')) this.cycleTheme(f);
      else this.go(f);
    };
  }
}
