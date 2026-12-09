import { useEffect, useRef } from "react";
import { Accidental, Formatter, Renderer, Stave, StaveConnector, StaveNote } from "vexflow";
import { PRIMER, type Card } from "./notes";

interface Props {
  card: Card;
  grand: boolean;
  tint: string;
  labels: boolean;
}

const WIDTH = 320;

export function Staff({ card, grand, tint, labels }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.innerHTML = "";
    const height = grand ? 520 : 300;
    const renderer = new Renderer(el, Renderer.Backends.SVG);
    renderer.resize(WIDTH, height);
    const ctx = renderer.getContext();
    ctx.setFillStyle(tint);
    ctx.setStrokeStyle(tint);

    const top = 100;
    const treble = new Stave(20, top, WIDTH - 90).addClef("treble");
    const bass = new Stave(20, grand ? top + 180 : top, WIDTH - 90).addClef("bass");
    const staves = grand ? [treble, bass] : [card.clef === "treble" ? treble : bass];
    staves.forEach((s) => s.setContext(ctx).draw());
    if (labels) {
      const draw = (stave: Stave, clef: "treble" | "bass") => {
        const p = PRIMER[clef];
        const x = WIDTH - 62;
        p.lines.forEach((l, i) => {
          ctx.setFont("Arial", 20, "bold");
          ctx.setFillStyle("#2563eb");
          ctx.fillText(l, x, stave.getYForLine(i) + 7);
        });
        p.spaces.forEach((l, i) => {
          ctx.setFont("Arial", 20, "normal");
          ctx.setFillStyle("#9a3412");
          ctx.fillText(l, x + 26, stave.getYForLine(i + 0.5) + 7);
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
  }, [card, grand, tint, labels]);

  return <div ref={ref} className="staff" />;
}
