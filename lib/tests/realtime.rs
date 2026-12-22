use plugin::PluginProcessor;
use soundor::testing::{CountingAllocator, TestProcessor, count_allocations};

#[global_allocator]
static ALLOCATOR: CountingAllocator = CountingAllocator;

#[test]
fn allocation_free_during_processing_automation_and_reset() {
    for frames in [1, 127, 512, 4096] {
        let mut p = TestProcessor::<PluginProcessor>::new()
            .named_layout("stereo")
            .block_size(frames)
            .build();
        let input: Vec<_> = (0..4096).map(|i| (i as f32 * 0.04).sin()).collect();
        p.process(&[&input, &input]);
        use soundor::prelude::NativeMethods;
        let controller =
            soundor::testing::TestController::<plugin::PluginController>::for_processor(&p);
        controller.task(plugin::PluginController::start_calibration);
        for changes in [
            [("gate", -42.), ("double", 1.), ("spread", 9.6)],
            [("gate", -90.), ("double", 0.), ("spread", 6.)],
            [
                ("rectoOutLowCut", 120.),
                ("jcmOutLowCut", 90.),
                ("jcmOutHighCut", 8000.),
            ],
            [
                ("rectoOutHighCut", 4200.),
                ("jcmOutLowCut", 20.),
                ("jcmOutHighCut", 20000.),
            ],
            [("align", 1.), ("rectoDelay", 0.017), ("jcmDelay", 3.)],
            [("align", 0.), ("rectoDelay", 1.3), ("jcmDelay", 0.08)],
            [
                ("rectoInEq", 1.),
                ("rectoInEqGain", 9.),
                ("rectoDefinition", 5.),
            ],
            [
                ("jcmInEq", 1.),
                ("jcmInLowCut", 180.),
                ("jcmInHighCut", 7500.),
            ],
            [
                ("outLowCut", 70.),
                ("outHighCut", 6300.),
                ("rectoInEqType", 2.),
            ],
            [("compressor", 1.), ("double", 1.), ("spread", 9.6)],
            [("double", 1.), ("spread", 20.), ("input", -3.)],
            [("compressor", 0.), ("double", 0.), ("spread", 3.)],
            [("double", 0.), ("spread", 3.), ("input", 0.)],
            [("output", -6.), ("rectoGain", 8.), ("rectoMaster", 4.)],
            [("rectoGain", 9.), ("jcmPresence", 1.), ("blend", 5.)],
            [("rectoOrange", 1.), ("orangeGain", 3.), ("jcmChannelA", 1.)],
            [
                ("orangeClean", 1.),
                ("orangePresence", 7.),
                ("jcmGainA", 10.),
            ],
            [("rectoOrange", 0.), ("jcmChannelA", 0.), ("jcmVolumeA", 0.)],
            [("rectoEnemah", 1.), ("jcmEnemah", 1.), ("jcmChannelA", 1.)],
            [("rectoEnemah", 0.), ("jcmEnemah", 0.), ("jcmChannelA", 0.)],
            [("jcmCab", 0.), ("rectoCab", 0.), ("invert", 1.)],
            [("rectoOn", 0.), ("jcmOn", 0.), ("bypass", 1.)],
        ] {
            for (id, value) in changes {
                p.set_parameter(id, value);
            }
            p.process(&[&input, &input]);
        }
        assert_eq!(p.allocations(), 0);
        assert_eq!(count_allocations(|| p.reset()).1, 0);
    }
}
