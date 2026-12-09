import { useEffect, useRef } from "react";
import { Accidental, Formatter, Renderer, Stave, StaveConnector, StaveNote } from "vexflow";
import { staffLabels, type Card } from "./notes";

interface Props {
  cards: Card[];
  grand: boolean;
  tint: string;
  labels: boolean;
}

const WIDTH = 270;

export function Staff({ cards, grand, tint, labels }: Props) {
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
    const staves = grand ? [treble, bass] : [cards[0].clef === "treble" ? treble : bass];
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
        draw(cards[0].clef === "treble" ? treble : bass, cards[0].clef);
      }
    }

    if (grand) {
      new StaveConnector(treble, bass).setType("brace").setContext(ctx).draw();
      new StaveConnector(treble, bass).setType("singleLeft").setContext(ctx).draw();
    }

    for (const clef of ["treble", "bass"] as const) {
      const group = cards.filter((c) => c.clef === clef).sort((x, y) => x.midi - y.midi);
      if (!group.length) continue;
      const note = new StaveNote({ keys: group.map((c) => c.key), duration: "q", clef });
      group.forEach((c, i) => {
        if (c.accidental) note.addModifier(new Accidental(c.accidental), i);
      });
      note.setStyle({ fillStyle: tint, strokeStyle: tint });
      Formatter.FormatAndDraw(ctx, clef === "treble" ? treble : bass, [note]);
    }
  }, [cards, grand, tint, labels]);

  return <div ref={ref} className="staff" />;
}
