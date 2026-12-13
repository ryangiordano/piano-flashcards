import { OpenSheetMusicDisplay } from "opensheetmusicdisplay";
import { useEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import { measureAt, readMeasureBoxes, readTimeline, type MeasureBox, type Spot, type Timeline } from "../timeline";

interface Props {
  data: ArrayBuffer;
  title: string;
  /** Called after the first render with the timeline, and again with fresh positions after each re-layout. */
  onLayout: (timeline: Timeline, boxes: MeasureBox[]) => void;
  onError: (message: string) => void;
  onTapMeasure: (measure: number) => void;
  /** The step's spot, used to keep it scrolled into view. */
  spot: Spot | null;
  /** The highlight element; the player moves it every frame itself. */
  spotRef: RefObject<HTMLDivElement | null>;
  boxes: MeasureBox[];
  /** Written measures shaded as the loop, inclusive. */
  shaded: { from: number; to: number } | null;
  /** A measure picked as the start of a loop that is still waiting for its end. */
  pending: number | null;
}

const RELAYOUT_MS = 250;
/** Taps that move further than this are scrolls, not measure picks. */
const TAP_SLOP = 10;

export function ScoreView({ data, title, onLayout, onError, onTapMeasure, spot, spotRef, boxes, shaded, pending }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const callbacks = useRef({ onLayout, onError });
  useEffect(() => {
    callbacks.current = { onLayout, onError };
  });
  const [loading, setLoading] = useState(true);
  const down = useRef<{ x: number; y: number } | null>(null);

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
      callbacks.current.onLayout(readTimeline(osmd, box), readMeasureBoxes(osmd, box));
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

  const pointIn = (e: PointerEvent) => {
    const box = scroller.current!;
    const r = box.getBoundingClientRect();
    return { x: e.clientX - r.left + box.scrollLeft, y: e.clientY - r.top + box.scrollTop };
  };
  const onDown = (e: PointerEvent) => {
    down.current = { x: e.clientX, y: e.clientY };
  };
  const onUp = (e: PointerEvent) => {
    const d = down.current;
    down.current = null;
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > TAP_SLOP) return;
    const p = pointIn(e);
    const m = measureAt(boxes, p.x, p.y);
    if (m !== null) onTapMeasure(m);
  };

  const lo = shaded ? shaded.from : pending;
  const hi = shaded ? shaded.to : pending;
  return (
    <div className="score-scroll" ref={scroller} onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => (down.current = null)}>
      <div className="score-host" ref={host} />
      {lo !== null &&
        hi !== null &&
        boxes
          .filter((b) => b.measure >= lo && b.measure <= hi)
          .map((b) => (
            <div
              key={`${b.measure}-${b.x}-${b.y}`}
              className={`loop-shade ${shaded ? "set" : "pending"}`}
              style={{ left: b.x, top: b.y - 6, width: b.width, height: b.height + 12 }}
            />
          ))}
      <div className="play-spot" ref={spotRef} hidden={!spot} />
      {loading && <div className="score-loading">Laying out the score…</div>}
    </div>
  );
}
