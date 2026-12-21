//! The controller, tested in plain Rust: `cargo test --manifest-path lib/Cargo.toml`.

use plugin::PluginController;
use soundor::testing::TestController;

#[test]
fn starts_with_empty_stores() {
    let controller = TestController::<PluginController>::new();
    // With `use soundor::prelude::*;`, a synchronous method:
    // `controller.task(PluginController::method)`; an async one:
    // `controller.block_on(PluginController::method(controller.async_context()))`.
    controller.task(|ctx| assert_eq!(ctx.plugin.name, soundor::config::PLUGIN_NAME));
}

#[test]
fn static_responses_match_solo_amp_outputs_without_playback() {
    use plugin::PluginProcessor;
    use soundor::prelude::NativeMethods;
    use soundor::testing::TestProcessor;

    let controller = TestController::<PluginController>::new();
    let host = controller.host();
    for (name, value) in [
        ("rectoEnemah", 1.),
        ("jcmChannelA", 1.),
        ("jcmOutHighCut", 5500.),
        ("rectoInEq", 1.),
        ("rectoInLowCut", 220.),
    ] {
        host.set_parameter(name, value);
    }
    let response = || controller.task(PluginController::amp_responses);
    let data = response();
    assert_eq!(data[0], 48000.);
    assert_eq!(data.len(), 961);
    host.set_parameter("invert", 1.);
    host.set_parameter("align", 1.);
    host.set_parameter("jcmDelay", 1.5);
    assert_eq!(data, response());
    for head in 0..2 {
        let mut pulse = [0.; 480];
        pulse[0] = 0.0001;
        let y = TestProcessor::<PluginProcessor>::new()
            .sample_rate(48000.)
            .named_layout("mono")
            .parameter("blend", 100. * head as f64)
            .parameter("rectoEnemah", 1.)
            .parameter("jcmChannelA", 1.)
            .parameter("jcmOutHighCut", 5500.)
            .parameter("rectoInEq", 1.)
            .parameter("rectoInLowCut", 220.)
            .build()
            .process(&[&pulse]);
        assert!(y[0].iter().any(|v| v.abs() > 1e-7));
        for (i, sample) in y[0].iter().enumerate() {
            assert!((sample - data[1 + head + 2 * i] * 0.32).abs() < 1e-7);
        }
    }
}
