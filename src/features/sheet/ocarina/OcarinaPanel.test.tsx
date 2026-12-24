// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { buildTimeline, type RawStep } from "../timeline";
import { OcarinaPanel } from "./OcarinaPanel";

const timeline = (...midis: number[]) =>
  buildTimeline(
    midis.map((midi, i): RawStep => ({ quarter: i, inMeasure: i, measureQuarters: midis.length, measure: 0, measureNumber: 1, bpm: 60, notes: [{ midi, quarters: 1, staff: 0 }], spot: { x: 0, y: 0, height: 0 } })),
    1,
  );
const span = { fromBar: 0, toBar: 0, loop: false };
const moving = (name: RegExp) => [...screen.getByRole("img", { name }).querySelectorAll(".ocarina-moving")].map((c) => c.parentElement!.getAttribute("data-hole"));

afterEach(cleanup);

describe("OcarinaPanel", () => {
  it("shows the note now and next, ringing only the finger that moves", () => {
    render(<OcarinaPanel timeline={timeline(72, 74)} span={span} step={0} />);
    screen.getByRole("img", { name: "Now: C5" });
    expect(moving(/Next: D5/)).toEqual(["R4"]);
  });

  it("names the shift it applied", () => {
    render(<OcarinaPanel timeline={timeline(60)} span={span} step={0} />);
    screen.getByText("Shifted up 1 octave");
    screen.getByRole("img", { name: "Now: C5" });
  });

  it("leaves the holes blank for a note it can't play", () => {
    render(<OcarinaPanel timeline={timeline(72, 76, 40)} span={span} step={2} />);
    const now = screen.getByRole("img", { name: "Now: E2 is out of range" });
    expect(now.querySelectorAll('[data-cover="blank"]')).toHaveLength(12);
  });

  it("copes with no timeline yet", () => {
    render(<OcarinaPanel timeline={null} span={null} step={null} />);
    screen.getByRole("img", { name: "Now: rest" });
  });
});
