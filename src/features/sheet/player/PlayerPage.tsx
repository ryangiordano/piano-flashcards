import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { ChevronsDown, Gauge, Minus, Music, Music4, Sparkles, Play, Pause, Plus, Repeat, SkipBack, Timer, Volume2, VolumeX } from "lucide-react";
import { useParams } from "react-router";
import { BLACK_H, KEY_H, Keyboard, wakeAudio, playNote, preloadPiano, type KeyMark } from "../../instruments";
import { FALL_SECONDS, FallingView, StaffStrip, type Frame } from "../falling";
import { getSheet, updateSheet, validSettings, type SheetMeta, type SheetSettings } from "../library/store";
import { guideFills, guideLead, usePlayback, wholeScore, type Due, type Span } from "../playback";
import { OcarinaPanel } from "../ocarina/OcarinaPanel";
import { barRange, soundingAt, soundingNotes, stepNear, type MeasureBox, type Spot, type Timeline } from "../timeline";
import { RailButton, RailDivider } from "../../sidebar";
import { Shell } from "../Shell";
import { glowFilterId, ScoreView } from "./ScoreView";
import { loadInstrument, saveInstrument, type PlayAlong } from "./instrument";
import { InstrumentPicker } from "./InstrumentPicker";
import type { Trail } from "./trail";
import "./player.css";

const STAFF_COLORS = ["#2563eb", "#16a34a", "#d97706", "#db2777"];
const STAFF_COLORS_ON_DARK = ["#3b82f6", "#22c55e", "#f59e0b", "#ec4899"];
const RATES = [0.25, 0.4, 0.5, 0.6, 0.7, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5];

export function staffName(i: number, count: number): string {
  if (count === 2) return i === 0 ? "Right hand" : "Left hand";
  return `Staff ${i + 1}`;
}

/** The bars to play for a saved loop, or the whole piece. */
export function spanFor(timeline: Timeline, loop: SheetSettings["loop"]): Span {
  const range = loop ? barRange(timeline, loop.from, loop.to) : null;
  return range ? { fromBar: range.from, toBar: range.to, loop: true } : wholeScore(timeline, true);
}

type Loaded = { meta: SheetMeta; data: ArrayBuffer };

export function PlayerPage() {
  const { id = "" } = useParams();
  const [sheet, setSheet] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getSheet(id).then(
      (s) => {
        if (!alive) return;
        if (!s) setError("This piece isn't in your library anymore.");
        else {
          setSheet(s);
          void updateSheet(id, { openedAt: Date.now() }).catch(() => {});
        }
      },
      (e: Error) => alive && setError(e.message),
    );
    return () => {
      alive = false;
    };
  }, [id]);

  if (sheet && !error) return <Player key={id} sheet={sheet} onError={setError} />;
  return (
    <Shell title="Sheet music">
      {error ? <div className="sheet-error">{error}</div> : <div className="score-loading">Opening…</div>}
    </Shell>
  );
}

function Player({ sheet, onError }: { sheet: Loaded; onError: (m: string) => void }) {
  const id = sheet.meta.id;
  const [settings, setSettings] = useState(() => validSettings(sheet.meta.settings));
  const [timeline, setTimeline] = useState<Timeline | null>(null);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [boxes, setBoxes] = useState<MeasureBox[]>([]);
  const [pending, setPending] = useState<number | null>(null);
  const first = useRef(true);

  useEffect(preloadPiano, []);

  // Save settings as they change (not on the first render, which only loads them).
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    void updateSheet(id, { settings }).catch(() => {});
  }, [id, settings]);

  // Drawn note groups per step, and which steps are lit now. Lit directly in the SVG, outside React.
  const glyphs = useRef<(SVGGElement | null)[][]>([]);
  const lit = useRef<SVGGElement[]>([]);
  const litFor = useRef<number | null>(null);
  const timelineRef = useRef<Timeline | null>(null);
  const lightStep = useCallback((i: number | null, force = false) => {
    if (!force && i === litFor.current) return;
    litFor.current = i;
    const t = timelineRef.current;
    const next: [SVGGElement, number][] = [];
    if (t && i !== null) {
      for (const [s, k] of soundingNotes(t, i)) {
        const g = glyphs.current[s]?.[k];
        if (g) next.push([g, t.steps[s].notes[k].staff]);
      }
    }
    const keep = new Set(next.map(([g]) => g));
    for (const g of lit.current) if (!keep.has(g)) setLit(g, null);
    for (const [g, staff] of next) setLit(g, staff);
    lit.current = next.map(([g]) => g);
  }, []);

  const onLayout = useCallback((t: Timeline, b: MeasureBox[], g: (SVGGElement | null)[][]) => {
    lit.current = [];
    glyphs.current = g;
    timelineRef.current ??= t;
    lightStep(litFor.current, true);
    // Times never change on a re-layout; only where things are drawn does.
    setTimeline((prev) => prev ?? t);
    setSpots(t.steps.map((s) => spanSpot(s.spot, b.find((box) => box.measure === t.bars[s.bar]?.measure))));
    setBoxes(b);
  }, [lightStep]);

  const span = useMemo(() => (timeline ? spanFor(timeline, settings.loop) : null), [timeline, settings.loop]);
  const spotEl = useRef<HTMLDivElement>(null);
  const spotsRef = useRef(spots);
  useEffect(() => {
    spotsRef.current = spots;
  }, [spots]);
  const trail = useRef<Trail | null>(null);
  const [instrument, setInstrument] = useState(loadInstrument);
  const ocarina = instrument === "ocarina";
  const pickInstrument = (next: PlayAlong) => {
    saveInstrument(next);
    setInstrument(next);
  };
  // Falling notes and the key guide are drawn on a keyboard.
  const falling = !ocarina && settings.view === "falling";
  const onFrame = useCallback((step: number, next: number | null, frac: number) => {
    const el = spotEl.current;
    const a = spotsRef.current[step];
    if (!el || !a) return;
    const s = glide(a, next === null ? undefined : spotsRef.current[next], frac);
    placeSpot(el, s);
    lightStep(step);
    if (falling) trail.current?.break();
    else trail.current?.emit(s.x, s.y, s.height);
  }, [lightStep, falling]);
  // Key guide: bars that fill each key from the top as its next note approaches. Sized directly every frame.
  const fillEls = useRef(new Map<number, SVGRectElement>());
  const filled = useRef(new Set<number>());
  const live = useRef<Frame | null>(null);
  const onAhead = useCallback(
    (now: number, upcoming: Due[], current: Due | null) => {
      if (falling) {
        live.current = { now, upcoming, current };
        return;
      }
      if (!timeline) return;
      const fills = guideFills(timeline, upcoming, now, guideLead(timeline, settings.rate));
      for (const midi of filled.current) if (!fills.has(midi)) fillEls.current.get(midi)?.setAttribute("height", "0");
      filled.current = new Set(fills.keys());
      for (const [midi, f] of fills) {
        const el = fillEls.current.get(midi);
        if (!el) continue;
        const keyH = isBlack(midi) ? BLACK_H : KEY_H;
        el.setAttribute("height", String(Math.max(0, f.frac * keyH)));
        el.setAttribute("fill", STAFF_COLORS[f.staff % STAFF_COLORS.length]);
        el.setAttribute("fill-opacity", String(0.25 + 0.45 * f.frac));
      }
    },
    [timeline, settings.rate, falling],
  );
  const pb = usePlayback({
    timeline,
    span,
    rate: settings.rate,
    muted: settings.muted,
    countInOn: settings.countIn,
    onFrame,
    aheadSeconds: falling ? FALL_SECONDS : !ocarina && settings.guide && timeline ? guideLead(timeline, settings.rate) : 0,
    onAhead,
  });

  // A frame left from the last run would flash up before the next one reports.
  useEffect(() => {
    if (!pb.playing) live.current = null;
  }, [pb.playing]);

  // Empty every key when playback stops or the guide is switched off.
  useEffect(() => {
    if (pb.playing && settings.guide) return;
    for (const midi of filled.current) fillEls.current.get(midi)?.setAttribute("height", "0");
    filled.current.clear();
  }, [pb.playing, settings.guide]);

  const set = (patch: Partial<SheetSettings>) => setSettings((s) => ({ ...s, ...patch }));

  const onTapPoint = (x: number, y: number) => {
    const s = stepNear(spots, x, y);
    if (s === null) return;
    // Outside the loop the music couldn't go there, so a tap outside it clears the loop.
    if (settings.loop && timeline && span && (s < timeline.bars[span.fromBar].firstStep || s > timeline.bars[span.toBar].lastStep)) set({ loop: null });
    pb.seek(s);
  };

  const onHoldMeasure = (m: number) => {
    if (pending === null) {
      setPending(m);
      return;
    }
    set({ loop: { from: Math.min(pending, m), to: Math.max(pending, m) } });
    setPending(null);
  };

  const shownStep = pb.step ?? (timeline && span ? timeline.bars[span.fromBar]?.firstStep ?? null : null);
  const marks: KeyMark[] = useMemo(() => {
    if (!timeline || shownStep === null) return [];
    return soundingAt(timeline, shownStep).map((n) => ({ midi: n.midi, color: STAFF_COLORS[n.staff % STAFF_COLORS.length] }));
  }, [timeline, shownStep]);

  // When stopped, or after a re-layout, park the highlight on the current step.
  useEffect(() => {
    const el = spotEl.current;
    const at = shownStep !== null ? spots[shownStep] : undefined;
    if (el && at && !pb.playing) {
      placeSpot(el, at);
      trail.current?.break();
    }
    if (!pb.playing) lightStep(shownStep);
  }, [shownStep, spots, pb.playing, lightStep]);

  const clearLoop = () => {
    setPending(null);
    set({ loop: null });
  };
  const looping = settings.loop !== null || pending !== null;

  const rateIdx = RATES.indexOf(settings.rate);
  const stepRate = (dir: -1 | 1) => {
    const i = rateIdx < 0 ? RATES.indexOf(1) : rateIdx;
    set({ rate: RATES[Math.min(RATES.length - 1, Math.max(0, i + dir))] });
  };
  const bpm = timeline ? Math.round(timeline.bpm * settings.rate) : null;

  const pct = Math.round(settings.rate * 100);
  const staffCount = timeline?.staffCount ?? 0;

  const tools = (
    <>
      <RailButton primary icon={pb.playing ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />} label={pb.playing ? "Pause" : "Play"} onClick={pb.playing ? pb.pause : pb.play} disabled={!timeline} />
      <RailButton icon={<SkipBack size={22} />} label="Restart" onClick={pb.rewind} disabled={!timeline} />
      <RailButton
        icon={<Repeat size={22} />}
        label={settings.loop ? "Clear loop" : pending !== null ? "Cancel loop" : "Loop: hold a bar"}
        active={looping}
        onClick={clearLoop}
        disabled={!looping}
      />
      <Popover.Root>
        <Popover.Trigger asChild>
          <RailButton icon={<Gauge size={22} />} label={`${pct}%${bpm !== null ? ` · ♩=${bpm}` : ""}`} />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content className="pop" side="right" align="center" sideOffset={12} collisionPadding={12}>
            <div className="pop-read">
              {pct}%{bpm !== null && <small>♩ = {bpm}</small>}
            </div>
            <div className="pop-row">
              <button className="pop-btn" onClick={() => stepRate(-1)} aria-label="Slower">
                <Minus size={20} />
              </button>
              <input className="pop-range" type="range" min={25} max={150} step={5} value={pct} onChange={(e) => set({ rate: Number(e.target.value) / 100 })} aria-label="Speed" />
              <button className="pop-btn" onClick={() => stepRate(1)} aria-label="Faster">
                <Plus size={20} />
              </button>
            </div>
            <div className="pop-presets">
              {[50, 75, 100].map((v) => (
                <button key={v} className={`pop-chip ${pct === v ? "on" : ""}`} onClick={() => set({ rate: v / 100 })}>
                  {v}%
                </button>
              ))}
            </div>
            <Popover.Arrow className="pop-arrow" />
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <InstrumentPicker value={instrument} onChange={pickInstrument} />
      {!falling && !ocarina && (
        <RailButton
          icon={<ChevronsDown size={22} />}
          label="Key guide"
          active={settings.guide}
          aria-pressed={settings.guide}
          onClick={() => set({ guide: !settings.guide })}
        />
      )}
      <RailButton icon={<Timer size={22} />} label="Count-in" active={settings.countIn} aria-pressed={settings.countIn} onClick={() => set({ countIn: !settings.countIn })} />
      {!ocarina && (
        <RailButton
          icon={falling ? <Music size={22} /> : <Sparkles size={22} />}
          label={falling ? "Sheet music view" : "Falling notes view"}
          onClick={() => set({ view: falling ? "score" : "falling" })}
        />
      )}
      {falling && <RailButton icon={<Music4 size={22} />} label="Scrolling staff" active={settings.staff} aria-pressed={settings.staff} onClick={() => set({ staff: !settings.staff })} />}
      {staffCount > 0 && <RailDivider />}
      {Array.from({ length: staffCount }, (_, i) => {
        const on = !settings.muted.includes(i);
        return (
          <RailButton
            key={i}
            icon={on ? <Volume2 size={22} /> : <VolumeX size={22} />}
            label={staffName(i, staffCount)}
            aria-pressed={on}
            style={on ? { color: STAFF_COLORS[i % STAFF_COLORS.length] } : { opacity: 0.55 }}
            onClick={() => set({ muted: on ? [...settings.muted, i] : settings.muted.filter((m) => m !== i) })}
          />
        );
      })}
    </>
  );

  return (
    // Any tap on the player (a bar, a speed button) wakes the audio while the tap still counts as one on iPad,
    // so a restart that follows it can sound.
    <Shell title={sheet.meta.name} tools={tools} dark={falling} onPointerDownCapture={() => wakeAudio()}>
      <div className="score-card">
        <ScoreView
          data={sheet.data}
          title={sheet.meta.name}
          onLayout={onLayout}
          onError={onError}
          onHoldMeasure={onHoldMeasure}
          onTapPoint={onTapPoint}
          spot={shownStep !== null ? spots[shownStep] ?? null : null}
          spotRef={spotEl}
          trailRef={trail}
          boxes={boxes}
          shaded={pending === null ? settings.loop : null}
          pending={pending}
        />
      </div>

      {ocarina ? (
        <OcarinaPanel timeline={timeline} span={span} step={shownStep} />
      ) : (
        <Keyboard marks={marks} onKey={(m) => playNote(m)} fills={settings.guide ? fillEls : undefined} />
      )}
      {falling && <FallingView timeline={timeline} span={span} rate={settings.rate} playing={pb.playing} step={shownStep} live={live} onKey={(m) => playNote(m)} header={settings.staff && <StaffStrip data={sheet.data} title={sheet.meta.name} timeline={timeline} span={span} rate={settings.rate} playing={pb.playing} step={shownStep} live={live} colors={STAFF_COLORS_ON_DARK} />} />}
    </Shell>
  );
}

/** Between two steps on the same line the highlight slides at the music's pace; across a line break it waits, then jumps. */
function glide(a: Spot, b: Spot | undefined, frac: number): Spot {
  if (!b || Math.abs(a.y - b.y) > 1 || b.x < a.x) return a;
  return { x: a.x + (b.x - a.x) * frac, y: a.y, height: a.height };
}

/** Spotlight width in pixels; matches .play-spot in player.css. */
const SPOT_W = 34;
/** How far the loop shading reaches past the staff lines; the spotlight matches it so the two line up. */
const SHADE_PAD = 6;

/** Stretches a step's spot to the full height of its bar's shading (top staff line to bottom, plus padding). */
function spanSpot(s: Spot, box: MeasureBox | undefined): Spot {
  return box ? { x: s.x, y: box.y - SHADE_PAD, height: box.height + SHADE_PAD * 2 } : s;
}

function placeSpot(el: HTMLDivElement, s: Spot) {
  el.style.transform = `translate3d(${s.x - SPOT_W / 2}px, ${s.y}px, 0)`;
  el.style.height = `${s.height}px`;
}

const BLACK_PCS = new Set([1, 3, 6, 8, 10]);
const isBlack = (midi: number) => BLACK_PCS.has(midi % 12);

/** Lights a drawn note in its staff's colour (blue right hand, green left hand…), or unlights it with null. */
function setLit(g: SVGGElement, staff: number | null) {
  g.classList.toggle("lit", staff !== null);
  if (staff === null) {
    g.removeAttribute("filter");
    return;
  }
  g.style.setProperty("--lit", STAFF_COLORS[staff % STAFF_COLORS.length]);
  g.setAttribute("filter", `url(#${glowFilterId(staff)})`);
}
