//! Feed-forward compression on one channel of the filtered amp mix.
//! Keep the detector running through bypass so switching on mid-chord
//! doesn't start with a fresh attack and full makeup gain.
use crate::filters::approach;

const THRESHOLD_DB: f64 = -28.8;
const RATIO: f64 = 12.;
const MAKEUP_DB: f64 = 6.68;

#[derive(Default)]
pub(crate) struct Compressor {
    detector: f64,
    attack: f64,
    release: f64,
    power: f64,
    reduction_db: f64,
}

impl Compressor {
    pub(crate) fn prepare(&mut self, rate: f32) {
        self.detector = approach(rate, 0.0091).into();
        self.attack = approach(rate, 0.0013).into();
        self.release = approach(rate, 0.015).into();
        self.reset();
    }

    pub(crate) fn reset(&mut self) {
        self.power = 0.;
        self.reduction_db = 0.;
    }

    pub(crate) fn gain(&mut self, input: f64, mix: f64) -> f64 {
        let power = input * input;
        self.power += self.detector * (power - self.power);
        if self.power < 1e-30 {
            self.power = 0.;
        }
        let above = (10. * self.power.max(1e-30).log10() - THRESHOLD_DB).max(0.);
        let target = above * (1. - 1. / RATIO);
        let speed = if target > self.reduction_db {
            self.attack
        } else {
            self.release
        };
        self.reduction_db += speed * (target - self.reduction_db);
        if self.reduction_db < 1e-12 {
            self.reduction_db = 0.;
        }
        if mix == 0. {
            return 1.;
        }
        10f64.powf(mix * (MAKEUP_DB - self.reduction_db) / 20.)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ratio_attack_release_and_reset_are_rate_independent() {
        for rate in [32000, 44100, 48000, 96000, 192000] {
            let mut comp = Compressor::default();
            comp.prepare(rate as f32);
            let makeup = 10f64.powf(6.68 / 20.);
            // 12 dB over the threshold should settle to 11 dB of reduction.
            let x = 10f64.powf((-28.8 + 12.) / 20.);
            assert_eq!(comp.gain(x, 1.), makeup);
            for _ in 1..rate / 100 {
                comp.gain(x, 1.);
            }
            assert!((9.00..9.02).contains(&comp.reduction_db));
            for _ in 0..rate / 2 {
                assert_eq!(comp.gain(x, 0.), 1.);
            }
            let steady = comp.gain(x, 1.);
            assert!((20. * (makeup / steady).log10() - 11.).abs() < 0.001);
            for _ in 0..3 * rate / 100 {
                comp.gain(0., 1.);
            }
            assert!((3.85..3.87).contains(&comp.reduction_db));
            comp.reset();
            assert_eq!(comp.gain(x, 1.), makeup);
        }
    }
}
