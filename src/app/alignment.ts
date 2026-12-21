// The processor sends [sample rate, A0, B0, A1, B1, ...] before delay,
// polarity and blend. Keep Auto Align off the audio thread.
export type Capture = {
  rate: number;
  a: Float32Array;
  b: Float32Array;
  peak: number;
};

export function capture(data: Float32Array): Capture | null {
  const rate = data[0];
  const n = (data.length - 1) / 2;
  if (!(rate > 0 && rate <= 48000) || !Number.isInteger(n) || n < rate * 0.015) return null;
  const a = new Float32Array(n);
  const b = new Float32Array(n);
  let meanA = 0, meanB = 0;
  for (let i = 0; i < n; i++) {
    meanA += data[1 + 2 * i];
    meanB += data[2 + 2 * i];
  }
  let peak = 0;
  for (let i = 0; i < n; i++) {
    a[i] = data[1 + 2 * i] - meanA / n;
    b[i] = data[2 + 2 * i] - meanB / n;
    peak = Math.max(peak, Math.abs(a[i]), Math.abs(b[i]));
  }
  return peak > 0.0001 && Number.isFinite(peak) ? { rate, a, b, peak } : null;
}

// Positive lag means B leads A. Compare a fixed central window against
// shifted B, including the selected polarity, without wrapping the ends.
export function estimateDelay(frames: readonly Capture[], inverted: boolean): number | null {
  if (!frames.length) return null;
  const rate = frames[0].rate;
  const radius = Math.ceil(rate * 0.003);
  const scores = new Float64Array(2 * radius + 1);
  let energyA = 0, energyB = 0;
  for (const {a, b, rate: hz} of frames) {
    if (hz !== rate) continue;
    const end = a.length - radius;
    for (let i = radius; i < end; i++) {
      energyA += a[i] * a[i];
      energyB += b[i] * b[i];
    }
    for (let lag = -radius; lag <= radius; lag++) {
      let sum = 0;
      for (let i = radius; i < end; i++) sum += a[i] * b[i - lag];
      scores[radius + lag] += inverted ? -sum : sum;
    }
  }
  if (Math.min(energyA, energyB) < 1e-6) return null;
  let best = radius;
  for (let i = 0; i < scores.length; i++) {
    if (scores[i] > scores[best]) best = i;
  }
  // Avoid guessing when the heads have little in common.
  if (scores[best] < 0.2 * Math.sqrt(energyA * energyB)) return null;
  let lag = best - radius;
  if (best > 0 && best < 2 * radius) {
    const l = scores[best - 1], c = scores[best], r = scores[best + 1];
    const curvature = 2 * c - l - r;
    if (curvature > 0) lag += 0.5 * (r - l) / curvature;
  }
  return Math.max(-3, Math.min(3, Math.round(lag * 1e6 / rate) / 1000));
}

export function traces(frame: Capture | undefined, msA: number, msB: number, invert: boolean) {
  const a: [number, number][] = [], b: [number, number][] = [];
  if (!frame) return {a, b};
  const step = frame.rate / 1000;
  // Put a strong transient near the left of the plot with room for either delay.
  let peak = Math.ceil(3 * step) + Math.ceil(step);
  for (let i = peak; i < frame.a.length - Math.ceil(6 * step) + Math.ceil(step); i++) {
    if (Math.abs(frame.a[i]) + Math.abs(frame.b[i]) >
        Math.abs(frame.a[peak]) + Math.abs(frame.b[peak])) peak = i;
  }
  const start = Math.floor(peak - step);
  for (let i = start - Math.ceil(3 * step); i <= start + Math.ceil(6 * step); i++) {
    const t = (i - start) / step;
    a.push([t + msA, frame.a[i] / frame.peak]);
    b.push([t + msB, (invert ? -1 : 1) * frame.b[i] / frame.peak]);
  }
  return {a, b};
}
