import { useEffect, useRef } from "react";
import { Accidental, Formatter, Renderer, Stave, StaveConnector, StaveNote } from "vexflow";
import { cardName, type Card } from "../deck";
import "./staff.css";

interface Props {
  card: Card;
  ghost: Card | null;
  grand: boolean;
  tint: string;
  popped: boolean;
  showName: boolean;
}

const WIDTH = 270;
const GHOST_COLOR = "#7c3aed";
const TARGET_COLOR = "#2563eb";
const GHOST_SHIFT = 44;

export function Staff({ card, ghost, grand, tint, popped, showName }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const prev = useRef({ sig: "", popped: false, ghost: "", hints: false, name: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.innerHTML = "";
    const height = grand ? 290 : 150;
    const renderer = new Renderer(el, Renderer.Backends.SVG);
    renderer.resize(WIDTH, height);
    const ctx = renderer.getContext();
    (ctx as unknown as { setViewBox(x: number, y: number, w: number, h: number): void }).setViewBox(0, grand ? 30 : 40, WIDTH, height);
    ctx.setFillStyle(tint);
    ctx.setStrokeStyle(tint);

    const top = grand ? 60 : 70;
    const treble = new Stave(20, top, WIDTH - 75).addClef("treble");
    const bass = new Stave(20, grand ? top + 150 : top, WIDTH - 75).addClef("bass");
    const staves = grand ? [treble, bass] : [card.clef === "treble" ? treble : bass];
    staves.forEach((s) => s.setContext(ctx).draw());
    if (grand) {
      new StaveConnector(treble, bass).setType("brace").setContext(ctx).draw();
      new StaveConnector(treble, bass).setType("singleLeft").setContext(ctx).draw();
    }

    const target = card.clef === "treble" ? treble : bass;
    const note = new StaveNote({ keys: [card.key], duration: "q", clef: card.clef });
    if (card.accidental) note.addModifier(new Accidental(card.accidental));
    note.setStyle({ fillStyle: tint, strokeStyle: tint });
    const sig = card.key + (card.accidental ?? "");
    const noteClass = popped ? (prev.current.popped ? "note-gone" : "note-pop") : prev.current.sig !== sig ? "note-in" : "";
    const noteGroup = ctx.openGroup() as SVGElement;
    noteGroup.setAttribute("class", `note-main ${noteClass}`);
    Formatter.FormatAndDraw(ctx, target, [note]);
    ctx.closeGroup();

    const nameOn = showName && !popped;
    if (nameOn || prev.current.name) {
      const g = ctx.openGroup() as SVGElement;
      g.setAttribute("class", nameOn ? (prev.current.name ? "" : "fade-in") : "fade-out");
      ctx.setFont("Arial", 9, "bold");
      ctx.setFillStyle(TARGET_COLOR);
      ctx.fillText(cardName(card), note.getAbsoluteX() + 14, note.getYs()[0] + 3);
      ctx.closeGroup();
    }

    const ghostSig = ghost ? ghost.key + (ghost.accidental ?? "") : "";
    const hintsOn = showName;
    if (ghost && (hintsOn || prev.current.hints)) {
      const gNote = new StaveNote({ keys: [ghost.key], duration: "q", clef: ghost.clef });
      if (ghost.accidental) gNote.addModifier(new Accidental(ghost.accidental));
      gNote.setStyle({ fillStyle: GHOST_COLOR, strokeStyle: GHOST_COLOR });
      gNote.setXShift(GHOST_SHIFT);
      const group = ctx.openGroup() as SVGElement;
      group.setAttribute("opacity", "0.75");
      const entering = hintsOn && (!prev.current.hints || ghostSig !== prev.current.ghost);
      group.setAttribute("class", !hintsOn ? "ghost-out" : entering ? "ghost-in" : "");
      Formatter.FormatAndDraw(ctx, ghost.clef === "treble" ? treble : bass, [gNote]);
      ctx.setFont("Arial", 9, "bold");
      ctx.setFillStyle(GHOST_COLOR);
      ctx.fillText(cardName(ghost), gNote.getAbsoluteX() + 14, gNote.getYs()[0] + 3);
      ctx.closeGroup();
    }
    prev.current = { sig, popped, ghost: ghostSig, hints: hintsOn, name: nameOn };
  }, [card, ghost, grand, tint, popped, showName]);

  return <div ref={ref} className={`staff ${grand ? "grand" : ""}`} />;
}
