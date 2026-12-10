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

/** Per-second velocity decay: sparks coast outward and slow down, they never fall. */
export const DRAG = 3.4;
export const RING_MS = 520;
export const RING_STAGGER_MS = 90;

/** The explosion stops growing at this many correct notes in a row. */
export const COMBO_CAP = 10;

export interface BurstConfig {
  count: number;
  speedScale: number;
  sizeScale: number;
  lifeScale: number;
  rings: number;
  ringRadius: number;
  flashRadius: number;
}

/** 0 at a single correct note, 1 at the combo cap. */
export function intensityFor(combo: number): number {
  return Math.min(1, Math.max(0, (combo - 1) / (COMBO_CAP - 1)));
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** A combo of 1 is the baseline burst; it grows with each note in a row until the cap. */
export function burstFor(combo: number): BurstConfig {
  const i = intensityFor(combo);
  return {
    count: Math.round(lerp(72, 480, i)),
    speedScale: lerp(1, 1.85, i),
    sizeScale: lerp(1, 2.1, i),
    lifeScale: lerp(1, 1.45, i),
    rings: 1 + Math.round(i * 3),
    ringRadius: lerp(170, 480, i),
    flashRadius: lerp(36, 115, i),
  };
}

/** Saturated enough to show on the white, light-green and light-red card backgrounds. */
export const SPARK_COLORS = ["#f59e0b", "#fb923c", "#ef4444", "#22c55e", "#0ea5e9", "#a855f7", "#eab308"];

/** Sparks leave in evenly spread directions, with random speed, size and lifetime. */
export function createBurst(x: number, y: number, now: number, config: BurstConfig = burstFor(1), random: () => number = Math.random): Spark[] {
  const { count, speedScale, sizeScale, lifeScale } = config;
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + (random() - 0.5) * ((Math.PI * 2) / count);
    const speed = (180 + random() * 620) * speedScale;
    return {
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: (2 + random() * 4) * sizeScale,
      color: SPARK_COLORS[Math.floor(random() * SPARK_COLORS.length)],
      born: now,
      life: (600 + random() * 500) * lifeScale,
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

export function ringRadius(t: number, max: number): number {
  return (1 - (1 - t) ** 3) * max;
}
