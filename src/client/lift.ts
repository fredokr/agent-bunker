// The lift: what you see while the building changes what is on screen (another floor, one room ⇄ floors, a new
// theme for the floor you are on). The doors close over the map, the indicator counts the floors, the work is
// done behind them (building a floor's art the first time, loading a theme), then the doors open.
// The doors stay shut as long as the work takes, so they double as the loading screen.

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** Two frames: the closed doors are painted before heavy work blocks the page. */
const painted = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

const CLOSE_MS = 280, OPEN_MS = 320, STEP_MS = 140, MIN_SHUT_MS = 260;

export interface Ride {
  from: number;          // floor number shown when the doors close…
  to: number;            // …counted to this one while they are shut
  label: string;         // under the number: the floor's project, or what is happening
  note?: string;         // small line under it
  work: () => unknown;   // done with the doors shut (may return a promise)
  /** Inside the cab: no doors on screen, the view dims around the indicator (the map's own lift did the doors). */
  cab?: boolean;
}

export class Lift {
  busy = false;
  private el = document.getElementById('lift');

  async ride(r: Ride): Promise<void> {
    const el = this.el;
    if (!el) { await r.work(); return; }
    this.busy = true;
    document.body.classList.add('riding');   // style.css: the floor tag waits for the doors to open
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const q = (s: string) => el.querySelector<HTMLElement>(s)!;
    const dir = Math.sign(r.to - r.from);
    q('.lift-arrow').textContent = dir > 0 ? '▲' : dir < 0 ? '▼' : '◆';
    q('.lift-no').textContent = String(r.from);
    q('.lift-label').textContent = r.label;
    q('.lift-note').textContent = r.note ?? '';
    el.hidden = false;
    el.classList.toggle('cab', !!r.cab);
    el.classList.remove('open');
    void el.offsetWidth;            // restart the transition
    el.classList.add('shut');
    try {
      await sleep(reduced ? 0 : CLOSE_MS);
      await painted();
      el.classList.add('working');
      const count = (async () => {
        for (let n = r.from; n !== r.to;) { await sleep(reduced ? 0 : STEP_MS); n += dir; q('.lift-no').textContent = String(n); }
      })();
      await Promise.all([Promise.resolve().then(r.work), count, sleep(reduced ? 0 : MIN_SHUT_MS)]);
      q('.lift-no').textContent = String(r.to);
    } finally {
      el.classList.remove('shut', 'working');
      el.classList.add('open');
      await sleep(reduced ? 0 : OPEN_MS);
      el.classList.remove('open');
      el.hidden = true;
      document.body.classList.remove('riding');
      this.busy = false;
    }
  }
}
