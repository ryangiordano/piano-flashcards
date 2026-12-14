import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { PitchDetector } from "pitchy";
import { allowRecording, releaseRecording, type DetectorConfig } from "../instruments";
import { acceptPitch, clarityNeeded, createStabilizer, isLoudEnough, rmsOf, STABLE_FRAMES } from "./pitch";
import type { Heard } from "./types";

const FFT_SIZE = 4096;
const HEARD_HOLD_MS = 2500;
const DEBUG_EVERY_MS = 120;
const DEBUG = new URLSearchParams(location.search).has("debug");

export function useMicPitch(onFrame: (heard: Heard | null) => void, detector: DetectorConfig) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [heardMidi, setHeardMidi] = useState<number | null>(null);
  const [debug, setDebug] = useState("");
  const frameRef = useRef(onFrame);
  const cfgRef = useRef(detector);
  useLayoutEffect(() => {
    frameRef.current = onFrame;
    cfgRef.current = detector;
  });
  const stopRef = useRef<(() => void) | null>(null);

  const stop = useCallback(() => {
    stopRef.current?.();
    stopRef.current = null;
    releaseRecording();
    setListening(false);
    setHeardMidi(null);
  }, []);

  const start = useCallback(async () => {
    setError(null);
    try {
      allowRecording();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      const ctx = new AudioContext();
      await ctx.resume();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = FFT_SIZE;
      ctx.createMediaStreamSource(stream).connect(analyser);

      const buf = new Float32Array(analyser.fftSize);
      const pitch = PitchDetector.forFloat32Array(analyser.fftSize);
      const stabilizer = createStabilizer();
      let raf = 0;
      let shown: number | null = null;
      let clearTimer = 0;
      let lastDebug = 0;

      const debugLine = (text: string) => {
        if (!DEBUG || performance.now() - lastDebug <= DEBUG_EVERY_MS) return;
        lastDebug = performance.now();
        setDebug(text);
      };

      const tick = () => {
        const cfg = cfgRef.current;
        analyser.getFloatTimeDomainData(buf);
        const rms = rmsOf(buf);

        let midi: number | null = null;
        let reading = `level ${rms.toFixed(4)} (below ${cfg.minRms}, ignored)`;
        if (isLoudEnough(rms, cfg)) {
          const [hz, clarity] = pitch.findPitch(buf, ctx.sampleRate);
          reading = `level ${rms.toFixed(4)} · clarity ${clarity.toFixed(2)} (need ${clarityNeeded(hz, cfg)}) · ${hz.toFixed(0)} Hz`;
          midi = acceptPitch(hz, clarity, cfg);
        }
        const { note, stable } = stabilizer.push(midi);
        debugLine(`${reading} · held ${stable}/${STABLE_FRAMES}`);

        // The readout follows the same rule the answer check uses: a note counts only once it has held.
        const confirmed = note !== null && stable >= STABLE_FRAMES ? note : null;
        if (confirmed !== shown) {
          shown = confirmed;
          window.clearTimeout(clearTimer);
          if (confirmed !== null) setHeardMidi(confirmed);
          else clearTimer = window.setTimeout(() => setHeardMidi(null), HEARD_HOLD_MS);
        }
        frameRef.current(note === null ? null : { midi: note, stableFrames: stable });
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);

      stopRef.current = () => {
        cancelAnimationFrame(raf);
        window.clearTimeout(clearTimer);
        stream.getTracks().forEach((t) => t.stop());
        void ctx.close();
      };
      setListening(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => stop, [stop]);

  return { listening, error, heardMidi, debug, start, stop };
}
