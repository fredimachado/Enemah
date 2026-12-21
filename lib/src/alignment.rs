//! Relative timing after the cabinets. The direct and doubled rigs each own
//! their history. Fixed read taps crossfade instead of bending the pitch.
const MAX_MS: f64 = 3.;

#[derive(Default)]
pub(crate) struct Alignment {
    ring: Vec<[f64; 2]>,
    pos: usize,
    samples_per_ms: f64,
    first: bool,
    current: [f64; 2],
    next: [f64; 2],
    fade: usize,
    duration: usize,
    pub(crate) raw: [f64; 2],
}

impl Alignment {
    pub(crate) fn prepare(&mut self, rate: f64) {
        self.samples_per_ms = rate / 1000.;
        self.duration = (5. * self.samples_per_ms).round().max(1.) as usize;
        self.ring
            .resize((MAX_MS * self.samples_per_ms).ceil() as usize + 4, [0.; 2]);
        self.reset();
    }

    pub(crate) fn reset(&mut self) {
        self.ring.fill([0.; 2]);
        self.pos = 0;
        self.fade = 0;
        self.first = true;
        self.raw = [0.; 2];
    }

    // Four-point Lagrange interpolation. Below one sample the first
    // point is the current sample, so a zero delay needs no lookahead.
    #[inline]
    fn read(&self, ch: usize, ms: f64) -> f64 {
        if ms == 0. {
            return self.raw[ch];
        }
        let samples = ms.clamp(0., MAX_MS) * self.samples_per_ms;
        let start = (samples as usize).saturating_sub(1);
        let t = samples - start as f64;
        let at = |offset: usize| {
            let i = self.pos + self.ring.len() - start - offset;
            self.ring[if i >= self.ring.len() {
                i - self.ring.len()
            } else {
                i
            }][ch]
        };
        at(0) * (1. - t) * (2. - t) * (3. - t) / 6.
            + at(1) * t * (2. - t) * (3. - t) * 0.5
            + at(2) * t * (t - 1.) * (3. - t) * 0.5
            + at(3) * t * (t - 1.) * (t - 2.) / 6.
    }

    pub(crate) fn tick(&mut self, raw: [f64; 2], target: [f64; 2]) -> [f64; 2] {
        self.raw = raw;
        self.ring[self.pos] = raw;
        if self.first {
            self.current = target;
            self.first = false;
        }
        if self.fade == 0 && target != self.current {
            self.next = target;
            self.fade = self.duration;
        }
        let mut out = [self.read(0, self.current[0]), self.read(1, self.current[1])];
        if self.fade > 0 {
            self.fade -= 1;
            let mix = 1. - self.fade as f64 / self.duration as f64;
            for (i, y) in out.iter_mut().enumerate() {
                if self.next[i] != self.current[i] {
                    *y += mix * (self.read(i, self.next[i]) - *y);
                }
            }
            if self.fade == 0 {
                self.current = self.next;
            }
        }
        self.pos += 1;
        if self.pos == self.ring.len() {
            self.pos = 0;
        }
        out
    }
}

// Packet layout: analysis rate in Hz, then interleaved A/B pairs.
// Only the original performance goes to the scope. No delay, polarity
// or blend is baked into the capture, so a held frame can be re-edited.
#[derive(Default)]
pub(crate) struct Capture {
    data: Vec<f32>,
    stride: usize,
    sum: [f64; 2],
    count: usize,
    index: usize,
}

impl Capture {
    pub(crate) fn prepare(&mut self, rate: f64) {
        self.stride = (rate / 48000.).ceil().max(1.) as usize;
        self.data.resize(4097, 0.);
        self.data[0] = (rate / self.stride as f64) as f32;
        self.reset();
    }

    pub(crate) fn reset(&mut self) {
        self.index = 1;
        self.count = 0;
        self.sum = [0.; 2];
    }

    pub(crate) fn push(&mut self, pair: [f64; 2]) -> Option<&[f32]> {
        self.sum[0] += pair[0];
        self.sum[1] += pair[1];
        self.count += 1;
        if self.count == self.stride {
            let scale = 0.32 / self.stride as f64;
            self.data[self.index] = (self.sum[0] * scale) as f32;
            self.data[self.index + 1] = (self.sum[1] * scale) as f32;
            self.index += 2;
            self.count = 0;
            self.sum = [0.; 2];
            if self.index == self.data.len() {
                self.index = 1;
                return Some(&self.data);
            }
        }
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fractional_taps_track_the_requested_time_and_return_to_bypass() {
        for rate in [32000., 44100., 48000., 96000., 192000.] {
            let mut pair = Alignment::default();
            pair.prepare(rate);
            for ms in [0.001, 0.076, 0.5, 2.999, 3.] {
                pair.reset();
                let mut moment = 0.;
                let mut gain = 0.;
                for i in 0..(rate * 0.004) as usize {
                    let y = pair.tick([f64::from(i == 0), 0.], [ms, 0.]);
                    gain += y[0];
                    moment += i as f64 * y[0];
                    assert_eq!(y[1], 0.);
                }
                assert!((gain - 1.).abs() < 1e-10);
                assert!((moment - rate * ms / 1000.).abs() < 1e-9);
            }
            for _ in 0..pair.duration {
                pair.tick([0.2, -0.3], [0.; 2]);
            }
            assert_eq!(pair.tick([1., -1.], [0.; 2]), [1., -1.]);
        }
    }
}
