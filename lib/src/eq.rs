//! Centish's six-millisecond EQ transitions, with a bank per amp.
use crate::input_eq::{BandKind, InputEq, Settings as EqSettings};
use crate::one_pole::OnePole;
use soundor::choices::{JcmInEqType, RectoInEqType};
use soundor::prelude::Parameters;

impl Default for EqSettings {
    fn default() -> Self {
        Self {
            kind: BandKind::Peaking,
            frequency: 1000.,
            q: 0.707,
            gain: 0.,
            low_cut: 20.,
            high_cut: 20000.,
            definition: 0.,
        }
    }
}

enum BandMove {
    Follow(f64),
    FadeOut,
    Switch(BandKind),
}

fn step_f64(x: &mut f64, to: f64, a: f32) {
    let d = to - *x;
    *x = if d.abs() < 1e-5 * to.abs().max(1.) {
        to
    } else {
        *x + f64::from(a) * d
    };
}

impl EqSettings {
    fn band_move(&self, target: &Self) -> BandMove {
        if self.kind == target.kind {
            BandMove::Follow(target.gain)
        } else if self.gain == 0. {
            BandMove::Switch(target.kind)
        } else {
            BandMove::FadeOut
        }
    }

    fn slide(&mut self, target: &Self, a: f32) {
        match self.band_move(target) {
            BandMove::Follow(gain) => step_f64(&mut self.gain, gain, a),
            BandMove::FadeOut => step_f64(&mut self.gain, 0., a),
            BandMove::Switch(_) => {}
        }
        for (x, to) in [
            (&mut self.frequency, target.frequency),
            (&mut self.q, target.q),
            (&mut self.low_cut, target.low_cut),
            (&mut self.high_cut, target.high_cut),
            (&mut self.definition, target.definition),
        ] {
            step_f64(x, to, a);
        }
    }

    fn switch_at_zero(&mut self, target: &Self) {
        if let BandMove::Switch(kind) = self.band_move(target) {
            self.kind = kind;
        }
    }
}

#[derive(Clone, Copy, Default)]
pub(crate) struct EqControls {
    settings: EqSettings,
    mix: f64,
}

impl EqControls {
    pub(crate) fn read(p: &Parameters) -> [Self; 2] {
        [
            Self {
                mix: p.recto_in_eq.into(),
                settings: EqSettings {
                    kind: match p.recto_in_eq_type {
                        RectoInEqType::Peaking => BandKind::Peaking,
                        RectoInEqType::LowShelf => BandKind::LowShelf,
                        RectoInEqType::HighShelf => BandKind::HighShelf,
                    },
                    frequency: p.recto_in_eq_freq.into(),
                    gain: p.recto_in_eq_gain.into(),
                    q: p.recto_in_eq_q.into(),
                    low_cut: p.recto_in_low_cut.into(),
                    high_cut: p.recto_in_high_cut.into(),
                    definition: p.recto_definition.into(),
                },
            },
            Self {
                mix: p.jcm_in_eq.into(),
                settings: EqSettings {
                    kind: match p.jcm_in_eq_type {
                        JcmInEqType::Peaking => BandKind::Peaking,
                        JcmInEqType::LowShelf => BandKind::LowShelf,
                        JcmInEqType::HighShelf => BandKind::HighShelf,
                    },
                    frequency: p.jcm_in_eq_freq.into(),
                    gain: p.jcm_in_eq_gain.into(),
                    q: p.jcm_in_eq_q.into(),
                    low_cut: p.jcm_in_low_cut.into(),
                    high_cut: p.jcm_in_high_cut.into(),
                    definition: p.jcm_definition.into(),
                },
            },
        ]
    }

    pub(crate) fn slide(&mut self, target: &Self, a: f32) {
        if self.mix == 0. {
            self.settings = target.settings;
            if target.mix > 0. {
                step_f64(&mut self.mix, target.mix, a);
            }
        } else {
            step_f64(&mut self.mix, target.mix, a);
            if self.mix == 0. {
                self.settings = target.settings;
            } else {
                self.settings.slide(&target.settings, a);
                self.settings.switch_at_zero(&target.settings);
            }
        }
    }
}

impl InputEq {
    pub(crate) fn refresh(&mut self, eq: &EqControls, update: bool) {
        if eq.mix == 0. {
            self.rest();
        } else if update || self.is_resting() {
            self.set(eq.settings);
        }
    }

    #[inline]
    pub(crate) fn process(&mut self, x: f64, eq: &EqControls) -> f64 {
        if eq.mix == 0. {
            return x;
        }
        let wet = self.tick(x);
        if eq.mix == 1. {
            wet
        } else {
            x + eq.mix * (wet - x)
        }
    }
}

// One independent history per amp and take, or per final mix channel.
#[derive(Default)]
pub(crate) struct OutputCuts {
    rate: f64,
    smoothing: f32,
    first: bool,
    hz: [f64; 2],
    mix: [f64; 2],
    poles: [OnePole; 2],
    phase: u8,
}

impl OutputCuts {
    pub(crate) fn prepare(&mut self, rate: f64) {
        *self = Self {
            rate,
            smoothing: crate::filters::approach(rate as f32, 0.006),
            first: true,
            ..Self::default()
        };
    }

    pub(crate) fn reset(&mut self) {
        self.prepare(self.rate);
    }

    pub(crate) fn tick(&mut self, target: [f64; 2], x: f64) -> f64 {
        let smoothing = self.smoothing;
        let active = [f64::from(target[0] > 20.), f64::from(target[1] < 20000.)];
        for i in 0..2 {
            if self.first {
                self.hz[i] = target[i];
                self.mix[i] = active[i];
            } else {
                step_f64(&mut self.mix[i], active[i], smoothing);
            }
            if self.phase == 0 && (self.first || self.hz[i] != target[i]) {
                let k = 1. - (1. - smoothing).powi(16);
                step_f64(&mut self.hz[i], target[i], k);
                self.poles[i].set(self.rate, self.hz[i]);
            }
        }
        self.phase = (self.phase + 1) % 16;
        self.first = false;
        let [low_cut, high_cut] = &mut self.poles;
        // Keep the poles warm and fade the rejected bands in/out at Off.
        let y = x - self.mix[0] * low_cut.tick(x).0;
        y - self.mix[1] * high_cut.tick(y).1
    }
}
