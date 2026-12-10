export interface Spark {
  x: number;
  y: number;
  /** Velocity in px per second. */
  vx: number;
  vy: number;
  size: number;
  color: string;
  born: number;
  /** Lifetime in ms. */
  life: number;
}

export const SPARK_COUNT = 72;
/** Per-second velocity decay: sparks coast outward and slow down, they never fall. */
export const DRAG = 3.4;
export const RING_RADIUS = 170;
export const RING_MS = 520;

const COLORS = ["#fff7ae", "#facc15", "#fb923c", "#22c55e", "#38bdf8", "#c084fc", "#ffffff"];

/** Sparks leave in evenly spread directions, with random speed, size and lifetime. */
export function createBurst(x: number, y: number, now: number, random: () => number = Math.random, count = SPARK_COUNT): Spark[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + (random() - 0.5) * ((Math.PI * 2) / count);
    const speed = 180 + random() * 620;
    return {
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 2 + random() * 4,
      color: COLORS[Math.floor(random() * COLORS.length)],
      born: now,
      life: 600 + random() * 500,
    };
  });
}

/** Advances by `dtSec` using the exact distance under exponential slow-down, so any frame rate gives the same path. */
export function stepSpark(p: Spark, dtSec: number): void {
  const decay = Math.exp(-DRAG * dtSec);
  const travel = (1 - decay) / DRAG;
  p.x += p.vx * travel;
  p.y += p.vy * travel;
  p.vx *= decay;
  p.vy *= decay;
}

/** 0 when born, 1 when expired. */
export function progress(born: number, life: number, now: number): number {
  return Math.min(1, Math.max(0, (now - born) / life));
}

export function ringRadius(t: number): number {
  return (1 - (1 - t) ** 3) * RING_RADIUS;
}
