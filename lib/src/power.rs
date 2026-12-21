//! Reduced long-tailed pair, grid blocking and push-pull output stage.
//! The transformer reflects the nominal secondary load into the primary.
//! All voltages are in volts and all currents in amperes.
use crate::network::{GND, Net};
use crate::preamp::Rc;
use crate::triode::grid;

#[derive(Default)]
pub struct Power {
    plates: Net<4, 5>,
    input: Rc,
    nfb: Rc,
    flux: Rc,
    leakage: Rc,
    banks: f64,
    primary: f64,
    bias: f64,
    rail: f64,
    tail_current: f64,
    supply_r: f64,
    supply_alpha: f64,
    sag: f64,
    feedback: f64,
}

impl Power {
    pub fn prepare(&mut self, fs: f64, recto: bool) {
        let (loads, leak, cap, across, tail, rk) = if recto {
            self.banks = 3.;
            self.primary = 1250.;
            self.bias = 51.;
            self.rail = 470.;
            self.supply_r = 65.;
            ([82e3, 90e3], 220e3, 120e-12, 75e-12, 10e3, 470.)
        } else {
            self.banks = 2.;
            self.primary = 1750.;
            self.bias = 50.;
            self.rail = 455.;
            self.supply_r = 95.;
            ([82e3, 100e3], 150e3, 100e-12, 100e-12, 15e3, 1000.)
        };
        self.supply_alpha = 1. - (-1. / (fs * self.supply_r * 220e-6)).exp();
        self.tail_current = if recto { 0.0032 } else { 0.00235 };
        self.input.set(fs, 1e6, if recto { 20e-9 } else { 22e-9 });
        self.nfb.set(fs, 4700., 22e-9);
        self.flux.set(fs, 1., 1. / (std::f64::consts::TAU * 35.));
        self.leakage
            .set(fs, 1., 1. / (std::f64::consts::TAU * 14500.));
        let n = &mut self.plates;
        n.begin(fs);
        for (i, r) in loads.into_iter().enumerate() {
            n.resistor(i, GND, r);
            // Small-signal plate resistance with the common cathode bootstrapped.
            n.resistor(i, GND, 62e3 + 2. * (tail + rk));
            n.capacitor(i, i, i + 2, 47e-9);
            n.resistor(i + 2, GND, leak);
            if i == 0 || recto {
                n.capacitor(i + 2, i, GND, cap);
            }
        }
        if recto {
            n.loop_capacitor(4, 0, 1, across);
        } else {
            n.capacitor(4, 0, 1, across);
        }
        n.finish();
    }

    #[inline]
    pub fn tick(&mut self, x: f64) -> f64 {
        let v = self.input.high(x) - self.feedback;
        // Differential pair with finite tail current. The zero-input derivative
        // of each side is gm/2. Full steering cuts one side off.
        let u = v * 0.00165 / self.tail_current;
        let steer = 0.5 * self.tail_current * u / (1. + u * u).sqrt();
        let n = &mut self.plates;
        n.open(0.);
        let drive = |j: usize| {
            let volts = n.idle(j) + steer * (n.z(j, 1) - n.z(j, 0));
            // Parallel valves behind individual 1k5 grid stoppers.
            let (vg, ig) = grid(volts, n.z(j, j) * self.banks + 1500., self.bias);
            (vg, self.banks * ig)
        };
        let (a, ia) = drive(2);
        let (b, ib) = drive(3);
        n.close(0., [(0, steer), (1, -steer), (2, ia), (3, ib)]);
        // Class AB. Estimate screen droop from the previous reservoir state.
        // Smooth the cutoff of each bank separately, before differencing.
        let recto = self.banks == 3.;
        let offset = if recto { 12. } else { 10. };
        let supply = self.rail - self.sag;
        let current = |vg: f64| {
            let e = vg + offset - 0.08 * self.sag;
            let e = 0.5 * (e + (e * e + 0.36).sqrt());
            self.banks * 0.00076 * e * e.sqrt()
        };
        let (i1, i2) = (current(a), current(b));
        // Half-primary voltage = (Ia - Ib) * Raa / 4. Round off at the
        // plate knee as the conducting bank runs out of anode voltage.
        let volts = (i2 - i1) * self.primary * 0.25;
        let headroom = supply - 45.;
        let q = (volts / headroom).powi(4);
        let swing = volts / (1. + q).sqrt().sqrt();
        let extra = (i1 + i2 - 2. * current(0.)).max(0.);
        let drop = (extra * self.supply_r).min(0.22 * self.rail);
        self.sag += self.supply_alpha * (drop - self.sag);
        if self.sag < 1e-18 {
            self.sag = 0.;
        }
        let primary = self.leakage.low(self.flux.high(2. * swing));
        if !recto {
            // 4 ohm tap, R17/R6, with the head's extra 4k7 / 22n branch.
            let tap = primary * (4. / 1750_f64).sqrt();
            self.feedback = (tap + self.nfb.low(tap)) * 0.045;
        }
        primary / (2. * (self.rail - 45.))
    }
    pub fn reset(&mut self) {
        self.plates.reset();
        self.sag = 0.;
        self.feedback = 0.;
        self.flux.reset();
        self.leakage.reset();
        self.nfb.reset();
        self.input.reset();
    }
    pub fn flush(&mut self) {
        self.plates.flush();
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    use std::f64::consts::TAU;

    fn drive(amp: &mut Power, hz: f64, peak: f64) -> f64 {
        let mut sum = 0.;
        for i in 0..38400 {
            let v = peak * (TAU * hz * i as f64 / 192000.).sin();
            let out = amp.tick(v);
            if i >= 19200 {
                sum += out * out;
            }
        }
        (sum / 19200.).sqrt()
    }

    #[test]
    fn each_output_stage_compresses_and_recovers() {
        for recto in [true, false] {
            let mut amp = Power::default();
            amp.prepare(192000., recto);
            let quiet = drive(&mut amp, 400., 0.05);
            let loud = drive(&mut amp, 400., 8.);
            let drop = amp.sag;
            assert!(quiet > 0.003 && loud > 0.2 && loud < 0.95, "{quiet} {loud}");
            assert!(loud < quiet * 100.);
            assert!(drop > 2. && drop < 100.);
            assert_eq!(amp.feedback == 0., recto);
            drive(&mut amp, 400., 0.);
            assert!(amp.sag < 0.01);
            amp.reset();
            assert_eq!(drive(&mut amp, 400., 0.05), quiet);
        }
    }

    #[test]
    fn transformer_and_coupling_capacitors_limit_bandwidth() {
        for recto in [true, false] {
            let mut amp = Power::default();
            amp.prepare(192000., recto);
            let mid = drive(&mut amp, 500., 0.05);
            let low = drive(&mut amp, 10., 0.05);
            let high = drive(&mut amp, 30000., 0.05);
            assert!(low < mid * 0.4 && high < mid * 0.6, "{low} {mid} {high}");
        }
    }
}
