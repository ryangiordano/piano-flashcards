import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { makeCard } from "../deck";
import { MissCallout } from "./MissCallout";

afterEach(cleanup);

const target = makeCard(72, "treble");
const played = makeCard(62, "treble");

describe("MissCallout", () => {
  it("shows what was played and what it should have been", () => {
    render(<MissCallout target={target} played={played} visible />);
    expect(screen.getByText("D4").className).toContain("played");
    expect(screen.getByText("C5").className).toContain("target");
  });

  it("fades in while the hint is showing and out afterwards", () => {
    const { container, rerender } = render(<MissCallout target={target} played={played} visible />);
    expect(container.querySelector(".callout")?.className).toContain("in");
    rerender(<MissCallout target={target} played={played} visible={false} />);
    expect(container.querySelector(".callout")?.className).toContain("out");
  });

  it("renders nothing before a wrong note has been played", () => {
    const { container } = render(<MissCallout target={target} played={null} visible />);
    expect(container.firstChild).toBeNull();
  });
});
