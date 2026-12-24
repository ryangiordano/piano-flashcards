export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  color: Rgb;
}

export type Rgb = [number, number, number];

export const MAX_SPARKS = 1200;
const GRAVITY = 620;
const DRAG = 1.4;
/** Sparks per second while a key stays down. */
const STREAM_RATE = 55;
const BURST = 22;

export class Sparks {
  readonly live: Spark[] = [];
  private readonly random: () => number;

  constructor(random: () => number = Math.random) {
    this.random = random;
  }

  /** The splash as a note lands on a key spanning `x` to `x + width`. */
  burst(x: number, width: number, y: number, color: Rgb): void {
    for (let i = 0; i < BURST; i++) this.add(x, width, y, color, 1);
  }

  /** The steady spray from a held key over `dt` seconds. */
  stream(x: number, width: number, y: number, color: Rgb, dt: number): void {
    const expected = STREAM_RATE * dt;
    // The fraction is rolled for, so short frames still add up to the right rate.
    const count = Math.floor(expected) + (this.random() < expected % 1 ? 1 : 0);
    for (let i = 0; i < count; i++) this.add(x, width, y, color, 0.6);
  }

  update(dt: number): void {
    const drag = Math.exp(-DRAG * dt);
    let kept = 0;
    for (const s of this.live) {
      s.age += dt;
      if (s.age >= s.life) continue;
      s.vx *= drag;
      s.vy = s.vy * drag + GRAVITY * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      this.live[kept++] = s;
    }
    this.live.length = kept;
  }

  clear(): void {
    this.live.length = 0;
  }

  private add(x: number, width: number, y: number, color: Rgb, force: number): void {
    if (this.live.length >= MAX_SPARKS) return;
    const r = this.random;
    this.live.push({
      x: x + r() * width,
      y,
      vx: (r() - 0.5) * 260 * force,
      vy: -(90 + r() * 330) * force,
      age: 0,
      life: 0.35 + r() * 0.6,
      size: 1.6 + r() * 2.4,
      color,
    });
  }
}
