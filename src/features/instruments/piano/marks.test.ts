import { describe, expect, it } from "vitest";
import { marksFor } from "./marks";

describe("marksFor", () => {
  it("highlights nothing when there are no marks", () => {
    expect(marksFor(null)).toEqual([]);
  });

  it("marks only the target when nothing wrong was played", () => {
    expect(marksFor({ target: 60, played: null })).toEqual([{ midi: 60, color: "#2563eb" }]);
  });

  it("marks the target blue and the played note purple", () => {
    const marks = marksFor({ target: 60, played: 62 });
    expect(marks).toEqual([
      { midi: 60, color: "#2563eb" },
      { midi: 62, color: "#a855f7" },
    ]);
  });
});
