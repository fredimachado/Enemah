//! Component positions follow the RP-1F and JMP52-02 drawings linked in docs/circuits.md.
//! Node voltages exclude DC. A grid's current also loads the previous plate network.
use crate::network::{EXT, GND, Net};
use crate::triode::{Curve, Triode, grid};

pub fn log_pot(x: f64) -> f64 {
    (81_f64.powf(x) - 1.) / 80.
}

#[derive(Default, Clone, Copy, PartialEq, Debug)]
pub enum Mode {
    #[default]
    Red,
    Vintage,
    Clean,
    Lead,
    Normal,
}

#[derive(Default, Clone, Copy, PartialEq)]
pub struct Panel {
    pub mode: Mode,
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
    tone: Net<15, 9>,
    clean: bool,
    master: f64,
    follower: f64,
    rate: f64,
}
type Grid = (f64, f64);
fn stage<const N: usize, const C: usize>(
    t: &mut Triode,
    n: &mut Net<N, C>,
    (v, i): Grid,
    k: f64,
) -> Grid {
    let g = N - 1;
    n.open(0.);
    // A positive grid pulls down the driving plate through the coupling
    // network. Re-evaluate that plate before storing capacitor currents.
    let mut drawn = 0.;
    let mut trial = *t;
    let mut plate = trial.tick(v, n.idle(0), i);
    let mut next = grid(n.idle(g) - n.z(g, 0) * plate, n.z(g, g), k);
    for _ in 0..4 {
        if (next.1 - drawn).abs() < 1e-11 {
            break;
        }
        drawn = next.1;
        trial = *t;
        plate = trial.tick(v, n.idle(0) - n.z(0, g) * drawn, i);
        next = grid(n.idle(g) - n.z(g, 0) * plate, n.z(g, g), k);
    }
    *t = trial;
    n.close(0., [(0, plate), (g, next.1)]);
    next
}
impl Recto {
    pub fn prepare(&mut self, fs: f64, p: Panel, inactive: Panel) {
        self.rate = fs;
        self.set(p, inactive);
        self.first = valve(fs, 402., 220e3, 1800., 1e-6, self.gain.z(0, 0));
        let n = &mut self.coupling;
        n.begin(fs);
        n.resistor(0, GND, 100e3);
        n.capacitor(0, 0, 1, 20e-9);
        n.resistor(1, 2, 470e3);
        n.resistor(2, GND, 1e6);
        n.capacitor(1, 2, GND, 8e-12); // low gain of the unbypassed cold stage
        n.finish();
        self.second = valve(fs, 406., 100e3, 1800., 1e-6, n.z(0, 0));
        let n = &mut self.clip;
        n.begin(fs);
        n.resistor(0, GND, 100e3);
        n.capacitor(0, 0, GND, 1e-9);
        n.capacitor(1, 0, 1, 20e-9);
        n.resistor(1, GND, 330e3);
        n.resistor(1, 2, 220e3);
        n.capacitor(2, 2, GND, 125e-12); // estimated V3a input including Miller effect
        n.finish();
        self.cold = valve(fs, 406., 100e3, 39e3, 0., n.z(0, 0));
        self.pair.prepare(fs, 422., 220e3, 1800., 1e-6);
        self.cathodes(p.mode == Mode::Clean);
    }
    fn cathodes(&mut self, clean: bool) {
        // LDR3, LDR3b and LDR10 short the 47k bypass resistors in high gain.
        for t in [&mut self.first, &mut self.second, &mut self.pair.driver] {
            t.set_cathode(1800., 1e-6, if clean { 47e3 } else { 0. }, self.rate);
            t.reset();
        }
        self.pair.buffer.tick(self.pair.driver.plate, 0., 0.);
        self.pair.idle = self.pair.buffer.cathode;
        self.clean = clean;
    }
    pub fn set(&mut self, p: Panel, inactive: Panel) {
        let clean = p.mode == Mode::Clean;
        let red = p.mode == Mode::Red;
        if clean != self.clean && self.first.plate != 0. {
            self.cathodes(clean);
        }
        let n = &mut self.gain;
        n.begin(self.rate);
        n.resistor(0, GND, 220e3);
        n.capacitor(0, 0, 1, 20e-9);
        n.resistor(1, GND, 2.2e6);
        n.resistor(1, 2, 2.2e6);
        // LDR4 disconnects both R110 and C9 in Orange Clean.
        if !clean {
            n.resistor(1, 2, 680e3);
        }
        n.capacitor(1, 1, 2, 82e-12 + if clean { 0. } else { 2e-9 });
        // Mesa 592794. The two-channel parts list and the Rev F
        // correction agree on 250k. Fit 5% travel at the midpoint.
        let gain = (361_f64.powf(p.gain) - 1.) / 360.;
        n.resistor(2, 3, 1. + 250e3 * (1. - gain));
        n.resistor(3, GND, 1. + 250e3 * gain);
        n.capacitor(2, 2, 3, 1e-9);
        n.resistor(3, 4, 470e3);
        n.capacitor(3, 4, GND, 20e-12 + 95e-12); // C12 plus estimated V2a input
        n.finish();
        // The bias solve is only needed when the gain network changes.
        if self.first.plate != 0. {
            self.first.set_load(n.z(0, 0));
        }
        let n = &mut self.tone;
        n.begin(self.rate);
        n.resistor(EXT, 0, 700.);
        // LDR8/9 connect V3b directly to one input. The other tone
        // stack remains a load through the 1M link between the inputs.
        n.resistor(0, 8, 1e6);
        for (offset, cap, panel, is_red) in [(0, 0, p, red), (8, 5, inactive, !red)] {
            let [input, slope, top, bass, mid, wiper, bleed] = std::array::from_fn(|i| offset + i);
            n.resistor(input, slope, 47e3);
            n.capacitor(cap, input, top, if is_red { 680e-12 } else { 500e-12 });
            n.capacitor(cap + 1, slope, bass, 20e-9);
            n.capacitor(cap + 2, slope, mid, 20e-9);
            n.resistor(top, wiper, 1. + 250e3 * (1. - panel.treble));
            n.resistor(wiper, bass, 1. + 250e3 * panel.treble);
            n.resistor(
                bass,
                mid,
                1. + 1e6 * log_pot(panel.bass) + 25e3 * (1. - panel.middle),
            );
            n.resistor(mid, GND, 1. + 25e3 * panel.middle);
            // LDR7 shorts the 10k in Orange. Orange Presence itself
            // sits on the inverter tail, even with LDR19 open.
            n.capacitor(cap + 3, wiper, bleed, 3e-9);
            let extra = if is_red {
                100e3 * panel.presence
            } else if red {
                10e3
            } else {
                0.
            };
            n.resistor(bleed, GND, 22e3 + extra);
        }
        // Open master wiper on the unselected channel.
        n.resistor(13, GND, 1e6);
        // Master wiper at LDR14 or LDR15. LDR16 bridges its upper
        // segment in Clean. C28 and the actual grid load live in Power.
        self.master = if red {
            log_pot(p.master)
        } else {
            (16_f64.powf(p.master) - 1.) / 15.
        };
        n.resistor(5, 7, 1. + 1e6 * (1. - self.master));
        n.resistor(7, GND, 1. + 1e6 * self.master);
        if clean {
            n.resistor(5, 7, 62e3);
        }
        n.capacitor(4, 5, 7, if clean { 82e-12 } else { 0. });
        n.finish();
    }
    pub fn source_resistance(&self) -> f64 {
        self.tone.z(7, 7)
    }
    pub fn tick(&mut self, x: f64) -> f64 {
        // R211 is the 1M shunt at the jack. Assume a low impedance DI.
        const Z_IN: f64 = 1. / (1. / 1e3 + 1. / 1e6);
        let mut g = grid(x * (Z_IN / 1e3), Z_IN, self.first.cathode);
        g = stage(&mut self.first, &mut self.gain, g, self.second.cathode);
        g = stage(&mut self.second, &mut self.coupling, g, self.cold.cathode);
        g = stage(&mut self.cold, &mut self.clip, g, self.pair.driver.cathode);
        self.follower = self.pair.tick(g);
        self.tone.open(self.follower);
        if self.master == 0. {
            0.
        } else {
            self.tone.idle(7)
        }
    }
    pub fn load_master(&mut self, amps: f64) {
        self.tone.close(self.follower, [(7, amps)]);
    }
    pub fn reset(&mut self) {
        self.first.reset();
        self.second.reset();
        self.cold.reset();
        self.pair.reset();
        self.follower = 0.;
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

// JMP52-02 channel A. IC4a holds the VR1 wiper at virtual ground.
// C34 is across the input side, C33 across the feedback side. The
// two series LED pairs return on opposite sides of R39.
#[derive(Default)]
struct Normal {
    input: Net<2, 2>,
    cap_g: f64,
    feedback_z: f64,
    history: f64,
}
impl Normal {
    fn set(&mut self, fs: f64, gain: f64) {
        let n = &mut self.input;
        n.begin(fs);
        n.capacitor(0, EXT, 0, 47e-9);
        n.resistor(0, GND, 22e3);
        n.resistor(0, 1, 12e3);
        n.resistor(1, GND, 1. + 220e3 * (1. - gain));
        n.capacitor(1, 1, GND, 1e-9);
        n.finish();
        self.cap_g = 2. * fs * 47e-12;
        let r = 1. + 220e3 * gain;
        self.feedback_z = r / (1. + r * self.cap_g);
    }
    fn tick(&mut self, x: f64) -> f64 {
        self.input.open(x);
        self.input.close(x, []);
        let i = (self.input.v[0] - self.input.v[1]) / 12e3;
        let z = self.feedback_z;
        let mut node = z * (self.history - i);
        // A quadratic forward-current fit for two red LEDs in series.
        let led = |volts: f64, r: f64| {
            let v = (volts - 2.8).max(0.);
            let u = 2. * v / (1. + (1. + 4. * r * 0.002 * v).sqrt());
            0.002 * u * u
        };
        let ratio = 1. + 2200. / 100e3;
        node += z * led(-node, z);
        let open = ratio * node - 2200. * i;
        let output_z = ratio * z + 2200.;
        let current = led(open, output_z);
        node -= z * current;
        self.history = 2. * self.cap_g * node - self.history;
        (open - output_z * current).clamp(-13., 13.)
    }
    fn reset(&mut self) {
        self.history = 0.;
        self.input.reset();
    }
}
#[derive(Default)]
pub struct Marshall {
    normal: Normal,
    channel_a: bool,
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
        self.channel_a = p.mode == Mode::Normal;
        if self.channel_a {
            self.input_stage.prepare(self.rate, 15e3, 100e-9, 22e-12);
            self.normal.set(self.rate, p.gain);
        } else {
            self.input_stage.prepare(self.rate, 4700., 47e-9, 470e-12);
            self.boost_stage.set(1e6 * log_pot(p.gain));
        }
        self.input_stage.set(100e3);
        self.master_filter
            .set(self.rate, 1e6 * log_pot(p.master), 22e-12);
        self.presence
            .set_cathode(2200., 220e-9, 470. + 10e3 * (1. - p.presence), self.rate);
        let n = &mut self.tone;
        n.begin(self.rate);
        // Selected IC4 output through R1 to the V1a grid (7). V1b is a Norton source at 6.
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
        (
            x,
            if self.channel_a {
                self.normal.tick(x)
            } else {
                self.boost_stage.tick(0., x)
            },
        )
    }
    fn after_gain(&mut self, x: f64) -> (f64, f64) {
        let x = if self.channel_a {
            x
        } else {
            let n = &mut self.boost;
            n.open(x);
            let open = n.idle(6);
            let position = (open.abs() * 256.).min(8191.);
            let j = position as usize;
            let clipped = self.clip[j] + (position - j as f64) * (self.clip[j + 1] - self.clip[j]);
            n.close(x, [(6, (open - clipped.copysign(open)) / n.z(6, 6))]);
            n.v[4] + (10. / 22.) * self.eq.low(n.v[4])
        };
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
        self.normal.reset();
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
        self.normal.input.flush();
        if self.normal.history.abs() < 1e-24 {
            self.normal.history = 0.;
        }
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
            mode: Mode::Lead,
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
            mode: Mode::Lead,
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

    fn centered(mode: Mode) -> Panel {
        Panel {
            mode,
            gain: 0.5,
            bass: 0.5,
            middle: 0.5,
            treble: 0.5,
            presence: 0.5,
            master: 0.5,
        }
    }

    #[test]
    fn normal_gain_tracks_ic1_and_ic4_with_the_leds_off() {
        let mut amp = Marshall::default();
        amp.prepare(192000., centered(Mode::Normal));
        for (hz, first, second) in [
            (80., 4.68490, 1.77140),
            (1000., 7.62515, 8.40217),
            (4000., 7.65380, 19.88499),
        ] {
            amp.reset();
            let mut sums = [0.; 3];
            for t in 0..38400 {
                let (a, b) =
                    amp.front_end(1e-5 * (std::f64::consts::TAU * hz * t as f64 / 192000.).sin());
                if t >= 19200 {
                    for (s, v) in sums.iter_mut().zip([amp.front.v[1], a, b]) {
                        *s += v * v;
                    }
                }
            }
            for (s, target) in [(sums[1], first), (sums[2], second)] {
                let measured = (s / sums[0]).sqrt();
                assert!(
                    (measured / target - 1.).abs() < 0.006,
                    "{hz} {measured} vs {target}"
                );
            }
        }
    }

    // Continuous-time nodal analysis. Probe each plate-to-grid transfer
    // separately, then the tone stack and unloaded master from V3b.
    #[test]
    fn rectifier_networks_follow_the_selected_ldr_states() {
        for (mode, refs) in [
            (
                Mode::Red,
                [
                    (0.016918, 0.046727),
                    (0.054696, 0.020488),
                    (0.115595, 0.029375),
                ],
            ),
            (
                Mode::Vintage,
                [
                    (0.016918, 0.093840),
                    (0.054696, 0.028172),
                    (0.115595, 0.029845),
                ],
            ),
            (
                Mode::Clean,
                [
                    (0.005085, 0.260850),
                    (0.007373, 0.101578),
                    (0.014066, 0.110693),
                ],
            ),
        ] {
            let mut amp = Recto::default();
            amp.prepare(
                192000.,
                centered(mode),
                centered(if mode == Mode::Red {
                    Mode::Vintage
                } else {
                    Mode::Red
                }),
            );
            for ((hz, cold, driver), (gain, tone)) in [
                (80., 0.678594, 0.951881),
                (1000., 0.680048, 0.979148),
                (4000., 0.678745, 0.819140),
            ]
            .into_iter()
            .zip(refs)
            {
                amp.reset();
                let mut sums = [(0_f64, 0_f64); 8];
                for t in 0..38400 {
                    let (sin, cos) = (std::f64::consts::TAU * hz * t as f64 / 192000.).sin_cos();
                    let v = amp.tick(1e-5 * sin);
                    amp.load_master(0.);
                    if t >= 19200 {
                        let nodes = [
                            amp.gain.v[4],
                            amp.gain.v[0],
                            amp.coupling.v[2],
                            amp.coupling.v[0],
                            amp.clip.v[2],
                            amp.clip.v[0],
                            v,
                            amp.follower,
                        ];
                        for ((a, b), v) in sums.iter_mut().zip(nodes) {
                            *a += v * sin;
                            *b += v * cos;
                        }
                    }
                }
                let amps = sums.map(|(a, b)| a.hypot(b));
                for (pair, target) in amps
                    .as_chunks::<2>()
                    .0
                    .iter()
                    .zip([gain, cold, driver, tone])
                {
                    let measured = pair[0] / pair[1];
                    assert!(
                        (measured / target - 1.).abs() < 0.01,
                        "{mode:?} {hz} {measured} vs {target}"
                    );
                }
            }
        }
    }
}
