# Circuit notes

Both heads run dry from input to speaker. There is no spring tank, reverb send or return, room processing or delay effect in either head. The model covers the two stock channels of each head, with the Rectifier in its normal channel assignment. Channel cloning, selectable rectification, external effects connections, half-power switches and recording outputs are outside this model.

## A · Triple Rectifier

The [two-channel owner's manual](https://mesa-boogie.imgix.net/media/User%20Manuals/2chRecto.pdf) identifies the Triple panel and its parts on printed page 32. The [May 1993 RP-1F drawings](https://schematicsonline.com/wp-content/uploads/2022/12/Mesa_Boogie_dualrectifier.pdf) show a **Dual**. I used sheets 1, 2, 4 and 6 alongside the [Rev F corrections](https://static1.squarespace.com/static/5959f6d1db29d6b06ba595f5/t/661a3a56e90f5b4fdbcec650/1712994902896/FIXED%2BDual%2BRectifier%2BSolo%2BHead%2B%5B2ch.%2BRevF%2BDe-Falsified%5D.pdf) published by [Totally Rad Guitars](https://totallyradguitars.com/1992-mesa-dual-rectifier-rev-f/). The [Rectifier Guide](https://www.rectifierguide.com/) gives revision context. The target is a two-channel Triple in Bold with silicon rectification and the loop hard bypassed.

**Evidence limit.** I could not verify a complete contemporaneous Triple service schematic. The output stage extends the Dual circuit to three 6L6s per side. The actual Triple transformer, supply impedance, choke and idle currents remain unverified. The following checks establish how the DSP implements this interpretation of the drawings.

### Panel and switching

Each row runs Master, Presence, Bass, Mid, Treble and Gain. The readouts express position on a 0–10 scale. The Triple parts list and the Rev F corrections resolve two conflicts with the original scan. Gain is [592794, 250 kΩ at 5%](https://store.mesaboogie.com/products/pot-592794-270s-250k-large-shaft-5-audio.html) on both channels. Red Presence is [592151, 100 kΩ linear](https://store.mesaboogie.com/products/pot-592151-270s-100k-large-shaft-linear-taper.html). The crossed-out C55 is omitted.

Both treble pots are [592738, 250 kΩ linear](https://store.mesaboogie.com/products/pot-592738-270s-250k-large-shaft-linear-taper.html). Both bass pots and Red Master use [592739, 1 MΩ at 10%](https://store.mesaboogie.com/products/pot-592739-270s-1meg-10-long-shaft.html). Orange Master uses [592792, 1 MΩ at 20%](https://www.banzaimusic.com/mesa-boogie-pot-592792.html). Both mids and Orange Presence use 592737, 25 kΩ linear. Audio tapers interpolate through the specified electrical midpoint using an exponential curve. Individual pot tracks and tolerances have not been measured.

| Mode on sheet 6 | Conducting signal switches | Main result |
| --- | --- | --- |
| RD MDRN | 1, 3/3b, 4, 5, 8, 10, 14 | Red gain, tone and master. Open transformer feedback loop. |
| OR NORM | 2, 3/3b, 4, 6, 7, 9, 10, 15, 19 | Orange Vintage High Gain with 47 kΩ feedback. |
| OR CLN | 2, 6, 7, 9, 15, 16, 19, 20 | Orange Clean changes the cathodes, gain pad, master and feedback. |

### Dry signal path

| Stage | Traced connections and DSP treatment |
| --- | --- |
| Input and V1A | R211 1 MΩ and an assumed 1 kΩ DI source. Node E 402 V, 220 kΩ plate, 1.8 kΩ cathode. The 1 µF bypass caps on V1A, V2A and V3A have 47 kΩ in series in Clean. LDR3/3b/10 short these resistors in both high-gain modes. |
| C21 to V2A | 20 nF into a 2.2 MΩ return. LDR4 adds 680 kΩ in parallel with 2 nF across the fixed 2.2 MΩ and 82 pF pad. Both gain controls have a 1 nF bright cap. The wiper drives 470 kΩ and C12 20 pF plus an estimated 95 pF input capacitance. |
| V2A and V2B | Node D 406 V and 100 kΩ plate loads. C22 20 nF, R242 470 kΩ and a 1 MΩ grid leak feed the cold stage with an unbypassed 39 kΩ cathode. C6 1 nF shunts its plate. C27 20 nF, 330 kΩ return and 220 kΩ stopper feed V3A. V2B and V3A input capacitances are estimated at 8 and 125 pF. |
| V3A and V3B | Node C 422 V, 220 kΩ plate and 1.8 kΩ cathode on the driver. The direct-coupled follower has a 100 kΩ cathode load and an estimated 700 Ω source impedance. |
| Tone stacks | The 1 MΩ link between LDR8 and LDR9 keeps both networks loaded. Each has a 47 kΩ slope resistor and two 20 nF capacitors. Treble caps are 680 pF Red and 500 pF Orange. Red Presence varies the resistance in the 22 kΩ and 3 nF bleed. LDR7 shorts the extra 10 kΩ in the Orange bleed when Orange is selected. |
| Master and RY2 | LDR14/15 select the master wiper. The upper segment of Orange Master has a parallel RC across it in Clean through LDR16. The scan is difficult to read here. The model uses 62 kΩ and 82 pF. RY2 bypasses V4. The selected master drives C28 with its instantaneous source resistance. V5 input current loads the tone network. |

### Power amp

| Stage | Traced connections and DSP treatment |
| --- | --- |
| V5B and V5A | C28 20 nF, 1 MΩ grid resistors, 470 Ω shared bias resistor, 10 kΩ tail, 4.7 kΩ return and C40 100 nF. Both plate currents and V5B grid conduction are solved together. |
| Feedback and Orange Presence | The 8 Ω secondary returns through 100 nF and 47 kΩ via LDR19. LDR20 adds another 47 kΩ in parallel in Clean. In Red Modern, LDR19 opens. C52 100 nF and the 25 kΩ Orange Presence shunt remain connected to the tail even in Red. |
| Anodes and grids | 82 and 90 kΩ as read on sheet 2, 120 pF across each and C3 75 pF between plates. C31 and C32 47 nF drive two 220 kΩ returns to −51 V. Each valve has its own 1.5 kΩ grid stopper. Grid conduction charges the coupling caps. |
| Power valves and supply | Three parallel 6L6s per bank with 1 kΩ screen resistors. A is 460 V and B is 454 V at idle. The model uses 110 µF effective reservoir capacitance, C64 30 µF, a provisional [4 H, 90 Ω choke](https://www.tubeampdoctor.com/en/choke-4h-90-ohm-for-fender-boogie) and screen current estimated at 8% of plate current. |

### Checks and remaining discrepancies

The DC check uses the simplified valve laws in this repository. Values are plate / cathode volts except for the follower.

| Stage | RP-1F annotation | Computed idle |
| --- | ---: | ---: |
| V1A | 200 / 1.6 | 209.8 / 1.57 |
| V2A | 280 / 2 | 286.5 / 2.15 |
| V2B | 384 / 6 | 396.2 / 3.82 |
| V3A | 213 / 1.6 | 222.3 / 1.63 |
| V3B cathode | 216 | 223.2 |
| V5B | 280 / 48 | 288.0 / 48.04 |
| V5A | 280 / 48 | 284.1 / 48.04 |

The cold stage has the largest cathode discrepancy. At 6 V across 39 kΩ the implied current is 154 µA. With 406 V supply and 100 kΩ plate load that predicts 390.6 V on the plate. The annotated voltages cannot all be simultaneous under these assumptions. The V5 grid annotations also disagree with the shared 470 Ω bias drop. The DSP uses the component connections and computed bias. It does not force the printed voltages.

At 192 kHz internal rate the [preamp tests](../lib/src/preamp.rs) use a 10 µV peak sine and check four stage ratios within 1% of continuous-time nodal analysis. The [power tests](../lib/src/power.rs) drive the inverter separately at 1 mV peak through 50 kΩ and check the output grids, feedback node and normalized primary within 2%. Both sweeps use 80 Hz, 1 kHz and 4 kHz with knobs halfway. The following 1 kHz targets exclude cabinet filtering.

| Mode | V2A grid / V1A plate | Unloaded master / V3B | C31 / input | C32 / input | Tail / input | Primary / 830 V per input volt |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Red Modern | 0.05470 | 0.02049 | 26.496 | 25.849 | 0.1347 | 0.4460 |
| Orange Vintage | 0.05470 | 0.02817 | 8.820 | 8.642 | 0.7113 | 0.1488 |
| Orange Clean | 0.00737 | 0.10158 | 5.570 | 5.478 | 0.8170 | 0.0941 |

A separate 60 V peak stress test checks both V5 current equations during grid conduction at low and high source resistance. These are internal consistency checks. Real valve curves, optocoupler resistance and input capacitance under overdrive remain sources of error.

## B · JCM900

The [4100 service sheets](https://schematicheaven.net/marshallamps/jcm900_dualrev_100w_4100.pdf) show several versions. This audit follows **JMP52-02 issue 10** on PDF page 2 and **4100-60-02 issue 11** on pages 5 and 3 (sheets 1 and 2). Both channels use the normal connections of the empty effects jacks, full power and four 5881s. Page 4 shows a different EL34 version. The [Dr.Tube archive](https://www.drtube.com/marshall-jcm900/) lists other revisions.

The [4100 front panel](https://assets.ctfassets.net/javen7msabdh/7km4rYlIRa5h9JO0poma0J/2a16a027709404af6b5de4c905b6070e/M3311.403_JCM900_4100_QSG_web.pdf) has separate volumes and gain knobs, with shared Presence, Bass, Middle and Treble. Lead Gain runs from 0 to 20. Gain A and the other controls run from 0 to 10. The two reverb controls are omitted by design.

### Dry signal path

| Stage | Traced connections and DSP treatment |
| --- | --- |
| Both inputs | R35 10 kΩ and C23 100 pF precede C5 100 nF and R6 1 MΩ. IC1 and IC4 switch sections together. |
| A · IC1a | R8 15 kΩ and C6 100 nF to ground. R9 100 kΩ in parallel with C7 22 pF sets feedback. |
| A · IC4a Normal | C25 47 nF, R56 22 kΩ shunt and R54 12 kΩ drive VR1 220 kΩ linear. Its wiper is a virtual ground. C34 1 nF spans the input segment and C33 47 pF spans the feedback segment. R36 100 kΩ and R39 2.2 kΩ load the output. The LED pairs clip on opposite sides of R39. Their forward-current fit assumes a 2.8 V knee per series pair. IC4a drives R1 directly, bypassing BR2 and the Boost EQ. |
| B · IC1b | R11 4.7 kΩ and C26 47 nF go to ground. R10 100 kΩ and C8 470 pF are in parallel in the feedback path. |
| B · IC6b Boost | C9 220 nF and R42 10 kΩ feed the inverting pin. VR2 1 MΩ audio taper and C35 220 pF set the feedback impedance. Both gain stages solve the summing node again at the estimated ±13 V limit so the capacitors see the clipped voltages. |
| B · BR2 and D10 | The scan transposes R58 and C36. The symbols show 220 nF then 4.7 kΩ. A table solves three conducting junctions against the instantaneous pre-EQ load. The diode law is estimated. |
| B · IC4b | C27 4.7 nF and R41 10 kΩ feed the positive input. R43 4.7 kΩ drives both 220 nF capacitors across the R40/R12/R7 network. R55 is 100 kΩ. R38 10 kΩ parallels C24 100 pF above R37 22 kΩ. Boost drives R1 68 kΩ directly. R39 is on the other channel. |
| V1a and V1b | 150 kΩ plate and 1.5 kΩ cathode with C2 22 pF from grid to moving cathode. The direct-coupled follower has a 100 kΩ cathode resistor. R13 220 kΩ returns signal after C11 100 nF to the first grid. The solve estimates 800 Ω follower output resistance. See [Swell's analysis](https://bench.swellamps.com/preamp-hybrid-1990/). |
| Tone and IC5b | R61 33 kΩ, C37 470 pF, C38/C39 22 nF, VR4 22 kΩ and VR5 1 MΩ. VR3 is interpreted as 220 kΩ linear. R59 and R60 are equal 470 kΩ resistors, halving the signal at the buffer. |
| Empty jacks and IC5a | Trace BL and RD across sheet 1. The ring contacts route BL through R11 220 kΩ to the inverting return. VR1a plus R1 loads C13 10 µF with 13.3 kΩ in parallel with R11. R15 100 kΩ and C12 47 pF give about −0.455 V/V midband, or −0.227 V/V from the treble wiper. The earlier build assumed +1 V/V after IC5b. |
| V2a and Presence | R3 100 kΩ plate and R16 2.2 kΩ cathode. VR6 10 kΩ, R45 470 Ω and C28 220 nF bypass the cathode. Presence acts here. C14 47 nF drives R20 2.2 MΩ and sees the passive R23/C16/R24/C17 load. No wet signal is generated. |
| V2b and channel volumes | R19 220 kΩ grid return, R18 1.2 kΩ cathode and R4 100 kΩ plate. The muted branch is approximated by R21 + R44 to AC ground. R22 470 kΩ returns signal after C15 100 nF. IC8 selects VR8 for A or VR10 for B. Both use 220 kΩ input resistance (R46/R47) and 1 MΩ audio feedback shunted by 22 pF. The DSP uses the selected feedback filter and an output swing limit. |

### Power amp

| Stage | Traced connections and DSP treatment |
| --- | --- |
| V3 phase inverter | C7 22 nF, R20/R21 1 MΩ, R19 1 kΩ, R18 15 kΩ and C8 100 nF. Both ECC83 sections share the cathode current. The solver uses a three-halves law with µ = 100 and an estimated 370 V supply, yielding 0.991 and 0.868 mA at idle. |
| Anodes and output grids | R22/R23 82/100 kΩ, C14 100 pF across R22, C15 100 pF between anodes. C9 and C10 47 nF drive 150 kΩ returns to −50 V. The drawing also lists a US −42 V setting. Each parallel pair has individual 1.5 kΩ stoppers. Grid current loads V3 and charges the coupling capacitors. |
| V4–V7 and supplies | Two 5881s per bank. The model estimates screen current at 8% of plate current through each 470 Ω resistor and the common R35 100 Ω feed. It uses 100 µF at the main rail and 50 µF at the screen node. V1/V2 use a fixed estimated 325 V. R30, R5, the bias supply and mains ripple are outside the solve. |
| Transformer and feedback | VL1 takes the 4 Ω tap through R17 47 kΩ in parallel with C13 100 pF. R6 4.7 kΩ and the head-only 4.7 kΩ / 22 nF series branch terminate the tail. Two corrections update the tap within the sample before committing capacitor histories. The load stays resistive with Cab off. |

### Checks against continuous-time calculations

The [preamp tests](../lib/src/preamp.rs) center all knobs and use 10 µV peak. On Channel A the calculated gains at IC1a and IC4a relative to the IC1 input are 4.685 and 1.771 at 80 Hz, 7.625 and 8.402 at 1 kHz, and 7.654 and 19.885 at 4 kHz. On Channel B the tests check IC1b, IC6b, BR2, IC4b input, tone stack and dry return at 100 Hz, 1 kHz and 4 kHz. V1 and V2 have broader gain bounds due to the valve approximations. A separate overdrive step checks C35 recovery.

The [power tests](../lib/src/power.rs) use a 1 mV peak sine at C7 and an internal rate of 192 kHz. The independent calculation linearizes both V3 sections at idle with transconductance 1.5 × 0.00188 × (I / 0.00188)^(1/3) in siemens with I in amperes. The grid, cathode, plate and feedback nodes are solved together with capacitor admittances jωC. The transformer uses estimated 35 Hz and 14.5 kHz corners. Magnitudes below are per volt at C7 before cabinet or blend calibration. The last column is primary voltage divided by 820 V. The test requires agreement within 0.5% under these assumptions.

| Hz | C9 output | C10 output | R6 junction | Normalized output |
| ---: | ---: | ---: | ---: | ---: |
| 80 | 11.220 | 11.960 | 0.6152 | 0.16047 |
| 1,000 | 12.325 | 13.121 | 0.5567 | 0.19167 |
| 3,000 | 14.332 | 15.316 | 0.4851 | 0.21912 |
| 8,000 | 15.268 | 16.771 | 0.4449 | 0.21039 |

## Shared power model and approximations

Both inverters solve two coupled triode current equations. Both heads use a smoothed three-halves output current law, a plate voltage knee and a band-limited transformer. The difference between bank currents drives the reflected primary load. Their sum drives supply droop.

| Quantity | A | B |
| --- | ---: | ---: |
| Inverter plate loads | 82 / 90 kΩ | 82 / 100 kΩ |
| Grid leaks | 220 kΩ | 150 kΩ |
| Grid bias | −51 V | −50 V |
| Nominal rail | 460 V | 455 V |
| Estimated reflected load | 1.25 kΩ | 1.75 kΩ |
| Estimated effective supply resistance | 65 Ω | 95 Ω |

These are reduced models. Tube curves, bias-current fits, op-amp clipping, parasitic capacitance, tapers, rail voltages and cabinet curves require calibration against hardware. The power model uses a nominal resistive load and band-limited transformer. It omits measured screen curves, magnetic hysteresis and complex speaker impedance. The wattages on the faceplates identify the target heads. The normalized output does not report measured watts.

## Implementation and validation

The [Centish baseline](https://github.com/fredimachado/Centish/tree/2835b21fd231a5a3b1f70fae200b2e996fd71022/lib) supplies the adapted 12AX7 load-line solver, RC network solver, biquads and offline renderer. Networks use trapezoidal capacitor histories and retain charge as knobs move. The small capacitor between Mesa inverter plates uses backward Euler to damp a capacitor loop. Channel switches fade and reset only the affected head. The [Koren model](https://www.normankoren.com/Audio/Tubemodspice_article.html) motivates the triode curve. The simple speaker sections use [RBJ biquads](https://www.w3.org/TR/audio-eq-cookbook/).

The [input EQ](../lib/src/input_eq.rs) and [one-pole filters](../lib/src/one_pole.rs) come from [Centish](https://github.com/fredimachado/Centish/tree/a71cebd/lib/src). Each amp filters its own copy of the oversampled guitar signal immediately before its first gain stage. Both channels of a given amp use the same settings. Filter state is private to each amp and take. The response plot uses the analog prototype, so the displayed curve can differ slightly near the top of the range. Each amp has a separate pair of 6 dB/octave output cuts running at the host rate after its cabinet switch. The Mix cuts use separate left and right filter states after routing, before the dry bypass mix.

The shared input is calibrated at 1.5 V peak per full-scale sample. Nonlinear stages run at 4× below 64 kHz and 2× above or at that rate. Controls smooth over a 5 ms time constant, with component updates every 16 frames. Each cabinet runs after decimation. IC5a supplies the inversion that previously required a sign change at B's output. B has a fixed 2× level calibration after the feedback takeoff to keep the default blend balanced. Invert JCM flips it. Each take has its own linear amp blend. The Mix cuts, output trim and a full-scale safety clamp follow the routing.

### Alignment

[Alignment](../lib/src/alignment.rs) delays the filtered amp outputs independently by up to 3 ms before polarity and blend. Each take has its own delay history. Zero delay uses the current sample directly. Fractional delays use four-point Lagrange interpolation with a 5 ms crossfade between settings.

When Align opens or the amp settings settle, the [controller](../lib/src/controller.rs) renders a 10 ms response from a fresh copy of the two amp paths at 48 kHz. A single −80 dBFS sample goes through the input trim, each input EQ, preamp, power stage, cabinet switch and individual output cuts. The probe stays isolated from playback. The graph scales each response to its own peak and previews polarity and delay separately.

[Auto Align](../src/app/alignment.ts) cross-correlates the zero-padded responses with the selected polarity. A parabolic fit around the peak estimates fractional timing. The editor applies one correction to the leading amp and leaves the relative timing of the two takes intact. This is a low-level timing reference for a nonlinear rig. Distortion changes the response at playing levels, and a single delay cannot correct frequency-dependent phase differences.

### Double

The optional second performance uses [Centish’s SecondTake](https://github.com/fredimachado/Centish/blob/a71cebde8d104ffa862571ebd7946b9c34f54d40/lib/src/double.rs) before distortion. It varies the timing and level and passes the delayed instrument through two all-pass filters at 193 Hz and 1,360 Hz. The delay drifts from 9/13 to 17/13 of Spread. At 13 ms it moves between 9 and 17 ms. The direct path has no added delay. Each performance gets its own preamps, power stages, cabinet filters, output cuts and alignment delays. The two rigs share the settings. With Double off the second rig sleeps while the timing buffer stays current.

For a guitar input, switching on Double leaves the left output intact and crossfades the right output to the second take at equal power. Stereo inputs retain independent channels when off and feed the average into both performances when on. A mono output sums the two takes with a factor of 1/√2 when fully enabled. Bypass always returns the original input. Timing variation can change the tone when the channels are summed, so check the mono fold-down too.

The optional [Enemah voicings](cabinets.md) run in separate networks. The following describes the stock cabinets. A uses a 95 Hz resonance and 5.15 kHz roll-off. B takes the [Marshall 1960AX](https://www.marshall.com/us/en/product/1960ax-4x12-angled-cabinet) as its reference. The UK curve approximates the broad midrange, two peaks around 2.3 and 3.4 kHz and steep treble fall on [Celestion's G12M Greenback response plot](https://celestion.com/product-brochure-pdf.php?id=899). The 110 Hz enclosure resonance and 4.91 kHz low-pass are voicing choices. The published plot is for an 8 Ω driver. The model does not capture the complete cabinet, microphone or room.

Disabling B’s cabinet removes all of its speaker filtering. For a raw amp comparison use Blend 100, Cab off, Lead Gain 8.5/20 and Volume B 5/10.

Tests exercise component response, the bridge equation, feedback, power compression and recovery, silence, stereo isolation, exact parallel summing, bypass, reset, variable buffer lengths, 44.1–192 kHz and allocation counts. They establish implementation behavior. The cabinet fit uses a reference excerpt. Hardware null testing remains outstanding.
