# Enemah cabinet match

Choose **Enemah** under **Factory** with a mono instrument input, stereo output and both trims at 0 dB. The preset uses the Take 2 Attack settings, including both Enemah cabinets, independent compression and Double at 11.6 ms. Input, Output and Bypass stay with the session. **Default** restores the original amp and cabinet settings and leaves Double and Spread alone.

| Head | Channel | Gain | Master or Volume | Bass | Mid | Treble | Presence | Mix |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Triple Rectifier | Red Modern | 9 | 3.4 | 7.1 | 5.5 | 6 | 5.7 | 57.2% |
| JCM900 | A | 10 | 4 | 6 | 7 | 6.5 | 6.5 | 42.8% |

The Rectifier uses a 32 Hz input low cut, a −4.6 dB bell at 224 Hz (Q 1.66), Definition −0.3, a 38 Hz output low cut and a 0.004 ms delay. The JCM uses a −2.1 dB bell at 840 Hz (Q 1.54) and Definition +0.2.

The [compressor](../lib/src/compressor.rs) measures each output channel independently with a 9.1 ms RMS detector. Above −28.8 dBFS RMS it applies a 12∶1 ratio with a 1.3 ms attack, 15 ms release and 6.68 dB of fixed makeup. It works on the wet mix with no lookahead or added latency. Dry bypass is unaffected.

On four strums from a second mono DI with Double at 11.6 ms, changing only the compressor raised the first 25 ms peak from 11.01 to 12.22 dB above the chord RMS. The reference measured 12.52 dB. The strongest peak in the first 100 ms moved from 43 to 23 ms on average, compared with 11 ms on the record. Mean absolute change in the level-matched third-octave bands was 0.04 dB.

## Earlier matches

The following measurements document the development of the match. These names describe earlier settings that have since been retired from the factory menu.

### Original mono Enemah

| Head | Channel | Gain | Master or Volume | Bass | Mid | Treble | Presence | Mix |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Triple Rectifier | Red Modern | 9 | 3.5 | 4 | 4.5 | 6 | 5 | 60% |
| JCM900 | A | 10 | 4 | 5.5 | 7 | 6.5 | 6.5 | 40% |

Both heads receive the same samples. The strengths of the two branches follow [DeLonge’s description of his rig](enema-tones.md). The Rectifier supplies weight around 120 Hz and sustained distortion. The Marshall adds definition in the 2–3 kHz region. The input level, blend and amp settings were chosen by audition and measurement. The exact session chain remains unknown.

### Enemah Smooth

**Enemah Smooth** aimed for a softer edge on sustained chords. It keeps both Enemah cabinets. Only these amp settings and the blend change.

| Control | Enemah | Enemah Smooth |
| --- | ---: | ---: |
| Red Modern Gain | 9 | 9.2 |
| JCM Gain A | 10 | 9.5 |
| JCM Volume A | 4 | 4.2 |
| JCM Bass | 5.5 | 3.5 |
| JCM Treble | 6.5 | 5.5 |
| Marshall share of blend | 40% | 48% |

On the same DI at 44.1 kHz, Smooth reduced 4–6 kHz power by 1.8 dB in mono and 1.6 dB with Double at 9.6 ms. The 2–3.3 kHz band changed by less than 0.3 dB in both renders. These differences use the full excerpt and the Hann frames described below, with no level adjustment. Both presets measured −18.4 LUFS integrated with Double on or off.

Smooth is intentionally darker than the reference. The original preset remains closer in average third-octave spectral shape on this recording (0.31 dB mean absolute difference in mono versus 0.72 dB for Smooth).

### Enemah Studio

We tested **Enemah Studio** with a mono guitar, stereo output and both trims at 0 dB. The preset recalls Double at 9.6 ms. It keeps the Enemah cabinets, Red Modern and JCM Channel A. Relative to the original Enemah preset, the Rectifier input has a −3 dB bell at 240 Hz (Q 1.35), its output high cut is 16,426 Hz and its delay is 0.003 ms. Marshall Bass is 6. The mix is 58% Rectifier and 42% Marshall with a 26 Hz low cut.

The search varied channels, gain, tone and power amp controls, cabinet selection, input EQ, output cuts, polarity, delay, blend and Spread. It screened individual amp renders in pairs, retaining the phase relationship between heads. The final comparisons used the full processor with the same mono DI. Input trim trials did not show a consistent advantage over 0 dB. The preset leaves both session trims alone.

| Rig | Spread | Stereo error | Double off error | Integrated loudness with Double |
| --- | ---: | ---: | ---: | ---: |
| Enemah Live | 12.6 ms | 1.90 dB | 1.99 dB | −14.1 LUFS |
| Enemah | 9.6 ms | 0.55 dB | 0.31 dB | −18.4 LUFS |
| Enemah Studio | 9.6 ms | 0.33 dB | 0.43 dB | −18.3 LUFS |

Errors use the whole-clip third-octave comparison below against average stereo reference power. With Double off, the direct take plays on both sides. When folding the **doubled** output to mono instead, the error against that same target was 0.53 dB for Studio and 0.67 dB for Enemah. For a level-matched comparison against the −18.4 LUFS reference, turn Live down 4.3 dB and Studio down 0.1 dB on this recording.

The median absolute left/right onset difference across eight chords was 8.8 ms for Studio and 8.5 ms on the record. Mean peak-to-RMS ratio in the first 900 ms of each chord, measured per channel, was 11.1 dB for Studio and 12.4 dB on the record. The album has more pronounced peaks and independent takes. The full clip contributed to this fit, so these measurements describe one performance.

### Enemah Punch

**Enemah Punch** aimed to bring out the first part of each chord. Compared with Studio, Rectifier Master drops to 3.2, the Marshall gets a −2 dB input bell at 840 Hz (Q 1), the blend moves to 60% Rectifier and 40% Marshall, and alignment is off. Both matched cabinets and Double at 9.6 ms stay in place.

The Punch and Studio Punch measurements below document the original tuning on the first DI, with the previous stereo-linked 4∶1 compressor.

| Stereo render | First 25 ms peak | First 100 ms peak | Whole chord peak | Spectral error |
| --- | ---: | ---: | ---: | ---: |
| Album reference | 11.37 dB | 12.19 dB | 12.42 dB | — |
| Studio | 9.11 dB | 10.22 dB | 11.14 dB | 0.33 dB |
| Punch, compressor off | 9.46 dB | 10.76 dB | 11.52 dB | 0.41 dB |
| Punch, compressor on | 11.10 dB | 12.14 dB | 12.23 dB | 0.45 dB |

For each of eight chord onsets per channel, take the highest absolute sample in each window relative to RMS over the first 900 ms, then average the dB ratios. Onsets are estimated independently per channel from sustained rises in short-term power. Spectral error uses the third-octave method below. On this DI, Punch and the reference both measured −18.4 LUFS. Punch has a closer transient peak, while Studio retains the closer average tonal balance. The 20–80 ms portion of Punch is about 0.8 dB stronger relative to the chord than on the record. Quiet sounds between chords also come up slightly.

### Enemah Studio Punch

**Enemah Studio Punch** keeps Punch’s compressor and 9.6 ms Double setting. It uses Red Modern and JCM Channel A with both Enemah cabinets. The search varied drive, tone controls, input EQ, phase alignment, polarity, blend and output filters. It compared both heads together, including their relative phase and the effect of the compressor on the final blend.

| Setting | Rectifier | Marshall |
| --- | ---: | ---: |
| Blend | 58.1% | 41.9% |
| Input peaking EQ | −0.7 dB at 1,262 Hz, Q 1.10 | −2.1 dB at 270 Hz, Q 1.48 |
| Definition | −1.9 | +1.8 |
| Input low / high cut | 178 Hz / 3,942 Hz | Off / Off |
| Output low / high cut | Off / Off | 105 Hz / Off |
| Delay | 0 ms | 0.030 ms |

The Rectifier cuts act before distortion. The Marshall retains the full input bandwidth apart from the bell and Definition, with a low cut after the cabinet. Both final mix cuts are off. The [archived preset definitions](https://github.com/fredimachado/Enemah/blob/2af02e15562735a9b522fd1897317d043a43b886/soundor.config.ts#L108-L151) include the amp settings.

| Same mono DI, stereo output | Spectral error | First 25 ms peak | First 100 ms peak | Whole chord peak |
| --- | ---: | ---: | ---: | ---: |
| Studio | 0.33 dB | 9.11 dB | 10.22 dB | 11.14 dB |
| Punch | 0.45 dB | 11.10 dB | 12.14 dB | 12.23 dB |
| Studio Punch | 0.30 dB | 11.07 dB | 12.18 dB | 12.23 dB |

These measurements use the same 44.1 kHz excerpt, onset windows and third-octave comparison as above. Studio Punch measured −18.4 LUFS. The error was 0.29 dB in a separate render with Double off. A 48 kHz run, resampled back to 44.1 kHz for comparison, measured 0.30 dB with Double on.

This fit favors the full clip. The largest remaining difference was near 99 Hz, about 1.8 dB below the reference. On just the last 2.55 seconds, Studio measured 0.63 dB error and Studio Punch measured 0.74 dB. The same performance was used throughout, so different pickups, playing and interface levels may change the result.

## What the cabinets model

These are two minimum-phase speaker and microphone voicings for a produced guitar sound. They have neither measured impulse responses nor an identification of the original microphones. Each uses a 95 Hz high-pass, a 4 kHz low-pass and 17 bell filters. The bell filters shape the resonance, low-mid cut, cone breakup region and high-frequency roll-off. The output of each cabinet comes after its amp's transformer and before the mono blend. Both cabinet paths keep processing while bypassed so that switching can crossfade without a cold start. The cabinets add no delay or reverb. Double operates separately on the guitar signal before the amps.

The reference and DI were 10.33 seconds at 44.1 kHz. The DI channels were identical, so one channel drove both amps. The stereo reference had different performances and production on each side. The target used the arithmetic mean of left and right **power spectra** to avoid channel cancellation. No sample-by-sample alignment between different performances was assumed.

For the fit, compare levels and articulation across channel, gain and master settings. Render each selected head without speaker filtering. Fit the two responses jointly over the first 7.78 seconds with smoothed spectral targets. Include the cross term between the two filtered head signals when predicting the blend. Soft constraints on the individual heads keep the Mesa fuller and the Marshall more present. Refine the overall balance in third-octave bands, then render again through the plugin. The [filter table](../lib/src/processor.rs) contains only frequencies, Q values and gains. No recording is needed at runtime.

## Original mono cabinet comparison

For each window, use 8,192-sample Hann frames with a 2,048-sample hop. Average squared FFT magnitudes over channels and frames. Sum power in 21 contiguous third-octave bands centered at 125 × 2^(k/3) Hz for k from −2 through 18, approximately 79 Hz to 8 kHz. Subtract the mean dB level across bands before computing the mean absolute difference from the reference.

| Same DI, mono output | Whole excerpt | First 7.78 s | Last 2.55 s |
| --- | ---: | ---: | ---: |
| Default amp settings and stock cabs | 2.09 dB | 2.06 dB | 2.12 dB |
| Enemah amp settings and stock cabs | 3.05 dB | 2.96 dB | 2.99 dB |
| Enemah amp settings and Enemah cabs | 0.31 dB | 0.26 dB | 0.59 dB |

The last section is a repeat in the same performance, so this check is limited to one guitar, riff and recording setup. A different pickup or interface gain can change the amount of distortion. The largest remaining whole-clip differences are near 79 and 99 Hz. The comparison does not measure pick attack, note timing, dynamics, stereo width or similarity of the individual takes. With the mono render duplicated to both outputs, the preset and the stereo reference each measured −18.4 LUFS integrated on this excerpt.

To reproduce the original mono match with the offline renderer, use a single-channel float32 input at 44.1 kHz and default trims.

```sh
cargo run --release --manifest-path lib/Cargo.toml --example render -- input.f32 output.f32 44100 rectoGain=9 jcmChannelA=1 jcmGainA=10 jcmVolumeA=4 blend=40 rectoEnemah=1 jcmEnemah=1
```
