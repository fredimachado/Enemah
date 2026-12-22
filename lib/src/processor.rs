use crate::alignment::Alignment;
use crate::compressor::Compressor;
use crate::double::SecondTake;
use crate::eq::{EqControls, OutputCuts};
use crate::filters::{Filter, Shape::*, approach, cascade};
use crate::gate::Gate;
use crate::input_eq::InputEq;
use crate::power::Power;
use crate::preamp::{Marshall, Mode, Panel, Recto, log_pot};
use soundor::prelude::*;

#[derive(Default, Copy, Clone)]
struct Controls {
    amp_cuts: [[f64; 2]; 2],
    mix_cuts: [f64; 2],
    compressor: f64,
    delay: [f64; 2],
    eq: [EqControls; 2],
    heads: [Panel; 2],
    inactive: Panel,
    fade: [f64; 2],
    jcm_send: f64,
    cabs: [f64; 2],
    enemah: [f64; 2],
    mix: [f64; 2],
    input: f64,
    output: f64,
    dry: f64,
}
fn db(db: f32) -> f64 {
    10f64.powf(db as f64 / 20.)
}
impl Controls {
    fn read(p: &Parameters) -> Self {
        let norm = |x: f32| x as f64 / 10.;
        let orange = Panel {
            mode: if p.orange_clean {
                Mode::Clean
            } else {
                Mode::Vintage
            },
            gain: norm(p.orange_gain),
            bass: norm(p.orange_bass),
            middle: norm(p.orange_mid),
            treble: norm(p.orange_treble),
            presence: norm(p.orange_presence),
            master: norm(p.orange_master),
        };
        let red = Panel {
            mode: Mode::Red,
            gain: norm(p.recto_gain),
            bass: norm(p.recto_bass),
            middle: norm(p.recto_mid),
            treble: norm(p.recto_treble),
            presence: norm(p.recto_presence),
            master: norm(p.recto_master),
        };
        let (a, inactive) = if p.recto_orange {
            (orange, red)
        } else {
            (red, orange)
        };
        let b = Panel {
            mode: if p.jcm_channel_a {
                Mode::Normal
            } else {
                Mode::Lead
            },
            gain: if p.jcm_channel_a {
                norm(p.jcm_gain_a)
            } else {
                norm(p.jcm_gain) * 0.5
            },
            bass: norm(p.jcm_bass),
            middle: norm(p.jcm_mid),
            treble: norm(p.jcm_treble),
            presence: norm(p.jcm_presence),
            master: norm(if p.jcm_channel_a {
                p.jcm_volume_a
            } else {
                p.jcm_master
            }),
        };
        let blend = p.blend as f64 / 100.;
        let (left, right) = match (p.recto_on, p.jcm_on) {
            (true, true) => (1. - blend, blend),
            (true, false) => (1., 0.),
            (false, true) => (0., 1.),
            (false, false) => (0., 0.),
        };
        Self {
            amp_cuts: [
                [p.recto_out_low_cut.into(), p.recto_out_high_cut.into()],
                [p.jcm_out_low_cut.into(), p.jcm_out_high_cut.into()],
            ],
            mix_cuts: [p.out_low_cut.into(), p.out_high_cut.into()],
            compressor: p.compressor.into(),
            delay: if p.align {
                [p.recto_delay.into(), p.jcm_delay.into()]
            } else {
                [0.; 2]
            },
            eq: EqControls::read(p),
            heads: [a, b],
            inactive,
            fade: [1.; 2],
            jcm_send: log_pot(b.master),
            cabs: [p.recto_cab.into(), p.jcm_cab.into()],
            enemah: [p.recto_enemah.into(), p.jcm_enemah.into()],
            mix: [left, if p.invert { -right } else { right }],
            input: db(p.input),
            output: db(p.output),
            dry: p.bypass.into(),
        }
    }
    fn orange_presence(&self) -> f64 {
        if self.heads[0].mode == Mode::Red {
            self.inactive.presence
        } else {
            self.heads[0].presence
        }
    }
    fn smooth(&mut self, target: &Self, k: f64) {
        // Alignment crossfades the old and new taps itself.
        self.delay = target.delay;
        self.amp_cuts = target.amp_cuts;
        self.mix_cuts = target.mix_cuts;
        let slide = |v: &mut f64, to: f64| {
            let d = to - *v;
            *v = if d.abs() < 1e-7 { to } else { *v + k * d };
        };
        slide(&mut self.compressor, target.compressor);
        slide(&mut self.input, target.input);
        slide(&mut self.output, target.output);
        slide(&mut self.dry, target.dry);
        if self.heads[0].mode == target.heads[0].mode {
            slide(&mut self.inactive.bass, target.inactive.bass);
            slide(&mut self.inactive.middle, target.inactive.middle);
            slide(&mut self.inactive.treble, target.inactive.treble);
            slide(&mut self.inactive.presence, target.inactive.presence);
        }
        for i in 0..2 {
            slide(&mut self.mix[i], target.mix[i]);
            slide(&mut self.cabs[i], target.cabs[i]);
            slide(&mut self.enemah[i], target.enemah[i]);

            let (p, q) = (&mut self.heads[i], target.heads[i]);
            // Fade just this head to zero before rerouting its switches.
            if p.mode != q.mode {
                self.fade[i] = (self.fade[i] - 2. * k).max(0.);
                if self.fade[i] == 0. {
                    *p = q;
                    if i == 1 {
                        self.jcm_send = target.jcm_send;
                    } else {
                        self.inactive = target.inactive;
                    }
                }
                continue;
            }
            self.fade[i] = (self.fade[i] + 2. * k).min(1.);
            if i == 1 {
                slide(&mut self.jcm_send, target.jcm_send);
            }
            slide(&mut p.gain, q.gain);
            slide(&mut p.bass, q.bass);
            slide(&mut p.middle, q.middle);
            slide(&mut p.treble, q.treble);
            slide(&mut p.presence, q.presence);
            slide(&mut p.master, q.master);
        }
    }
}

#[derive(Default)]
struct Branch {
    cuts: OutputCuts,
    power: Power,
    decimate: [Filter; 4],
    cabinet: Vec<Filter>,
    matched: [Filter; 19],
    matched_gain: f32,
}
impl Branch {
    fn prepare(&mut self, rate: f32, fast: f32, recto: bool, band: [Filter; 4]) {
        self.cuts.prepare(rate as f64);
        self.power.prepare(fast as f64, recto);
        self.decimate = band;
        // Allocate each cabinet's sections once, outside the audio callback.
        let section = |hz, q, shape| Filter::new(rate, hz, q, shape);
        // Two jointly fitted minimum-phase responses. The same
        // frequency grid lets us control their phase interaction in mono.
        // Hz, Q, Rectifier dB, JCM dB. See docs/cabinets.md.
        const BANDS: [(f64, f64, f64, f64); 17] = [
            (78., 3.5, -10.34, -1.79),
            (120., 2.1, 7.36, 7.70),
            (202., 1.7, -8.18, -8.34),
            (270., 1.55, -4.71, -4.25),
            (373., 2.1, -5.97, -5.64),
            (540., 2.2, -2.42, -3.87),
            (740., 2.45, 2.14, 0.75),
            (975., 3., -5.16, -5.79),
            (1230., 3.8, -1.77, -2.22),
            (1590., 4.1, -1.00, 0.02),
            (1950., 3.9, -4.16, -2.99),
            (2370., 3.8, 3.18, 3.93),
            (2900., 3.5, -2.73, 0.93),
            (3720., 3.3, 4.82, -0.14),
            (4640., 3.3, 8.03, 8.30),
            (6160., 2.65, -5.19, -3.85),
            (7900., 1.25, -4.97, -7.99),
        ];
        self.matched[0] = section(95., 0.76, High);
        self.matched[1] = section(4000., 0.76, Low);
        for (filter, (hz, q, a, b)) in self.matched[2..].iter_mut().zip(BANDS) {
            *filter = section(hz, q, Bell(if recto { a } else { b }));
        }
        self.matched_gain = db(if recto { -0.24 } else { 1.57 }) as f32;
        self.cabinet = if recto {
            vec![
                section(72., 0.8, High),
                section(95., 1.4, Bell(4.)),
                section(145., 1., Bell(2.)),
                section(430., 0.85, Bell(-4.)),
                section(2600., 1.3, Bell(3.)),
                section(3850., 2., Bell(-3.)),
                section(5150., 0.5412, Low),
                section(5150., 1.3066, Low),
            ]
        } else {
            // UK closed-back 4x12. Approximate the two cone breakup peaks
            // and intervening dip on Celestion's G12M plot. See docs/circuits.md.
            vec![
                section(78., 0.74, High),
                section(110., 1.35, Bell(4.5)),
                section(185., 1.1, Bell(2.)),
                section(350., 2.5, Bell(-2.)),
                section(860., 1.45, Bell(1.9)),
                section(1540., 2.2, Bell(-1.5)),
                section(2270., 2., Bell(5.1)),
                section(2740., 5., Bell(-3.)),
                section(3380., 1.8, Bell(5.5)),
                section(6780., 2.8, Bell(-5.)),
                section(4910., 0.5412, Low),
                section(4910., 1.3066, Low),
            ]
        };
    }
    fn reset(&mut self) {
        self.cuts.reset();
        self.power.reset();
        for f in self
            .decimate
            .iter_mut()
            .chain(&mut self.cabinet)
            .chain(&mut self.matched)
        {
            f.clear();
        }
    }
}

#[derive(Default)]
struct Rig {
    alignment: Alignment,
    inputs: [InputEq; 2],
    heads: [Branch; 2],
    recto: Recto,
    jcm: Marshall,
    prev: f32,
    images: [Filter; 4],
    factor: usize,
    set: [Panel; 2],
    phase: u8,
    inactive: Panel,
}
impl Rig {
    fn prepare(&mut self, rate: f32, c: &Controls) {
        self.alignment.prepare(rate as f64);
        self.factor = if rate < 64000. { 4 } else { 2 };
        let fs = rate * self.factor as f32;
        for eq in &mut self.inputs {
            eq.prepare(fs as f64);
        }
        self.set = c.heads;
        self.inactive = c.inactive;
        self.recto.prepare(fs as f64, self.set[0], c.inactive);
        self.jcm.prepare(fs as f64, self.set[1]);
        self.images = [0.5098, 0.6013, 0.9, 2.5629]
            .map(|q| Filter::new(fs, (rate as f64 * 0.34).min(16400.), q, Low));
        for (i, h) in self.heads.iter_mut().enumerate() {
            h.prepare(rate, fs, i == 0, self.images);
        }
        self.heads[0].power.set_master_source(
            self.recto.source_resistance(),
            c.heads[0].mode,
            c.orange_presence(),
        );
        self.reset();
    }
    fn reset(&mut self) {
        self.alignment.reset();
        for eq in &mut self.inputs {
            eq.rest();
        }
        self.recto.reset();
        self.jcm.reset();
        for f in &mut self.images {
            f.clear();
        }
        for h in &mut self.heads {
            h.reset();
        }
        self.prev = 0.;
        self.phase = 0;
    }
    fn amp_outputs(&mut self, input: f32, c: &Controls) -> [f64; 2] {
        for (eq, setting) in self.inputs.iter_mut().zip(&c.eq) {
            eq.refresh(setting, self.phase == 0);
        }
        let change_a = self.set[0].mode != c.heads[0].mode;
        let change_b = self.set[1].mode != c.heads[1].mode;
        if self.phase == 0 || change_a || change_b {
            if self.set[0] != c.heads[0] || self.inactive != c.inactive {
                self.inactive = c.inactive;
                self.recto.set(c.heads[0], c.inactive);
                self.heads[0].power.set_master_source(
                    self.recto.source_resistance(),
                    c.heads[0].mode,
                    c.orange_presence(),
                );
            }
            if self.set[1] != c.heads[1] {
                self.jcm.set(c.heads[1]);
            }
            if change_a {
                self.recto.reset();
                self.heads[0].reset();
            }
            if change_b {
                self.jcm.reset();
                self.heads[1].reset();
            }
            self.set = c.heads;
            self.recto.flush();
            self.jcm.flush();
            for h in &mut self.heads {
                h.power.flush();
            }
        }
        self.phase = (self.phase + 1) % 16;
        let step = (input - self.prev) / self.factor as f32;
        let mut out = [0f32; 2];
        for k in 1..=self.factor {
            let x = 1.5 * cascade(&mut self.images, self.prev + k as f32 * step) as f64;
            let a = self.recto.tick(self.inputs[0].process(x, &c.eq[0]));
            let b =
                (self.jcm.tick(self.inputs[1].process(x, &c.eq[1])) * c.jcm_send).clamp(-13., 13.);
            for (i, drive) in [a, b].into_iter().enumerate() {
                let h = &mut self.heads[i];
                let y = h.power.tick(drive);
                if i == 0 {
                    self.recto.load_master(h.power.master_current(a));
                }
                // Match the two heads' output levels for the blend. The
                // fixed calibration sits outside the transformer feedback.
                let level = if i == 0 { 1. } else { 2. };
                out[i] = cascade(&mut h.decimate, (y * level) as f32);
            }
        }
        self.prev = input;
        let mut post_cab = [0.; 2];
        for (i, y) in out.into_iter().enumerate() {
            // Keep both filters warm through bypass and automation.
            let h = &mut self.heads[i];
            let stock = cascade(&mut h.cabinet, y);
            let matched = cascade(&mut h.matched, y) * h.matched_gain;
            let speaker = stock + c.enemah[i] as f32 * (matched - stock);
            let signal = y as f64 + c.cabs[i] * (speaker - y) as f64;
            post_cab[i] = h.cuts.tick(c.amp_cuts[i], signal);
        }
        post_cab
    }

    fn tick(&mut self, input: f32, c: &Controls) -> f64 {
        let post_cab = self.amp_outputs(input, c);
        let aligned = self.alignment.tick(post_cab, c.delay);
        let mix = c.fade[0] * c.mix[0] * aligned[0] + c.fade[1] * c.mix[1] * aligned[1];
        let wet = mix * 0.32;
        if !wet.is_finite() {
            self.reset();
            return 0.;
        }
        wet
    }
}

// Fixed 10 ms probe, rendered only by the editor's controller. This rig
// shares no filters, tube state or samples with the live processor.
pub(crate) fn amp_responses(params: &Parameters) -> Vec<f32> {
    const RATE: f32 = 48000.;
    let c = Controls::read(params);
    let mut rig = Rig::default();
    rig.prepare(RATE, &c);
    // Rate followed by interleaved A/B, before alignment, polarity and blend.
    let mut data = Vec::with_capacity(961);
    data.push(RATE);
    for i in 0..480 {
        let pulse = if i == 0 { 0.0001 * c.input as f32 } else { 0. };
        data.extend(rig.amp_outputs(pulse, &c).map(|x| x as f32));
    }
    data
}

#[derive(Default)]
pub struct PluginProcessor {
    gates: [Gate; 3],
    calibration_id: u32,
    raw_peak: f32,
    cuts: [OutputCuts; 2],
    compressors: [Compressor; 2],
    rigs: [Rig; 2],
    // Centish generates the second DI before either nonlinear stage.
    extra: SecondTake,
    second: Rig,
    double: f32,
    spread: f32,
    routing_smooth: f32,
    stereo: bool,
    controls: Controls,
    first: bool,
    smooth: f64,
    peaks: [f32; 2],
    decay: f32,
}

impl PluginProcessor {
    fn frame(&mut self, left: f32, right: f32, stereo_out: bool, threshold: f32) -> [f32; 2] {
        let c = &self.controls;
        let blend = self.double as f64;
        let gain = c.input as f32;
        // Keep detectors warm across Double fades. Both takes share one gated DI.
        let mono = self.gates[0].tick(0.5 * (left + right) * gain, threshold);
        let (direct_l, direct_r) = if self.stereo {
            (
                self.gates[1].tick(left * gain, threshold),
                self.gates[2].tick(right * gain, threshold),
            )
        } else {
            (mono, mono)
        };
        // Preserve independent stereo processing at Double=0. With
        // Double on, use Centish's mono source for both performances.
        let direct = if self.stereo {
            (1. - self.double) * direct_l + self.double * mono
        } else {
            mono
        };
        let one = self.rigs[0].tick(direct, c);
        // Advance the ring even when the second rig sleeps. Reset a rig
        // just once on the way to sleep so it can't replay stale charge.
        let other = self.extra.tick(mono, self.spread);
        let two = if self.double > 0. {
            self.second.tick(other, c)
        } else {
            0.
        };
        let (a, b) = if stereo_out {
            let plain = if self.stereo && self.double < 1. {
                self.rigs[1].tick(direct_r, c)
            } else {
                one
            };
            let power = (1. - 2. * blend * (1. - blend)).sqrt();
            (one, ((1. - blend) * plain + blend * two) / power)
        } else {
            let sum = (1. - blend) * one + blend * (one + two) * std::f64::consts::FRAC_1_SQRT_2;
            (sum, sum)
        };
        let a = self.cuts[0].tick(c.mix_cuts, a);
        let b = self.cuts[1].tick(c.mix_cuts, b);
        // Each Double take keeps its own pick transient and recovery.
        let output = |comp: &mut Compressor, wet: f64, dry: f32| {
            let gain = comp.gain(wet, c.compressor);
            ((wet * gain * c.output).clamp(-1., 1.) * (1. - c.dry) + dry as f64 * c.dry) as f32
        };
        [
            output(&mut self.compressors[0], a, left),
            output(&mut self.compressors[1], b, right),
        ]
    }
}

impl Processor for PluginProcessor {
    fn prepare(&mut self, ctx: &PrepareContext) {
        for gate in &mut self.gates {
            gate.prepare(ctx.sample_rate as f32);
        }
        for cuts in &mut self.cuts {
            cuts.prepare(ctx.sample_rate);
        }
        for comp in &mut self.compressors {
            comp.prepare(ctx.sample_rate as f32);
        }
        self.stereo = ctx.layout.main_input_channels() == 2;
        self.controls = Controls::read(ctx.params);
        self.smooth = approach(ctx.sample_rate as f32, 0.005) as f64;
        self.decay = 1. - approach(ctx.sample_rate as f32, 0.16);
        self.routing_smooth = approach(ctx.sample_rate as f32, 0.006);
        self.spread = ctx.params.spread / 1000.;
        self.extra.prepare(ctx.sample_rate as f32, self.spread);
        self.second.prepare(ctx.sample_rate as f32, &self.controls);
        for rig in self.rigs.iter_mut().take(1 + self.stereo as usize) {
            rig.prepare(ctx.sample_rate as f32, &self.controls);
        }
        self.reset();
    }
    fn reset(&mut self) {
        for gate in &mut self.gates {
            gate.reset();
        }
        for cuts in &mut self.cuts {
            cuts.reset();
        }
        for comp in &mut self.compressors {
            comp.reset();
        }
        self.first = true;
        self.extra.reset(self.spread);
        self.second.reset();
        self.peaks = [0.; 2];
        for rig in &mut self.rigs {
            rig.reset();
        }
    }
    fn process(&mut self, ctx: &mut ProcessContext) {
        let mut channels = ctx.audio.channels();
        let Some(l) = channels.next() else {
            return;
        };
        let mut r = channels.next();
        let target = Controls::read(ctx.params);
        let double = f32::from(ctx.params.double);
        let threshold = if ctx.params.gate <= -90. {
            0.
        } else {
            db(ctx.params.gate) as f32
        };
        let request = ctx
            .resources
            .calibration_request
            .get()
            .and_then(|v| v.first())
            .copied()
            .unwrap_or(0);
        if request != self.calibration_id {
            self.calibration_id = request;
            self.raw_peak = 0.;
        }
        let spread = ctx.params.spread / 1000.;
        let clean = |x: f32| {
            if x.is_finite() {
                x.clamp(-64., 64.)
            } else {
                0.
            }
        };
        for (i, left) in l.iter_mut().enumerate() {
            if self.first {
                self.controls = target;
                self.double = double;
                self.spread = spread;
                self.extra.reset(spread);
                self.first = false;
            } else {
                self.controls.smooth(&target, self.smooth);
                for (current, goal) in self.controls.eq.iter_mut().zip(&target.eq) {
                    current.slide(goal, self.routing_smooth);
                }
                let step = |v: f32, t: f32| {
                    let next = v + self.routing_smooth * (t - v);
                    // At high rates a step can round back to v before
                    // reaching the threshold. Finish the fade in that case.
                    if next == v || (t - v).abs() < 1e-5 {
                        t
                    } else {
                        next
                    }
                };
                self.spread = step(self.spread, spread);
                let old = self.double;
                self.double = step(old, double);
                if self.double == 0. && old != 0. {
                    self.second.reset();
                }
                if self.stereo && self.double == 1. && old != 1. {
                    self.rigs[1].reset();
                }
            }
            self.peaks = self.peaks.map(|v| (v * self.decay).max(1e-8));
            let dry_l = clean(*left);
            let dry_r = if self.stereo {
                r.as_ref().map_or(dry_l, |v| clean(v[i]))
            } else {
                dry_l
            };
            let raw = dry_l.abs().max(dry_r.abs());
            if request != 0 {
                self.raw_peak = self.raw_peak.max(raw);
            }
            let [a, b] = self.frame(dry_l, dry_r, r.is_some(), threshold);
            self.peaks[0] = self.peaks[0].max(raw * self.controls.input as f32);
            self.peaks[1] = self.peaks[1].max(a.abs().max(b.abs()));
            *left = a;
            if let Some(right) = r.as_mut() {
                right[i] = b;
            }
        }
        let gain = if self.stereo && self.double < 0.5 {
            self.gates[1].gain().max(self.gates[2].gain())
        } else {
            self.gates[0].gain()
        };
        ctx.streams.gate_gain.publish(gain);
        if request != 0
            && let [id, peak, ..] = ctx.streams.calibration.buffer_mut()
        {
            *id = request as f32;
            *peak = self.raw_peak;
            ctx.streams.calibration.commit(2);
        }
        ctx.streams
            .input_peak
            .publish(20. * self.peaks[0].max(1e-6).log10());
        ctx.streams
            .output_peak
            .publish(20. * self.peaks[1].max(1e-6).log10());
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::f64::consts::TAU;

    #[test]
    fn centish_second_take_drives_an_independent_complete_rig() {
        use soundor::testing::TestProcessor;
        for (rate, spread) in [(44100., 3.), (48000., 6.), (96000., 13.), (192000., 20.)] {
            let make = |double, block| {
                TestProcessor::<PluginProcessor>::new()
                    .named_layout("guitar")
                    .sample_rate(rate)
                    .block_size(block)
                    .parameter("double", double)
                    .parameter("spread", spread)
                    .parameter("rectoEnemah", 1.)
                    .parameter("jcmEnemah", 1.)
                    .parameter("jcmChannelA", 1.)
                    .parameter("blend", 40.)
                    .build()
            };
            let mut take = SecondTake::default();
            let seconds = spread as f32 / 1000.;
            take.prepare(rate as f32, seconds);
            let input: Vec<_> = (0..6400).map(|i| 0.1 * (i as f32 * 0.07).sin()).collect();
            let other: Vec<_> = input.iter().map(|x| take.tick(*x, seconds)).collect();
            let mut p = make(1., 127);
            let y = p.process(&[&input]);
            assert_eq!(y[0], make(0., 512).process(&[&input])[0]);
            assert_eq!(y[1], make(0., 512).process(&[&other])[0]);
            assert_ne!(y[0], y[1]);
            assert_eq!(y, make(1., 1).process(&[&input]));
            p.reset();
            assert_eq!(y, p.process(&[&input]));
        }
    }

    #[test]
    fn uk_cab_has_two_upper_mid_peaks_and_a_steep_top_end() {
        for rate in [44100., 48000., 96000., 192000.] {
            let mut branch = Branch::default();
            branch.prepare(rate, rate * 2., false, [Filter::default(); 4]);
            // Measure steady-state gain over an integer number of cycles.
            let mut gain = |hz: f64| {
                branch.reset();
                let frames = rate as usize / 10;
                let mut energy = 0.;
                for i in 0..2 * frames {
                    let x = (TAU * hz * i as f64 / rate as f64).sin() as f32;
                    let y = cascade(&mut branch.cabinet, x) as f64;
                    if i >= frames {
                        energy += y * y;
                    }
                }
                10. * (2. * energy / frames as f64).log10()
            };
            let dip = gain(2740.);
            assert!(gain(2270.) > dip + 1.5);
            assert!(gain(3380.) > dip + 1.5);
            assert!(gain(860.) > gain(350.) + 2.);
            assert!(gain(6800.) < -12.);
        }
    }

    #[test]
    fn enemah_resonance_midrange_and_rolloff_survive_rate_changes() {
        for rate in [44100., 48000., 96000., 192000.] {
            for recto in [true, false] {
                let mut branch = Branch::default();
                branch.prepare(rate, rate * 2., recto, [Filter::default(); 4]);
                let mut gain = |hz: f64| {
                    branch.reset();
                    let frames = rate as usize / 10;
                    let mut power = 0.;
                    for i in 0..2 * frames {
                        let x = (TAU * hz * i as f64 / rate as f64).sin() as f32;
                        let y = cascade(&mut branch.matched, x) * branch.matched_gain;
                        if i >= frames {
                            power += f64::from(y).powi(2);
                        }
                    }
                    10. * (2. * power / frames as f64).log10()
                };
                assert!(gain(120.) > gain(250.) + 10.);
                assert!(gain(740.) > gain(990.) + 2.);
                let edge = gain(2900.) - gain(3720.);
                if recto {
                    assert!(edge < -3.);
                } else {
                    assert!(edge > 1.);
                }
                assert!(gain(8000.) < -15.);
            }
        }
    }
}
