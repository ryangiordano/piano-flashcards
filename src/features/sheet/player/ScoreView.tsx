import { OpenSheetMusicDisplay } from "opensheetmusicdisplay";
import { useEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import { Trail } from "./trail";
import { measureAt, readMeasureBoxes, readTimeline, type MeasureBox, type Spot, type Timeline } from "../timeline";

interface Props {
  data: ArrayBuffer;
  title: string;
  /** Called after the first render with the timeline, and again with fresh positions after each re-layout. */
  onLayout: (timeline: Timeline, boxes: MeasureBox[], glyphs: (SVGGElement | null)[][]) => void;
  onError: (message: string) => void;
  /** A long press on a bar: picks loop ends. */
  onHoldMeasure: (measure: number) => void;
  /** A quick tap: a point in score pixels, to move the cursor to the nearest note. */
  onTapPoint: (x: number, y: number) => void;
  /** The step's spot, used to keep it scrolled into view. */
  spot: Spot | null;
  /** The highlight element; the player moves it every frame itself. */
  spotRef: RefObject<HTMLDivElement | null>;
  /** Set to the particle trail once the score is mounted. */
  trailRef: RefObject<Trail | null>;
  boxes: MeasureBox[];
  /** Written measures shaded as the loop, inclusive. */
  shaded: { from: number; to: number } | null;
  /** A measure picked as the start of a loop that is still waiting for its end. */
  pending: number | null;
}

const RELAYOUT_MS = 250;
/** Presses that move further than this are scrolls, not taps or holds. */
const TAP_SLOP = 10;
/** How long to hold for a long press; the ring fills over this time. */
export const HOLD_MS = 550;
/** Ring size in pixels: big enough that a fingertip on its middle leaves most of the circle showing. */
const RING = 124;

export function ScoreView({ data, title, onLayout, onError, onHoldMeasure, onTapPoint, spot, spotRef, trailRef, boxes, shaded, pending }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const callbacks = useRef({ onLayout, onError });
  useEffect(() => {
    callbacks.current = { onLayout, onError };
  });
  const [loading, setLoading] = useState(true);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvas.current || !scroller.current) return;
    const trail = new Trail(canvas.current, scroller.current);
    trailRef.current = trail;
    return () => {
      trail.dispose();
      if (trailRef.current === trail) trailRef.current = null;
    };
  }, [trailRef]);
  const press = useRef<{ x: number; y: number; timer: ReturnType<typeof setTimeout>; held: boolean } | null>(null);
  /** The filling ring: where it is drawn and whether the hold completed. */
  const [ring, setRing] = useState<{ x: number; y: number; done: boolean; id: number } | null>(null);

  useEffect(() => {
    const el = host.current;
    const box = scroller.current;
    if (!el || !box) return;
    const osmd = new OpenSheetMusicDisplay(el, { autoResize: false, backend: "svg", drawTitle: true, followCursor: false, drawPartNames: false });
    let alive = true;
    let width = 0;
    const layout = () => {
      if (!alive) return;
      width = el.clientWidth;
      osmd.render();
      addGlowFilter(el);
      const glyphs: (SVGGElement | null)[][] = [];
      const timeline = readTimeline(osmd, box, glyphs);
      callbacks.current.onLayout(timeline, readMeasureBoxes(osmd, box), glyphs);
    };
    osmd
      .load(new Blob([data]), title)
      .then(() => {
        if (!alive) return;
        layout();
        setLoading(false);
      })
      .catch((e: Error) => {
        if (alive && e.name !== "AbortError") callbacks.current.onError(e.message || "This file couldn't be read as MusicXML.");
      });

    let timer: ReturnType<typeof setTimeout> | undefined;
    const ro = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (osmd.IsReadyToRender() && el.clientWidth !== width) layout();
      }, RELAYOUT_MS);
    });
    ro.observe(el);
    return () => {
      alive = false;
      clearTimeout(timer);
      ro.disconnect();
      osmd.clear();
    };
  }, [data, title]);

  // Keep the highlight in view: scroll when it nears the bottom or leaves the top.
  useEffect(() => {
    const box = scroller.current;
    if (!box || !spot) return;
    const top = box.scrollTop;
    const view = box.clientHeight;
    if (spot.y < top + 8 || spot.y + spot.height > top + view - 24) {
      box.scrollTo({ top: Math.max(0, spot.y - view * 0.25), behavior: "smooth" });
    }
  }, [spot]);

  const pointIn = (clientX: number, clientY: number) => {
    const box = scroller.current!;
    const r = box.getBoundingClientRect();
    return { x: clientX - r.left + box.scrollLeft, y: clientY - r.top + box.scrollTop };
  };
  const cancel = () => {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
    setRing((r) => (r && !r.done ? null : r));
  };
  const onDown = (e: PointerEvent) => {
    if (!e.isPrimary) return;
    cancel();
    const p = pointIn(e.clientX, e.clientY);
    const id = Date.now();
    const timer = setTimeout(() => {
      if (!press.current) return;
      press.current.held = true;
      const m = measureAt(boxes, p.x, p.y);
      setRing({ ...p, done: true, id });
      if (m !== null) onHoldMeasure(m);
      navigator.vibrate?.(15);
      setTimeout(() => setRing((r) => (r?.id === id ? null : r)), 320);
    }, HOLD_MS);
    press.current = { x: e.clientX, y: e.clientY, timer, held: false };
    setRing({ ...p, done: false, id });
  };
  const onMove = (e: PointerEvent) => {
    const d = press.current;
    if (d && !d.held && Math.hypot(e.clientX - d.x, e.clientY - d.y) > TAP_SLOP) cancel();
  };
  const onUp = (e: PointerEvent) => {
    const d = press.current;
    if (!d) return;
    clearTimeout(d.timer);
    press.current = null;
    if (d.held) return;
    setRing(null);
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > TAP_SLOP) return;
    const p = pointIn(e.clientX, e.clientY);
    onTapPoint(p.x, p.y);
  };

  const lo = shaded ? shaded.from : pending;
  const hi = shaded ? shaded.to : pending;
  return (
    <>
    <div
      className="score-scroll"
      ref={scroller}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={cancel}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="score-host" ref={host} />
      {lo !== null &&
        hi !== null &&
        shadeRows(boxes.filter((b) => b.measure >= lo && b.measure <= hi)).map((r) => (
          <div
            key={`${lo}-${hi}-${r.y}`}
            className={`loop-shade ${shaded ? "set" : "pending"}`}
            style={{ left: r.x, top: r.y - 6, width: r.width, height: r.height + 12 }}
          />
        ))}
      <div className="play-spot" ref={spotRef} hidden={!spot} />
      {ring && (
        <div key={ring.id} className={`hold-ring ${ring.done ? "done" : ""}`} style={{ left: ring.x - RING / 2, top: ring.y - RING / 2, width: RING, height: RING, ["--hold-ms" as string]: `${HOLD_MS}ms` }}>
          <svg width={RING} height={RING} viewBox={`0 0 ${RING} ${RING}`}>
            <circle className="track" cx={RING / 2} cy={RING / 2} r={RING / 2 - 8} />
            <circle className="fill" cx={RING / 2} cy={RING / 2} r={RING / 2 - 8} pathLength={100} />
          </svg>
        </div>
      )}
      {loading && <div className="score-loading">Laying out the score…</div>}
    </div>
    <canvas className="trail" ref={canvas} aria-hidden />
    </>
  );
}

/** Glow colours per staff, matching the staff colours used on the keyboard (lighter, for a halo). */
const GLOW_COLORS = ["#60a5fa", "#4ade80", "#fbbf24", "#f472b6"];
export const glowFilterId = (staff: number) => `note-glow-${staff % GLOW_COLORS.length}`;

/** Adds soft glow filters, one per staff colour, to the rendered score's SVG, for notes that are playing. */
function addGlowFilter(host: HTMLElement) {
  const svg = host.querySelector("svg");
  if (!svg || svg.querySelector(`#${glowFilterId(0)}`)) return;
  const ns = "http://www.w3.org/2000/svg";
  const defs = document.createElementNS(ns, "defs");
  defs.innerHTML = GLOW_COLORS.map(
    (color, i) => `
    <filter id="${glowFilterId(i)}" x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur in="SourceAlpha" stdDeviation="2.4" result="blur" />
      <feFlood flood-color="${color}" flood-opacity="0.95" />
      <feComposite in2="blur" operator="in" result="glow" />
      <feMerge><feMergeNode in="glow" /><feMergeNode in="glow" /><feMergeNode in="SourceGraphic" /></feMerge>
    </filter>`,
  ).join("");
  svg.prepend(defs);
}

/** Joins the selected bars on each line of the score into one strip, so a selection has no seams between bars. */
function shadeRows(boxes: MeasureBox[]): { x: number; y: number; width: number; height: number }[] {
  const rows = new Map<number, { x0: number; x1: number; y: number; height: number }>();
  for (const b of boxes) {
    const key = Math.round(b.y);
    const r = rows.get(key);
    if (!r) rows.set(key, { x0: b.x, x1: b.x + b.width, y: b.y, height: b.height });
    else {
      r.x0 = Math.min(r.x0, b.x);
      r.x1 = Math.max(r.x1, b.x + b.width);
      r.height = Math.max(r.height, b.height);
    }
  }
  return [...rows.values()].map((r) => ({ x: r.x0, y: r.y, width: r.x1 - r.x0, height: r.height }));
}
