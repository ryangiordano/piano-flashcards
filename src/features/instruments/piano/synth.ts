import { SplendidGrandPiano } from "smplr";
import { LAST_MIDI } from "./layout";

export const noteHz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Low strings ring longer than high ones. */
export const decaySeconds = (midi: number) => Math.max(0.6, 2.8 - (midi - 36) * 0.04);

/** Partial multiples with their relative loudness; enough overtones to read as a keyboard rather than a beep. */
const PARTIALS: ReadonlyArray<readonly [number, number]> = [
  [1, 1],
  [2, 0.45],
  [3, 0.2],
  [4, 0.1],
];

let ctx: AudioContext | null = null;
let sampled: SplendidGrandPiano | null = null;
let loading = false;

/** Stops for synth-fallback notes still sounding, so `stopAll` can silence them. */
const voices = new Set<() => void>();

/** Set when the context may be dead: iPad can leave it "interrupted" or with a frozen clock after sleep. */
let stale = false;
/** Called with the context's state whenever the live context stops running. */
const interruptListeners = new Set<() => void>();

function create(): AudioContext | null {
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  const made = new Ctor();
  made.addEventListener("statechange", () => {
    if (made === ctx && made.state !== "running") for (const l of interruptListeners) l();
  });
  return made;
}

/**
 * Drops the current context and makes a new one. Samples and voices belong to a context, so they go too;
 * the piano reloads (from the offline cache) and the synth covers the gap.
 */
function replaceContext(): void {
  const old = ctx;
  for (const stop of [...voices]) stop();
  sampled = null;
  loading = false;
  stale = false;
  ctx = create();
  if (old) void old.close().catch(() => {});
}

/** The shared audio context, created and resumed on first use. Its clock is what scheduled playback runs on. */
export function audioContext(): AudioContext | null {
  if (!ctx) ctx = create();
  if (!ctx) return null;
  // Safari also has an "interrupted" state (after a call, sleep, or the app going to the background).
  if (ctx.state !== "running") void ctx.resume().catch(() => {});
  return ctx;
}

/** Runs `listener` whenever the live audio context stops running (suspended, interrupted, closed). */
export function onAudioInterrupted(listener: () => void): () => void {
  interruptListeners.add(listener);
  return () => interruptListeners.delete(listener);
}

// Coming back from sleep or another app: if the context isn't running, or claims to but its clock is frozen,
// mark it stale so the next tap replaces it instead of waiting on a resume() that never finishes.
if (typeof document !== "undefined") {
  const check = () => {
    if (document.hidden || !ctx) return;
    if (ctx.state !== "running") {
      stale = true;
      return;
    }
    const c = ctx;
    const t0 = c.currentTime;
    setTimeout(() => {
      if (c === ctx && c.state === "running" && c.currentTime === t0) stale = true;
    }, FROZEN_CHECK_MS);
  };
  document.addEventListener("visibilitychange", check);
  window.addEventListener("pageshow", check);
  window.addEventListener("focus", check);
}

const FROZEN_CHECK_MS = 300;

/** A twentieth of a second of silence. */
const SILENT_WAV = "data:audio/wav;base64,UklGRrQBAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YZABAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA";
let claimed = false;

/**
 * On iPad and iPhone, web audio follows the silent switch / Control Center silent mode unless the page says it is
 * playing music. (The flashcards escape this only because the microphone switches the audio session over.)
 * Newer WebKit has navigator.audioSession for that; older versions are switched by a media element playing during a tap.
 */
function claimPlayback(): void {
  const nav = navigator as Navigator & { audioSession?: { type: string } };
  try {
    if (nav.audioSession && nav.audioSession.type !== "play-and-record") nav.audioSession.type = "playback";
  } catch {
    // Not supported; the media element below still helps.
  }
  if (claimed) return;
  claimed = true;
  try {
    const el = new Audio(SILENT_WAV);
    el.setAttribute("playsinline", "");
    void el.play().catch(() => {
      claimed = false;
    });
  } catch {
    claimed = false;
  }
}

type SessionNav = Navigator & { audioSession?: { type: string } };

/**
 * Switches the iPad audio session to allow the microphone. Call before getUserMedia: the "playback" session the
 * player claims (to play through silent mode) refuses recording with "audio session category is not compatible".
 */
export function allowRecording(): void {
  try {
    const session = (navigator as SessionNav).audioSession;
    if (session && session.type !== "play-and-record") session.type = "play-and-record";
  } catch {
    // Not supported: nothing to switch.
  }
}

/** Hands the audio session back to the system once the microphone is off; the player claims playback again on its next tap. */
export function releaseRecording(): void {
  try {
    const session = (navigator as SessionNav).audioSession;
    if (session && session.type === "play-and-record") session.type = "auto";
  } catch {
    // Not supported.
  }
}

/**
 * Call at the start of any tap. Replaces a dead context while the tap still counts as one (a context made
 * later would stay silent on iPad), and asks a live one to resume.
 */
export function wakeAudio(): AudioContext | null {
  claimPlayback();
  if (ctx && (stale || ctx.state === "closed" || (ctx.state as string) === "interrupted")) replaceContext();
  return audioContext();
}

/**
 * Call from inside a tap or click. iPad Safari only lets audio start that was started during a user gesture,
 * so this plays a silent sample right away, then resolves once the clock is running and notes booked ahead will sound.
 */
export async function unlockAudio(): Promise<AudioContext | null> {
  const ac = wakeAudio();
  if (!ac) return null;
  try {
    const src = ac.createBufferSource();
    src.buffer = ac.createBuffer(1, 1, ac.sampleRate);
    src.connect(ac.destination);
    src.start(0);
  } catch {
    // Nothing to unlock with; resume() below still runs.
  }
  if (ac.state !== "running") {
    // iPad can leave resume() pending forever when it isn't allowed; never let that hang playback.
    await Promise.race([ac.resume().catch(() => {}), new Promise((r) => setTimeout(r, RESUME_WAIT_MS))]);
  }
  if (ac !== ctx) return audioContext();
  // Still not running: playing now would be silent. Mark it so the next tap starts on a fresh context.
  if (ac.state !== "running") {
    stale = true;
    return null;
  }
  return ac;
}

const RESUME_WAIT_MS = 400;

/** Fetches real piano samples in the background; until they arrive, or if they cannot load, notes use the synth below. */
export function preloadPiano(): void {
  if (loading) return;
  const ac = audioContext();
  if (!ac) return;
  loading = true;
  new SplendidGrandPiano(ac, { notesToLoad: { velocityRange: [60, 100], fallback: "nearest" } }).load.then(
    (piano) => {
      sampled = piano;
    },
    () => {
      loading = false;
    },
  );
}

export interface PlayOptions {
  /** Seconds from now to start the note. */
  delay?: number;
  /** MIDI velocity, 1-127. */
  velocity?: number;
  /** Seconds the key is held. Omit to let the note ring out. */
  duration?: number;
  /** Absolute time on the audio clock; overrides `delay`. */
  at?: number;
}

export function playNote(midi: number, { delay = 0, velocity = 80, duration, at }: PlayOptions = {}): void {
  const ac = audioContext();
  if (!ac) return;
  const now = at ?? ac.currentTime + delay;
  if (sampled) {
    sampled.start({ note: midi, velocity, time: now, duration: duration ?? null });
    return;
  }
  preloadPiano();
  const end = now + (duration === undefined ? decaySeconds(midi) : Math.min(decaySeconds(midi), duration + 0.15));

  const out = ac.createGain();
  out.gain.setValueAtTime(0.0001, now);
  out.gain.exponentialRampToValueAtTime(0.32 * (velocity / 80), now + 0.006);
  out.gain.exponentialRampToValueAtTime(0.0001, end);

  const tone = ac.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = Math.min(9000, noteHz(midi) * 8);
  tone.connect(out).connect(ac.destination);

  const hz = noteHz(midi);
  const oscs: OscillatorNode[] = [];
  for (const [mult, level] of PARTIALS) {
    if (hz * mult > 12000) continue;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = "sine";
    osc.frequency.value = hz * mult;
    g.gain.value = level / PARTIALS.length;
    osc.connect(g).connect(tone);
    osc.start(now);
    osc.stop(end + 0.05);
    oscs.push(osc);
  }
  const stop = () => {
    for (const osc of oscs) {
      try {
        osc.stop();
      } catch {
        // Already stopped.
      }
    }
    voices.delete(stop);
  };
  voices.add(stop);
  oscs[0]?.addEventListener("ended", () => voices.delete(stop));
}

/** Silences every note that is playing or scheduled. */
export function stopAll(): void {
  sampled?.stop();
  for (const stop of [...voices]) stop();
}

/** A short metronome tick at `at` on the audio clock; `accent` for the first beat of a bar. */
export function playClick(at: number, accent = false): void {
  const ac = audioContext();
  if (!ac) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.frequency.value = accent ? 1600 : 1100;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(0.35, at + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.06);
  osc.connect(g).connect(ac.destination);
  osc.start(at);
  osc.stop(at + 0.08);
}

export interface FlourishNote {
  midi: number;
  /** Seconds after the flourish starts. */
  at: number;
  velocity: number;
}

const FLOURISH_STEP_S = 0.075;
/** Triad from the root, up an octave, then a high sparkle on the third. */
const FLOURISH_INTERVALS = { maj: [0, 4, 7, 12, 16], min: [0, 3, 7, 12, 15] };

/** A quick rising arpeggio of the root's chord, major unless told otherwise: always consonant with what was just played. */
export function flourishNotes(root: number, quality: "maj" | "min" = "maj", top = LAST_MIDI): FlourishNote[] {
  return FLOURISH_INTERVALS[quality].map((interval, i, all) => ({
    midi: root + interval,
    at: i * FLOURISH_STEP_S,
    velocity: i === all.length - 1 ? 55 : 62 + i * 8,
  })).filter((n) => n.midi <= top);
}

export function playFlourish(root: number, quality: "maj" | "min" = "maj"): void {
  for (const n of flourishNotes(root, quality)) playNote(n.midi, { delay: n.at, velocity: n.velocity });
}
