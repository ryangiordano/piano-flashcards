import { useEffect, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from "react";
import { Animation } from "./animation";
import { createRenderer } from "./renderer";
import { keyAt, layoutStage, parkedFrame, type Frame, type Stage } from "./scene";
import type { Span } from "../playback";
import type { Timeline } from "../timeline";
import "./falling.css";

interface Props {
  timeline: Timeline | null;
  span: Span | null;
  rate: number;
  playing: boolean;
  /** The step at the keys while nothing is playing. */
  step: number | null;
  /** The playback's latest frame, written every animation frame while playing. */
  live: RefObject<Frame | null>;
  onKey: (midi: number) => void;
  /** Shown above the falling notes, which get the remaining height. */
  header?: ReactNode;
}

export function FallingView(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
  const stageRef = useRef<Stage | null>(null);
  const animation = useRef<Animation | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = canvas.current!;
    const calm = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const anim = new Animation(calm);
    animation.current = anim;
    let renderer: ReturnType<typeof createRenderer> = null;
    const start = () => {
      try {
        renderer = createRenderer(el);
      } catch (e) {
        console.error(e);
        renderer = null;
      }
      setFailed(!renderer);
    };
    // iPad drops WebGL contexts under memory pressure; asking for it back means rebuilding the shaders.
    const lost = (e: Event) => {
      e.preventDefault();
      renderer = null;
    };
    el.addEventListener("webglcontextlost", lost);
    el.addEventListener("webglcontextrestored", start);
    start();

    let raf = 0;
    let last = performance.now();
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw);
      const dt = Math.min(0.05, Math.max(0, (t - last) / 1000));
      last = t;
      const width = el.clientWidth;
      const height = el.clientHeight;
      if (!renderer || !width || !height) return;
      if (stageRef.current?.width !== width || stageRef.current.height !== height) stageRef.current = layoutStage(width, height);
      const { timeline, span, rate, playing, step, live } = latest.current;
      const parked = timeline && span && step !== null ? parkedFrame(timeline, span, rate, step) : null;
      const frame = (playing ? live.current : null) ?? parked;
      renderer.draw(anim.build({ stage: stageRef.current, timeline, span, rate, frame, playing, dt }), width, height, calm ? 0 : t / 1000);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("webglcontextlost", lost);
      el.removeEventListener("webglcontextrestored", start);
      renderer?.dispose();
    };
  }, []);

  const onDown = (e: PointerEvent<HTMLCanvasElement>) => {
    const stage = stageRef.current;
    if (!stage) return;
    const r = e.currentTarget.getBoundingClientRect();
    const midi = keyAt(stage, e.clientX - r.left, e.clientY - r.top);
    if (midi === null) return;
    animation.current?.tap(midi);
    props.onKey(midi);
  };

  return (
    <div className="falling">
      {props.header}
      <canvas ref={canvas} onPointerDown={onDown} onContextMenu={(e) => e.preventDefault()} aria-label="Falling notes" role="img" />
      {failed && <div className="falling-note">This browser can't draw the falling notes (no WebGL2).</div>}
      {!failed && !props.timeline && <div className="falling-note">Loading the score…</div>}
    </div>
  );
}
