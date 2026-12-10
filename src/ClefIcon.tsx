import { useEffect, useRef } from "react";
import { Barline, Renderer, Stave } from "vexflow";

interface Props {
  kind: "treble" | "bass" | "both";
  color: string;
  size?: number;
}

const BOX: Record<Props["kind"], [number, number, number, number]> = {
  treble: [4, 30, 30, 66],
  bass: [4, 40, 30, 44],
  both: [4, 30, 76, 66],
};

function clefStave(x: number, clef: "treble" | "bass") {
  const stave = new Stave(x, 0, 60).addClef(clef);
  stave.setConfigForLines(Array.from({ length: 5 }, () => ({ visible: false })));
  stave.setBegBarType(Barline.type.NONE);
  stave.setEndBarType(Barline.type.NONE);
  return stave;
}

export function ClefIcon({ kind, color, size = 28 }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.innerHTML = "";
    const renderer = new Renderer(el, Renderer.Backends.SVG);
    renderer.resize(120, 140);
    const ctx = renderer.getContext();
    ctx.setFillStyle(color);
    ctx.setStrokeStyle(color);
    const [x, y, w, h] = BOX[kind];
    (ctx as unknown as { setViewBox(x: number, y: number, w: number, h: number): void }).setViewBox(x, y, w, h);
    const staves = kind === "both" ? [clefStave(0, "treble"), clefStave(46, "bass")] : [clefStave(0, kind)];
    staves.forEach((s) => s.setContext(ctx).draw());
    const svg = el.querySelector("svg");
    if (svg) {
      svg.removeAttribute("style");
      svg.setAttribute("width", String(size * (w / h)));
      svg.setAttribute("height", String(size));
    }
  }, [kind, color, size]);

  return <div ref={ref} className="clef-icon" />;
}
