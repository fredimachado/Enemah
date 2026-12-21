//! Component positions follow the RP-1F and JMP52-02 drawings linked in docs/circuits.md.
//! Node voltages exclude DC. A grid's current also loads the previous plate network.
use crate::network::{EXT, GND, Net};
use crate::triode::{Curve, Triode, grid};

pub fn log_pot(x: f64) -> f64 {
    (81_f64.powf(x) - 1.) / 80.
}

#[derive(Default, Clone, Copy, PartialEq)]
pub struct Panel {
    pub gain: f64,
    pub bass: f64,
    pub middle: f64,
    pub treble: f64,
    pub presence: f64,
    pub master: f64,
}

fn valve(fs: f64, b: f64, ra: f64, rk: f64, ck: f64, load: f64) -> Triode {
    let mut t = Triode::default();
    t.prepare(Curve::shared(), b, ra, 0.45);
    t.set_cathode(rk, ck, 0., fs);
    t.set_load(load);
    t.reset();
    t
}

// The follower grid sits on the preceding plate. Its cathode drives the stack
// through the follower's estimated output resistance (included in the network).
#[derive(Default, Clone, Copy)]
struct Follower {
    driver: Triode,
    buffer: Triode,
    idle: f64,
}
impl Follower {
    fn prepare(&mut self, fs: f64, b: f64, ra: f64, rk: f64, ck: f64) {
        self.driver = valve(fs, b, ra, rk, ck, ra);
        self.buffer = valve(fs, b, 1., 100e3, 0., 1.);
        self.buffer.tick(self.driver.plate, 0., 0.);
        self.idle = self.buffer.cathode;
    }
    fn tick(&mut self, (v, i): (f64, f64)) -> f64 {
        self.driver.tick(v, 0., i);
        self.buffer.tick(self.driver.plate, 0., 0.);
        self.buffer.cathode - self.idle
    }
    fn reset(&mut self) {
        self.driver.reset();
        self.buffer.reset();
    }
}

#[derive(Default)]
pub struct Recto {
    first: Triode,
    second: Triode,
    cold: Triode,
    pair: Follower,
    gain: Net<5, 4>,
    coupling: Net<3, 2>,
    clip: Net<3, 3>,
    tone: Net<7, 4>,
    currents: [f64; 3],
    rate: f64,
}
type Grid = (f64, f64);
fn stage<const N: usize, const C: usize>(
    t: &mut Triode,
    n: &mut Net<N, C>,
    (v, i): Grid,
    k: f64,
    last: &mut f64,
) -> Grid {
    let g = N - 1;
    n.open(0.);
    let plate = t.tick(v, n.idle(0) - n.z(0, g) * *last, i);
    let next = grid(n.idle(g) - n.z(g, 0) * plate, n.z(g, g), k);
    n.close(0., [(0, plate), (g, next.1)]);
    *last = next.1;
    next
}
impl Recto {
    pub fn prepare(&mut self, fs: f64, p: Panel) {
        self.rate = fs;
        self.set(p);
        self.first = valve(fs, 395., 220e3, 1800., 1e-6, self.gain.z(0, 0));
        let n = &mut self.coupling;
        n.begin(fs);
        n.resistor(0, GND, 100e3);
        n.capacitor(0, 0, 1, 20e-9);
        n.resistor(1, 2, 470e3);
        n.resistor(2, GND, 1e6);
        n.capacitor(1, 2, GND, 35e-12);
        n.finish();
        self.second = valve(fs, 400., 100e3, 1800., 1e-6, n.z(0, 0));
        let n = &mut self.clip;
        n.begin(fs);
        n.resistor(0, GND, 100e3);
        n.capacitor(0, 0, GND, 1e-9);
        n.capacitor(1, 0, 1, 20e-9);
        n.resistor(1, GND, 330e3);
        n.resistor(1, 2, 220e3);
        n.capacitor(2, 2, GND, 90e-12);
        n.finish();
        self.cold = valve(fs, 400., 100e3, 39e3, 0., n.z(0, 0));
        self.pair.prepare(fs, 415., 220e3, 1800., 1e-6);
    }
    pub fn set(&mut self, p: Panel) {
        let n = &mut self.gain;
        n.begin(self.rate);
        n.resistor(0, GND, 220e3);
        n.capacitor(0, 0, 1, 20e-9);
        n.resistor(1, GND, 2.2e6);
        n.resistor(1, 2, 2.2e6);
        // LDR4 is lit for RD NORM (RP-1F switching table, sheet 6).
        n.resistor(1, 2, 680e3);
        n.capacitor(1, 1, 2, 82e-12 + 2e-9);
        let gain = log_pot(p.gain);
        n.resistor(2, 3, 1. + 1e6 * (1. - gain));
        n.resistor(3, GND, 1. + 1e6 * gain);
        n.capacitor(2, 2, 3, 1e-9);
        n.resistor(3, 4, 470e3);
        n.capacitor(3, 4, GND, 20e-12);
        n.finish();
        // The bias solve is only needed when the gain network changes.
        if self.first.plate != 0. {
            self.first.set_load(n.z(0, 0));
        }
        let n = &mut self.tone;
        n.begin(self.rate);
        n.resistor(EXT, 0, 700.);
        n.resistor(0, 1, 47e3);
        n.capacitor(0, 0, 2, 680e-12);
        n.capacitor(1, 1, 3, 20e-9);
        n.capacitor(2, 1, 4, 20e-9);
        n.resistor(2, 5, 1. + 250e3 * (1. - log_pot(p.treble)));
        n.resistor(5, 3, 1. + 250e3 * log_pot(p.treble));
        n.resistor(3, 4, 1. + 1e6 * log_pot(p.bass) + 25e3 * (1. - p.middle));
        n.resistor(4, GND, 1. + 25e3 * p.middle);
        n.resistor(5, GND, 1e6);
        n.capacitor(3, 5, 6, 3e-9);
        n.resistor(6, GND, 23e3 + 25e3 * p.presence);
        // The master wiper scales this signal in Rig. C28 is the input
        // coupling capacitor of the phase inverter, counted there only.
        n.finish();
    }
    pub fn tick(&mut self, x: f64) -> f64 {
        let mut g = grid(x, 20e3, self.first.cathode);
        g = stage(
            &mut self.first,
            &mut self.gain,
            g,
            self.second.cathode,
            &mut self.currents[0],
        );
        g = stage(
            &mut self.second,
            &mut self.coupling,
            g,
            self.cold.cathode,
            &mut self.currents[1],
        );
        g = stage(
            &mut self.cold,
            &mut self.clip,
            g,
            self.pair.driver.cathode,
            &mut self.currents[2],
        );
        let x = self.pair.tick(g);
        self.tone.open(x);
        self.tone.close(x, []);
        self.tone.v[5]
    }
    pub fn reset(&mut self) {
        self.first.reset();
        self.second.reset();
        self.cold.reset();
        self.pair.reset();
        self.currents = [0.; 3];
        self.gain.reset();
        self.coupling.reset();
        self.clip.reset();
        self.tone.reset();
    }
    pub fn flush(&mut self) {
        self.first.flush();
        self.second.flush();
        self.cold.flush();
        self.pair.driver.flush();
        self.gain.flush();
        self.coupling.flush();
        self.clip.flush();
        self.tone.flush();
    }
}
// A trapezoidal RC section. The same capacitor voltage is kept when R changes.
#[derive(Default, Clone, Copy)]
pub(crate) struct Rc {
    a: f64,
    v: f64,
}
impl Rc {
    pub fn set(&mut self, fs: f64, r: f64, c: f64) {
        self.a = 1. / (1. + 2. * fs * r * c);
    }
    pub fn low(&mut self, x: f64) -> f64 {
        let step = self.a * (x - self.v);
        let y = self.v + step;
        self.v += 2. * step;
        if self.v.abs() < 1e-24 {
            self.v = 0.;
        }
        y
    }
    pub fn high(&mut self, x: f64) -> f64 {
        x - self.low(x)
    }
    pub fn reset(&mut self) {
        self.v = 0.;
    }
}

// BR2 conducts through two bridge diodes and D10 in either direction.
// Solve x = v + R*Is*(exp(v/(3*n*Vt))-1) in current space, without exp overflow.
fn bridge(x: f64, r: f64) -> f64 {
    const VT: f64 = 0.135;
    let ris = r * 2e-8;
    let a = x.abs();
    let mut drop = (a - 1.35).max(0.);
    for _ in 0..10 {
        let v = VT * (drop / ris).ln_1p();
        drop += (a - drop - v) * (drop + ris) / (drop + ris + VT);
    }
    (a - drop).copysign(x)
}

// IC1b and IC6b. The inverting pin sees a series RC to 'source' and
// parallel RC to the output. Solve KCL again with the output pinned
// when a rail is reached. Neither capacitor sees the unlimited gain.
#[derive(Default)]
struct GainStage {
    input_g: f64,
    input_z: f64,
    feedback_z: f64,
    feedback_g: f64,
    input_history: f64,
    feedback_history: f64,
}
impl GainStage {
    fn prepare(&mut self, fs: f64, r: f64, c: f64, parallel_c: f64) {
        self.input_z = 1. / (2. * fs * c);
        self.input_g = 1. / (r + self.input_z);
        self.feedback_g = 2. * fs * parallel_c;
    }
    fn set(&mut self, r: f64) {
        self.feedback_z = r / (1. + r * self.feedback_g);
        if r == 0. {
            self.feedback_history = 0.;
        }
    }
    fn tick(&mut self, plus: f64, source: f64) -> f64 {
        let u = source - self.input_history;
        let gain = self.feedback_z * self.input_g;
        let ideal = plus + gain * (plus - u) + self.feedback_z * self.feedback_history;
        let out = ideal.clamp(-13., 13.);
        let minus = plus + (out - ideal) / (1. + gain);
        self.input_history += 2. * self.input_z * self.input_g * (u - minus);
        self.feedback_history = 2. * self.feedback_g * (out - minus) - self.feedback_history;
        out
    }
    fn reset(&mut self) {
        self.input_history = 0.;
        self.feedback_history = 0.;
    }
}

#[derive(Default)]
pub struct Marshall {
    rate: f64,
    front: Net<2, 2>,
    input_stage: GainStage,
    boost_stage: GainStage,
    eq: Rc,
    boost: Net<7, 4>,
    clip: Vec<f64>,
    pair: Follower,
    tone: Net<9, 5>,
    send: Rc,
    return_filter: Rc,
    presence: Triode,
    mixer: Net<7, 5>,
    recovery: Triode,

    master_filter: Rc,
}
impl Marshall {
    pub fn prepare(&mut self, fs: f64, p: Panel) {
        self.rate = fs;
        let n = &mut self.front;
        n.begin(fs);
        n.resistor(EXT, 0, 10e3);
        n.capacitor(0, 0, GND, 100e-12);
        n.capacitor(1, 0, 1, 100e-9);
        n.resistor(1, GND, 1e6);
        n.finish();
        self.input_stage.prepare(fs, 4700., 47e-9, 470e-12);
        self.input_stage.set(100e3);
        self.boost_stage.prepare(fs, 10e3, 220e-9, 220e-12);
        self.eq.set(fs, 10e3, 100e-12);
        // IC4b boost pre-EQ, including the bridged capacitors C1 and C10.
        let n = &mut self.boost;
        n.begin(fs);
        n.capacitor(3, EXT, 5, 220e-9);
        n.resistor(5, 6, 4700.);
        n.capacitor(0, 6, 0, 4.7e-9);
        n.resistor(0, 4, 10e3);
        n.resistor(4, GND, 100e3);
        n.resistor(4, 1, 10e3);
        n.resistor(1, 2, 100e3);
        n.resistor(2, GND, 4700.);
        n.resistor(6, 3, 4700.);
        n.capacitor(1, 3, 1, 220e-9);
        n.capacitor(2, 3, 2, 220e-9);
        n.finish();
        // Effective resistance at BR2 includes the load of the pre-EQ.
        // 4 mV resolution up to 32 V, well beyond either op-amp supply.
        self.clip = (0..=8192)
            .map(|i| bridge(i as f64 / 256., n.z(6, 6)))
            .collect();
        self.pair.prepare(fs, 325., 150e3, 1500., 0.);
        // Both jacks empty: ring normals connect BL to R11 on sheet 1.
        // VR1a + R1 load C13. IC5a is an inverting virtual earth.
        self.send.set(fs, 1. / (1. / 13300. + 1. / 220e3), 10e-6);
        self.return_filter.set(fs, 100e3, 47e-12);
        let n = &mut self.mixer;
        n.begin(fs);
        // V2a plate (3), C14, dry junction (4), R20 to V2b grid (2).
        n.resistor(3, GND, 100e3);
        n.capacitor(2, 3, 4, 47e-9);
        n.resistor(4, 2, 2.2e6);
        // Passive loading at the split only. No wet signal path.
        n.resistor(4, 5, 470e3);
        n.capacitor(3, 5, 6, 220e-9);
        n.resistor(6, GND, 220e3);
        n.capacitor(4, 6, GND, 1e-9);
        n.resistor(2, GND, 680e3 + 220e3);
        n.resistor(2, GND, 220e3);
        // V2b plate (0), C15, R47 to IC8b and R22 feedback.
        n.resistor(0, GND, 100e3);
        n.capacitor(0, 0, 1, 100e-9);
        n.resistor(1, GND, 220e3);
        n.resistor(1, 2, 470e3);
        n.capacitor(1, 2, GND, 65e-12);
        n.finish();
        self.presence = valve(fs, 325., 100e3, 2200., 220e-9, n.z(3, 3));
        self.recovery = valve(fs, 325., 100e3, 1200., 0., n.z(0, 0));
        self.set(p);
    }
    pub fn set(&mut self, p: Panel) {
        self.boost_stage.set(1e6 * log_pot(p.gain));
        self.master_filter
            .set(self.rate, 1e6 * log_pot(p.master), 22e-12);
        self.presence
            .set_cathode(2200., 220e-9, 470. + 10e3 * (1. - p.presence), self.rate);
        let n = &mut self.tone;
        n.begin(self.rate);
        // IC4b to R39, R1 and V1a grid (7). V1b is a Norton source at 6.
        n.resistor(EXT, 7, 68e3); // R39 is on the normal channel.
        n.resistor(7, 0, 220e3);
        n.resistor(6, GND, 800.);
        n.capacitor(3, 6, 0, 100e-9);
        n.capacitor(4, 7, 8, 22e-12); // C2 follows the moving cathode
        n.resistor(8, GND, 1500.);
        n.resistor(0, 1, 33e3);
        n.capacitor(0, 0, 2, 470e-12);
        n.capacitor(1, 1, 3, 22e-9);
        n.capacitor(2, 1, 4, 22e-9);
        n.resistor(2, 5, 1. + 220e3 * (1. - p.treble));
        n.resistor(5, 3, 1. + 220e3 * p.treble);
        n.resistor(3, 4, 1. + 1e6 * log_pot(p.bass) + 22e3 * (1. - p.middle));
        n.resistor(4, GND, 1. + 22e3 * p.middle);
        n.resistor(5, GND, 940e3);
        n.finish();
    }
    pub fn tick(&mut self, x: f64) -> f64 {
        let (_, drive) = self.front_end(x);
        self.after_gain(drive).1
    }
    fn front_end(&mut self, x: f64) -> (f64, f64) {
        self.front.open(x);
        self.front.close(x, []);
        let x = self.input_stage.tick(self.front.v[1], 0.);
        (x, self.boost_stage.tick(0., x))
    }
    fn after_gain(&mut self, x: f64) -> (f64, f64) {
        let n = &mut self.boost;
        n.open(x);
        let open = n.idle(6);
        let position = (open.abs() * 256.).min(8191.);
        let j = position as usize;
        let clipped = self.clip[j] + (position - j as f64) * (self.clip[j + 1] - self.clip[j]);
        n.close(x, [(6, (open - clipped.copysign(open)) / n.z(6, 6))]);
        let x = n.v[4] + (10. / 22.) * self.eq.low(n.v[4]);
        // R13 feeds the tone stack input back to V1a. Solve the grid
        // voltage against the nonlinear follower before committing C11.
        let n = &mut self.tone;
        n.open(x);
        let beta = n.z(7, 6) / 800.;
        let step = 1. / (1. + 40. * beta);
        let mut v = n.idle(7) * step;
        let mut plate = 0.;
        let mut cap = 0.;
        for _ in 0..4 {
            let mut pair = self.pair;
            plate = pair.driver.tick(v, 0., cap);
            pair.buffer.tick(pair.driver.plate, 0., 0.);
            let y = pair.buffer.cathode - pair.idle;
            let vk = n.idle(8) + n.z(8, 6) * y / 800. + n.z(8, 8) * plate;
            cap = vk / 1500. - plate;
            v += step * (n.idle(7) + beta * y + n.z(7, 8) * plate - v);
        }
        let y = self.pair.tick((v, cap));
        n.close(x, [(6, -y / 800.), (8, -plate)]);
        let wiper = n.v[5];
        let x = self.dry_return(wiper);
        let (v, i) = grid(x, 1e3, self.presence.cathode);
        let n = &mut self.mixer;
        n.open(0.);
        let a = self.presence.tick(v, n.idle(3), i);
        let grid_open = n.idle(2) - n.z(2, 3) * a;
        let plate_open = n.idle(0) - n.z(0, 3) * a;
        let mut v = grid_open;
        for _ in 0..5 {
            let mut trial = self.recovery;
            let plate = trial.tick(v, plate_open, 0.);
            let error = v + n.z(2, 0) * plate - grid_open;
            v -= error / (1. + 0.00046 * n.z(2, 0));
        }
        let (v, i) = grid(v, n.z(2, 2), self.recovery.cathode);
        let plate = self.recovery.tick(v, plate_open, i);
        n.close(0., [(0, plate), (2, i), (3, a)]);
        (x, -self.master_filter.low(n.v[1]) * (1e6 / 220e3))
    }
    fn dry_return(&mut self, wiper: f64) -> f64 {
        let send = self.send.high((0.5 * wiper).clamp(-13., 13.));
        (-100. / 220. * self.return_filter.low(send)).clamp(-13., 13.)
    }
    pub fn reset(&mut self) {
        self.front.reset();
        self.input_stage.reset();
        self.boost_stage.reset();
        self.eq.reset();
        self.boost.reset();
        self.pair.reset();
        self.tone.reset();
        self.send.reset();
        self.presence.reset();
        self.mixer.reset();
        self.recovery.reset();
        self.return_filter.reset();
        self.master_filter.reset();
    }
    pub fn flush(&mut self) {
        self.front.flush();
        self.boost.flush();
        self.tone.flush();
        self.mixer.flush();
        self.presence.flush();
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    // Independent phasor calculations for JMP52-02. All pots centered,
    // VR2 = 100k. Small enough to keep the bridge in its linear region.
    #[test]
    fn jcm_small_signal_nodes_follow_the_dry_schematic() {
        let mut amp = Marshall::default();
        let p = Panel {
            gain: 0.5,
            bass: 0.5,
            middle: 0.5,
            treble: 0.5,
            presence: 0.5,
            master: 0.5,
        };
        amp.prepare(192000., p);
        for (hz, targets) in [
            (100., [3.2114, 26.017, 15.389, 10.028, 0.5885, 0.22725]),
            (1000., [17.329, 171.21, 111.64, 59.952, 0.3581, 0.22717]),
            (4000., [14.169, 123.98, 78.936, 55.279, 0.5595, 0.22570]),
        ] {
            amp.reset();
            let mut sum = [0.; 11];
            let mut inverting = 0.;
            for t in 0..38400 {
                let input = 1e-5 * (std::f64::consts::TAU * hz * t as f64 / 192000.).sin();
                let (first, second) = amp.front_end(input);
                let (ret, master) = amp.after_gain(second);
                let out = master * log_pot(p.master);
                if t >= 19200 {
                    let signal = [
                        input,
                        first,
                        second,
                        amp.boost.v[6],
                        amp.boost.v[4],
                        amp.tone.v[0],
                        amp.tone.v[5],
                        ret,
                        amp.mixer.v[3],
                        amp.mixer.v[1],
                        out,
                    ];
                    inverting += ret * signal[6];
                    for (s, v) in sum.iter_mut().zip(signal) {
                        *s += v * v;
                    }
                }
            }
            let gain = |a: usize, b: usize| (sum[a] / sum[b]).sqrt();
            for ((a, b), target) in [(1, 0), (2, 0), (3, 0), (4, 0), (6, 5), (7, 6)]
                .into_iter()
                .zip(targets)
            {
                let measured = gain(a, b);
                assert!(
                    (measured / target - 1.).abs() < 0.006,
                    "{hz} node {a} {measured} vs {target}"
                );
            }
            assert!(inverting < 0.);
            assert!((3.8..4.8).contains(&gain(5, 4)));
            assert!((20. ..40.).contains(&gain(8, 7)));
            assert!((0.17..0.22).contains(&gain(9, 8)));
            assert!((gain(10, 9) - 100. / 220.).abs() < 0.002);
        }
    }

    #[test]
    fn clipped_boost_recovers_with_the_actual_feedback_charge() {
        let mut stage = GainStage::default();
        stage.prepare(192000., 10e3, 220e-9, 220e-12);
        stage.set(1e6);
        for _ in 0..4 {
            stage.tick(0., 2.);
        }
        for _ in 4..192 {
            assert_eq!(stage.tick(0., 2.), -13.);
        }
        // An unlimited hidden 100x amplifier would stay pinned after release.
        assert_eq!(stage.tick(0., 0.), -13.);
        assert!((stage.tick(0., 0.) + 12.375).abs() < 0.001);
        for _ in 0..8 {
            stage.tick(0., -2.);
        }
        assert_eq!(stage.tick(0., -2.), 13.);
    }

    #[test]
    fn bridge_follows_the_three_diode_law() {
        for i in 0..1300 {
            let x = i as f64 / 100.;
            let y = bridge(x, 4700.);
            let current = 2e-8 * (y / 0.135).exp_m1();
            assert!((x - y - 4700. * current).abs() < 1e-6, "{x} {y}");
            assert_eq!(-y, bridge(-x, 4700.));
        }
    }
    #[test]
    fn jcm_feedback_holds_the_valve_grid_below_the_diode_swing() {
        let mut amp = Marshall::default();
        let p = Panel {
            gain: 0.8,
            bass: 0.5,
            treble: 0.5,
            middle: 0.5,
            presence: 0.5,
            master: 0.5,
        };
        amp.prepare(192000., p);
        let mut clip = 0_f64;
        let mut grid = 0_f64;
        for i in 0..19200 {
            amp.tick((std::f64::consts::TAU * 440. * i as f64 / 192000.).sin());
            clip = clip.max(amp.boost.v[6].abs());
            grid = grid.max(amp.tone.v[7].abs());
        }
        assert!(
            clip > 1. && clip < 2.2 && grid < 0.35 && grid > 0.03,
            "{clip} {grid}"
        );
    }
}
