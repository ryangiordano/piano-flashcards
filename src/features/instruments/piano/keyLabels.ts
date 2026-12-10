import type { HintMarks } from "../types";
import { KEY_W, keyCenter, layoutKeys, type KeyboardLayout } from "./layout";

export interface KeyLabel {
  kind: "target" | "played";
  text: string;
  /** Horizontal position as a percentage of the keyboard's width. */
  leftPct: number;
  /** 0 sits right above the keys; 1 sits one row higher to avoid colliding with a nearby label. */
  tier: 0 | 1;
}

/** Labels closer together than this (in key widths) would overlap, so the second one rises a row. */
const CLOSE_KEYS = 4.5;

const LAYOUT = layoutKeys();

export function keyLabels(marks: HintMarks, layout: KeyboardLayout = LAYOUT): KeyLabel[] {
  const pct = (midi: number) => {
    const c = keyCenter(layout, midi);
    return c === null ? null : (c / layout.width) * 100;
  };
  const labels: KeyLabel[] = [];
  const target = pct(marks.target);
  if (target !== null) labels.push({ kind: "target", text: marks.targetLabel, leftPct: target, tier: 0 });

  if (marks.played !== null && marks.playedLabel !== null) {
    const played = pct(marks.played);
    if (played !== null) {
      const close = target !== null && (Math.abs(played - target) / 100) * (layout.width / KEY_W) < CLOSE_KEYS;
      labels.push({ kind: "played", text: marks.playedLabel, leftPct: played, tier: close ? 1 : 0 });
    }
  }
  return labels;
}
