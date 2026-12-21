//! Reduced long-tailed pair, grid blocking and push-pull output stage.
//! The transformer reflects the nominal secondary load into the primary.
//! All voltages are in volts and all currents in amperes.
use crate::network::{AUX, EXT, GND, Net};
use crate::preamp::{Mode, Rc};
use crate::triode::{GRID_K, grid};

// V5 in the Rectifier and V3 in the 4100 share a cathode, so either section’s
// current changes both grid-to-cathode voltages through the tail.
#[derive(Default)]
struct Inverter {
    tail: Net<7, 4>,
    banks: f64,
    idle: [f64; 2],
    drive: [f64; 2],
    last: [f64; 2],
    load: [[f64; 2]; 2],
}

// The Mesa master drives a high-impedance grid, unlike IC8 on the
// Marshall. Reduce the grid-to-cathode port to its Thévenin equivalent.
#[derive(Default)]
struct GridLoad {
    open: f64,
    cathode: f64,
    resistance: f64,
    transfer: [f64; 2],
}
impl GridLoad {
    fn at(&self, total: f64) -> (f64, f64) {
        let u = self.open - self.cathode * total;

        let current = grid(u, self.resistance, 0.).1;
        let g = 2. * (GRID_K * current).sqrt();
        (current, self.cathode * g / (1. + self.resistance * g))
    }
}

// Solve I = K max(E,0)^1.5 for both sections simultaneously, where
// E = Vgk + Vpk/mu = open - load * I. Newton's Jacobian is 2 x 2.
fn pair(
    open: [f64; 2],
    load: [[f64; 2]; 2],
    mut i: [f64; 2],
    input: Option<&GridLoad>,
) -> [f64; 2] {
    for _ in 0..12 {
        // Differentiate the conducting grid in the same Newton step
        // as both plate currents. Lagging its charge can cause chatter.
        let (ig, slope) = input.map_or((0., 0.), |p| p.at(i[0] + i[1]));
        let mut z = load;
        let mut v = open;
        if let Some(p) = input {
            for k in 0..2 {
                v[k] -= ig * p.transfer[k];
                z[k][0] -= slope * p.transfer[k];
                z[k][1] -= slope * p.transfer[k];
            }
        }
        let row = |k: usize| {
            let e = (v[k] - load[k][0] * i[0] - load[k][1] * i[1]).max(0.);
            let slope = 0.00188 * e.sqrt();
            (slope * e - i[k], 1.5 * slope)
        };
        let (x, g) = row(0);
        let (y, h) = row(1);
        if x.abs() + y.abs() < 1e-13 {
            break;
        }
        let a = 1. + g * z[0][0];
        let b = g * z[0][1];
        let c = h * z[1][0];
        let d = 1. + h * z[1][1];
        let det = a * d - b * c;
        i[0] += (d * x - b * y) / det;
        i[1] += (a * y - c * x) / det;
    }
    i
}
impl Inverter {
    fn prepare(&mut self, fs: f64, plates: &Net<4, 5>, source: Option<(f64, Mode, f64)>) {
        // 0 bias junction, 1/2 grids, 3 tail return, 4 shunt leg,
        // 5 master wiper, 6 Rectifier feedback coupling.
        let n = &mut self.tail;
        n.begin(fs);
        n.resistor(1, 0, 1e6);
        n.resistor(2, 0, 1e6);
        n.capacitor(1, 2, 3, 100e-9);
        n.resistor(3, GND, 4700.);
        let (rk, tail, supply, loads) = if let Some((ohms, mode, presence)) = source {
            n.resistor(EXT, 5, ohms);
            n.capacitor(0, 5, 1, 20e-9);
            n.resistor(0, 3, 10e3);
            n.capacitor(2, 3, 4, 100e-9);
            n.resistor(4, GND, 1. + 25e3 * (1. - presence));
            // LDR19 disconnects feedback in Red Modern. LDR20
            // parallels the two 47k resistors in Orange Clean.
            if mode == Mode::Red {
                n.resistor(6, GND, 1.);
                n.capacitor(3, 6, AUX, 0.);
            } else {
                n.resistor(6, 3, if mode == Mode::Clean { 23500. } else { 47000. });
                n.capacitor(3, 6, AUX, 100e-9);
            }
            (470., 14700., 4.22, [820., 900.])
        } else {
            n.resistor(5, GND, 1.);
            n.resistor(6, GND, 1.);
            n.capacitor(0, AUX, 1, 22e-9);
            n.resistor(0, 3, 15e3);
            n.resistor(3, EXT, 47e3);
            n.capacitor(2, 3, EXT, 100e-12);
            n.resistor(3, 4, 4700.);
            n.capacitor(3, 4, GND, 22e-9);
            (1000., 15e3 + 4700. / 1.1, 3.7, [820., 1000.])
        };
        n.finish();
        // At DC the grids follow node 0. Only the common bias resistor
        // establishes Vgk while the whole tail subtracts from Vpk.
        let shared = rk + (rk + tail) / 100.;
        let dc = [[shared + loads[0], shared], [shared, shared + loads[1]]];
        self.idle = pair([supply; 2], dc, [0.001; 2], None);
        self.last = self.idle;
        self.banks = if source.is_some() { 3. } else { 2. };
        for (k, row) in dc.iter().enumerate() {
            let common = 1.01 * (n.z(0, 0) + rk) - n.z(k + 1, 0);
            self.drive[k] = supply;
            for (j, &dc_load) in row.iter().enumerate() {
                let z = common + plates.z(k, j) / 100.;
                self.load[k][j] = z;
                self.drive[k] += (z - dc_load) * self.idle[j];
            }
        }
    }
    fn solve(&mut self, x: f64, tap: f64, bias: f64, p: &Net<4, 5>) -> Drive {
        let n = &mut self.tail;
        if self.banks == 3. {
            n.open_pair(x, tap);
        } else {
            n.open_pair(tap, x);
        }
        let open: [f64; 2] = std::array::from_fn(|k| {
            self.drive[k] + n.idle(k + 1) - 1.01 * n.idle(0) + p.idle(k) / 100.
        });
        let mut drawn = [0.; 2];
        let input = (self.banks == 3.).then(|| {
            let delta = n.z(0, 0) - n.z(1, 0);
            GridLoad {
                open: n.idle(1) - n.idle(0) + delta * (self.idle[0] + self.idle[1]),
                cathode: 470. + delta,
                resistance: n.z(1, 1) + n.z(0, 0) - 2. * n.z(0, 1) + 470.,
                transfer: std::array::from_fn(|k| {
                    1.01 * (470. + delta) - n.z(k + 1, 0) + n.z(k + 1, 1)
                }),
            }
        });
        let mut result = Drive::default();
        // A conducting output grid also pulls on V3 through C9 or C10.
        // Re-solve only during blocking. Neither capacitor advances here.
        for _ in 0..5 {
            let loaded = std::array::from_fn(|k| {
                open[k] - (p.z(k, 2) * drawn[0] + p.z(k, 3) * drawn[1]) / 100.
            });
            self.last = pair(loaded, self.load, self.last, input.as_ref());
            result.plate = std::array::from_fn(|k| self.last[k] - self.idle[k]);
            let [a, b] = result.plate;
            if let Some(pin) = &input {
                result.input_current = pin.at(self.last[0] + self.last[1]).0;
            }
            for k in 0..2 {
                let j = k + 2;
                let v = p.idle(j) - a * p.z(j, 0) - b * p.z(j, 1) - drawn[1 - k] * p.z(j, 3 - k);
                // Each output valve has a 1k5 stopper.
                let (vg, ig) = grid(v, self.banks * p.z(j, j) + 1500., bias);
                result.grids[k] = vg;
                result.grid_current[k] = self.banks * ig;
            }
            let [ia, ib] = result.grid_current;
            if (ia - drawn[0]).abs() + (ib - drawn[1]).abs() < 1e-10 {
                break;
            }
            drawn = result.grid_current;
        }
        result
    }
}

#[derive(Default)]
struct Drive {
    input_current: f64,
    grids: [f64; 2],
    plate: [f64; 2],
    grid_current: [f64; 2],
}

// RP-1F supply nodes A to B. Trapezoidal integration of a series
// choke and C64. Histories are deviations from the warm idle point.
#[derive(Default)]
struct Choke {
    zc: f64,
    zl: f64,
    v: f64,
    i: f64,
}
impl Choke {
    fn prepare(&mut self, fs: f64) {
        self.zc = 1. / (2. * fs * 30e-6);
        self.zl = 2. * fs * 4.; // estimated 4 H, 90 ohm winding
        self.reset();
    }
    fn tick(&mut self, sag: f64, load: f64) -> f64 {
        let open = self.v + self.zc * load;
        let i = (open - sag + self.zl * self.i) / (self.zl + 90. + self.zc);
        let v = open - self.zc * i;
        self.v = 2. * v - self.v;
        self.i = 2. * i - self.i;
        if self.v.abs() < 1e-18 && self.i.abs() < 1e-18 {
            self.reset();
        }
        v
    }
    fn reset(&mut self) {
        self.v = 0.;
        self.i = 0.;
    }
}

#[derive(Default)]
pub struct Power {
    plates: Net<4, 5>,
    rate: f64,
    source: f64,
    choke: Choke,
    inverter: Inverter,
    screen_sag: f64,
    screen_alpha: f64,
    flux: Rc,
    leakage: Rc,
    banks: f64,
    primary: f64,
    bias: f64,
    rail: f64,
    supply_r: f64,
    supply_alpha: f64,
    sag: f64,
    feedback: f64,
    tap_ohms: f64,
}

impl Power {
    pub fn prepare(&mut self, fs: f64, recto: bool) {
        self.rate = fs;
        let (loads, leak, cap, across) = if recto {
            self.banks = 3.;
            self.primary = 1250.;
            self.bias = 51.;
            self.rail = 460.;
            self.supply_r = 65.;
            ([82e3, 90e3], 220e3, 120e-12, 75e-12)
        } else {
            self.banks = 2.;
            self.primary = 1750.;
            self.bias = 50.;
            self.rail = 455.;
            self.supply_r = 95.;
            ([82e3, 100e3], 150e3, 100e-12, 100e-12)
        };
        let reservoir = if recto { 110e-6 } else { 100e-6 };
        self.supply_alpha = 1. - (-1. / (fs * self.supply_r * reservoir)).exp();
        if recto {
            self.choke.prepare(fs);
        } else {
            self.screen_alpha = 1. - (-1. / (fs * 100. * 50e-6)).exp();
        }
        self.flux.set(fs, 1., 1. / (std::f64::consts::TAU * 35.));
        self.leakage
            .set(fs, 1., 1. / (std::f64::consts::TAU * 14500.));
        let n = &mut self.plates;
        n.begin(fs);
        for (i, r) in loads.into_iter().enumerate() {
            n.resistor(i, GND, r);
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
        self.source = 1.;
        self.tap_ohms = if recto { 0. } else { 4. };
        self.inverter
            .prepare(fs, n, recto.then_some((self.source, Mode::Red, 0.5)));
    }

    pub fn set_master_source(&mut self, ohms: f64, mode: Mode, orange_presence: f64) {
        self.source = ohms;
        self.tap_ohms = if mode == Mode::Red { 0. } else { 8. };
        self.inverter
            .prepare(self.rate, &self.plates, Some((ohms, mode, orange_presence)));
    }
    pub fn master_current(&self, open: f64) -> f64 {
        (open - self.inverter.tail.v[5]) / self.source
    }

    #[inline]
    pub fn tick(&mut self, x: f64) -> f64 {
        self.plates.open(0.);
        let mut tap = self.feedback;
        let mut trial = self.inverter.solve(x, tap, self.bias, &self.plates);
        let mut stage = self.output_stage(trial.grids);
        // Trial evaluations never advance the capacitors or reservoirs.
        if self.tap_ohms > 0. {
            for _ in 0..2 {
                let (mut flux, mut leakage) = (self.flux, self.leakage);
                let next =
                    leakage.low(flux.high(2. * stage.0)) * (self.tap_ohms / self.primary).sqrt();
                if (next - tap).abs() < 1e-10 {
                    break;
                }
                tap = next;
                trial = self.inverter.solve(x, tap, self.bias, &self.plates);
                stage = self.output_stage(trial.grids);
            }
        }
        let [a, b] = trial.plate;
        let [ia, ib] = trial.grid_current;
        if self.banks == 3. {
            let ig = trial.input_current;
            self.inverter
                .tail
                .close_pair(x, tap, [(0, -a - b - ig), (1, ig)]);
        } else {
            self.inverter.tail.close_pair(tap, x, [(0, -a - b)]);
        }
        self.plates.close(0., [(0, a), (1, b), (2, ia), (3, ib)]);
        self.advance(stage.0, stage.1)
    }
    fn output_stage(&self, [a, b]: [f64; 2]) -> (f64, f64) {
        let recto = self.banks == 3.;
        let offset = if recto { 12. } else { 10. };
        let supply = self.rail - self.sag;
        let current = |vg: f64| {
            let e = if recto {
                // Node B supplies each 6L6 screen through 1k. Solve the
                // approximate screen current drop per tube, relative to idle.
                let mu = (self.bias + offset) / 454.;
                let u = vg + offset - mu * self.screen_sag;
                let mut drive = u;
                for _ in 0..2 {
                    let on = drive.max(0.);
                    let k = 0.00076 * 0.08 * 1000. * mu;
                    drive -= (drive - u + k * (on * on.sqrt() - offset * offset.sqrt()))
                        / (1. + 1.5 * k * on.sqrt());
                }
                drive
            } else {
                // Estimate screen current at 8% of plate current. Each
                // screen has its own 470 ohms downstream of the shared R35.
                let u =
                    vg + offset - ((self.bias + offset) / self.rail) * (self.sag + self.screen_sag);
                let over = u.max(0.);
                let screen = 0.08 * 0.00076 * (over * over.sqrt() - 10. * 10_f64.sqrt());
                u - ((self.bias + offset) / self.rail) * 470. * screen
            };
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
        (swing, extra)
    }
    fn advance(&mut self, swing: f64, extra: f64) -> f64 {
        let recto = self.banks == 3.;
        if recto {
            self.screen_sag = self.choke.tick(self.sag, extra * 0.08);
        } else {
            self.screen_sag += self.screen_alpha * (100. * 0.08 * extra - self.screen_sag);
            if self.screen_sag < 1e-18 {
                self.screen_sag = 0.;
            }
        }
        let drop = (extra * self.supply_r).min(0.22 * self.rail);
        self.sag += self.supply_alpha * (drop - self.sag);
        if self.sag < 1e-18 {
            self.sag = 0.;
        }
        let primary = self.leakage.low(self.flux.high(2. * swing));
        self.feedback = primary * (self.tap_ohms / self.primary).sqrt();
        primary / (2. * (self.rail - 45.))
    }
    pub fn reset(&mut self) {
        self.plates.reset();
        self.sag = 0.;
        self.feedback = 0.;
        self.flux.reset();
        self.leakage.reset();
        self.inverter.tail.reset();
        self.inverter.last = self.inverter.idle;
        self.screen_sag = 0.;
        self.choke.reset();
    }
    pub fn flush(&mut self) {
        self.plates.flush();
        self.inverter.tail.flush();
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
    fn jcm_bias_and_closed_loop_gain_match_linear_analysis() {
        let mut amp = Power::default();
        amp.prepare(192000., false);
        // DC KCL with C7..C15 open and a 370 V inverter supply.
        let [a, b] = amp.inverter.idle;
        assert!((a - 0.00099075).abs() < 1e-8 && (b - 0.00086765).abs() < 1e-8);
        // Continuous-time nodal analysis, V3 linearized at that bias.
        // Magnitudes at the output grids, feedback junction and primary.
        for (hz, targets) in [
            (80., [11.220, 11.960, 0.6152, 0.16047]),
            (1000., [12.325, 13.121, 0.5567, 0.19167]),
            (3000., [14.332, 15.316, 0.4851, 0.21912]),
            (8000., [15.268, 16.771, 0.4449, 0.21039]),
        ] {
            amp.reset();
            let mut sum = [0.; 4];
            for t in 0..38400 {
                let y = amp.tick(0.001 * (TAU * hz * t as f64 / 192000.).sin());
                if t >= 19200 {
                    let nodes = [amp.plates.v[2], amp.plates.v[3], amp.inverter.tail.v[3], y];
                    for (s, v) in sum.iter_mut().zip(nodes) {
                        *s += v * v;
                    }
                }
            }
            for (s, target) in sum.into_iter().zip(targets) {
                let gain = (s / 9600.).sqrt() * 1000.;
                assert!(
                    (gain / target - 1.).abs() < 0.005,
                    "{hz} {gain} vs {target}"
                );
            }
        }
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
            if !recto {
                // C8 returns through the 1M grid network. Account for
                // the resulting common-mode tail after hard clipping.
                assert!(amp.sag < drop * 0.002);
                assert!(amp.screen_sag < 0.01);
                for _ in 0..7 {
                    drive(&mut amp, 400., 0.);
                }
            }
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

    // Continuous-time, closed-loop small-signal solution at 50k source
    // impedance. C31, C32, feedback node, normalized secondary.
    #[test]
    fn rectifier_phase_splitter_and_feedback_match_linear_analysis() {
        for (mode, refs) in [
            (
                Mode::Red,
                [
                    [25.34632, 24.73534, 0.159899, 0.392127],
                    [26.49563, 25.84940, 0.134667, 0.446030],
                    [26.22589, 25.54492, 0.134180, 0.426503],
                ],
            ),
            (
                Mode::Vintage,
                [
                    [9.32458, 9.12903, 0.759587, 0.144487],
                    [8.82003, 8.64216, 0.711310, 0.148795],
                    [9.18481, 8.97970, 0.711946, 0.149644],
                ],
            ),
            (
                Mode::Clean,
                [
                    [6.87487, 6.73419, 0.871213, 0.106555],
                    [5.57005, 5.47835, 0.817045, 0.094143],
                    [5.79968, 5.68876, 0.819483, 0.094644],
                ],
            ),
        ] {
            let mut amp = Power::default();
            amp.prepare(192000., true);
            amp.set_master_source(50000., mode, 0.5);
            for (hz, targets) in [80., 1000., 4000.].into_iter().zip(refs) {
                amp.reset();
                let mut sums = [0.; 4];
                for t in 0..38400 {
                    let out = amp.tick(1e-3 * (TAU * hz * t as f64 / 192000.).sin());
                    if t >= 19200 {
                        let nodes = [
                            amp.plates.v[2],
                            amp.plates.v[3],
                            amp.inverter.tail.v[3],
                            out,
                        ];
                        for (s, v) in sums.iter_mut().zip(nodes) {
                            *s += v * v;
                        }
                    }
                }
                for (s, target) in sums.into_iter().zip(targets) {
                    let measured = (s / 9600.).sqrt() * 1000.;
                    assert!(
                        (measured / target - 1.).abs() < 0.02,
                        "{mode:?} {hz} {measured} vs {target}"
                    );
                }
            }
        }
    }

    #[test]
    fn rectifier_grid_conduction_respects_both_plate_equations() {
        for mode in [Mode::Red, Mode::Vintage, Mode::Clean] {
            for source in [4000., 220000.] {
                let mut amp = Power::default();
                amp.prepare(192000., true);
                amp.set_master_source(source, mode, 0.5);
                for t in 0..4800 {
                    let x = 60. * (TAU * 400. * t as f64 / 192000.).sin();
                    assert!(amp.tick(x).is_finite());
                    let inv = &amp.inverter;
                    let v = inv.tail.v;
                    let ig = amp.master_current(x) - (v[1] - v[0]) * 1e-6;
                    let vk = v[0] + 470. * (inv.last[0] + inv.last[1] + ig);
                    let dc = 14700. * (inv.idle[0] + inv.idle[1]);
                    for (k, r) in [82000., 90000.].into_iter().enumerate() {
                        let vp = 422. - r * inv.idle[k] + amp.plates.v[k] - dc;
                        let e = (v[k + 1] - vk + (vp - vk) / 100.).max(0.);
                        assert!((0.00188 * e * e.sqrt() - inv.last[k]).abs() < 1e-7);
                    }
                }
            }
        }
    }
}
