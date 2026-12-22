# Enemah

Enemah runs one guitar through two high-gain heads in parallel. Each head has its own preamp, power stage and switchable 4×12. Double can turn a mono performance into a stereo pair. Both paths are dry, without reverb or room simulation.

![Enemah editor with two heads and a shared blend knob](docs/editor.png)

## Hear the difference

**Unmute the player** to hear four dry strums, then the same mono take through Enemah at **0:05**. Both halves are matched for loudness.

To hear the **Take 2 Attack** sound from the video, choose **Factory → Enemah**. It blends 57.2% Triple Rectifier Red Modern with 42.8% JCM900 Channel A. Both heads use Enemah 4×12 cabinets. **Compressor** and **Double** are on, with **Spread** at 11.6 ms. Headphones make the stereo width easier to hear.

https://github.com/user-attachments/assets/55169cc9-d594-4415-9063-688facbe9eef

## Try Enemah

- [Play in the browser](https://fredimachado.github.io/Enemah/). Choose **Factory → Enemah** and press **Play** to loop the dry guitar from the video through the amps. Use **Bypass** to hear the input alone.
- To play your guitar, choose **Guitar · low latency** in **Host settings**. Open **Devices** to select your interface and input channel. Start with the volume low and turn off direct monitoring. You can also choose an audio file in the host.
- [Download the standalone app or VST3](https://github.com/fredimachado/Enemah/releases/latest) for Windows x64, Linux x86-64, or macOS on Apple silicon or Intel. Extract the standalone ZIP as a folder. For the VST3, copy the entire `Enemah.vst3` bundle into your DAW's plugin folder and rescan.

## Play

**A** is the two-channel Mesa/Boogie Triple Rectifier model. Flip the channel lever up for **Orange** (upper row) or down for **Red Modern** (lower row). Set **Orange Gain** to **High Gain** for Vintage or **Clean** for clean tones. Both modes share the six Orange knobs. You can set the Orange mode while playing Red. The original head's rear-panel selectors are on the faceplate here.

**B** is the Marshall JCM900 4100 model with a 5881 power section. It starts on **Channel A** (Normal), with the round switch out and the light off. Press **PUSH ON (CH. B)** beside Volume B for **Channel B** (Lead). The red light comes on. Press again to return to A. Channel A uses Gain A and Volume A. Channel B uses Lead Gain (0–20) and Volume B. Both channels share Presence, Bass, Middle and Treble.

The two heads run together with one active channel each. The [circuit notes](docs/circuits.md) list the reference revisions, stage checks and remaining estimates. The Triple uses an extrapolation from a two-channel Dual drawing and the Triple parts list. Each head has a stock 4×12 and an optional Enemah cabinet. The amp names identify the design references. No manufacturer endorsement is implied.

- **Input** sets the drive into both heads. Start at 0 dB. The active Rectifier **Master** and JCM **Volume** drive their respective phase inverters and output tubes. Use **Output** to adjust the final listening level.
- Turn **Blend** counterclockwise toward A or clockwise toward B. The readout shows both percentages. Start at 50% with Red Master at 3.5 and JCM Volume A at 5. Try **Invert JCM** if the two paths cancel when mixed.
- Use the Triple's **Power** lever or the JCM's red **Power** rocker to switch each branch in or out. With one amp on, it plays at full mix weight. With both off, the output is silent. **Bypass** returns the dry guitar.
- Check the channel lights on each faceplate. In the strip below it, press the round **Cab** button or its label to toggle the cabinet. The lamp lights when the cabinet is on. Bypassing it keeps your cabinet selection and the amp's Low Cut and High Cut settings.
- Select **Enemah** in the header for the [reference match](docs/cabinets.md). Start with mono input, stereo output and both trims at 0 dB. The preset blends 57.2% Red Modern with 42.8% JCM Channel A, enables both Enemah cabinets and the compressor, and turns on Double with 11.6 ms Spread. Turn Double off to hear a single take through both amps.
- Click **OS 4×12** or **UK 4×12** to toggle just that cabinet between its stock curve and **Enemah**. Choose **Default** in the header to restore the original amp and cabinet settings.
- **Cab On** switches just that speaker curve. Turn both off for a shared downstream IR loader. Turn down your monitors before auditioning the raw heads.
- For a single instrument, choose **mono input and stereo output**. With **Double** off, both outputs carry the same performance. Turn it on to hear your original take on the left and a simulated second take on the right. Both takes run through both heads, including their cabinets.
- **Spread** controls the average timing difference from 3 to 20 ms. Start at 6 ms or try 13 ms for a wider image. Double starts off. Selecting **Default** preserves Double and Spread. On a stereo input, Double uses the average of the two inputs. Turning it off restores independent left and right processing. With only one output, Double folds down both takes.
- Drag a knob vertically, use the arrow keys to adjust it, or press Home on a focused knob to recall its default.

### Set up your guitar and compare sounds

New in [0.3.0](https://github.com/fredimachado/Enemah/releases/tag/v0.3.0). Your existing presets keep their sound, and Gate starts off.

1. **Calibrate** above Input listens for the loudest dry peak on either input. Play a few hard chords on your usual pickup. **Apply** sets Input to aim for −1.8 dBFS, the peak of the mono DI used for the Enemah preset. This matches peak level only. You can still fine-tune Input by ear. **Retry** clears the peak. **Cancel** leaves Input alone.
2. **Gate** starts off. Mute the strings and raise the threshold until the noise drops away. Check a softly picked note and lower the threshold if it cuts off early. The lamp turns green when open and red when closed. The gate follows Input and feeds both heads. Double uses one gated mono performance. With Double off, stereo inputs have independent gates.
3. **A/B in the header** compares two complete rigs. Select **B** to start with a copy of A, tweak a setting or load a different preset, then switch back to **A** to listen. The arrow beside A/B replaces the other rig with the current one. Both rigs stay in the session and share Input, Gate, Output and Bypass. The arrows beside the EQ graph still copy only the EQ between heads.

### Factory presets

**Default** restores the original rig. **Enemah** recalls the reference match. Select any of the seven additional sounds from the editor's **Factory** menu to recall Double and Spread along with the amps.

| Preset | Active channels | Try it with |
| --- | --- | --- |
| Sea Glass | Rectifier Orange Clean | Picked chords. A 2 kHz boost brings out the strings, with compression to catch hard accents. |
| Gold Rush | JCM A | Open chords and staccato riffs. Back off the guitar volume to soften the crunch. |
| Amber Drive | Rectifier Orange Vintage | Sustained chords. The forward mids and rolled-off top keep the sound warm. |
| Wide Open | Orange Clean + JCM A | Big choruses. The clean attack sits over the crunch, with Double at 14 ms. |
| Blacktop | Red Modern + JCM B | Tracking separate rhythm takes. The Rectifier carries the lows and the Marshall adds bite. Double is off. |
| Drop Zone | Rectifier Red Modern | Palm-muted riffs. A 155 Hz cut before the amp tightens the lows, with scooped mids and Double at 8.4 ms. |
| 4100 Lead | JCM B | Single-note leads. A 720 Hz boost and compression help long notes stand out. |

### Your presets

Click **Save** in the header, enter a name and press Enter. The preset appears under **User** in the preset menu. Use the arrows to step through factory and user presets. An asterisk marks unsaved changes. Saving with a factory name makes a personal copy. If a user preset already has that name, the dialog offers **Replace**.

User presets recall both heads and cabinets, Blend, Invert JCM, both input EQs, all output cuts, Compressor, Alignment, Double and Spread. Saving captures the active rig. Input level, Gate, Output level and Bypass stay with the session.

Select a user preset and open **…** to rename or delete it. **Rename & save** includes pending edits. Deleting a preset leaves the current sound on the panel. File changes cannot be undone.

Enemah Live and the VST3 share a local preset folder. Use **… → Show preset folder** to back up or share the files and **Refresh presets** to pick up changes from another instance. The web version stores presets in the current browser.

### EQ

Select **A / Recto** or **B / JCM** at the bottom and turn on **Input EQ** for that head. The selector changes which curve you edit. Both EQs can run at once, even on a single mono guitar with Double off. With Double on, each take uses the same two settings with independent filter histories. **A → B** and **B → A** copy all input EQ settings, including the on/off switch.

Choose Peaking, Low Shelf or High Shelf. Drag the graph marker to set frequency and gain, and scroll over it to adjust Q. The faint curve shows the other head. Low Cut, High Cut and Definition also act before distortion. Positive Definition tilts the guitar toward the highs around a 1 kHz pivot.

Use **Low Cut** and **High Cut** beside each cabinet to filter that amp before the blend. The cuts follow the cabinet and work with Cab off too. **Mix Output** at the bottom right filters the final blend on both channels. All three pairs of cuts can run at once.

Low Cut rolls off lows below the selected frequency (20 Hz to 1 kHz), and High Cut rolls off highs (1 to 20 kHz). Both use 6 dB/octave slopes. Press Home on a knob to turn that cut off. The **Enemah** preset uses both input EQs and a 38 Hz low cut on the Rectifier output.

**Compressor** runs after the mix cuts and before Output. Each channel responds independently, so the pick attack on one Double take won't turn down the other. It also works with Double off. Turn Output down to change listening volume without changing the compression. The fixed makeup gain can make quieter rigs louder.

### Alignment

Open **Align** to compare the Rectifier (coral) and JCM (gold). The graph shows the first six milliseconds of each amp’s response to the same quiet test pulse. The curves stay still while you play. They update when you change amp settings, cabinets or filters. Each curve is scaled to its own peak so you can see both even when one is much quieter.

**Auto Align** compares these responses, even with playback stopped, and delays the leading amp once. It respects Invert JCM and turns on Alignment when it finds a match. You can also set either delay manually from 0 to 3 ms in steps of 0.001 ms. Toggle **Alignment** to compare with the original sound while keeping the delay settings. Both Double takes use the same offsets. The delay that works best for a loud chord can differ from the pulse estimate. Check the result by ear.

### Starting settings

New sessions and the **Default** preset start on Red Modern and Marshall Channel A with Gain A and Volume A at 5. For a sharper JCM attack, solo the Marshall with the UK cabinet on and push the round switch in. Channel B starts with Lead Gain 8.5 out of 20, Bass 5.5, Middle 7, Treble 6.5, Presence 6.5 and Volume B 5. The existing **JCM Channel A** automation parameter still selects A at 1 and B at 0.

The [recording research and listening plan](docs/enema-tones.md) separates evidence from the sessions and later rig descriptions.

## Build from source

Use Node 24.11 or newer in the 24.x line, npm, stable Rust, the WebAssembly target and your platform's native build tools. Windows needs Visual Studio C++ Build Tools with CMake and Ninja.

```sh
npm ci
rustup target add wasm32-unknown-unknown
npm run doctor
npm run check
npm run build
```

| Target | How to use it |
| --- | --- |
| Windows standalone | Run `npm run package:win`, then `npm start`. Keep `staging/Live/Enemah Live.exe` beside its `Enemah Live.vst3` folder. |
| macOS or Linux standalone | Run `npm run package:unix` on the target machine. Output goes to `staging/Live`. |
| VST3 | Copy the whole `.soundor/dist/vst3/Enemah.vst3` bundle to a scanned plugin folder and rescan. |
| Web | Run `node scripts/serve.ts 4174` and open [localhost](http://localhost:4174). Press Play for the dry guitar loop. |

For Windows live guitar, start with the monitor volume low, turn off interface direct monitoring and select the ASIO driver, mono instrument input and output pair in Audio Settings. Try 128 frames. Close other applications holding the driver. The player can recall your previous settings on startup.

The VST3 and web builds use [Soundor](https://github.com/soundor/soundor) 0.23.0. Enemah Live uses the [Soundor standalone player](https://github.com/fredimachado/soundor/tree/f175c47cf1652014f65668637e75e973e8a392a7/hosts/vst3-host) pinned and verified by SHA-256 as in [Centish PR #24](https://github.com/fredimachado/Centish/pull/24). Packaging requires network access. The six [Soundor skills](https://github.com/soundor/skills/tree/9aac6f93d8dffe7b1093dce48b8383aa2cb11fe2/skills) and their MIT license live under `.agents/skills`.

The editor uses [the guitar mark](assets/enemah-mark.svg). After changing it, run `npx playwright install chromium` once and `npm run icons` to regenerate the [web icon](assets/enemah.svg) and desktop icons.

## Tests

`npm run check` runs TypeScript, UI and Rust tests, formatting and Clippy. `npm run test:vst3` builds a debug plugin and exercises the native host. `npm run test:web` tests the WebAssembly processor and UI in Chromium. Install the test browser once with `npx playwright install chromium`.

The offline renderer accepts mono float32 little-endian samples and writes interleaved stereo at the same sample rate. Parameters are optional and use the plain values from [the contract](soundor.config.ts).

```sh
npm run gen
cargo run --release --manifest-path lib/Cargo.toml --example render -- input.f32 output.f32 48000 blend=50 rectoOrange=1 orangeClean=0 jcmChannelA=1
```
