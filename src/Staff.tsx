import { useEffect, useRef } from "react";
import { Accidental, Formatter, Renderer, Stave, StaveConnector, StaveNote } from "vexflow";
import type { Card } from "./notes";

interface Props {
  card: Card;
  grand: boolean;
  tint: string;
}

const WIDTH = 320;

export function Staff({ card, grand, tint }: Props) {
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
    const treble = new Stave(20, top, WIDTH - 40).addClef("treble");
    const bass = new Stave(20, grand ? top + 180 : top, WIDTH - 40).addClef("bass");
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
    Formatter.FormatAndDraw(ctx, target, [note]);
  }, [card, grand, tint]);

  return <div ref={ref} className="staff" />;
}
