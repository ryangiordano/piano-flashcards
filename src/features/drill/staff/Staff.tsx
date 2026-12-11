import { useEffect, useRef } from "react";
import { Accidental, Formatter, GhostNote, Renderer, Stave, StaveConnector, StaveNote, Voice } from "vexflow";
import type { Card } from "../deck";
import "./staff.css";

interface Props {
  /** The notes on the staff in playing order; a single note is a row of one. */
  cards: Card[];
  /** Which of `cards` is being waited for. */
  step: number;
  /** Which of `cards` the ghost note sits beside: where the wrong note was played. */
  ghostStep: number;
  ghost: Card | null;
  grand: boolean;
  tint: string;
  popped: boolean;
  hintShown: boolean;
}

const BASE_WIDTH = 270;
/** Each extra note in the row widens the drawing by this much. */
const WIDTH_PER_NOTE = 90;
const DONE_COLOR = "#16a34a";
const UPCOMING_COLOR = "#9ca3af";
/** How long the ring after a correct note in a chord expands and fades. */
const RING_MS = 320;
const RING_RADIUS = 12;
const GHOST_COLOR = "#7c3aed";
const GHOST_SHIFT = 44;

/** Animations scale around the noteheads, not the middle of the whole drawing (which includes the stems). */
function pinOrigin(group: SVGElement, notes: StaveNote[]) {
  const first = notes[0];
  const last = notes[notes.length - 1];
  const x = (first.getNoteHeadBeginX() + last.getNoteHeadEndX()) / 2;
  const y = notes.reduce((sum, n) => sum + n.getYs()[0], 0) / notes.length;
  group.setAttribute("style", `transform-box: view-box; transform-origin: ${x}px ${y}px`);
}

function stemNote(card: Card, color: string): StaveNote {
  const note = new StaveNote({ keys: [card.key], duration: "q", clef: card.clef });
  if (card.accidental) note.addModifier(new Accidental(card.accidental));
  note.setStyle({ fillStyle: color, strokeStyle: color });
  return note;
}

export function Staff({ cards, step, ghostStep, ghost, grand, tint, popped, hintShown }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const prev = useRef({ sig: "", step: 0, popped: false, ghost: "", hints: false });
  /** The latest correct note in a chord. Kept across redraws so the ring finishes even when the staff redraws mid-animation. */
  const ring = useRef<{ x: number; y: number; at: number } | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.innerHTML = "";
    const height = grand ? 290 : 150;
    const renderer = new Renderer(el, Renderer.Backends.SVG);
    const width = BASE_WIDTH + (cards.length - 1) * WIDTH_PER_NOTE;
    renderer.resize(width, height);
    const ctx = renderer.getContext();
    (ctx as unknown as { setViewBox(x: number, y: number, w: number, h: number): void }).setViewBox(0, grand ? 30 : 40, width, height);
    ctx.setFillStyle(tint);
    ctx.setStrokeStyle(tint);

    const top = grand ? 60 : 70;
    const treble = new Stave(20, top, width - 75).addClef("treble");
    const bass = new Stave(20, grand ? top + 150 : top, width - 75).addClef("bass");
    const staves = grand ? [treble, bass] : [cards[0].clef === "treble" ? treble : bass];
    staves.forEach((s) => s.setContext(ctx).draw());
    if (grand) {
      new StaveConnector(treble, bass).setType("brace").setContext(ctx).draw();
      new StaveConnector(treble, bass).setType("singleLeft").setContext(ctx).draw();
    }

    const colorFor = (i: number) => (popped || i < step ? DONE_COLOR : i === step ? tint : UPCOMING_COLOR);
    const real = cards.map((c, i) => stemNote(c, colorFor(i)));
    const rows = staves.map((stave) => {
      const clef = stave === treble ? "treble" : "bass";
      const tickables = cards.map((c, i) => (c.clef === clef ? real[i] : new GhostNote({ duration: "q" })));
      return { stave, voice: new Voice({ numBeats: cards.length, beatValue: 4 }).addTickables(tickables), used: cards.some((c) => c.clef === clef) };
    });
    const drawn = rows.filter((r) => r.used);
    const formatWidth = drawn[0].stave.getNoteEndX() - drawn[0].stave.getNoteStartX() - 10;
    new Formatter().joinVoices(drawn.map((r) => r.voice)).format(
      drawn.map((r) => r.voice),
      formatWidth,
    );

    const sig = cards.map((c) => c.key + (c.accidental ?? "")).join(",");
    const noteClass = popped ? (prev.current.popped ? "note-gone" : "note-pop") : prev.current.sig !== sig ? "note-in" : "";
    const noteGroup = ctx.openGroup() as SVGElement;
    noteGroup.setAttribute("class", `note-main ${noteClass}`);
    drawn.forEach((r) => r.voice.draw(ctx, r.stave));
    pinOrigin(noteGroup, real);
    ctx.closeGroup();

    if (prev.current.sig !== sig) ring.current = null;
    else if (!popped && step > prev.current.step) {
      const done = real[step - 1];
      ring.current = { x: (done.getNoteHeadBeginX() + done.getNoteHeadEndX()) / 2, y: done.getYs()[0], at: performance.now() };
    }
    const age = ring.current ? performance.now() - ring.current.at : Infinity;
    const svg = el.querySelector("svg");
    if (ring.current && svg && age < RING_MS) {
      const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      circle.setAttribute("class", "step-ring");
      circle.setAttribute("cx", String(ring.current.x));
      circle.setAttribute("cy", String(ring.current.y));
      circle.setAttribute("r", String(RING_RADIUS));
      circle.setAttribute("style", `animation-duration: ${RING_MS}ms; animation-delay: ${-age}ms`);
      svg.appendChild(circle);
    }

    const ghostSig = ghost ? ghost.key + (ghost.accidental ?? "") : "";
    const hintsOn = hintShown;
    if (ghost && (hintsOn || prev.current.hints)) {
      const gNote = stemNote(ghost, GHOST_COLOR);
      const gStave = ghost.clef === "treble" ? treble : bass;
      const gVoice = new Voice({ numBeats: 1, beatValue: 4 }).addTickables([gNote]);
      gNote.setStave(gStave);
      new Formatter().joinVoices([gVoice]).format([gVoice], formatWidth);
      gNote.setXShift(real[ghostStep].getAbsoluteX() - gNote.getAbsoluteX() + GHOST_SHIFT);
      const group = ctx.openGroup() as SVGElement;
      group.setAttribute("opacity", "0.75");
      const entering = hintsOn && (!prev.current.hints || ghostSig !== prev.current.ghost);
      group.setAttribute("class", !hintsOn ? "ghost-out" : entering ? "ghost-in" : "");
      gVoice.draw(ctx, gStave);
      pinOrigin(group, [gNote]);
      ctx.closeGroup();
    }
    prev.current = { sig, step, popped, ghost: ghostSig, hints: hintsOn };
  }, [cards, step, ghostStep, ghost, grand, tint, popped, hintShown]);

  return <div ref={ref} className={`staff ${grand ? "grand" : ""}`} />;
}
