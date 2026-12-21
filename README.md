# Enemah

Enemah runs one guitar through two high-gain heads in parallel. Each head has its own preamp, power stage and switchable 4×12. The mix is dry throughout. There is no reverb, room simulation or stereo widening.

![Enemah editor with two heads and a shared blend slider](docs/editor.png)

## Play

**A** models the Red Modern signal path of a two-channel Mesa/Boogie Triple Rectifier. **B** models Channel B of a Marshall JCM900 4100 with a 5881 power section. These are first-pass [circuit models](docs/circuits.md). Both cabinets use temporary filter curves. The amp names identify the design references. No manufacturer endorsement is implied.

- **Input** sets the drive into both heads. Start at 0 dB. Each **Master** drives its own phase inverter and output tubes. Use **Output** to adjust the final listening level.
- **Blend** runs from A on the left to B on the right. Start at 50% with A Master at 3.5 and B Master at 5. Try **Invert JCM** if the two paths cancel when mixed.
- **Amp On** switches each branch in or out. With one amp on, it plays at full mix weight. With both off, the output is silent. **Bypass** returns the dry guitar.
- **Cab On** switches just that speaker curve. Turn both off for a shared downstream IR loader. Turn down your monitors before auditioning the raw heads.
- For a single instrument, use mono input. A mono-to-stereo track duplicates the mix. Stereo tracks process left and right independently.
- Drag a knob vertically, use the arrow keys to adjust it, or press Home on a focused knob to recall its default.

For a sharper JCM attack, solo B with the UK cabinet on. The starting settings are Gain 8.5 out of 20, Bass 5.5, Middle 7, Treble 6.5, Presence 6.5 and Master 5. If a saved session recalls an older sound, press Home on each of those six knobs to audition the new defaults. The revised cabinet curve applies to existing sessions whenever the UK cabinet is on.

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
| Web | Run `node scripts/serve.ts 4174` and open [localhost](http://localhost:4174). The Soundor test host supplies a test signal. |

For Windows live guitar, start with the monitor volume low, turn off interface direct monitoring and select the ASIO driver, mono instrument input and output pair in Audio Settings. Try 128 frames. Close other applications holding the driver. The player can recall your previous settings on startup.

The VST3 and web builds use [Soundor](https://github.com/soundor/soundor) 0.23.0. Enemah Live uses the [Soundor standalone player](https://github.com/fredimachado/soundor/tree/f175c47cf1652014f65668637e75e973e8a392a7/hosts/vst3-host) pinned and verified by SHA-256 as in [Centish PR #24](https://github.com/fredimachado/Centish/pull/24). Packaging requires network access. The six [Soundor skills](https://github.com/soundor/skills/tree/9aac6f93d8dffe7b1093dce48b8383aa2cb11fe2/skills) and their MIT license live under `.agents/skills`.

## Tests

`npm run check` runs TypeScript, UI and Rust tests, formatting and Clippy. `npm run test:vst3` builds a debug plugin and exercises the native host. `npm run test:web` tests the WebAssembly processor and UI in Chromium. Install the test browser once with `npx playwright install chromium`.

The offline renderer accepts mono float32 little-endian samples and writes interleaved stereo at the same sample rate. Parameters are optional and use the plain values from [the contract](soundor.config.ts).

```sh
npm run gen
cargo run --release --manifest-path lib/Cargo.toml --example render -- input.f32 output.f32 48000 blend=50
```
