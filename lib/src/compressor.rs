//! Stereo-linked feed-forward compression on the filtered amp mix.
//! Keep the detector running through bypass so switching on mid-chord
//! doesn't start with a fresh attack and full makeup gain.
use crate::filters::approach;

const THRESHOLD_DB: f64 = -26.;
const RATIO: f64 = 4.;
const MAKEUP_DB: f64 = 3.3;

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
        self.detector = approach(rate, 0.012).into();
        self.attack = approach(rate, 0.010).into();
        self.release = approach(rate, 0.050).into();
        self.reset();
    }

    pub(crate) fn reset(&mut self) {
        self.power = 0.;
        self.reduction_db = 0.;
    }

    pub(crate) fn tick(&mut self, left: f64, right: f64, mix: f64) -> f64 {
        // Average power, so opposite polarities don't cancel in the detector
        // and a duplicated mono channel has the same threshold as mono.
        let power = 0.5 * (left * left + right * right);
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
            let makeup = 10f64.powf(MAKEUP_DB / 20.);
            // 12 dB over the threshold should settle to 9 dB of reduction.
            let x = 10f64.powf((THRESHOLD_DB + 12.) / 20.);
            assert_eq!(comp.tick(x, -x, 1.), makeup);
            for _ in 1..rate / 100 {
                comp.tick(x, -x, 1.);
            }
            assert!((3.1..3.5).contains(&comp.reduction_db));
            for _ in 0..rate / 2 {
                assert_eq!(comp.tick(x, -x, 0.), 1.);
            }
            let steady = comp.tick(x, -x, 1.);
            assert!((20. * (makeup / steady).log10() - 9.).abs() < 0.001);
            for _ in 0..rate / 10 {
                comp.tick(0., 0., 1.);
            }
            assert!((1.5..1.9).contains(&comp.reduction_db));
            comp.reset();
            assert_eq!(comp.tick(x, x, 1.), makeup);
        }
    }
}
