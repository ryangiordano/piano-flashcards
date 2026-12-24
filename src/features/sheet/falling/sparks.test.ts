import { describe, expect, it } from "vitest";
import { MAX_SPARKS, Sparks } from "./sparks";

const half = () => 0.5;

describe("Sparks", () => {
  it("bursts upward from inside the key", () => {
    const s = new Sparks(half);
    s.burst(100, 20, 500, [1, 1, 1]);
    expect(s.live.length).toBeGreaterThan(0);
    expect(s.live.every((p) => p.x === 110 && p.y === 500 && p.vy < 0)).toBe(true);
  });

  it("streams at the same rate however the time is sliced", () => {
    let seed = 1;
    const s = new Sparks(() => (seed = (seed * 48271) % 2147483647) / 2147483647);
    for (let f = 0; f < 600; f++) s.stream(0, 20, 0, [1, 1, 1], 1 / 600);
    expect(s.live.length).toBeGreaterThan(35);
    expect(s.live.length).toBeLessThan(75);
  });

  it("never exceeds its cap", () => {
    const s = new Sparks(half);
    for (let i = 0; i < 100; i++) s.burst(0, 20, 0, [1, 1, 1]);
    expect(s.live).toHaveLength(MAX_SPARKS);
  });

  it("pulls sparks down and drops them when their time is up", () => {
    const s = new Sparks(half);
    s.burst(0, 20, 0, [1, 1, 1]);
    const vy = s.live[0].vy;
    s.update(0.1);
    expect(s.live[0].vy).toBeGreaterThan(vy);
    s.update(2);
    expect(s.live).toHaveLength(0);
  });
});
