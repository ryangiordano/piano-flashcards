import type { HintProps } from "../types";
import type { KeyMark } from "./Keyboard";

const TARGET_COLOR = "#2563eb";
const PLAYED_COLOR = "#a855f7";

export function marksFor(marks: HintProps["marks"]): KeyMark[] {
  if (!marks) return [];
  const out: KeyMark[] = [{ midi: marks.target, color: TARGET_COLOR }];
  if (marks.played !== null) out.push({ midi: marks.played, color: PLAYED_COLOR });
  return out;
}
