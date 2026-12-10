import { describe, expect, it } from "vitest";
import { burstFor, COMBO_CAP, createBurst, DRAG, intensityFor, progress, ringRadius, SPARK_COLORS, stepSpark } from "./physics";

function seeded(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

describe("createBurst", () => {
  const config = burstFor(1);
  const sparks = createBurst(100, 200, 5000, config, seeded());

  it("creates the full set of sparks at the burst point", () => {
    expect(sparks).toHaveLength(config.count);
    expect(sparks.every((p) => p.x === 100 && p.y === 200 && p.born === 5000)).toBe(true);
  });

  it("sends sparks out in every direction, with no overall drift", () => {
    const meanVx = sparks.reduce((n, p) => n + p.vx, 0) / sparks.length;
    const meanVy = sparks.reduce((n, p) => n + p.vy, 0) / sparks.length;
    const meanSpeed = sparks.reduce((n, p) => n + Math.hypot(p.vx, p.vy), 0) / sparks.length;
    expect(Math.abs(meanVx)).toBeLessThan(meanSpeed * 0.15);
    expect(Math.abs(meanVy)).toBeLessThan(meanSpeed * 0.15);
    expect(sparks.some((p) => p.vy < 0)).toBe(true);
    expect(sparks.some((p) => p.vy > 0)).toBe(true);
  });

  it("gives every spark some speed and a positive lifetime", () => {
    expect(sparks.every((p) => Math.hypot(p.vx, p.vy) > 100 && p.life > 0)).toBe(true);
  });
});

describe("spark colors", () => {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  it("are all dark enough to be seen on a white card", () => {
    for (const color of SPARK_COLORS) expect(luminance(color)).toBeLessThan(0.75);
  });

  it("are the only colors a burst uses", () => {
    const colors = new Set(createBurst(0, 0, 0, burstFor(COMBO_CAP), seeded(3)).map((p) => p.color));
    for (const c of colors) expect(SPARK_COLORS).toContain(c);
  });
});

describe("stepSpark", () => {
  const spark = (vx: number, vy: number) => ({ x: 0, y: 0, vx, vy, size: 3, color: "#fff", born: 0, life: 800 });

  it("moves a spark along its velocity", () => {
    const p = spark(100, -50);
    stepSpark(p, 0.016);
    expect(p.x).toBeGreaterThan(0);
    expect(p.y).toBeLessThan(0);
  });

  it("never travels further than it would with no slow-down", () => {
    const p = spark(500, 0);
    stepSpark(p, 0.1);
    expect(p.x).toBeLessThan(50);
    expect(p.x).toBeGreaterThan(30);
  });

  it("has no gravity: a spark with no vertical speed never falls", () => {
    const p = spark(300, 0);
    for (let i = 0; i < 60; i++) stepSpark(p, 1 / 60);
    expect(p.y).toBe(0);
    expect(p.vy).toBe(0);
  });

  it("never turns an upward spark downward", () => {
    const p = spark(0, -400);
    for (let i = 0; i < 120; i++) {
      stepSpark(p, 1 / 60);
      expect(p.vy).toBeLessThanOrEqual(0);
    }
  });

  it("slows down smoothly", () => {
    const p = spark(500, 0);
    stepSpark(p, 0.1);
    expect(p.vx).toBeCloseTo(500 * Math.exp(-DRAG * 0.1));
  });

  it("covers the same distance at 60 Hz and 120 Hz", () => {
    const a = spark(500, 200);
    const b = spark(500, 200);
    for (let i = 0; i < 60; i++) stepSpark(a, 1 / 60);
    for (let i = 0; i < 120; i++) stepSpark(b, 1 / 120);
    expect(a.x).toBeCloseTo(b.x, 0);
    expect(a.y).toBeCloseTo(b.y, 0);
  });
});

describe("progress", () => {
  it("runs from 0 to 1 and clamps", () => {
    expect(progress(1000, 500, 900)).toBe(0);
    expect(progress(1000, 500, 1250)).toBe(0.5);
    expect(progress(1000, 500, 2000)).toBe(1);
  });
});

describe("ringRadius", () => {
  it("grows outward and ends at the full radius", () => {
    expect(ringRadius(0, 200)).toBe(0);
    expect(ringRadius(0.5, 200)).toBeGreaterThan(ringRadius(0.25, 200));
    expect(ringRadius(1, 200)).toBe(200);
  });
});

describe("intensityFor", () => {
  it("is 0 for a single note and 1 at the cap", () => {
    expect(intensityFor(1)).toBe(0);
    expect(intensityFor(COMBO_CAP)).toBe(1);
  });

  it("never goes past the cap or below zero", () => {
    expect(intensityFor(COMBO_CAP + 50)).toBe(1);
    expect(intensityFor(0)).toBe(0);
  });
});

describe("burstFor", () => {
  it("starts at the baseline explosion", () => {
    expect(burstFor(1)).toMatchObject({ count: 72, rings: 1, speedScale: 1, sizeScale: 1 });
  });

  it("grows with every note in a row", () => {
    for (let combo = 2; combo <= COMBO_CAP; combo++) {
      expect(burstFor(combo).count).toBeGreaterThan(burstFor(combo - 1).count);
      expect(burstFor(combo).ringRadius).toBeGreaterThan(burstFor(combo - 1).ringRadius);
    }
  });

  it("reaches its maximum by a combo of 10", () => {
    expect(COMBO_CAP).toBe(10);
    expect(burstFor(10)).toEqual(burstFor(11));
  });

  it("stops growing at the cap", () => {
    expect(burstFor(COMBO_CAP + 30)).toEqual(burstFor(COMBO_CAP));
  });

  it("keeps a single shockwave ring until the very top of the combo", () => {
    for (let combo = 1; combo < COMBO_CAP; combo++) expect(burstFor(combo).rings).toBe(1);
    expect(burstFor(COMBO_CAP).rings).toBe(2);
  });

  it("makes sparks that fly further and live longer at max combo", () => {
    const small = createBurst(0, 0, 0, burstFor(1), seeded(7));
    const big = createBurst(0, 0, 0, burstFor(COMBO_CAP), seeded(7));
    const speed = (ps: typeof small) => ps.reduce((n, p) => n + Math.hypot(p.vx, p.vy), 0) / ps.length;
    expect(speed(big)).toBeGreaterThan(speed(small));
    expect(big[0].life).toBeGreaterThan(small[0].life);
  });
});
