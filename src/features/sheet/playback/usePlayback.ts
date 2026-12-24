import { useCallback, useEffect, useRef, useState } from "react";
import { onAudioInterrupted, playClick, playNote, preloadPiano, stopAll, unlockAudio } from "../../instruments";
import type { Timeline } from "../timeline";
import { advance, countIn, currentStep, startCursor, type Cursor, type Due, type Span } from "./schedule";

export type { Due };

/** How often the scheduler wakes, and how far ahead it books notes on the audio clock. */
const TICK_MS = 25;
const LOOKAHEAD_S = 0.2;
/** Head start so the first notes are never booked in the past. */
const LEAD_S = 0.06;

interface Options {
  timeline: Timeline | null;
  span: Span | null;
  rate: number;
  muted: number[];
  countInOn: boolean;
  /**
   * Called every animation frame while playing, outside React rendering: the step showing, the step after it
   * (null at a loop's wrap or the end), and how far through the gap to it the clock is (0-1). For moving the highlight smoothly.
   */
  onFrame?: (step: number, next: number | null, frac: number) => void;
  /** Seconds to look ahead for `onAhead`; 0 turns it off. */
  aheadSeconds?: number;
  /**
   * Called every animation frame while playing with the audio time, every step due within `aheadSeconds`,
   * and the latest step already due (null during a count-in).
   */
  onAhead?: (now: number, upcoming: Due[], current: Due | null) => void;
}

type WakeLock = { release: () => Promise<void> };

/**
 * Plays a timeline on the shared audio clock and reports which step is showing.
 * Notes are booked a little ahead with exact audio times, and the highlight reads the same clock,
 * so sound and picture cannot drift apart however busy the page is.
 */
export function usePlayback({ timeline, span, rate, muted, countInOn, onFrame, aheadSeconds = 0, onAhead }: Options) {
  const [playing, setPlaying] = useState(false);
  const [step, setStep] = useState<number | null>(null);
  const live = useRef({ timeline, span, rate, muted, onFrame, aheadSeconds, onAhead });
  useEffect(() => {
    live.current = { timeline, span, rate, muted, onFrame, aheadSeconds, onAhead };
  });
  const run = useRef<{ cursor: Cursor; played: Due[]; timer: ReturnType<typeof setInterval>; raf: number; endsAt: number | null } | null>(null);
  /** Where to resume from after a pause. */
  const resumeAt = useRef(0);
  const wake = useRef<WakeLock | null>(null);

  const halt = useCallback(() => {
    generation.current++;
    const r = run.current;
    if (!r) return;
    clearInterval(r.timer);
    cancelAnimationFrame(r.raf);
    run.current = null;
    stopAll();
    void wake.current?.release().catch(() => {});
    wake.current = null;
  }, []);

  /** Bumped by every start and halt, so a start still waiting for audio can tell it was superseded. */
  const generation = useRef(0);

  const start = useCallback(
    async (fromStep: number, withCountIn: boolean) => {
      halt();
      const gen = ++generation.current;
      const unlocking = unlockAudio();
      setPlaying(true);
      const ac = await unlocking;
      const { timeline: t, span: s } = live.current;
      if (gen !== generation.current) return;
      if (!t || !s || !ac || !t.steps.length) {
        setPlaying(false);
        return;
      }
      preloadPiano();
      let at = ac.currentTime + LEAD_S;
      if (withCountIn) {
        const c = countIn(t, live.current.rate, at);
        c.clicks.forEach((time, i) => playClick(time, i === 0));
        at = c.start;
      }
      const r = { cursor: startCursor(t, s, fromStep, at), played: [] as Due[], timer: 0 as unknown as ReturnType<typeof setInterval>, raf: 0, endsAt: null as number | null };
      run.current = r;

      const tick = () => {
        const { timeline: tl, span: sp, rate: rt, muted: mu } = live.current;
        if (!tl || !sp) return;
        const res = advance(tl, sp, rt, r.cursor, ac.currentTime + LOOKAHEAD_S);
        r.cursor = res.cursor;
        for (const d of res.due) {
          for (const n of tl.steps[d.step].notes) {
            if (!mu.includes(n.staff)) playNote(n.midi, { at: d.time, duration: n.duration / rt, velocity: 72 });
          }
          r.played.push(d);
        }
        if (res.endsAt !== null) r.endsAt = res.endsAt;
      };
      const frame = () => {
        const now = ac.currentTime;
        const { aheadSeconds: ahead, onAhead: report, timeline: tl, span: sp, rate: rt } = live.current;
        if (ahead > 0 && report && tl && sp) {
          // Steps already booked but not yet sounding, plus the ones the scheduler hasn't reached yet.
          const booked = r.played.filter((d) => d.time > now);
          const later = advance(tl, sp, rt, r.cursor, now + ahead).due;
          report(now, booked.concat(later), r.played.findLast((d) => d.time <= now) ?? null);
        }
        const cur = currentStep(r.played, now);
        if (cur !== null) {
          setStep(cur);
          resumeAt.current = cur;
          const i = r.played.findIndex((d) => d.time > now);
          const nextDue = i >= 0 ? r.played[i] : { step: r.cursor.step, time: r.cursor.time };
          const prevDue = i > 0 ? r.played[i - 1] : r.played[r.played.length - 1];
          const gap = nextDue.time - prevDue.time;
          const frac = gap > 0 ? Math.min(1, Math.max(0, (now - prevDue.time) / gap)) : 0;
          live.current.onFrame?.(cur, nextDue.step === cur + 1 ? nextDue.step : null, frac);
          // Forget steps already passed, keeping the one showing.
          const keep = r.played.findIndex((d) => d.time > now);
          if (keep > 1) r.played.splice(0, keep - 1);
        }
        if (r.endsAt !== null && now >= r.endsAt) {
          halt();
          setPlaying(false);
          resumeAt.current = 0;
          return;
        }
        r.raf = requestAnimationFrame(frame);
      };
      tick();
      r.timer = setInterval(tick, TICK_MS);
      r.raf = requestAnimationFrame(frame);
      const nav = navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<WakeLock> } };
      nav.wakeLock
        ?.request("screen")
        .then((lock) => {
          if (run.current === r) wake.current = lock;
          else void lock.release();
        })
        .catch(() => {});
    },
    [halt],
  );

  const play = useCallback(() => void start(resumeAt.current, countInOn), [start, countInOn]);
  const pause = useCallback(() => {
    halt();
    setPlaying(false);
  }, [halt]);
  /** Back to the start of what is playing (the loop, or the piece). */
  const rewind = useCallback(() => {
    const t = live.current.timeline;
    const s = live.current.span;
    const first = t && s ? t.bars[s.fromBar]?.firstStep ?? 0 : 0;
    resumeAt.current = first;
    setStep(first);
    if (run.current) void start(first, countInOn);
  }, [start, countInOn]);

  /** Move to a step: shown at once; if playing, the music carries on from there (no count-in). */
  const seek = useCallback(
    (to: number) => {
      resumeAt.current = to;
      setStep(to);
      if (run.current) void start(to, false);
    },
    [start],
  );

  // A new loop or speed while playing starts again cleanly from where it is; a position outside a new loop
  // moves to the loop's start (see startCursor).
  const spanKey = span ? `${span.fromBar}-${span.toBar}-${span.loop}` : "";
  useEffect(() => {
    if (run.current) void start(resumeAt.current, false);
    // Restart only on these changes; `start` reads everything else live.
  }, [spanKey, rate]);

  // If the system takes the audio away (iPad suspends it after a pause, a call, switching apps), show playback as
  // paused rather than pretending to play; the next Play tap resumes it, since only a tap may.
  useEffect(() => {
    const stopShown = () => {
      if (run.current) {
        halt();
        setPlaying(false);
      }
    };
    const onHide = () => {
      if (document.hidden) stopShown();
    };
    const off = onAudioInterrupted(stopShown);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      off();
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [halt]);

  // Leaving the page stops the music. (A muted hand needs no restart: it applies from the next notes booked.)
  useEffect(() => halt, [halt]);

  return { playing, step, play, pause, rewind, seek };
}
