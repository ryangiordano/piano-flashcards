import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Gauge, Minus, Play, Pause, Plus, Repeat, SkipBack, Timer, Volume2, VolumeX, X } from "lucide-react";
import { useParams } from "react-router";
import { audioContext, Keyboard, playNote, preloadPiano, type KeyMark } from "../../instruments";
import { getSheet, updateSheet, validSettings, type SheetMeta, type SheetSettings } from "../library/store";
import { usePlayback, wholeScore, type Span } from "../playback";
import { barRange, soundingAt, stepNear, type MeasureBox, type Spot, type Timeline } from "../timeline";
import { RailButton, RailDivider } from "../../sidebar";
import { Shell } from "../Shell";
import { ScoreView } from "./ScoreView";
import "./player.css";

const STAFF_COLORS = ["#2563eb", "#16a34a", "#d97706", "#db2777"];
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

  const onLayout = useCallback((t: Timeline, b: MeasureBox[]) => {
    // Times never change on a re-layout; only where things are drawn does.
    setTimeline((prev) => prev ?? t);
    setSpots(t.steps.map((s) => s.spot));
    setBoxes(b);
  }, []);

  const span = useMemo(() => (timeline ? spanFor(timeline, settings.loop) : null), [timeline, settings.loop]);
  const spotEl = useRef<HTMLDivElement>(null);
  const spotsRef = useRef(spots);
  useEffect(() => {
    spotsRef.current = spots;
  }, [spots]);
  const onFrame = useCallback((step: number, next: number | null, frac: number) => {
    const el = spotEl.current;
    const a = spotsRef.current[step];
    if (el && a) placeSpot(el, glide(a, next === null ? undefined : spotsRef.current[next], frac));
  }, []);
  const pb = usePlayback({ timeline, span, rate: settings.rate, muted: settings.muted, countInOn: settings.countIn, onFrame });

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
    if (el && at && !pb.playing) placeSpot(el, at);
  }, [shownStep, spots, pb.playing]);

  const clearLoop = () => {
    setPending(null);
    set({ loop: null });
  };
  const looping = settings.loop !== null || pending !== null;
  const chipText =
    pending !== null
      ? `Bar ${barNumber(timeline, pending)} · hold another bar to finish`
      : settings.loop
        ? `Looping ${settings.loop.from === settings.loop.to ? "bar" : "bars"} ${barNumber(timeline, settings.loop.from)}${settings.loop.from === settings.loop.to ? "" : `–${barNumber(timeline, settings.loop.to)}`}`
        : null;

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
      <RailButton icon={<Timer size={22} />} label="Count-in" active={settings.countIn} aria-pressed={settings.countIn} onClick={() => set({ countIn: !settings.countIn })} />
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
    <Shell title={sheet.meta.name} tools={tools} onPointerDownCapture={() => audioContext()}>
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
          boxes={boxes}
          shaded={pending === null ? settings.loop : null}
          pending={pending}
        />
        {chipText ? (
          <div className="score-chip loop">
            <span>{chipText}</span>
            <button onClick={clearLoop} aria-label="Clear loop">
              <X size={16} />
            </button>
          </div>
        ) : (
          !pb.playing && <div className="score-chip hint">Tap a note to jump · hold two bars to loop</div>
        )}
      </div>

      <Keyboard marks={marks} onKey={(m) => playNote(m)} />
    </Shell>
  );
}

/** Between two steps on the same line the highlight slides at the music's pace; across a line break it waits, then jumps. */
function glide(a: Spot, b: Spot | undefined, frac: number): Spot {
  if (!b || Math.abs(a.y - b.y) > 1 || b.x < a.x) return a;
  return { x: a.x + (b.x - a.x) * frac, y: a.y, height: a.height };
}

function placeSpot(el: HTMLDivElement, s: Spot) {
  el.style.transform = `translate3d(${s.x - 9}px, ${s.y}px, 0)`;
  el.style.height = `${s.height}px`;
}

function barNumber(t: Timeline | null, measure: number): number {
  return t?.bars.find((b) => b.measure === measure)?.number ?? measure + 1;
}
