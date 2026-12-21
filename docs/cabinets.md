# Enemah cabinet match

Choose **Enemah** in the header for the complete sound. For the measured match, start with a mono instrument input, Double off and both trims at 0 dB. The preset leaves Input, Output, Double, Spread and Bypass alone. The **OS 4×12** and **UK 4×12** buttons switch between the stock and Enemah curves independently. **Cab On** still bypasses or enables just the speaker on that head. Choose **Default** for the original rig.

| Head | Channel | Gain | Master or Volume | Bass | Mid | Treble | Presence | Mix |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Triple Rectifier | Red Modern | 9 | 3.5 | 4 | 4.5 | 6 | 5 | 60% |
| JCM900 | A | 10 | 4 | 5.5 | 7 | 6.5 | 6.5 | 40% |

Both heads receive the same samples. The strengths of the two branches follow [DeLonge’s description of his rig](enema-tones.md). The Rectifier supplies weight around 120 Hz and sustained distortion. The Marshall adds definition in the 2–3 kHz region. The input level, blend and amp settings were chosen by audition and measurement. The exact session chain remains unknown.

## Enemah Smooth

For a softer edge on sustained chords, choose **Enemah Smooth**. It keeps both Enemah cabinets and 100% Pick Dynamics. Only these amp settings and the blend change.

| Control | Enemah | Enemah Smooth |
| --- | ---: | ---: |
| Red Modern Gain | 9 | 9.2 |
| JCM Gain A | 10 | 9.5 |
| JCM Volume A | 4 | 4.2 |
| JCM Bass | 5.5 | 3.5 |
| JCM Treble | 6.5 | 5.5 |
| Marshall share of blend | 40% | 48% |

On the same DI at 44.1 kHz, Smooth reduced 4–6 kHz power by 1.8 dB in mono and 1.6 dB with Double at 9.6 ms. The 2–3.3 kHz band changed by less than 0.2 dB in both renders. These differences use the full excerpt and the Hann frames described below, with no level adjustment. Integrated loudness changed by 0.1 LU in each comparison. The 5 ms peak above sustain in mono went from 2.13 to 2.01 dB.

Smooth is intentionally darker than the reference. The original preset remains closer in average third-octave spectral shape on this recording (0.41 dB mean absolute difference in mono versus 0.76 dB for Smooth). For a direct comparison, leave Input and Output at 0 dB and switch presets with the same Double and Spread settings.

## What the cabinets model

These are two minimum-phase speaker and microphone voicings for a produced guitar sound. They have neither measured impulse responses nor an identification of the original microphones. Each uses a 95 Hz high-pass, a 4 kHz low-pass and 17 bell filters. The bell filters shape the resonance, low-mid cut, cone breakup region and high-frequency roll-off. The output of each cabinet comes after its amp's transformer and before the mono blend. Both cabinet paths keep processing while bypassed so that switching can crossfade without a cold start. The cabinets add no delay or reverb. Double operates separately on the guitar signal before the amps.

The reference and DI were 10.33 seconds at 44.1 kHz. The DI channels were identical, so one channel drove both amps. The stereo reference had different performances and production on each side. The target used the arithmetic mean of left and right **power spectra** to avoid channel cancellation. No sample-by-sample alignment between different performances was assumed.

For the fit, compare levels and articulation across channel, gain and master settings. Render each selected head without speaker filtering. Fit the two responses jointly over the first 7.78 seconds with smoothed spectral targets. Include the cross term between the two filtered head signals when predicting the blend. Soft constraints on the individual heads keep the Mesa fuller and the Marshall more present. Refine the overall balance in third-octave bands, then render again through the plugin. The [filter table](../lib/src/processor.rs) contains only frequencies, Q values and gains. No recording is needed at runtime.

## Cabinet comparison with Pick Dynamics at zero

For each window, use 8,192-sample Hann frames with a 2,048-sample hop. Average squared FFT magnitudes over channels and frames. Sum power in 21 contiguous third-octave bands centered at 125 × 2^(k/3) Hz for k from −2 through 18, approximately 79 Hz to 8 kHz. Subtract the mean dB level across bands before computing the mean absolute difference from the reference.

| Same DI, mono output | Whole excerpt | First 7.78 s | Last 2.55 s |
| --- | ---: | ---: | ---: |
| Default amp settings and stock cabs | 2.09 dB | 2.06 dB | 2.12 dB |
| Enemah amp settings and stock cabs | 3.05 dB | 2.96 dB | 2.99 dB |
| Enemah amp settings and Enemah cabs | 0.31 dB | 0.26 dB | 0.59 dB |

The last section is a repeat in the same performance, so this check is limited to one guitar, riff and recording setup. A different pickup or interface gain can change the amount of distortion. The largest remaining whole-clip differences are near 79 and 99 Hz. The comparison does not measure pick attack, note timing, dynamics, stereo width or similarity of the individual takes. With the mono render duplicated to both outputs, the preset and the stereo reference each measured −18.4 LUFS integrated on this excerpt.

## Pick Dynamics

Distortion flattens the contrast between the initial pick and a sustaining chord. The optional [dynamics stage](../lib/src/dynamics.rs) follows the instrument before distortion and reshapes the wet blend before Output. It compares recent treble and full-band power with their slower ratio. As a chord starts, the low strings come through first and the upper harmonics open up over the next few tens of milliseconds. A second detector compares 0.16 ms and 4 ms power estimates to lift short peaks. No direct guitar signal is mixed back in. Zero preserves the original render. The Enemah preset sets this control to 100%.

For the comparison below, locate the start of each of the eight phrases separately in the reference and DI. Analyze the next 880 ms, using 40–810 ms for sustain. Average the measurements across phrases and, for the stereo reference, across channels after measuring each one. Crest is the sample peak relative to RMS. The short-window rows compare the loudest window with the sustain RMS.

| Measure | Reference | Original mono | With dynamics |
| --- | ---: | ---: | ---: |
| Phrase crest | 12.30 dB | 11.18 dB | 12.29 dB |
| 1 ms above sustain | 5.39 dB | 3.73 dB | 5.10 dB |
| 5 ms above sustain | 2.27 dB | 1.54 dB | 2.13 dB |
| 25 ms above sustain | 1.17 dB | 0.69 dB | 1.06 dB |

The full-excerpt spectral difference increases from 0.31 to 0.41 dB with dynamics enabled. Integrated loudness changes by 0.1 LU. These results describe one performance, and the reference has multiple takes. A close crest factor alone cannot establish a match for the playing or the original production.

To reproduce the current mono preset with the offline renderer, use a single-channel float32 input at 44.1 kHz and default trims.

```sh
cargo run --release --manifest-path lib/Cargo.toml --example render -- input.f32 output.f32 44100 rectoGain=9 jcmChannelA=1 jcmGainA=10 jcmVolumeA=4 blend=40 rectoEnemah=1 jcmEnemah=1 pickDynamics=100
```
