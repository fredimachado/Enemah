// The controller renders a short pulse through both amp paths at a fixed
// rate. Normalize each independently so a quieter head stays visible.
export function responses(data: Float32Array) {
  const rate = data[0];
  const n = (data.length - 1) / 2;
  const channel = (offset: number) => {
    const samples = new Float32Array(n);
    let peak = 0;
    for (let i = 0; i < n; i++) {
      samples[i] = data[1 + 2 * i + offset];
      peak = Math.max(peak, Math.abs(samples[i]));
    }
    if (!Number.isFinite(peak) || peak < 1e-9) return samples.fill(0);
    for (let i = 0; i < n; i++) samples[i] /= peak;
    return samples;
  };
  return {rate, a: channel(0), b: channel(1)};
}

type Responses = ReturnType<typeof responses>;

// Positive lag means B leads A. The impulse starts at zero, so pad
// with silence instead of discarding the leading edge at either end.
export function estimateDelay({rate, a, b}: Responses, inverted: boolean): number | null {
  const radius = Math.ceil(rate * 0.003);
  const scores = new Float64Array(2 * radius + 1);
  const energy = (x: Float32Array) => x.reduce((sum, v) => sum + v * v, 0);
  const norm = Math.sqrt(energy(a) * energy(b));
  if (!norm) return null;
  let best = radius;
  for (let lag = -radius; lag <= radius; lag++) {
    let sum = 0;
    const end = Math.min(a.length, b.length + lag);
    for (let i = Math.max(0, lag); i < end; i++) sum += a[i] * b[i - lag];
    const k = radius + lag;
    scores[k] = inverted ? -sum : sum;
    if (scores[k] > scores[best]) best = k;
  }
  if (scores[best] < 0.2 * norm) return null;
  let lag = best - radius;
  if (best > 0 && best < 2 * radius) {
    const l = scores[best - 1], c = scores[best], r = scores[best + 1];
    const curvature = 2 * c - l - r;
    if (curvature > 0) lag += 0.5 * (r - l) / curvature;
  }
  return Math.max(-3, Math.min(3, Math.round(lag * 1e6 / rate) / 1000));
}

export function traces({rate, a, b}: Responses, msA: number, msB: number, invert: boolean) {
  const line = (x: Float32Array, delay: number, sign: number) => {
    const points: [number, number][] = [];
    if (delay > 0) points.push([0, 0]);
    for (let i = 0; i < x.length; i++) {
      const t = delay + i * 1000 / rate;
      points.push([t, sign * x[i]]);
      if (t >= 6) break;
    }
    return points;
  };
  return {a: line(a, msA, 1), b: line(b, msB, invert ? -1 : 1)};
}
