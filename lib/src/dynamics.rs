//! Restore the change in brightness as the pick moves across the strings.
//! Only the envelope comes from the instrument. All audible signal has
//! passed through the heads and the selected speakers.
use crate::filters::{Filter, Shape, approach};

#[derive(Default)]
struct Pole {
    alpha: f64,
    value: f64,
}

impl Pole {
    fn new(rate: f32, ms: f32) -> Self {
        Self {
            alpha: approach(rate, ms * 0.001) as f64,
            value: 0.,
        }
    }
    #[inline]
    fn tick(&mut self, x: f64) -> f64 {
        self.value += self.alpha * (x - self.value);
        if self.value.abs() < 1e-30 {
            self.value = 0.;
        }
        self.value
    }
}

#[derive(Default)]
pub struct Dynamics {
    treble: Filter,
    body: Pole,
    bright: [Pole; 2],
    average: [Pole; 2],
    low: Pole,
    peak: Pole,
    local: Pole,
    lift: Pole,
}

impl Dynamics {
    pub fn prepare(&mut self, rate: f32) {
        let pole = |ms| Pole::new(rate, ms);
        self.treble = Filter::new(rate, 2400., std::f64::consts::FRAC_1_SQRT_2, Shape::High);
        self.body = pole(7.);
        self.bright = [pole(16.), pole(16.)];
        self.average = [pole(150.), pole(150.)];
        self.low = pole(1000. / (std::f32::consts::TAU * 1150.));
        self.peak = pole(0.16);
        self.local = pole(4.);
        self.lift = pole(0.135);
    }
    pub fn reset(&mut self) {
        self.treble.clear();
        for p in [
            &mut self.body,
            &mut self.low,
            &mut self.peak,
            &mut self.local,
            &mut self.lift,
        ]
        .into_iter()
        .chain(&mut self.bright)
        .chain(&mut self.average)
        {
            p.value = 0.;
        }
    }
    pub fn tick(&mut self, guitar: f32, wet: f64, amount: f64) -> f64 {
        let high = self.treble.tick(guitar) as f64;
        let body = self.body.tick((guitar as f64).powi(2));
        let edge = self.bright[0].tick(high * high);
        let edge = self.bright[1].tick(edge);
        // Compare recent treble energy to the pickup's slower spectral
        // balance. Regularize toward 3.1% treble power on a cold start.
        let expected = body * (self.average[0].tick(edge) + 0.031 * 0.003)
            / (self.average[1].tick(body) + 0.003);
        let tilt = 1.1 * (edge - expected) / (edge + expected + 0.000012);
        let shaped = wet + tilt * (0.73 * wet - self.low.tick(wet));

        // Recover sub-millisecond peaks relative to the local chord. Limit
        // the extra gain on very loud isolated hits. No lookahead.
        let power = shaped * shaped;
        let peak = self.peak.tick(power);
        let local = self.local.tick(power);
        let rise = (peak - local) / (peak + local + 0.002);
        let lift = self.lift.tick((1.25 * rise - 0.1).clamp(0., 0.65));
        // -0.72 dB compensates for average level on the calibration DI.
        let matched = 0.92045 * shaped * (1. + lift);
        wet + amount * (matched - wet)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn a_bright_pick_opens_the_top_end_without_leaking_the_di() {
        for rate in [44100., 48000., 96000., 192000.] {
            let mut d = Dynamics::default();
            d.prepare(rate);
            let mut sums = [0.; 2];
            for t in 0..(rate as usize / 10) {
                let phase = std::f64::consts::TAU * 3600. * t as f64 / rate as f64;
                // A 200 Hz note with a 3.6 kHz partial drives the detector.
                // Probe just that partial on the output side of the amps.
                let guitar = 0.18 * (phase / 18.).sin() + 0.03 * phase.sin();
                let y = d.tick(guitar as f32, 0.1 * phase.sin(), 1.);
                let ms = 1000. * t as f32 / rate;
                if (5.0..15.0).contains(&ms) {
                    sums[0] += y * y;
                }
                if (55.0..65.0).contains(&ms) {
                    sums[1] += y * y;
                }
            }
            assert!(sums[1] > 1.25 * sums[0]);
            d.reset();
            for _ in 0..512 {
                assert_eq!(d.tick(0.5, 0., 1.), 0.);
            }
        }
    }
}
