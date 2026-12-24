import { OpenSheetMusicDisplay } from "opensheetmusicdisplay";
import { useEffect, useRef, type RefObject } from "react";
import { staffPosition } from "./scroll";
import { parkedFrame, type Frame } from "../scene";
import type { Span } from "../../playback";
import { readTimeline, soundingNotes, type Spot, type Timeline } from "../../timeline";
import "./staff.css";

interface Props {
  data: ArrayBuffer;
  title: string;
  timeline: Timeline | null;
  span: Span | null;
  rate: number;
  playing: boolean;
  step: number | null;
  live: RefObject<Frame | null>;
  /** Colours for the sounding notes, by staff. */
  colors: string[];
}

const INK = "#e8eaf6";
/** How far across the strip the music is read; the rest shows what's coming. */
const PLAYHEAD = 0.22;
const MAX_ZOOM = 1.3;
const RELAYOUT_MS = 250;

/** The score on one white line, scrolling past a fixed marker. */
export function StaffStrip(props: Props) {
  const strip = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });
  const layout = useRef<{ spots: Spot[]; glyphs: (SVGGElement | null)[][] }>({ spots: [], glyphs: [] });

  const { data, title } = props;
  useEffect(() => {
    const box = strip.current!;
    const el = host.current!;
    const osmd = new OpenSheetMusicDisplay(el, {
      autoResize: false,
      backend: "svg",
      renderSingleHorizontalStaffline: true,
      drawTitle: false,
      drawSubtitle: false,
      drawComposer: false,
      drawLyricist: false,
      drawPartNames: false,
      followCursor: false,
      defaultColorMusic: INK,
    });
    let alive = true;
    let loaded = false;
    let height = 0;
    const render = () => {
      if (!alive) return;
      height = box.clientHeight;
      osmd.zoom = 1;
      osmd.render();
      const natural = el.querySelector("svg")?.getBoundingClientRect().height ?? 0;
      if (natural) {
        osmd.zoom = Math.min(MAX_ZOOM, height / natural);
        osmd.render();
      }
      const glyphs: (SVGGElement | null)[][] = [];
      const read = readTimeline(osmd, el, glyphs);
      layout.current = { spots: read.steps.map((s) => s.spot), glyphs };
    };
    osmd
      .load(new Blob([data]), title)
      .then(() => {
        loaded = true;
        render();
      })
      // The sheet view underneath reports a file that can't be read.
      .catch((e: Error) => console.error(e));
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ro = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (loaded && box.clientHeight !== height) render();
      }, RELAYOUT_MS);
    });
    ro.observe(box);
    return () => {
      alive = false;
      clearTimeout(timer);
      ro.disconnect();
      osmd.clear();
      layout.current = { spots: [], glyphs: [] };
    };
  }, [data, title]);

  useEffect(() => {
    let raf = 0;
    let lit: SVGGElement[] = [];
    const follow = () => {
      raf = requestAnimationFrame(follow);
      const { timeline, span, rate, playing, step, live, colors } = latest.current;
      if (!timeline || !span || step === null) return;
      const frame = (playing ? live.current : null) ?? parkedFrame(timeline, span, rate, step);
      const x = staffPosition(layout.current.spots, frame);
      if (x === null) return;
      host.current!.style.transform = `translate3d(${strip.current!.clientWidth * PLAYHEAD - x}px, 0, 0)`;

      const at = frame.current?.step;
      const next = (at === undefined ? [] : soundingNotes(timeline, at)).flatMap(([s, k]) => {
        const g = layout.current.glyphs[s]?.[k];
        return g ? [{ g, color: colors[timeline.steps[s].notes[k].staff % colors.length] }] : [];
      });
      for (const g of lit) if (!next.some((n) => n.g === g)) g.classList.remove("lit");
      for (const { g, color } of next) {
        g.style.setProperty("--lit", color);
        g.classList.add("lit");
      }
      lit = next.map((n) => n.g);
    };
    raf = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="staff-strip" ref={strip}>
      <div className="staff-host" ref={host} />
      <div className="staff-playhead" style={{ left: `${PLAYHEAD * 100}%` }} />
    </div>
  );
}
