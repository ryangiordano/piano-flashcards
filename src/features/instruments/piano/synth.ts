import { SplendidGrandPiano } from "smplr";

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

function context(): AudioContext | null {
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/** Fetches real piano samples in the background; until they arrive, or if they cannot load, notes use the synth below. */
export function preloadPiano(): void {
  if (loading) return;
  const ac = context();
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

export function playNote(midi: number): void {
  const ac = context();
  if (!ac) return;
  if (sampled) {
    sampled.start({ note: midi, velocity: 80 });
    return;
  }
  preloadPiano();
  const now = ac.currentTime;
  const end = now + decaySeconds(midi);

  const out = ac.createGain();
  out.gain.setValueAtTime(0.0001, now);
  out.gain.exponentialRampToValueAtTime(0.32, now + 0.006);
  out.gain.exponentialRampToValueAtTime(0.0001, end);

  const tone = ac.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = Math.min(9000, noteHz(midi) * 8);
  tone.connect(out).connect(ac.destination);

  const hz = noteHz(midi);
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
  }
}
