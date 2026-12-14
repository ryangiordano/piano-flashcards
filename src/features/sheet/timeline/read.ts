import type { Note, OpenSheetMusicDisplay } from "opensheetmusicdisplay";
import { buildTimeline } from "./timeline";
import type { RawStep, Spot, Timeline } from "./types";

/** OSMD pitches count half tones from C0 = 0; MIDI puts C0 at 12. */
const OSMD_TO_MIDI = 12;
/** OSMD lays out in units of 10 pixels at zoom 1. */
const UNIT_PX = 10;
/** A five-line staff is four units tall in OSMD's layout. */
const STAFF_UNITS = 4;

export interface MeasureBox {
  measure: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A note's held length in quarters, with every tied continuation added on; null for notes that only continue a tie. */
function heldQuarters(note: Note): number | null {
  const tie = note.NoteTie;
  if (!tie) return note.Length.RealValue * 4;
  if (tie.StartNote !== note) return null;
  return tie.Notes.reduce((sum, n) => sum + n.Length.RealValue * 4, 0);
}

function glyphOf(osmd: OpenSheetMusicDisplay, note: Note): SVGGElement | null {
  try {
    const g = osmd.EngravingRules.GNote(note) as unknown as { getSVGGElement?: () => SVGGElement | undefined } | undefined;
    return g?.getSVGGElement?.() ?? null;
  } catch {
    return null;
  }
}

function spotOf(cursor: HTMLElement, container: HTMLElement): Spot {
  const c = container.getBoundingClientRect();
  const r = cursor.getBoundingClientRect();
  return { x: r.left - c.left + container.scrollLeft + r.width / 2, y: r.top - c.top + container.scrollTop, height: r.height };
}

/**
 * Walks a rendered score with OSMD's cursor in playing order (repeats unrolled) and turns it into a timeline.
 * The cursor is left hidden: the player draws its own highlight at each step's spot.
 * If `glyphs` is given, it is filled with each step's drawn note groups, in the same order as the step's notes
 * (null where a note isn't drawn), for lighting them up as they play.
 */
export function readTimeline(osmd: OpenSheetMusicDisplay, container: HTMLElement, glyphs?: (SVGGElement | null)[][]): Timeline {
  const staves = osmd.Sheet.Staves;
  const cursor = osmd.cursor;
  cursor.show();
  cursor.reset();
  const raw: RawStep[] = [];
  // A guard against a score that never reports its end.
  for (let guard = 0; !cursor.Iterator.EndReached && guard < 100_000; guard++) {
    const it = cursor.Iterator;
    const notes: RawStep["notes"] = [];
    const drawn: (SVGGElement | null)[] = [];
    for (const entry of it.CurrentVoiceEntries) {
      if (entry.IsGrace) continue;
      for (const note of entry.Notes) {
        if (note.isRest() || !note.Pitch) continue;
        const quarters = heldQuarters(note);
        if (quarters === null) continue;
        notes.push({ midi: note.halfTone + OSMD_TO_MIDI, quarters, staff: Math.max(0, staves.indexOf(note.ParentStaff)) });
        if (glyphs) drawn.push(glyphOf(osmd, note));
      }
    }
    glyphs?.push(drawn as SVGGElement[]);
    const measure = it.CurrentMeasure;
    raw.push({
      quarter: it.CurrentEnrolledTimestamp.RealValue * 4,
      inMeasure: it.CurrentRelativeInMeasureTimestamp.RealValue * 4,
      measureQuarters: measure.Duration.RealValue * 4,
      measure: it.CurrentMeasureIndex,
      measureNumber: measure.MeasureNumber,
      bpm: it.CurrentBpm || osmd.Sheet.DefaultStartTempoInBpm,
      notes,
      spot: spotOf(cursor.cursorElement, container),
    });
    cursor.next();
  }
  cursor.reset();
  cursor.hide();
  return buildTimeline(raw, staves.length);
}

/**
 * Where each written measure is drawn, in pixels inside the score container: from the top line of its top staff
 * to the bottom line of its bottom staff. Notes, ledger lines and slurs that stick out are left out on purpose, so
 * every bar on a line gets the same height and a selection looks even however high or low the notes go.
 */
export function readMeasureBoxes(osmd: OpenSheetMusicDisplay, container: HTMLElement): MeasureBox[] {
  const svg = container.querySelector("svg");
  const offsetX = svg ? svg.getBoundingClientRect().left - container.getBoundingClientRect().left + container.scrollLeft : 0;
  const offsetY = svg ? svg.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop : 0;
  const scale = UNIT_PX * osmd.Zoom;
  const boxes: MeasureBox[] = [];
  osmd.GraphicSheet.MeasureList.forEach((staves, measure) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const gm of staves) {
      if (!gm) continue;
      const ps = gm.PositionAndShape;
      x0 = Math.min(x0, ps.AbsolutePosition.x + ps.BorderLeft);
      x1 = Math.max(x1, ps.AbsolutePosition.x + ps.BorderRight);
      y0 = Math.min(y0, ps.AbsolutePosition.y);
      y1 = Math.max(y1, ps.AbsolutePosition.y + STAFF_UNITS);
    }
    if (x0 === Infinity) return;
    boxes.push({ measure, x: offsetX + x0 * scale, y: offsetY + y0 * scale, width: (x1 - x0) * scale, height: (y1 - y0) * scale });
  });
  return boxes;
}

/** The written measure drawn under a point, if any. */
export function measureAt(boxes: MeasureBox[], x: number, y: number): number | null {
  const hit = boxes.find((b) => x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height);
  return hit ? hit.measure : null;
}
