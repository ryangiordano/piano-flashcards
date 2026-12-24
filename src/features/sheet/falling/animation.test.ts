import { describe, expect, it } from "vitest";
import { Animation, type Input } from "./animation";
import { layoutStage } from "./scene";
import { STRIDE } from "./renderer";
import { buildTimeline } from "../timeline";
import { wholeScore } from "../playback";

const timeline = buildTimeline([{ quarter: 0, inMeasure: 0, measureQuarters: 4, measure: 0, measureNumber: 1, bpm: 60, notes: [{ midi: 60, quarters: 1, staff: 1 }], spot: { x: 0, y: 0, height: 0 } }], 2);
const stage = layoutStage(1040, 700);
/** The note went down `age` seconds before now. */
const at = (age: number, playing = true): Input => ({
  stage,
  timeline,
  span: wholeScore(timeline, true),
  rate: 1,
  frame: { now: 10 + age, current: { step: 0, time: 10 }, upcoming: [] },
  playing,
  dt: 1 / 60,
});
const C4 = stage.keys.findIndex((k) => k.midi === 60);
const levelOf = (scene: ReturnType<Animation["build"]>) => scene.keys[C4 * STRIDE + 8];

describe("Animation", () => {
  it("lights a held key and throws sparks from it, then lets both die away", () => {
    const a = new Animation(false);
    const down = a.build(at(0));
    expect(levelOf(down)).toBeGreaterThan(0.9);
    expect(down.sparks.length).toBeGreaterThan(0);
    let scene = down;
    for (let i = 0; i < 120; i++) scene = a.build(at(1.5 + i / 60));
    expect(levelOf(scene)).toBe(0);
    expect(scene.sparks).toHaveLength(0);
  });

  it("lights but does not spark while parked or when motion is reduced", () => {
    for (const scene of [new Animation(false).build(at(0, false)), new Animation(true).build(at(0))]) {
      expect(levelOf(scene)).toBeGreaterThan(0.9);
      expect(scene.sparks).toHaveLength(0);
    }
  });

  it("splashes once as a note lands, not on every picture", () => {
    const a = new Animation(false);
    const first = a.build(at(0)).sparks.length;
    const second = a.build(at(1 / 60)).sparks.length;
    expect(second - first).toBeLessThan(first / 2);
  });

  it("draws nothing but the stage before the score is read", () => {
    const scene = new Animation(false).build({ ...at(0), timeline: null, span: null, frame: null });
    expect(scene.notes).toHaveLength(0);
    expect(scene.keys).toHaveLength(88 * STRIDE);
  });

  it("lights a tapped key", () => {
    const a = new Animation(false);
    a.tap(60);
    expect(levelOf(a.build({ ...at(0), frame: null }))).toBeGreaterThan(0.5);
  });
});
