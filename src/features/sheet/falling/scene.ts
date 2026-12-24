import { layoutKeys, BLACK_W, KEY_W } from "../../instruments";
import { advance, startCursor, type Due, type Span } from "../playback";
import type { Timeline } from "../timeline";

/** Seconds of music visible above the keyboard. */
export const FALL_SECONDS = 3;

/** A moment of playback: the audio time, the latest step already due, and the steps coming up. */
export interface Frame {
  now: number;
  current: Due | null;
  upcoming: Due[];
}

export interface FallingNote {
  midi: number;
  staff: number;
  /** Seconds until the key goes down; negative once it has. */
  start: number;
  /** Seconds the key stays down at the playback speed. */
  length: number;
}

export const isHeld = (n: FallingNote) => n.start <= 0 && n.start + n.length > 0;

/** Every note that is down now or starts within the steps coming up. */
export function fallingNotes(timeline: Timeline, span: Span, rate: number, { now, current, upcoming }: Frame): FallingNote[] {
  const out: FallingNote[] = [];
  const add = (step: number, time: number) => {
    for (const n of timeline.steps[step]?.notes ?? []) {
      const note = { midi: n.midi, staff: n.staff, start: time - now, length: n.duration / rate };
      if (note.start + note.length > 0) out.push(note);
    }
  };
  if (current) {
    const at = timeline.steps[current.step]?.at ?? 0;
    // Nothing before the loop's first step was played, so nothing from there can still be held.
    const first = timeline.bars[span.fromBar]?.firstStep ?? 0;
    for (let i = current.step; i >= first; i--) add(i, current.time - (at - timeline.steps[i].at) / rate);
  }
  for (const d of upcoming) add(d.step, d.time);
  return out;
}

/** The still picture while nothing plays: the given step is at the keys. */
export function parkedFrame(timeline: Timeline, span: Span, rate: number, step: number): Frame {
  if (!timeline.steps.length) return { now: 0, current: null, upcoming: [] };
  const [current = null, ...upcoming] = advance(timeline, span, rate, startCursor(timeline, span, step, 0), FALL_SECONDS).due;
  return { now: 0, current, upcoming };
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Key extends Rect {
  midi: number;
  black: boolean;
}

export interface Stage {
  width: number;
  height: number;
  /** Where falling notes meet the keys. */
  lineY: number;
  whiteWidth: number;
  /** White keys first, so drawing in order puts the black keys on top. */
  keys: Key[];
  byMidi: Map<number, Key>;
}

export function layoutStage(width: number, height: number): Stage {
  const layout = layoutKeys();
  const scale = width / layout.width;
  const whiteWidth = KEY_W * scale;
  const keyHeight = Math.min(height * 0.24, whiteWidth * 6);
  const lineY = height - keyHeight;
  const keys: Key[] = [
    ...layout.whites.map((k) => ({ midi: k.midi, black: false, x: k.x * scale, y: lineY, width: whiteWidth, height: keyHeight })),
    ...layout.blacks.map((k) => ({ midi: k.midi, black: true, x: k.x * scale, y: lineY, width: BLACK_W * scale, height: keyHeight * 0.62 })),
  ];
  return { width, height, lineY, whiteWidth, keys, byMidi: new Map(keys.map((k) => [k.midi, k])) };
}

/** Share of its key's width a falling note fills. */
const NOTE_FILL = 0.86;
/** Pixels cut from a note's tail so a repeated note reads as two. */
const TAIL_GAP = 3;
const MIN_NOTE_H = 8;

/** Where a note is drawn, cut off at the keys; null when it is off screen or not on the keyboard. */
export function noteRect(stage: Stage, n: FallingNote): Rect | null {
  const key = stage.byMidi.get(n.midi);
  if (!key) return null;
  const perSecond = stage.lineY / FALL_SECONDS;
  const bottom = stage.lineY - n.start * perSecond;
  const top = bottom - Math.max(MIN_NOTE_H, n.length * perSecond - TAIL_GAP);
  const end = Math.min(bottom, stage.lineY);
  if (end <= 0 || top >= end) return null;
  const width = key.width * NOTE_FILL;
  return { x: key.x + (key.width - width) / 2, y: top, width, height: end - top };
}

/** The key under a point, black keys taking precedence over the white keys they overlap. */
export function keyAt(stage: Stage, x: number, y: number): number | null {
  for (let i = stage.keys.length - 1; i >= 0; i--) {
    const k = stage.keys[i];
    if (x >= k.x && x < k.x + k.width && y >= k.y && y < k.y + k.height) return k.midi;
  }
  return null;
}
