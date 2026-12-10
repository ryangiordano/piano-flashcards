import { useCallback, useEffect, useRef, useState } from "react";
import { PitchDetector } from "pitchy";

const FFT_SIZE = 4096;
const MIN_RMS = 0.004;
const MIN_CLARITY_LOW = 0.9;
const MIN_CLARITY_HIGH = 0.8;
const HIGH_HZ = 800;
const DEBUG = new URLSearchParams(location.search).has("debug");
const HEARD_HOLD_MS = 2500;

export interface Heard {
  midi: number;
  stableFrames: number;
}

export function useMicPitch(onFrame: (heard: Heard | null) => void) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [heardMidi, setHeardMidi] = useState<number | null>(null);
  const [debug, setDebug] = useState<string>("");
  const cbRef = useRef(onFrame);
  cbRef.current = onFrame;
  const stopRef = useRef<(() => void) | null>(null);

  const stop = useCallback(() => {
    stopRef.current?.();
    stopRef.current = null;
    setListening(false);
    setHeardMidi(null);
  }, []);

  const start = useCallback(async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      const ctx = new AudioContext();
      await ctx.resume();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = FFT_SIZE;
      source.connect(analyser);

      const buf = new Float32Array(analyser.fftSize);
      const detector = PitchDetector.forFloat32Array(analyser.fftSize);
      let raf = 0;
      let lastMidi: number | null = null;
      let stable = 0;
      let shown: number | null = null;
      let clearTimer = 0;
      let lastDebug = 0;

      const tick = () => {
        analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        const rms = Math.sqrt(sum / buf.length);

        let midi: number | null = null;
        if (DEBUG && rms <= MIN_RMS && performance.now() - lastDebug > 120) {
          lastDebug = performance.now();
          setDebug(`level ${rms.toFixed(4)} (below ${MIN_RMS}, ignored)`);
        }
        if (rms > MIN_RMS) {
          const [hz, clarity] = detector.findPitch(buf, ctx.sampleRate);
          const need = hz > HIGH_HZ ? MIN_CLARITY_HIGH : MIN_CLARITY_LOW;
          if (DEBUG && performance.now() - lastDebug > 120) {
            lastDebug = performance.now();
            setDebug(`level ${rms.toFixed(4)} · clarity ${clarity.toFixed(2)} (need ${need}) · ${hz.toFixed(0)} Hz`);
          }
          if (clarity > need && hz > 50 && hz < 2300) {
            midi = Math.round(69 + 12 * Math.log2(hz / 440));
          }
        }
        if (midi !== null && midi === lastMidi) stable++;
        else stable = midi === null ? 0 : 1;
        lastMidi = midi;

        if (midi !== shown) {
          shown = midi;
          window.clearTimeout(clearTimer);
          if (midi !== null) setHeardMidi(midi);
          else clearTimer = window.setTimeout(() => setHeardMidi(null), HEARD_HOLD_MS);
        }
        cbRef.current(midi === null ? null : { midi, stableFrames: stable });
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
