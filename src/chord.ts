const MAX_HZ = 5000;
const PEAK_TOL_CENTS = 35;
const PEAK_RATIO = 5;
const FUND_REQUIRED_HZ = 130;
const GHOST_REL = 0.2;

export function midiToHz(m: number): number {
  return 440 * 2 ** ((m - 69) / 12);
}

function median(a: Float32Array, i0: number, i1: number): number {
  const s = Array.from(a.subarray(i0, i1)).sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)] || 1e-9;
}

function peakAt(mags: Float32Array, binHz: number, f: number): number {
  const lo = f * 2 ** (-PEAK_TOL_CENTS / 1200);
  const hi = f * 2 ** (PEAK_TOL_CENTS / 1200);
  const i0 = Math.max(0, Math.floor(lo / binHz));
  const i1 = Math.min(mags.length - 1, Math.ceil(hi / binHz));
  let m = 0;
  for (let i = i0; i <= i1; i++) if (mags[i] > m) m = mags[i];
  return m;
}

/** mags: linear magnitude spectrum, bin i at i*binHz. Returns, per target, whether its harmonic series is present. */
export function targetsPresent(mags: Float32Array, binHz: number, targets: number[]): boolean[] {
  const floor = median(mags, Math.floor(60 / binHz), Math.floor(MAX_HZ / binHz));
  const thresh = floor * PEAK_RATIO;
  const nyq = binHz * mags.length;

  return targets.map((t) => {
    const f0 = midiToHz(t);
    const top = Math.min(MAX_HZ, nyq * 0.9);
    const K = Math.min(6, Math.floor(top / f0));
    if (K < 2) return false;
    let hits = 0;
    const hit: boolean[] = [];
    for (let k = 1; k <= K; k++) {
      const ok = peakAt(mags, binHz, k * f0) > thresh;
      hit.push(ok);
      if (ok) hits++;
    }
    const need = K >= 4 ? Math.ceil(K * 0.67) : K;
    if (hits < need) return false;
    if (f0 >= FUND_REQUIRED_HZ ? !hit[0] : !(hit[0] || hit[1])) return false;

    const base = Math.max(peakAt(mags, binHz, f0), peakAt(mags, binHz, 2 * f0));
    const others = targets.filter((o) => o !== t).map(midiToHz);
    const explained = (f: number) =>
      others.some((of) => {
        const k = Math.round(f / of);
        return k >= 1 && Math.abs(1200 * Math.log2(f / (k * of))) < PEAK_TOL_CENTS * 1.5;
      });
    let ghost = 0;
    let testable = 0;
    for (const r of [1.5, 2.5, 3.5]) {
      const f = r * f0;
      if (f >= top || explained(f)) continue;
      testable++;
      if (peakAt(mags, binHz, f) > Math.max(thresh, GHOST_REL * base)) ghost++;
    }
    return testable < 2 || ghost < 2;
  });
}
