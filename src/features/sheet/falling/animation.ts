import { fallingNotes, isHeld, noteRect, type FallingNote, type Frame, type Stage } from "./scene";
import { Sparks, type Rgb } from "./sparks";
import type { Scene } from "./renderer";
import type { Span } from "../playback";
import type { Timeline } from "../timeline";

/** Blue for the top staff and green for the next, as on the score, brightened for the dark. */
const STAFF_RGB: Rgb[] = [
  [0.23, 0.51, 0.97],
  [0.13, 0.8, 0.38],
  [0.96, 0.6, 0.07],
  [0.93, 0.28, 0.6],
];
export const staffRgb = (staff: number) => STAFF_RGB[staff % STAFF_RGB.length];

/** A note that has been down less than this has just landed. */
const LANDING_S = 0.12;
const RELEASE_PER_S = 9;

export interface Input {
  stage: Stage;
  timeline: Timeline | null;
  span: Span | null;
  rate: number;
  frame: Frame | null;
  playing: boolean;
  /** Seconds since the last picture. */
  dt: number;
}

/** What carries over between pictures (key glow and sparks), and turning a moment into rectangles to draw. */
export class Animation {
  private readonly sparks = new Sparks();
  private readonly keys = new Map<number, { level: number; color: Rgb }>();
  private landed = new Set<string>();
  private readonly calm: boolean;

  constructor(calm: boolean) {
    this.calm = calm;
  }

  /** Lights a key tapped by hand. */
  tap(midi: number): void {
    this.keys.set(midi, { level: 1, color: staffRgb(0) });
  }

  build({ stage, timeline, span, rate, frame, playing, dt }: Input): Scene {
    const notes = timeline && span && frame ? fallingNotes(timeline, span, rate, frame) : [];
    const scene: Scene = { background: [0, 0, stage.width, stage.height, 0, 0, 0, 1, stage.whiteWidth, stage.lineY, 0, 0], notes: [], keys: [], glows: [], sparks: [] };

    for (const k of this.keys.values()) k.level *= Math.exp(-RELEASE_PER_S * dt);
    const landed = new Set<string>();
    for (const n of notes) {
      const rect = noteRect(stage, n);
      if (rect) scene.notes.push(rect.x, rect.y, rect.width, rect.height, ...staffRgb(n.staff), 1, stage.byMidi.get(n.midi)!.black ? 1 : 0, isHeld(n) ? 1 : 0, 0, (n.midi % 12) / 12);
      if (isHeld(n)) this.hold(stage, n, frame!.now, playing && !this.calm, dt, landed);
    }
    this.landed = landed;
    this.sparks.update(dt);

    // The line the notes strike.
    scene.glows.push(-stage.width * 0.1, stage.lineY - 7, stage.width * 1.2, 14, 0.55, 0.6, 1, 0.75, 0, 0, 0, 0);
    for (const key of stage.keys) {
      const lit = this.keys.get(key.midi);
      const level = lit && lit.level > 0.02 ? lit.level : 0;
      const color = lit?.color ?? staffRgb(0);
      scene.keys.push(key.x, key.y, key.width, key.height, ...color, 1, level, key.black ? 1 : 0, 0, 0);
      if (!level) continue;
      const cx = key.x + key.width / 2;
      const w = stage.whiteWidth;
      scene.glows.push(cx - w * 2.4, stage.lineY - w * 1.8, w * 4.8, w * 3.6, ...color, 0.75 * level, 0, 0, 0, 0);
      scene.glows.push(cx - w * 0.9, stage.lineY - w * 6, w * 1.8, w * 12, ...color, 0.35 * level, 0, 0, 0, 0);
    }
    for (const s of this.sparks.live) {
      const fade = 1 - s.age / s.life;
      const long = s.size * 2 + Math.hypot(s.vx, s.vy) * 0.022;
      scene.sparks.push(s.x - long / 2, s.y - s.size, long, s.size * 2, ...s.color, fade, 0, 0, Math.atan2(s.vy, s.vx), 0);
    }
    return scene;
  }

  private hold(stage: Stage, n: FallingNote, now: number, spray: boolean, dt: number, landed: Set<string>): void {
    const key = stage.byMidi.get(n.midi);
    if (!key) return;
    const color = staffRgb(n.staff);
    const age = -n.start;
    this.keys.set(n.midi, { level: 0.8 + 0.2 * Math.exp(-age * 10), color });
    if (!spray) return;
    // Named by the moment it went down, so a repeat of the same pitch splashes again.
    const id = `${n.midi}@${Math.round((now + n.start) * 50)}`;
    landed.add(id);
    if (age < LANDING_S && !this.landed.has(id)) this.sparks.burst(key.x, key.width, stage.lineY, color);
    this.sparks.stream(key.x, key.width, stage.lineY, color, dt);
  }
}
