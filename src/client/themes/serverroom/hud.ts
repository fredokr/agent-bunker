// Server room theme: page texts and controls that CSS alone cannot change (Theme.shell, called when a server room
// floor comes on screen; Theme.unshell takes it all back).
//
// The look is a NOC console for Ariadne, an invented data hall company: the roster is the on-call list, COMMS the
// pager, the drawer a host card with a console and a syslog, and the five DEFCON levels become the status of the
// hall, shown as a five-segment meter (nominal … outage). Colours live in hud.css; this file only sets texts, titles,
// classes and data-* attributes.
//
// The words come from a language pack: English here; addServerWords() registers another one, picked by the
// browser's language or ?lang=. The HUD writes some labels again on every tick, so a pack may relabel them: one
// MutationObserver per zone rewrites them at once (its callback runs before the next paint, so nothing flickers).
// Only labels are rewritten: what the agents write (missions, tools, thoughts, logs) is never touched.
// Same mechanics as the paddock's hud.ts (kept self-contained, so each theme stays one folder).

import { STATE_LABEL, type AgentState } from '../../../shared/protocol.ts';

export type Rewrite = string | ((m: RegExpExecArray) => string);
export interface Level { name: string; title: string }

export interface ServerWords {
  states: Partial<Record<AgentState, string>>;  // the HUD names of the states
  zones?: Record<string, string>;      // zone names painted on the floor, by their name in the layout (3×5 font: no accents)
  statusLabel: string;                 // instead of "DEFCON"
  levels: Record<string, Level>;       // the five levels, '5' nominal … '1' outage
  statusHelp: string;                  // tooltip of the meter
  chat: string; orders: string; ctx: string;   // CSS strings that hud.css paints with ::before
  onCall: string; pager: string; console: string; syslog: string;   // headings: roster, COMMS, the host card's thought and log
  noEngineer: string;                  // the empty roster (HTML)
  boot: string;                        // start-up screen
  cam: [string, string, string];       // tooltips of zoom in, zoom out, fit
  camFit?: string;
  keys?: string;                       // keyboard hints (HTML)
  clash?: string;                      // tooltip of the shared checkout warning
  host: (callsign: string) => string;  // the host name in the corner of the card
  texts?: Record<string, string>;      // selector → text
  html?: Record<string, string>;       // selector → HTML
  titles?: Record<string, string>;     // element id → tooltip
  words?: Record<string, string>;      // labels the HUD rewrites: exact text → new text (never chain: a target is no key)
  rules?: [RegExp, Rewrite][];         // …and those with a number or a name inside
  meta?: Record<string, [string, ((v: string) => string)?]>;   // host card: label → [new label, value rewrite]
}

const EN: ServerWords = {
  states: { IDLE: 'BREAK ROOM', SCANNING: 'ARCHIVE', CODING: 'COLD AISLE', DEPLOYING: 'NOC', BRIEFING: 'WAR ROOM', ERROR: 'HOT AISLE' },
  statusLabel: 'STATUS',
  levels: {
    '5': { name: 'NOMINAL', title: 'Nominal: every system green' },
    '4': { name: 'ADVISORY', title: 'Advisory: something to keep an eye on' },
    '3': { name: 'DEGRADED', title: 'Degraded: service impaired, the backbone slows down' },
    '2': { name: 'MAJOR INCIDENT', title: 'Major incident: the bridge is open, red lights' },
    '1': { name: 'OUTAGE', title: 'Outage: links down, full alarm' },
  },
  statusHelp: 'Hall status, a meter from nominal (left) to outage (right). An engineer in the hot aisle (an error) ' +
    'raises it to DEGRADED, three of them to MAJOR INCIDENT; the label then reads AUTO and a calmer setting has no effect.',
  chat: '"#ops"', orders: '"REQUEST ▸ "', ctx: '"CTX "',
  onCall: 'ON CALL ', pager: 'PAGER ', console: 'CONSOLE', syslog: 'SYSLOG',
  noEngineer: '<p><b>NOBODY ON CALL</b></p><p>Start a Claude Code session: it appears here within a second.</p>' +
    '<p>Or press <kbd>S</kbd> to page a simulated engineer.</p>',
  boot: 'POWER-ON SELF TEST…',
  cam: ['Zoom in (+)', 'Zoom out (−)', 'See the whole hall (F)'],
  keys: '<kbd>PgUp</kbd><kbd>PgDn</kbd> floor <kbd>N</kbd> notify <kbd>L</kbd> ledger <kbd>E</kbd> editor <kbd>S</kbd> sim <kbd>A</kbd> outage <kbd>Esc</kbd> close',
  clash: 'Two sessions share one working folder: they can overwrite each other\'s edits. Give each one its own git worktree.',
  host: (call) => `${call.toLowerCase()}.dc1`,
  titles: {
    'btn-notify': 'Desktop notification + a short tone when an engineer pages you or resolves a ticket (N). Only this browser.',
    'btn-alert': 'Declare an outage, or sound the all clear (A)',
  },
  words: {
    ALERT: 'DECLARE OUTAGE', 'STAND DOWN': 'ALL CLEAR', SQUAD: 'SHIFT', DONE: 'RESOLVED', 'OFF SHIFT': 'LOGGED OFF',
    '+ SPAWN': '+ ENGINEER', 'LINK LIVE': 'LINK UP', 'LINK LOST': 'LINK DOWN', 'LINKING…': 'HANDSHAKE…',
    AUTHORIZE: 'APPROVE', 'PLAN REVIEW': 'CHANGE REVIEW', ORDERS: 'NEEDS INPUT', ATTENTION: 'PAGE', BACK: 'EXITED',
  },
  rules: [
    [/^(\d+) ON DUTY$/, '$1 ON CALL'], [/^(\d+) DONE$/, '$1 RESOLVED'], [/^(\d+) WAITING ON YOU$/, '$1 PAGING YOU'],
    [/^TEAM REPORT(.*)$/, 'SHIFT REPORT$1'],
  ],
  meta: { MISSION: ['TICKET'], 'ON DUTY': ['UPTIME'], WORKING: ['BUSY'], ERRORS: ['FAULTS'], NOW: ['PROCESS'], SOURCE: ['ORIGIN'] },
};

const PACKS: Record<string, ServerWords> = { en: EN };

/** Registers the words of another language ('fr', 'de'…). */
export function addServerWords(lang: string, words: ServerWords): void { PACKS[lang] = words; }

let W: ServerWords = EN;

function pickWords(): ServerWords {
  let lang = '';
  try { lang = new URLSearchParams(location.search).get('lang') ?? ''; } catch { /* no location */ }
  lang = (lang || navigator.language || 'en').slice(0, 2).toLowerCase();
  return PACKS[lang] ?? EN;
}

/** Zone name painted on the floor (Theme.zoneName). */
export function serverZoneName(name: string): string {
  return W.zones?.[name] ?? name;
}

/** The pack's wording for one label, or undefined when there is nothing to change. Keeps the spaces around it. */
function tr(s: string): string | undefined {
  const k = s.trim();
  if (!k) return undefined;
  let out: string | undefined = W.words?.[k];
  if (out === undefined) {
    for (const [re, to] of W.rules ?? []) {
      const m = re.exec(k);
      if (!m) continue;
      out = typeof to === 'string' ? k.replace(re, to) : to(m);
      break;
    }
  }
  if (out === undefined || out === k) return undefined;
  const done = out;
  return s.replace(k, () => done);
}

// ─── the undo journal: the HUD follows the floor on screen, so the server room must be able to step back ─────
// Every change below goes through these helpers, which note what was there before. removeServerHud() puts it all
// back (only where the HUD has not rewritten the node since) and stops the observers.
const undo: (() => void)[] = [];
const texts = new Map<Node, [before: string | null, wrote: string]>();

/** Rewrites a text node, noting its first value. Nodes the HUD has thrown away since are forgotten now and then. */
function put(n: Node, v: string) {
  const prev = texts.get(n);
  if (!prev && texts.size > 400) for (const k of texts.keys()) if (!k.isConnected) texts.delete(k);
  texts.set(n, [prev ? prev[0] : n.nodeValue, v]);
  n.nodeValue = v;
}

/** Sets an element property or attribute, noting the first value (restored if nothing changed it since). */
let noted = new WeakMap<Element, Set<string>>();   // what has a restore noted already (reset by removeServerHud)
function prop(el: Element, key: 'title' | 'textContent' | 'innerHTML', v: string) {
  const o = el as unknown as Record<string, string>;
  const keys = noted.get(el) ?? noted.set(el, new Set()).get(el)!;
  const first = !keys.has(key), before = o[key];
  o[key] = v;
  if (!first) return;
  keys.add(key);
  const wrote = o[key];   // as the browser serialises it
  undo.push(() => { if (o[key] === wrote) o[key] = before; });
}
function attr(el: Element, name: string, v: string) {
  const keys = noted.get(el) ?? noted.set(el, new Set()).get(el)!;
  if (!keys.has(`@${name}`)) {
    keys.add(`@${name}`);
    const before = el.getAttribute(name);
    undo.push(() => { if (before === null) el.removeAttribute(name); else el.setAttribute(name, before); });
  }
  el.setAttribute(name, v);
}

/** Rewrites the text nodes directly inside an element. */
function trOwn(el: Element | null) {
  if (!el) return;
  for (let n = el.firstChild; n; n = n.nextSibling) {
    if (n.nodeType !== 3) continue;
    const to = tr(n.nodeValue ?? '');
    if (to !== undefined) put(n, to);
  }
}

/** Rewrites every text node under root, except inside the elements that match skip. */
function trTree(root: Element, skip: string) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.nodeType === 1 && (n as Element).matches(skip) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const list: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) if (n.nodeType === 3) list.push(n as Text);
  for (const t of list) {
    const to = tr(t.nodeValue ?? '');
    if (to !== undefined) put(t, to);
  }
}

/** Runs fn now, and again each time the content of el changes. */
function watch(el: Node | null, fn: () => void) {
  if (!el) return;
  fn();
  const ob = new MutationObserver(fn);
  ob.observe(el, { childList: true, characterData: true, subtree: true });
  undo.push(() => ob.disconnect());
}

const byId = (id: string) => document.getElementById(id);

function setText(sel: string, text: string) {
  const el = document.querySelector(sel);
  if (el) prop(el, 'textContent', text);
}

/** Replaces the first text node of an element (a heading followed by a counter, for instance). */
function setLead(sel: string, text: string) {
  const n = document.querySelector(sel)?.firstChild;
  if (n && n.nodeType === 3) put(n, text);
}

// ─── the status meter ───────────────────────────────────────────────────────────
// The five DEFCON buttons become the segments of a meter, nominal (5, left) to outage (1, right). Every segment up
// to the effective level is lit (sr-lit), the effective one glows (sr-eff); the manual choice keeps the HUD's .on.
function decorateLevels() {
  const box = byId('defcon-levels');
  if (!box) return;
  for (const b of Array.from(box.querySelectorAll<HTMLElement>('button[data-l]'))) {
    if (b.classList.contains('sr-lv')) continue;
    const lv = W.levels[b.dataset.l ?? ''];
    if (!lv) continue;
    const cls = ['sr-lv', `sr-lv-${b.dataset.l}`];
    b.classList.add(...cls);
    undo.push(() => b.classList.remove(...cls));
    prop(b, 'title', lv.title);
    attr(b, 'aria-label', lv.title);
    prop(b, 'innerHTML', '<span class="sr-seg"></span>');
  }
  showLevel();
}

/** The status now (body[data-defcon], the effective level: auto may raise the manual one). */
function showLevel() {
  const n = Number(document.body.dataset.defcon ?? '5') || 5;
  const lv = W.levels[String(n)] ?? W.levels['5'];
  const name = document.querySelector<HTMLElement>('.sr-st-name');
  if (name && name.textContent !== lv.name) name.textContent = lv.name;
  // the bunker never writes this tooltip, so it is set directly and put back unconditionally (applyServerHud)
  const label = document.querySelector<HTMLElement>('.dlabel');
  if (label && label.title !== lv.title) label.title = lv.title;
  for (const b of Array.from(document.querySelectorAll<HTMLElement>('#defcon-levels button[data-l]'))) {
    const l = Number(b.dataset.l);
    b.classList.toggle('sr-lit', l >= n);
    b.classList.toggle('sr-eff', l === n);
  }
}

// ─── zones rewritten by the HUD ─────────────────────────────────────────────────
function roster() {
  const list = byId('roster-list');
  if (!list) return;
  for (const li of Array.from(list.querySelectorAll('li.squad > span, li.squad > i, li.clash'))) trOwn(li);
  if (W.clash) for (const li of Array.from(list.querySelectorAll<HTMLElement>('li.clash'))) if (li.title !== W.clash) prop(li, 'title', W.clash);
}

function comms() {
  trOwn(byId('comms-n'));
  for (const k of Array.from(document.querySelectorAll('#comms-list .k'))) trOwn(k);
}

function drawer() {
  const d = byId('drawer');
  if (!d) return;
  // labels of the card, and their values when they carry a unit
  // (each write is guarded: a write that changes nothing would still wake this observer up, forever)
  for (const dt of Array.from(d.querySelectorAll('#drawer-meta dt'))) {
    const key = (dt.textContent ?? '').trim();
    const meta = W.meta?.[key];
    if (!meta || meta[0] === key) continue;
    const n = dt.firstChild;
    if (n && n.nodeType === 3) put(n, meta[0]); else dt.textContent = meta[0];
    const dd = dt.nextElementSibling;
    const v = dd?.textContent ?? '';
    if (dd && meta[1]) { const to = meta[1](v); if (to !== v) { const m = dd.firstChild; if (m && m.nodeType === 3) put(m, to); else dd.textContent = to; } }
  }
  trTree(d, '#drawer-title, #drawer-thought, #drawer-log, #drawer-meta, .nm');
  // the host name in the corner of the card, from the call sign (NOMAD-4 → nomad-4.dc1)
  const head = d.querySelector('header');
  const call = (byId('drawer-title')?.firstChild?.nodeValue ?? '').trim();
  if (head) {
    const want = call ? W.host(call) : '';
    if ((head.getAttribute('data-host') ?? '') !== want) attr(head, 'data-host', want);
  }
}

export function applyServerHud(): void {
  W = pickWords();
  const labels = { ...STATE_LABEL };
  undo.push(() => Object.assign(STATE_LABEL, labels));
  Object.assign(STATE_LABEL, W.states);
  const body = document.body;
  // texts that hud.css draws with ::before (CSS only paints them)
  body.style.setProperty('--sr-chat', W.chat);
  body.style.setProperty('--sr-orders', W.orders);
  body.style.setProperty('--sr-ctx', W.ctx);
  undo.push(() => { for (const p of ['--sr-chat', '--sr-orders', '--sr-ctx']) body.style.removeProperty(p); });

  // fixed texts and tooltips of the pack
  for (const sel in W.texts ?? {}) setText(sel, W.texts![sel]);
  for (const sel in W.html ?? {}) { const el = document.querySelector(sel); if (el) prop(el, 'innerHTML', W.html![sel]); }
  for (const id in W.titles ?? {}) { const el = byId(id); if (el) prop(el, 'title', W.titles![id]); }

  // DEFCON → the status meter; its label → "STATUS · AUTO" over the name of the status now
  const defcon = document.querySelector<HTMLElement>('.defcon');
  if (defcon) prop(defcon, 'title', W.statusHelp);
  const dlabel = document.querySelector<HTMLElement>('.dlabel');
  if (dlabel) {
    const before = dlabel.getAttribute('title');
    undo.push(() => { if (before === null) dlabel.removeAttribute('title'); else dlabel.setAttribute('title', before); });
  }
  if (dlabel && !dlabel.querySelector('.sr-st-name')) {
    const first = dlabel.firstChild;
    if (first && first.nodeType === 3) {
      const span = document.createElement('span');
      span.className = 'sr-dl';
      span.textContent = W.statusLabel;
      dlabel.replaceChild(span, first);
      undo.push(() => { if (span.parentNode === dlabel) dlabel.replaceChild(first, span); });
    }
    const name = document.createElement('em');
    name.className = 'sr-st-name';
    dlabel.appendChild(name);
    undo.push(() => name.remove());
  }
  watch(byId('defcon-levels'), decorateLevels);
  const levelOb = new MutationObserver(showLevel);
  levelOb.observe(body, { attributes: true, attributeFilter: ['data-defcon'] });
  undo.push(() => {
    levelOb.disconnect();
    for (const b of Array.from(document.querySelectorAll('#defcon-levels button'))) b.classList.remove('sr-lit', 'sr-eff');
  });
  showLevel();
  for (const id of ['conn', 'defcon-note', 'btn-alert', 'btn-notify', 'btn-theme']) { const el = byId(id); watch(el, () => trOwn(el)); }

  // on-call list and pager
  setLead('.roster > h2', W.onCall);
  setLead('#comms h2', W.pager);
  const empty = byId('roster-empty');
  if (empty) prop(empty, 'innerHTML', W.noEngineer);
  watch(byId('roster-list'), roster);
  watch(byId('comms'), comms);

  // host card
  setText('.thought-wrap label', W.console);
  setText('.log-label', W.syslog);
  watch(byId('drawer'), drawer);

  // ledger and simulator (only when the pack relabels them)
  const ledger = byId('ledger-panel');
  if (ledger && W.words) watch(ledger, () => trTree(ledger, 'svg, h4'));
  const sim = byId('sim-panel');
  if (sim && W.words) watch(sim, () => trTree(sim, 'h4, label'));

  // camera, start-up screen, keyboard hints
  const cam = byId('cam');
  if (cam) {
    Array.from(cam.querySelectorAll<HTMLElement>('button')).forEach((b, i) => { if (W.cam[i]) prop(b, 'title', W.cam[i]); });
    const fit = cam.querySelector<HTMLElement>('[data-z="0"]');
    if (fit && W.camFit) prop(fit, 'textContent', W.camFit);
  }
  const boot = byId('boot');
  if (boot) boot.textContent = W.boot;
  const keys = document.querySelector('.hint-keys');
  if (keys && W.keys) prop(keys, 'innerHTML', W.keys);
}

/**
 * Takes the server room's wording off the page (Theme.unshell): the floor on screen is another theme now. Observers
 * stop first, then every noted change is put back, newest first; text the HUD rewrote since is left as it is.
 */
export function removeServerHud(): void {
  for (const f of undo.splice(0).reverse()) f();
  for (const [n, [before, wrote]] of texts) if (n.nodeValue === wrote) n.nodeValue = before;
  texts.clear();
  noted = new WeakMap();
}
