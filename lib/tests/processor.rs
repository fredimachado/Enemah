use plugin::PluginProcessor;
use soundor::testing::TestProcessor;
use std::f32::consts::TAU;

fn riff(n: usize) -> Vec<f32> {
    (0..n)
        .map(|i| {
            let t = TAU * i as f32 / 48000.;
            0.13 * (t * 110.).sin() + 0.08 * (t * 164.81).sin() + 0.04 * (t * 880.).sin()
        })
        .collect()
}

fn render(x: &[f32], args: &[(&str, f64)]) -> Vec<f32> {
    let mut builder = TestProcessor::<PluginProcessor>::new()
        .named_layout("mono")
        .sample_rate(48000.);
    for &(k, v) in args {
        builder = builder.parameter(k, v);
    }
    builder.build().process(&[x]).remove(0)
}
fn rms(x: &[f32]) -> f32 {
    (x.iter().map(|v| v * v).sum::<f32>() / x.len() as f32).sqrt()
}

#[test]
fn gate_follows_trim_before_the_amps_and_both_double_takes_but_never_bypass() {
    let x: Vec<_> = riff(8192).iter().map(|s| s * 0.01).collect();
    for double in [0., 1.] {
        let run = |input, bypass| {
            TestProcessor::<PluginProcessor>::new()
                .named_layout("guitar")
                .parameter("double", double)
                .parameter("input", input)
                .parameter("bypass", bypass)
                .parameter("gate", -40.)
                .build()
                .process(&[&x])
        };
        for output in run(0., 0.) {
            assert!(rms(&output) < 1e-7);
        }
        for output in run(18., 0.) {
            assert!(rms(&output) > 1e-4);
        }
        for output in run(0., 1.) {
            assert_eq!(output, x);
        }
    }
    let stereo = TestProcessor::<PluginProcessor>::new()
        .named_layout("stereo")
        .parameter("gate", -40.)
        .build()
        .process(&[&riff(x.len()), &x]);
    assert!(rms(&stereo[0]) > 1e-4);
    assert!(rms(&stereo[1]) < 1e-7);
}

#[test]
fn parallel_mix_is_the_weighted_sum_of_two_complete_independent_rigs() {
    let x = riff(4096);
    let a = render(&x, &[("jcmOn", 0.), ("blend", 100.)]);
    let b = render(&x, &[("rectoOn", 0.), ("blend", 0.)]);
    assert_eq!(
        a,
        render(&x, &[("blend", 0.), ("jcmGain", 20.), ("jcmCab", 0.)])
    );
    assert_eq!(
        b,
        render(&x, &[("blend", 100.), ("rectoGain", 10.), ("rectoCab", 0.)])
    );
    assert!(rms(&a) > 0.02 && rms(&b) > 0.02);
    let xy = a.iter().zip(&b).map(|(x, y)| x * y).sum::<f32>();
    assert!(xy > 0., "opposite dominant polarity");
    for polarity in [0., 1.] {
        let mix = render(&x, &[("blend", 37.), ("invert", polarity)]);
        for i in 0..x.len() {
            let expected = 0.63 * a[i] + (1. - 2. * polarity as f32) * 0.37 * b[i];
            assert!((mix[i] - expected).abs() < 1e-6);
        }
    }
    assert_eq!(
        render(&x, &[("rectoOn", 0.), ("jcmOn", 0.)]),
        vec![0.; x.len()]
    );
}

#[test]
fn align_delays_each_cab_before_blending_on_both_takes() {
    let x = riff(6400);
    let run = |blend, enabled, a, b| {
        let mut plugin = TestProcessor::<PluginProcessor>::new()
            .named_layout("guitar")
            .sample_rate(48000.)
            .block_size(127)
            .parameter("double", 1.)
            .parameter("blend", blend)
            .parameter("align", enabled)
            .parameter("rectoDelay", a)
            .parameter("jcmDelay", b)
            .build();
        plugin.process(&[&x])
    };
    let dry = run(50., 0., 0., 0.);
    assert_eq!(dry, run(50., 0., 0.123, 2.9));
    assert_eq!(dry, run(50., 1., 0., 0.));
    let mix = run(50., 1., 0.5, 3.);
    let a = run(0., 0., 0., 0.);
    let b = run(100., 0., 0., 0.);
    for ch in 0..2 {
        for (i, &y) in mix[ch].iter().enumerate() {
            let recto = if i < 24 { 0. } else { a[ch][i - 24] };
            let jcm = if i < 144 { 0. } else { b[ch][i - 144] };
            assert!((y - 0.5 * (recto + jcm)).abs() < 1e-6);
        }
    }
}

#[test]
fn input_eq_follows_the_head_on_both_takes_with_or_without_double() {
    let x = riff(6000);
    for double in [0., 1.] {
        for (blend, own, other) in [(0., "rectoInEq", "jcmInEq"), (100., "jcmInEq", "rectoInEq")] {
            let run = |enable: &str, amount| {
                TestProcessor::<PluginProcessor>::new()
                    .named_layout("guitar")
                    .sample_rate(48000.)
                    .parameter("double", double)
                    .parameter("blend", blend)
                    .parameter("rectoInLowCut", 440.)
                    .parameter("jcmInLowCut", 440.)
                    .parameter(enable, amount)
                    .build()
                    .process(&[&x])
            };
            let clean = run(own, 0.);
            assert_eq!(clean, run(other, 1.));
            let changed = run(own, 1.);
            for ch in 0..2 {
                assert!(
                    clean[ch]
                        .iter()
                        .zip(&changed[ch])
                        .any(|(a, b)| (a - b).abs() > 0.01)
                );
            }
            if double == 0. {
                assert_eq!(changed[0], changed[1]);
            }
        }
    }
}

#[test]
fn head_cuts_are_independent_before_alignment_and_blend() {
    let x = riff(6144);
    for double in [0., 1.] {
        let run = |blend, cuts: &[(&str, f64)]| {
            let mut builder = TestProcessor::<PluginProcessor>::new()
                .named_layout("guitar")
                .sample_rate(48000.)
                .parameter("double", double)
                .parameter("blend", blend);
            for &(id, hz) in cuts {
                builder = builder.parameter(id, hz);
            }
            builder.build().process(&[&x])
        };
        for (blend, low, high) in [
            (0., "rectoOutLowCut", "rectoOutHighCut"),
            (100., "jcmOutLowCut", "jcmOutHighCut"),
        ] {
            for (param, hz, shared) in [(low, 380., "outLowCut"), (high, 1750., "outHighCut")] {
                let cut = run(blend, &[(param, hz)]);
                let mix = run(blend, &[(shared, hz)]);
                assert_eq!(cut, mix);
                assert_ne!(cut, run(blend, &[]));
                assert_eq!(run(100. - blend, &[]), run(100. - blend, &[(param, hz)]));
            }
        }
    }
}

#[test]
fn output_cuts_filter_the_blend_and_leave_dry_bypass_alone() {
    let x = riff(6400);
    let cuts = [("outLowCut", 400.), ("outHighCut", 2200.)];
    let a = render(&x, &[cuts[0], cuts[1], ("blend", 0.)]);
    let b = render(&x, &[cuts[0], cuts[1], ("blend", 100.)]);
    let mix = render(&x, &cuts);
    for i in 0..x.len() {
        assert!((mix[i] - 0.5 * (a[i] + b[i])).abs() < 1e-6);
    }
    for cut in cuts {
        assert!(rms(&mix) < rms(&render(&x, &[cut])));
    }
    assert_eq!(x, render(&x, &[cuts[0], cuts[1], ("bypass", 1.)]));
}

#[test]
fn bypass_is_dry_and_output_trim_is_linear_after_the_amps() {
    let x = riff(2048);
    assert_eq!(
        render(&x, &[("bypass", 1.), ("input", 20.), ("output", -36.)]),
        x
    );
    let a = render(&x, &[]);
    let b = render(&x, &[("output", -20.)]);
    assert!((rms(&b) / rms(&a) - 0.1).abs() < 1e-5);
}

#[test]
fn double_respects_the_host_layout_and_dry_bypass() {
    let x = riff(5120);
    let make = |layout, bypass| {
        TestProcessor::<PluginProcessor>::new()
            .named_layout(layout)
            .sample_rate(48000.)
            .parameter("double", 1.)
            .parameter("bypass", bypass)
            .parameter("output", -6.)
            .build()
    };
    let stereo = make("guitar", 0.).process(&[&x]);
    let mono = make("mono", 0.).process(&[&x]);
    for (i, y) in mono[0].iter().enumerate() {
        let expected = (stereo[0][i] + stereo[1][i]) * std::f32::consts::FRAC_1_SQRT_2;
        assert!((y - expected).abs() < 1e-6);
    }
    assert_eq!(stereo, make("stereo", 0.).process(&[&x, &x]));
    let muted = vec![0.; x.len()];
    let dry = make("stereo", 1.).process(&[&x, &muted]);
    assert_eq!(dry[0], x);
    assert_eq!(dry[1], muted);
    let mut p = make("guitar", 0.);
    p.process(&[&x]);
    p.set_parameter("double", 0.);
    let off = p.process(&[&x]);
    assert_eq!(&off[0][4000..], &off[1][4000..]);
}

#[test]
fn every_panel_control_changes_its_signal_and_zero_master_mutes() {
    let x = riff(4096);
    for (key, mix) in [("recto", 0.), ("jcm", 100.)] {
        // The JCM Gain and Master IDs control the lead channel.
        let base = render(&x, &[("blend", mix), ("jcmChannelA", 0.)]);
        for knob in ["Gain", "Bass", "Mid", "Treble", "Presence", "Master", "Cab"] {
            let id = format!("{key}{knob}");
            let y = render(&x, &[("blend", mix), ("jcmChannelA", 0.), (&id, 0.)]);
            assert!(
                y.iter().zip(&base).any(|(a, b)| (a - b).abs() > 0.001),
                "{id}"
            );
            if knob == "Master" {
                assert_eq!(rms(&y), 0.);
            }
        }
    }
}

#[test]
fn dry_amps_return_to_silence_after_a_burst() {
    let mut burst = riff(4800);
    burst.resize(52800, 0.);
    for (mix, orange, clean, a) in [
        (0., 0., 0., 0.),
        (0., 1., 0., 0.),
        (0., 1., 1., 0.),
        (100., 0., 0., 0.),
        (100., 0., 0., 1.),
    ] {
        let out = render(
            &burst,
            &[
                ("blend", mix),
                ("rectoOrange", orange),
                ("orangeClean", clean),
                ("jcmChannelA", a),
            ],
        );
        assert!(rms(&out[..4800]) > 0.01);
        assert!(
            rms(&out[28800..]) < 1e-5,
            "{mix} tail {}",
            rms(&out[28800..])
        );
    }
}

#[test]
fn channels_reset_block_boundaries_and_extremes() {
    let x = riff(3003);
    for rate in [44100., 48000., 96000., 192000.] {
        let make = |block| {
            TestProcessor::<PluginProcessor>::new()
                .named_layout("stereo")
                .sample_rate(rate)
                .block_size(block)
                .build()
        };
        let mut p = make(127);
        p.process_silence(0);
        let silence = vec![0.; x.len()];
        let y = p.process(&[&x, &silence]);
        assert_eq!(y[1], silence);
        assert_eq!(y, make(1).process(&[&x, &silence]));
        p.reset();
        assert_eq!(y, p.process(&[&x, &silence]));
        for max in [true, false] {
            p.set_parameter("jcmChannelA", 0.);
            for side in ["recto", "jcm"] {
                for knob in ["Gain", "Bass", "Mid", "Treble", "Presence", "Master"] {
                    let id = format!("{side}{knob}");
                    let full = if id == "jcmGain" { 20. } else { 10. };
                    p.set_parameter(&id, if max { full } else { 0. });
                }
            }
            p.set_parameter("input", if max { 24. } else { -24. });
            p.set_parameter("output", if max { 12. } else { -36. });
            let hard: Vec<_> = (0..10000)
                .map(|i| if i % 300 < 150 { 1. } else { -1. })
                .collect();
            let y = p.process(&[&hard, &hard]);
            assert!(y.iter().flatten().all(|v| v.is_finite() && v.abs() <= 1.));
            if max {
                assert!(rms(&y[0]) > 0.04);
            }
        }
    }
    let mut mono = TestProcessor::<PluginProcessor>::new()
        .named_layout("guitar")
        .build();
    let mix = mono.process(&[x]);
    assert_eq!(mix[0], mix[1]);
}

#[test]
fn channel_controls_are_routed_before_the_cabinets() {
    let x = riff(2048);
    let orange = [("rectoOrange", 1.), ("blend", 0.), ("rectoCab", 0.)];
    let normal = [("jcmChannelA", 1.), ("blend", 100.), ("jcmCab", 0.)];
    let mut vintage = Vec::new();
    for clean in [0., 1.] {
        let mut args = orange.to_vec();
        args.push(("orangeClean", clean));
        let base = render(&x, &args);
        assert!(rms(&base) > 0.001);
        if clean == 0. {
            vintage = base.clone();
        } else {
            assert_ne!(base, vintage);
        }
        for key in [
            "orangeGain",
            "orangeBass",
            "orangeTreble",
            "orangeMid",
            "orangePresence",
            "orangeMaster",
        ] {
            args.push((key, 0.));
            let other = render(&x, &args);
            args.pop();
            assert!(
                base.iter().zip(&other).any(|(x, y)| (x - y).abs() > 1e-5),
                "{key} clean={clean}"
            );
            if key == "orangeMaster" {
                assert_eq!(rms(&other), 0.);
            }
        }
        args.extend([("rectoMaster", 0.), ("rectoGain", 0.)]);
        assert_eq!(base, render(&x, &args));
    }
    let mut args = normal.to_vec();
    let base = render(&x, &args);
    assert!(rms(&base) > 0.001);
    for key in [
        "jcmGainA",
        "jcmBass",
        "jcmMid",
        "jcmTreble",
        "jcmPresence",
        "jcmVolumeA",
    ] {
        args.push((key, 0.));
        let other = render(&x, &args);
        args.pop();
        assert!(
            base.iter().zip(&other).any(|(x, y)| (x - y).abs() > 1e-5),
            "{key}"
        );
        if key == "jcmVolumeA" {
            assert_eq!(rms(&other), 0.);
        }
    }
    args.extend([("jcmGain", 0.), ("jcmMaster", 0.)]);
    assert_eq!(base, render(&x, &args));
    assert_eq!(render(&x, &[]), render(&x, &[("jcmChannelA", 1.)]));
    assert_eq!(
        render(&x, &[("jcmChannelA", 0.)]),
        render(
            &x,
            &[
                ("jcmChannelA", 0.),
                ("orangeClean", 1.),
                ("orangeMaster", 0.),
                ("jcmGainA", 0.),
                ("jcmVolumeA", 0.)
            ]
        )
    );
}

#[test]
fn enemah_cabs_switch_independently_and_sum_in_mono() {
    let x = riff(2048);
    for (blend, voice, other, cab) in [
        (0., "rectoEnemah", "jcmEnemah", "rectoCab"),
        (100., "jcmEnemah", "rectoEnemah", "jcmCab"),
    ] {
        let stock = render(&x, &[("blend", blend)]);
        assert_eq!(stock, render(&x, &[("blend", blend), (other, 1.)]));
        let matched = render(&x, &[("blend", blend), (voice, 1.)]);
        assert!(
            matched
                .iter()
                .zip(&stock)
                .any(|(a, b)| (a - b).abs() > 0.01)
        );
        assert_eq!(
            render(&x, &[("blend", blend), (cab, 0.)]),
            render(&x, &[("blend", blend), (cab, 0.), (voice, 1.)])
        );
    }
    for rate in [44100., 48000., 96000., 192000.] {
        let make = |blend, block| {
            TestProcessor::<PluginProcessor>::new()
                .named_layout("guitar")
                .sample_rate(rate)
                .block_size(block)
                .parameter("rectoEnemah", 1.)
                .parameter("jcmEnemah", 1.)
                .parameter("rectoGain", 9.)
                .parameter("jcmChannelA", 1.)
                .parameter("jcmGainA", 10.)
                .parameter("jcmVolumeA", 4.)
                .parameter("blend", blend)
                .build()
        };
        let mut p = make(40., 127);
        let y = p.process(&[&x]);
        assert_eq!(y[0], y[1]);
        assert_eq!(y, make(40., 1).process(&[&x]));
        let a = make(0., 512).process(&[&x]);
        let b = make(100., 512).process(&[&x]);
        assert!(rms(&y[0]) > 0.005);
        for i in 0..x.len() {
            assert!((y[0][i] - 0.6 * a[0][i] - 0.4 * b[0][i]).abs() < 1e-6);
        }
        p.reset();
        assert_eq!(y, p.process(&[&x]));
    }
}

#[test]
fn compression_follows_each_double_take_and_preserves_dry_bypass() {
    let x = riff(8192);
    let make = |block, enabled| {
        TestProcessor::<PluginProcessor>::new()
            .named_layout("guitar")
            .sample_rate(48000.)
            .block_size(block)
            .parameter("double", 1.)
            .parameter("compressor", enabled)
            .parameter("output", -12.)
            .build()
    };
    let plain = make(97, 0.).process(&[&x]);
    let mut p = make(128, 1.);
    let wet = p.process(&[&x]);
    assert_ne!(wet, plain);
    assert!((0..x.len()).any(|i| {
        let cross = wet[0][i] * plain[1][i] - wet[1][i] * plain[0][i];
        cross.abs() > 1e-7
    }));
    assert_eq!(wet, make(1, 1.).process(&[&x]));
    p.reset();
    assert_eq!(wet, p.process(&[&x]));
    assert_eq!(x, render(&x, &[("compressor", 1.), ("bypass", 1.)]));
}

#[test]
fn compression_on_one_channel_cannot_duck_the_other() {
    let x = riff(8192);
    let quiet: Vec<_> = x.iter().map(|v| v * 0.01).collect();
    for rate in [44100., 48000., 96000.] {
        let process = |left: &[f32], right: &[f32]| {
            TestProcessor::<PluginProcessor>::new()
                .named_layout("stereo")
                .sample_rate(rate)
                .block_size(97)
                .parameter("double", 0.)
                .parameter("compressor", 1.)
                .build()
                .process(&[left, right])
        };
        let both = process(&quiet, &quiet);
        assert!(rms(&both[0]) > 1e-6);
        assert_eq!(both[0], both[1]);
        assert_eq!(both[0], process(&quiet, &x)[0]);
        assert_eq!(both[1], process(&x, &quiet)[1]);
    }
}
