/**
 * A small particle emitter for the playback spotlight: a stream of blue motes left behind as it moves.
 * Particles live in score coordinates and are drawn onto a canvas that covers only the visible part of the
 * score (a canvas the size of a whole long score would be too big for an iPad), offset by the scroll.
 */

interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
}

const MAX = 700;
/** Motes per second while the spotlight sits still, plus more for every pixel it moves. */
const BASE_RATE = 70;
const PER_PX = 0.9;
// Lighter than the spotlight's blue so the motes read as part of its glow, not dark specks.
const COLOR = "96, 165, 250";
const MAX_ALPHA = 0.5;

export class Trail {
  private motes: Mote[] = [];
  private raf = 0;
  private last = 0;
  private lastEmit: { x: number; t: number } | null = null;
  private carry = 0;
  private readonly calm = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  private readonly canvas: HTMLCanvasElement;
  private readonly scroller: HTMLElement;

  constructor(canvas: HTMLCanvasElement, scroller: HTMLElement) {
    this.canvas = canvas;
    this.scroller = scroller;
  }

  /** Call every frame the spotlight is drawn, with its center x and its vertical span, in score pixels. */
  emit(x: number, top: number, height: number): void {
    if (this.calm) return;
    const t = performance.now();
    const prev = this.lastEmit;
    this.lastEmit = { x, t };
    if (!prev || t - prev.t > 200) return;
    const dt = (t - prev.t) / 1000;
    const moved = Math.abs(x - prev.x);
    // A jump to the next line is not motion: don't spray motes across the page.
    if (moved > 120) return;
    this.carry += BASE_RATE * dt + moved * PER_PX;
    const fromX = prev.x;
    while (this.carry >= 1 && this.motes.length < MAX) {
      this.carry -= 1;
      const along = Math.random();
      this.motes.push({
        x: fromX + (x - fromX) * along + (Math.random() - 0.5) * 6,
        y: top + Math.random() * height,
        vx: -(12 + Math.random() * 28),
        vy: (Math.random() - 0.5) * 26,
        age: 0,
        life: 0.5 + Math.random() * 0.8,
        size: 1.2 + Math.random() * 2.4,
      });
    }
    if (this.carry > 1) this.carry = 1;
    this.run();
  }

  /** Forget where the spotlight was, so the next emit after a seek or pause doesn't streak from the old spot. */
  break(): void {
    this.lastEmit = null;
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.motes = [];
  }

  private run(): void {
    if (this.raf) return;
    this.last = performance.now();
    const step = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.update(dt);
      this.draw();
      this.raf = this.motes.length ? requestAnimationFrame(step) : 0;
      if (!this.raf) this.clear();
    };
    this.raf = requestAnimationFrame(step);
  }

  private update(dt: number): void {
    const drag = Math.exp(-2.2 * dt);
    let w = 0;
    for (const m of this.motes) {
      m.age += dt;
      if (m.age >= m.life) continue;
      m.vx *= drag;
      m.vy = m.vy * drag - 6 * dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      this.motes[w++] = m;
    }
    this.motes.length = w;
  }

  private size(): { w: number; h: number; dpr: number } {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }
    return { w, h, dpr };
  }

  private clear(): void {
    const ctx = this.canvas.getContext("2d");
    ctx?.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  private draw(): void {
    const ctx = this.canvas.getContext("2d");
    if (!ctx) return;
    const { w, h, dpr } = this.size();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const ox = this.scroller.scrollLeft;
    const oy = this.scroller.scrollTop;
    for (const m of this.motes) {
      const x = m.x - ox;
      const y = m.y - oy;
      if (x < -8 || y < -8 || x > w + 8 || y > h + 8) continue;
      const k = 1 - m.age / m.life;
      ctx.globalAlpha = MAX_ALPHA * k * k;
      ctx.fillStyle = `rgb(${COLOR})`;
      ctx.beginPath();
      ctx.arc(x, y, m.size * (0.6 + 0.4 * k), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
