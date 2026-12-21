import { expect, test } from 'vitest';
import { responses, estimateDelay, traces } from '../alignment';

test('fractional timing follows the leading amp, level difference and polarity', () => {
  for (const rate of [32000, 44100, 48000]) {
    for (const lag of [-2.35, -0.008, 0, 0.076, 1.35]) {
      const data = new Float32Array(4097);
      data[0] = rate;
      const signal = (t: number) => Math.exp(-((t / 10) ** 2)) * Math.cos(0.32 * t);
      for (let i = 0; i < 2048; i++) {
        data[1 + i * 2] = signal(i - 1000);
        data[2 + i * 2] = -0.33 * signal(i - 1000 + lag * rate / 1000);
      }
      const frame = responses(data);
      expect(estimateDelay(frame, true)).toBeCloseTo(lag, 3);
      const {a,b} = traces(frame, 0, 3, true);
      expect(a[0][0]).toBe(0);
      expect(b[1][0]).toBe(3);
      expect([...a,...b].every(point => point.every(Number.isFinite))).toBe(true);
    }
  }
});

test('silent and one-sided responses cannot set delays', () => {
  const data = new Float32Array(4097);
  data[0] = 44100;
  expect(estimateDelay(responses(data), false)).toBeNull();
  data[743] = 1;
  expect(estimateDelay(responses(data), false)).toBeNull();
});
