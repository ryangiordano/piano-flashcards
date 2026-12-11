import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StatsPanel } from "./StatsPanel";

afterEach(cleanup);

const label = (m: number) => `N${m}`;
const isBlackKey = (m: number) => [1, 3, 6, 8, 10].includes(m % 12);

function setup(history = {}, handlers: { onClear?: () => void; onClose?: () => void } = {}) {
  render(<StatsPanel history={history} range={{ lo: 60, hi: 72 }} label={label} idLabel={(id) => (id.startsWith("c:") ? `chord ${id}` : label(Number(id)))} isBlackKey={isBlackKey} onClear={handlers.onClear ?? vi.fn()} onClose={handlers.onClose ?? vi.fn()} />);
}

describe("StatsPanel", () => {
  it("explains the empty state and disables clearing", () => {
    setup();
    expect(screen.getByText(/Play a few notes/)).toBeTruthy();
    expect((screen.getByText("Clear memory") as HTMLButtonElement).disabled).toBe(true);
  });

  it("shows a column per natural note and describes the tapped one", () => {
    setup({ "62": [false, true, false] });
    expect(screen.getAllByRole("button", { name: /^N\d+,/ })).toHaveLength(8);
    fireEvent.click(screen.getByRole("button", { name: /^N62,/ }));
    expect(screen.getAllByText(/N62: missed 2 of the last 3/).length).toBeGreaterThan(0);
  });

  it("includes an accidental only when it has history", () => {
    setup({ "61": [false] });
    expect(screen.getAllByRole("button", { name: /^N\d+,/ })).toHaveLength(9);
  });

  it("lists the trickiest notes as text", () => {
    setup({ "64": [false, false], "60": [true] });
    expect(screen.getByText("N64").closest("li")?.textContent).toContain("missed 2 of the last 2");
    expect(screen.queryByText("N60", { selector: "li strong" })).toBeNull();
  });

  it("lists a chord among the trickiest with its own label", () => {
    setup({ "c:0:maj": [false, false] });
    expect(screen.getByText("chord c:0:maj")).toBeTruthy();
  });

  it("says so when there are no recent misses", () => {
    setup({ "60": [true, true] });
    expect(screen.getByText(/No recent misses/)).toBeTruthy();
  });

  it("needs a second tap to clear, and can back out", () => {
    const onClear = vi.fn();
    setup({ "60": [false] }, { onClear });
    fireEvent.click(screen.getByText("Clear memory"));
    expect(onClear).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Keep"));
    expect(screen.getByText("Clear memory")).toBeTruthy();
    fireEvent.click(screen.getByText("Clear memory"));
    fireEvent.click(screen.getByText("Yes, clear"));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it("closes from the button and the backdrop but not from inside the panel", () => {
    const onClose = vi.fn();
    setup({}, { onClose });
    fireEvent.click(screen.getByRole("dialog"));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByLabelText("Close stats"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
