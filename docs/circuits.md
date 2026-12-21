# Circuit notes

The targets are two specific high-gain signal paths. The signal is dry from input to speaker. There is no spring tank, reverb send or return, delay, room or recorded ambience. The other channels, channel cloning, selectable rectification, external effects connections, half-power switches and recording outputs are outside this model.

## A · Triple Rectifier

The [two-channel owner's manual](https://mesa-boogie.imgix.net/media/User%20Manuals/2chRecto.pdf) identifies the family. The [RP-1F preamp, power and switching drawings](https://schematicsonline.com/wp-content/uploads/2022/12/Mesa_Boogie_dualrectifier.pdf) show a **Dual**. The Triple model extrapolates from that drawing to three parallel 6L6s on each half of the output transformer. The design target is Red Modern, Bold, silicon rectification. Revision-specific Triple transformer and supply measurements are unavailable.

1. The red normal column on sheet 6 selects the gain pad through LDR4, bypassed cathodes and the red tone circuit. The V1A plate load is 220 kΩ. The 680 kΩ / 2 nF branch parallels the 2.2 MΩ / 82 pF branch before the 1 MΩ gain control. Its bright capacitor is 1 nF.
2. V2A drives the unbypassed 39 kΩ cathode stage through 20 nF and 470 kΩ. The cold stage includes the 1 nF plate shunt. Its 20 nF output feeds a 330 kΩ return and 220 kΩ stopper. V3A directly drives the cathode follower.
3. The follower drives a passive network with a 47 kΩ slope resistor, 680 pF treble and two 20 nF caps. Presence changes the red treble bleed. The 1 MΩ master is represented by its load and a tapered gain before the phase inverter. The red normal switch setting leaves the global feedback loop open.

## B · JCM900

The [4100 service sheets](https://schematicheaven.net/marshallamps/jcm900_dualrev_100w_4100.pdf) show several versions. This audit follows **JMP52-02 issue 10** on PDF page 2 and **4100-60-02 issue 11** on pages 5 and 3 (sheets 1 and 2). The selected path is Channel B, empty effects jacks, full power and four 5881s. Page 4 shows a different EL34 version. The [Dr.Tube archive](https://www.drtube.com/marshall-jcm900/) lists other revisions.

### Dry signal path

| Stage | Traced connections and DSP treatment |
| --- | --- |
| Input and IC1b | R35 10 kΩ and C23 100 pF precede C5 100 nF and R6 1 MΩ. R11 4.7 kΩ and C26 47 nF go to ground. R10 100 kΩ and C8 470 pF are in parallel in the feedback path. |
| IC6b Boost | C9 220 nF and R42 10 kΩ feed the inverting pin. VR2 1 MΩ audio taper and C35 220 pF set the feedback impedance. Both gain stages solve the summing node again at the estimated ±13 V limit so the capacitors see the clipped voltages. |
| BR2 and D10 | The scan transposes R58 and C36. The symbols show 220 nF then 4.7 kΩ. A table solves three conducting junctions against the instantaneous pre-EQ load. The diode law is estimated. |
| IC4b | C27 4.7 nF and R41 10 kΩ feed the positive input. R43 4.7 kΩ drives both 220 nF capacitors across the R40/R12/R7 network. R55 is 100 kΩ. R38 10 kΩ parallels C24 100 pF above R37 22 kΩ. Boost drives R1 68 kΩ directly. R39 is on the other channel. |
| V1a and V1b | 150 kΩ plate and 1.5 kΩ cathode with C2 22 pF from grid to moving cathode. The direct-coupled follower has a 100 kΩ cathode resistor. R13 220 kΩ returns signal after C11 100 nF to the first grid. The solve estimates 800 Ω follower output resistance. See [Swell's analysis](https://bench.swellamps.com/preamp-hybrid-1990/). |
| Tone and IC5b | R61 33 kΩ, C37 470 pF, C38/C39 22 nF, VR4 22 kΩ and VR5 1 MΩ. VR3 is interpreted as 220 kΩ linear. R59 and R60 are equal 470 kΩ resistors, halving the signal at the buffer. |
| Empty jacks and IC5a | Trace BL and RD across sheet 1. The ring contacts route BL through R11 220 kΩ to the inverting return. VR1a plus R1 loads C13 10 µF with 13.3 kΩ in parallel with R11. R15 100 kΩ and C12 47 pF give about −0.455 V/V midband, or −0.227 V/V from the treble wiper. The earlier build assumed +1 V/V after IC5b. |
| V2a and Presence | R3 100 kΩ plate and R16 2.2 kΩ cathode. VR6 10 kΩ, R45 470 Ω and C28 220 nF bypass the cathode. Presence acts here. C14 47 nF drives R20 2.2 MΩ and sees the passive R23/C16/R24/C17 load. No wet signal is generated. |
| V2b and Master B | R19 220 kΩ grid return, R18 1.2 kΩ cathode and R4 100 kΩ plate. The muted branch is approximated by R21 + R44 to AC ground. R22 470 kΩ returns signal after C15 100 nF. IC8b inverts through R47 220 kΩ with VR10 1 MΩ and C48 22 pF. The master uses an ideal feedback filter and an output swing limit. |

### Power amp

| Stage | Traced connections and DSP treatment |
| --- | --- |
| V3 phase inverter | C7 22 nF, R20/R21 1 MΩ, R19 1 kΩ, R18 15 kΩ and C8 100 nF. Both ECC83 sections share the cathode current. The solver uses a three-halves law with µ = 100 and an estimated 370 V supply, yielding 0.991 and 0.868 mA at idle. |
| Anodes and output grids | R22/R23 82/100 kΩ, C14 100 pF across R22, C15 100 pF between anodes. C9 and C10 47 nF drive 150 kΩ returns to −50 V. The drawing also lists a US −42 V setting. Each parallel pair has individual 1.5 kΩ stoppers. Grid current loads V3 and charges the coupling capacitors. |
| V4–V7 and supplies | Two 5881s per bank. The model estimates screen current at 8% of plate current through each 470 Ω resistor and the common R35 100 Ω feed. It uses 100 µF at the main rail and 50 µF at the screen node. V1/V2 use a fixed estimated 325 V. R30, R5, the bias supply and mains ripple are outside the solve. |
| Transformer and feedback | VL1 takes the 4 Ω tap through R17 47 kΩ in parallel with C13 100 pF. R6 4.7 kΩ and the head-only 4.7 kΩ / 22 nF series branch terminate the tail. Two corrections update the tap within the sample before committing capacitor histories. The load stays resistive with Cab off. |

### Checks against continuous-time calculations

The [preamp tests](../lib/src/preamp.rs) center all knobs, use 10 µV peak and check IC1b, IC6b, BR2, IC4b input, tone stack and dry return at 100 Hz, 1 kHz and 4 kHz. V1 and V2 have broader gain bounds due to the valve approximations. A separate overdrive step checks C35 recovery.

The [power tests](../lib/src/power.rs) use a 1 mV peak sine at C7 and an internal rate of 192 kHz. The independent calculation linearizes both V3 sections at idle with transconductance 1.5 × 0.00188 × (I / 0.00188)^(1/3) in siemens with I in amperes. The grid, cathode, plate and feedback nodes are solved together with capacitor admittances jωC. The transformer uses estimated 35 Hz and 14.5 kHz corners. Magnitudes below are per volt at C7 before cabinet or blend calibration. The last column is primary voltage divided by 820 V. The test requires agreement within 0.5% under these assumptions.

| Hz | C9 output | C10 output | R6 junction | Normalized output |
| ---: | ---: | ---: | ---: | ---: |
| 80 | 11.220 | 11.960 | 0.6152 | 0.16047 |
| 1,000 | 12.325 | 13.121 | 0.5567 | 0.19167 |
| 3,000 | 14.332 | 15.316 | 0.4851 | 0.21912 |
| 8,000 | 15.268 | 16.771 | 0.4449 | 0.21039 |

## Shared power model and approximations

A retains its simpler current-steering inverter. Both heads use a smoothed three-halves output current law, a plate voltage knee and a band-limited transformer. The difference between bank currents drives the reflected primary load. Their sum drives supply droop.

| Quantity | A | B |
| --- | ---: | ---: |
| Inverter plate loads | 82 / 90 kΩ | 82 / 100 kΩ |
| Grid leaks | 220 kΩ | 150 kΩ |
| Grid bias | −51 V | −50 V |
| Estimated rail | 470 V | 455 V |
| Estimated reflected load | 1.25 kΩ | 1.75 kΩ |
| Estimated effective supply resistance | 65 Ω | 95 Ω |

These are reduced models. Tube curves, bias-current fits, op-amp clipping, parasitic capacitance, tapers, rail voltages and cabinet curves require calibration against hardware. The power model uses a nominal resistive load and band-limited transformer. It omits measured screen curves, magnetic hysteresis and complex speaker impedance. The wattages on the faceplates identify the target heads. The normalized output does not report measured watts.

## Implementation and validation

The [Centish baseline](https://github.com/fredimachado/Centish/tree/2835b21fd231a5a3b1f70fae200b2e996fd71022/lib) supplies the adapted 12AX7 load-line solver, RC network solver, biquads and offline renderer. Networks use trapezoidal capacitor histories and retain charge as knobs move. The [Koren model](https://www.normankoren.com/Audio/Tubemodspice_article.html) motivates the triode curve. The simple speaker sections use [RBJ biquads](https://www.w3.org/TR/audio-eq-cookbook/).

The shared input is calibrated at 1.5 V peak per full-scale sample. Nonlinear stages run at 4× below 64 kHz and 2× above or at that rate. Controls smooth over a 5 ms time constant, with component updates every 16 frames. Each cabinet runs after decimation. IC5a supplies the inversion that previously required a sign change at B's output. B has a fixed 2× level calibration after the feedback takeoff to keep the default blend balanced. Invert JCM flips it. The output is a linear crossfade with common trim and a full-scale safety clamp.

A uses a 95 Hz resonance and 5.15 kHz roll-off. B takes the [Marshall 1960AX](https://www.marshall.com/us/en/product/1960ax-4x12-angled-cabinet) as its reference. The UK curve approximates the broad midrange, two peaks around 2.3 and 3.4 kHz and steep treble fall on [Celestion's G12M Greenback response plot](https://celestion.com/product-brochure-pdf.php?id=899). The 110 Hz enclosure resonance and 4.91 kHz low-pass are voicing choices. The published plot is for an 8 Ω driver. The model does not capture the complete cabinet, microphone or room.

Disabling B’s cabinet removes all of its speaker filtering. For a raw amp comparison use Blend 100, Cab off, Gain 8.5/20 and Master 5/10.

Tests exercise component response, the bridge equation, feedback, power compression and recovery, silence, stereo isolation, exact parallel summing, bypass, reset, variable buffer lengths, 44.1–192 kHz and allocation counts. They establish implementation behavior. No hardware null test, reference track fit or album tone match has been performed.
