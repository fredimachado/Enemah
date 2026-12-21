import { Button, Knob, Plot, SegmentedControl, Toggle, formatters } from '@soundor/components';
import { useKnob } from '@soundor/components/headless';
import { StyleSheet, View, useParameter } from '@soundor/react';
import { useEffect, useMemo, useState, type JSX } from 'react';
import { ampInputs, copyInput, type EqAmp, type SelectedInput } from './amp-inputs';

import { responsePoints, type InputEqValues } from './input-eq';

const PLOT_WIDTH = 298;
const PLOT_HEIGHT = 177;
const PLOT_POINTS = PLOT_WIDTH;
const FLAT_RESPONSE: readonly (readonly [number, number])[] = [[20, 0], [20000, 0]];

export interface BandParameter {
  beginGesture(options?: { history?: boolean }): void;
  set(value: number): void;
  endGesture(): void;
}

type BandGesture =
  | { readonly kind: 'idle' }
  | { readonly kind: 'frequency' }
  | { readonly kind: 'both' };

export function displayedResponsePoints(
  enabled: boolean,
  settings: InputEqValues,
  count: number,
): readonly (readonly [number, number])[] {
  return enabled ? responsePoints(settings, count) : FLAT_RESPONSE;
}

export function createBandController(frequency: BandParameter, gain: BandParameter) {
  let gesture: BandGesture = { kind: 'idle' };

  const begin = (): void => {
    if (gesture.kind !== 'idle') return;
    frequency.beginGesture({ history: true });
    gesture = { kind: 'frequency' };
    try {
      gain.beginGesture({ history: true });
      gesture = { kind: 'both' };
    } catch (error) {
      gesture = { kind: 'idle' };
      frequency.endGesture();
      throw error;
    }
  };

  const move = ([hz, db]: readonly [number, number]): void => {
    if (!Number.isFinite(hz) || !Number.isFinite(db)) return;
    const clampedHz = Math.max(20, Math.min(20000, hz));
    const clampedDb = Math.max(-12, Math.min(12, db));
    frequency.set(clampedHz);
    gain.set(clampedDb);
  };

  const end = (): void => {
    const open = gesture;
    gesture = { kind: 'idle' };
    if (open.kind === 'idle') return;
    if (open.kind === 'frequency') {
      frequency.endGesture();
      return;
    }
    try {
      frequency.endGesture();
    } finally {
      gain.endGesture();
    }
  };

  return { begin, move, end };
}

const knobStyles = {
  label: { fontSize: 11 },
  value: { fontSize: 11 },
} as const;

type InputResponse = {
  readonly enabled: boolean;
  readonly settings: InputEqValues;
  readonly points: ReturnType<typeof displayedResponsePoints>;
};

function useInputResponse(input: SelectedInput): InputResponse {
  const enabled = useParameter(input.inEq);
  const inEqType = useParameter(input.inEqType);
  const inEqFreq = useParameter(input.inEqFreq);
  const inEqQ = useParameter(input.inEqQ);
  const inEqGain = useParameter(input.inEqGain);
  const inLowCut = useParameter(input.inLowCut);
  const inHighCut = useParameter(input.inHighCut);
  const definition = useParameter(input.definition);
  return useMemo(() => {
    const settings = { inEqType, inEqFreq, inEqQ, inEqGain, inLowCut, inHighCut, definition };
    return { enabled, settings, points: displayedResponsePoints(enabled, settings, PLOT_POINTS) };
  }, [enabled, inEqType, inEqFreq, inEqQ, inEqGain, inLowCut, inHighCut, definition]);
}

export function InputEqPanel(): JSX.Element {
  const [amp, setAmp] = useState<EqAmp>('recto');
  return (
    <View style={styles.root}>
      <View style={styles.toolbar}>
        <View key={amp} style={styles.headerRow}>
          <Toggle parameter={ampInputs[amp].inEq} label="Input EQ" accessibilityLabel={ampInputs[amp].inEq.info.label} color={amp === 'recto' ? 'coral' : 'lime'} style={styles.toggle} />
          <SegmentedControl
            parameter={ampInputs[amp].inEqType}
            size="sm"
            styles={{ segment: styles.typeSegment }}
          />
        </View>
        <View style={styles.selector}>
          <SegmentedControl<EqAmp> label="Edit input EQ" value={amp} onChange={setAmp} size="sm" fill
            style={{ width: 178 }} options={[
              { value: 'recto', label: 'A / Recto' },
              { value: 'jcm', label: 'B / JCM' },
            ]} />
          <View style={styles.copies}>
            <Button size="sm" styles={{root: styles.copy}} accessibilityLabel="Copy EQ A to B" onPress={() => copyInput('recto')}>A → B</Button>
            <Button size="sm" styles={{root: styles.copy}} accessibilityLabel="Copy EQ B to A" onPress={() => copyInput('jcm')}>B → A</Button>
          </View>
        </View>
      </View>
      <BandEditor key={amp} amp={amp} />
    </View>
  );
}

function BandEditor({ amp }: { amp: EqAmp }) {
  const input = ampInputs[amp];
  const { enabled, settings, points } = useInputResponse(input);
  const otherResponse = useInputResponse(ampInputs[amp === 'recto' ? 'jcm' : 'recto']);
  const accent = amp === 'recto' ? 'coral' : 'lime';
  const qWheel = useKnob({ parameter: input.inEqQ });

  const controller = useMemo(() => createBandController(input.inEqFreq, input.inEqGain), [input.inEqFreq, input.inEqGain]);
  useEffect(() => () => controller.end(), [controller]);

  return (
    <View style={styles.editor}>
      <View style={styles.controls}>
        <View style={styles.knobRow}>
          <View style={styles.knobCell}>
            <Knob
              parameter={input.inEqFreq}
              label="Frequency"
              accessibilityLabel={input.inEqFreq.info.label}
              size="sm"
              resetOnHome
              styles={knobStyles}
            />
          </View>
          <View style={styles.knobCell}>
            <Knob
              parameter={input.inEqQ}
              label="Q"
              accessibilityLabel={input.inEqQ.info.label}
              size="sm"
              resetOnHome
              styles={knobStyles}
            />
          </View>
          <View style={styles.knobCell}>
            <Knob
              parameter={input.inEqGain}
              label="Gain"
              accessibilityLabel={input.inEqGain.info.label}
              size="sm"
              origin={0}
              resetOnHome
              styles={knobStyles}
            />
          </View>
        </View>
        <View style={styles.knobRow}>
          <View style={styles.knobCell}>
            <Knob parameter={input.inLowCut} label="Low Cut" accessibilityLabel={input.inLowCut.info.label} size="sm" resetOnHome styles={knobStyles} />
          </View>
          <View style={styles.knobCell}>
            <Knob parameter={input.inHighCut} label="High Cut" accessibilityLabel={input.inHighCut.info.label} size="sm" resetOnHome styles={knobStyles} />
          </View>
          <View style={styles.knobCell}>
            <Knob parameter={input.definition} label="Definition" accessibilityLabel={input.definition.info.label} size="sm" origin={0} resetOnHome styles={knobStyles} />
          </View>
        </View>
      </View>
      <View style={styles.plotColumn}>
        <Plot width={PLOT_WIDTH} height={PLOT_HEIGHT} accessibilityLabel={`${input.inEq.info.label} response`}>
          <Plot.XAxis
            domain={[20, 20000]}
            scale="log"
            ticks={[20, 100, 1000, 5000, 20000]}
            format={hz => (hz >= 1000 ? `${hz / 1000} kHz` : `${hz} Hz`)}
          />
          <Plot.YAxis
            domain={[-15, 15]}
            ticks={[-12, -6, 0, 6, 12]}
            format={formatters.decibels}
          />
          <Plot.Grid />
          <Plot.Line points={otherResponse.points} extend color={amp === 'recto' ? 'lime' : 'coral'} opacity={0.35} hideInReadout />
          <Plot.Line
            points={points}
            extend
            color={enabled ? accent : '#7f8090'}
            opacity={enabled ? 1 : 0.65}
          />
          <Plot.Marker
            x={settings.inEqFreq}
            y={settings.inEqGain}
            color={enabled ? accent : '#9ca399'}
            accessibilityLabel={`${input.inEq.info.label} band`}
            describeValue={(hz, db) => `${input.inEqFreq.format(hz)}, ${input.inEqGain.format(db)}`}
            constrain={([hz, db]) => [
              Math.max(20, Math.min(20000, hz)),
              Math.max(-12, Math.min(12, db)),
            ]}
            onMoveStart={controller.begin}
            onMove={controller.move}
            onMoveEnd={controller.end}
            onWheel={qWheel.handlers.onWheel}
          />
        </Plot>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  plotColumn: { width: PLOT_WIDTH },
  root: { gap: 10 },
  toolbar: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  selector: { width: PLOT_WIDTH, flexDirection: 'row', alignItems: 'center', gap: 8 },
  copies: { flexDirection: 'row', gap: 6 },
  copy: { width: 53, paddingHorizontal: 3 },
  editor: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  controls: { width: 350, gap: 8 },
  headerRow: {
    width: 350,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  toggle: {
    width: 96,
  },
  typeSegment: {
    paddingHorizontal: 5,
  },
  knobRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 14,
  },
  knobCell: {
    width: 106,
    alignItems: 'center',
  },
});
