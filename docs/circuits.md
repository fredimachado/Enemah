# Circuit notes

The targets are two specific high-gain signal paths. The signal is dry from input to speaker. There is no spring tank, reverb send or return, delay, room or recorded ambience. The other channels, channel cloning, selectable rectification, effects loops, half-power switches and recording outputs are outside this model.

## A · Triple Rectifier

The [two-channel owner's manual](https://mesa-boogie.imgix.net/media/User%20Manuals/2chRecto.pdf) identifies the family. The [RP-1F preamp, power and switching drawings](https://schematicsonline.com/wp-content/uploads/2022/12/Mesa_Boogie_dualrectifier.pdf) show a **Dual**. The Triple model extrapolates from that drawing to three parallel 6L6s on each half of the output transformer. The design target is Red Modern, Bold, silicon rectification. Revision-specific Triple transformer and supply measurements are unavailable.

1. The red normal column on sheet 6 selects the gain pad through LDR4, bypassed cathodes and the red tone circuit. The V1A plate load is 220 kΩ. The 680 kΩ / 2 nF branch parallels the 2.2 MΩ / 82 pF branch before the 1 MΩ gain control. Its bright capacitor is 1 nF.
2. V2A drives the unbypassed 39 kΩ cathode stage through 20 nF and 470 kΩ. The cold stage includes the 1 nF plate shunt. Its 20 nF output feeds a 330 kΩ return and 220 kΩ stopper. V3A directly drives the cathode follower.
3. The follower drives a passive network with a 47 kΩ slope resistor, 680 pF treble and two 20 nF caps. Presence changes the red treble bleed. The 1 MΩ master is represented by its load and a tapered gain before the phase inverter. The red normal switch setting leaves the global feedback loop open.

## B · JCM900

The [4100 service sheets](https://schematicheaven.net/marshallamps/jcm900_dualrev_100w_4100.pdf) give the JMP52-02 preamp on page 2 and the 4100-60-02 issue 11 power amp on page 3. This picks the four-5881 version. The [Dr.Tube archive](https://www.drtube.com/marshall-jcm900/) also lists other revisions.

1. IC1b uses the 4.7 kΩ / 47 nF leg and 100 kΩ / 470 pF feedback. IC6b gain follows the 1 MΩ feedback pot over 10 kΩ, rolled off by 220 pF. Op-amp rails are approximated at ±13 V.
2. The 220 nF coupling capacitor and 4.7 kΩ resistor feed BR2 and D10. Each polarity sees three junctions. A lookup table solves the diode equation against the instantaneous impedance of the following passive pre-EQ. IC4b buffers that network.
3. R13 returns signal from the tone stack input through 220 kΩ to V1A's grid. The solver includes the direct-coupled follower, 100 nF C11 and the input resistor in that loop. This keeps most clipping ahead of the valves. See also [Swell's circuit analysis](https://bench.swellamps.com/preamp-hybrid-1990/). The scan is ambiguous at VR3. The model uses 220 kΩ linear.
4. The 33 kΩ slope, 470 pF treble and two 22 nF capacitors form the stack. Presence alters the V2 cathode bypass through 470 Ω, 220 nF and 10 kΩ. The dry path includes R20, R22 feedback, V2B and an inverting master with 22 pF feedback capacitance. The loop buffers are reduced to their dry gain and loading.

## Power amps and approximations

[Power](../lib/src/power.rs) models a long-tailed pair by differential current steering, followed by a nodal solve of its unequal plate loads, shunt capacitance, 47 nF coupling capacitors and output grid leaks. Positive grid current charges these capacitors. Output current is computed separately for each bank with a smoothed three-halves power law and a voltage knee. The difference drives a reflected primary impedance. The sum drives a first-order supply droop model. The Marshall feeds a filtered 4 Ω tap back into the inverter with one oversampled step of delay.

| Quantity | A | B |
| --- | ---: | ---: |
| Inverter plate loads | 82 / 90 kΩ | 82 / 100 kΩ |
| Grid leaks | 220 kΩ | 150 kΩ |
| Grid bias | −51 V | −50 V |
| Estimated rail | 470 V | 455 V |
| Estimated reflected load | 1.25 kΩ | 1.75 kΩ |
| Estimated effective supply resistance | 65 Ω | 95 Ω |

These are reduced models. Tube curves, bias-current fits, op-amp clipping, parasitic capacitance, tapers, rail voltages and cabinet curves require calibration against hardware. The power model uses a nominal resistive load and band-limited transformer. It omits detailed screen currents, magnetic hysteresis and the complex speaker impedance. The wattages on the faceplates identify the target heads. The normalized output does not report measured watts.

## Implementation and validation

The [Centish baseline](https://github.com/fredimachado/Centish/tree/2835b21fd231a5a3b1f70fae200b2e996fd71022/lib) supplies the adapted 12AX7 load-line solver, RC network solver, biquads and offline renderer. Networks use trapezoidal capacitor histories and retain charge as knobs move. The [Koren model](https://www.normankoren.com/Audio/Tubemodspice_article.html) motivates the triode curve. The simple speaker sections use [RBJ biquads](https://www.w3.org/TR/audio-eq-cookbook/).

The shared input is calibrated at 1.5 V peak per full-scale sample. Nonlinear stages run at 4× below 64 kHz and 2× above or at that rate. Controls smooth over a 5 ms time constant, with component updates every 16 frames. Each cabinet runs after decimation. B's secondary polarity is chosen for constructive summing on a dry guitar test. Invert JCM flips it. The output is a linear crossfade with common trim and a full-scale safety clamp.

A uses a 95 Hz resonance and 5.15 kHz roll-off. B takes the [Marshall 1960AX](https://www.marshall.com/us/en/product/1960ax-4x12-angled-cabinet) as its reference. The UK curve approximates the broad midrange, two peaks around 2.3 and 3.4 kHz and steep treble fall on [Celestion's G12M Greenback response plot](https://celestion.com/product-brochure-pdf.php?id=899). The 110 Hz enclosure resonance and 4.91 kHz low-pass are voicing choices. The published plot is for an 8 Ω driver. The model does not capture the complete cabinet, microphone or room.

The JCM defaults lower the gain and master to preserve more attack through the diode bridge and phase inverter. The circuit values stay the same. Disabling B's cabinet removes all of its speaker filtering.

Tests exercise component response, the bridge equation, feedback, power compression and recovery, silence, stereo isolation, exact parallel summing, bypass, reset, variable buffer lengths, 44.1–192 kHz and allocation counts. They establish implementation behavior. No hardware null test, reference track fit or album tone match has been performed.
