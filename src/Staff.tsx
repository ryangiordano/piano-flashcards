import { useEffect, useRef } from "react";
import { Accidental, Formatter, Renderer, Stave, StaveConnector, StaveNote } from "vexflow";
import { staffLabels, type Card } from "./notes";

interface Props {
  card: Card;
  ghost: Card | null;
  grand: boolean;
  tint: string;
  labels: boolean;
}

const WIDTH = 270;
const GHOST_COLOR = "#7c3aed";
const GHOST_SHIFT = 44;

export function Staff({ card, ghost, grand, tint, labels }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.innerHTML = "";
    const height = grand ? 400 : 230;
    const renderer = new Renderer(el, Renderer.Backends.SVG);
    renderer.resize(WIDTH, height);
    const ctx = renderer.getContext();
    ctx.setFillStyle(tint);
    ctx.setStrokeStyle(tint);

    const top = grand ? 60 : 70;
    const treble = new Stave(20, top, WIDTH - 75).addClef("treble");
    const bass = new Stave(20, grand ? top + 150 : top, WIDTH - 75).addClef("bass");
    const staves = grand ? [treble, bass] : [card.clef === "treble" ? treble : bass];
    staves.forEach((s) => s.setContext(ctx).draw());
    if (labels) {
      const draw = (stave: Stave, clef: "treble" | "bass") => {
        const x = WIDTH - 52;
        staffLabels(clef).forEach(({ k, letter }) => {
          const onStaff = k >= 0 && k <= 8;
          const isLine = k % 2 === 0;
          ctx.setFont("Arial", 9, isLine ? "bold" : "normal");
          ctx.setFillStyle(onStaff ? (isLine ? "#2563eb" : "#9a3412") : isLine ? "#6b8fd6" : "#c08a6a");
          ctx.fillText(letter, isLine ? x : x + 18, stave.getYForLine(k / 2) + 3.5);
        });
        ctx.setFillStyle(tint);
      };
      if (grand) {
        draw(treble, "treble");
        draw(bass, "bass");
      } else {
        draw(card.clef === "treble" ? treble : bass, card.clef);
      }
    }

    if (grand) {
      new StaveConnector(treble, bass).setType("brace").setContext(ctx).draw();
      new StaveConnector(treble, bass).setType("singleLeft").setContext(ctx).draw();
    }

    const target = card.clef === "treble" ? treble : bass;
    const note = new StaveNote({ keys: [card.key], duration: "q", clef: card.clef });
    if (card.accidental) note.addModifier(new Accidental(card.accidental));
    note.setStyle({ fillStyle: tint, strokeStyle: tint });
    Formatter.FormatAndDraw(ctx, target, [note]);

    if (ghost) {
      const gNote = new StaveNote({ keys: [ghost.key], duration: "q", clef: ghost.clef });
      if (ghost.accidental) gNote.addModifier(new Accidental(ghost.accidental));
      gNote.setStyle({ fillStyle: GHOST_COLOR, strokeStyle: GHOST_COLOR });
      gNote.setXShift(GHOST_SHIFT);
      const group = ctx.openGroup() as SVGElement;
      group.setAttribute("opacity", "0.75");
      Formatter.FormatAndDraw(ctx, ghost.clef === "treble" ? treble : bass, [gNote]);
      ctx.closeGroup();
    }
  }, [card, ghost, grand, tint, labels]);

  return <div ref={ref} className="staff" />;
}
