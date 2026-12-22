//! The plugin's controller: the Rust behind `soundor:native`'s methods,
//! on the control thread beside the UI. Each method soundor.config declares
//! is one here, typed as declared (the compiler checks every one of them,
//! from the generated `NativeMethods`); a synchronous one gets a
//! `TaskContext`, an `async: true` one an `AsyncTaskContext`.

use soundor::prelude::*;

/// What the controller keeps on the control thread, between calls: one per
/// plugin instance, for as long as it lives. Not saved with the plugin; use
/// soundor.config's `state` for that.
#[derive(Default)]
pub struct LocalStore {
    calibration_id: u32,
}

/// What async tasks share with the control thread, from any thread.
#[derive(Default)]
pub struct SharedStore {}

/// The plugin's controller. Soundor never constructs it: its methods take
/// their context, and keep what lasts in the stores.
pub struct PluginController;

impl Controller for PluginController {
    type Local = LocalStore;
    type Shared = SharedStore;
}

impl NativeMethods for PluginController {
    fn start_calibration(ctx: &mut TaskContext<'_, Self>) -> u32 {
        // An exact f32 integer lets the editor reject stale peak frames on retry.
        let id = ctx.store.local.calibration_id % 0x00ff_ffff + 1;
        ctx.store.local.calibration_id = id;
        ctx.processor.resources().calibration_request.publish([id]);
        id
    }

    fn stop_calibration(ctx: &mut TaskContext<'_, Self>) {
        ctx.processor
            .resources()
            .calibration_request
            .publish([0u32]);
    }

    fn amp_responses(ctx: &mut TaskContext<'_, Self>) -> Vec<f32> {
        // Read the control-thread values once, including edits while playback is stopped.
        macro_rules! snapshot {
            ($($field:ident),* $(,)?) => {
                Parameters { $($field: ctx.params.$field.get(),)* ..Parameters::default() }
            };
        }
        let params = snapshot!(
            input,
            recto_gain,
            recto_bass,
            recto_mid,
            recto_treble,
            recto_presence,
            recto_master,
            recto_orange,
            orange_clean,
            orange_gain,
            orange_bass,
            orange_mid,
            orange_treble,
            orange_presence,
            orange_master,
            recto_cab,
            recto_enemah,
            jcm_channel_a,
            jcm_gain_a,
            jcm_volume_a,
            jcm_gain,
            jcm_bass,
            jcm_mid,
            jcm_treble,
            jcm_presence,
            jcm_master,
            jcm_cab,
            jcm_enemah,
            recto_in_eq,
            recto_in_eq_type,
            recto_in_eq_freq,
            recto_in_eq_q,
            recto_in_eq_gain,
            recto_in_low_cut,
            recto_in_high_cut,
            recto_definition,
            jcm_in_eq,
            jcm_in_eq_type,
            jcm_in_eq_freq,
            jcm_in_eq_q,
            jcm_in_eq_gain,
            jcm_in_low_cut,
            jcm_in_high_cut,
            jcm_definition,
            recto_out_low_cut,
            recto_out_high_cut,
            jcm_out_low_cut,
            jcm_out_high_cut,
        );
        crate::processor::amp_responses(&params)
    }
}
