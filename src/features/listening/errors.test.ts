import { describe, expect, it } from "vitest";
import { describeMicError } from "./errors";

describe("describeMicError", () => {
  it.each(["Permission denied", "NotAllowedError: nope", "permission dismissed"])("explains a blocked mic for %s", (msg) => {
    expect(describeMicError(msg)).toMatch(/Website Settings/);
  });

  it("passes other errors through unchanged", () => {
    expect(describeMicError("Requested device not found")).toBe("Requested device not found");
  });
});
