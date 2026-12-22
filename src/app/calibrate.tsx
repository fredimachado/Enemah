import { Button, LevelMeter } from '@soundor/components';
import { Modal, StyleSheet, Text, View, useNativeStream, useParameter } from '@soundor/react';
import { useEffect, useState } from 'react';
import { startCalibration, stopCalibration, streams } from 'soundor:native';
import { closeGestures, parameters as p } from './gestures';

// Sample peak of the dry guitar used to tune the Enemah preset, rounded to 0.1 dB.
const target = -1.8;
const db = (value: number) => `${value > 0 ? '+' : ''}${value.toFixed(1)} dB`;

function Listen({close}: {close: () => void}) {
  const [id, setId] = useState(0);
  const current = useParameter(p.input);
  const frame = useNativeStream(streams.calibration);
  const restart = () => setId(startCalibration());
  useEffect(() => {
    setId(startCalibration());
    return () => stopCalibration();
  }, []);

  const raw = id && frame?.[0] === id ? frame[1] : 0;
  const peak = 20 * Math.log10(raw);
  const trim = Math.round((target - peak) * 10) / 10;
  const waiting = !(peak > -60);
  const warning = waiting ? 'Listening for your guitar…' :
    peak >= -0.1 ? 'Near clipping. Lower your interface gain and retry.' :
    trim > 24 ? 'Signal too low. Raise your interface gain and retry.' : '';
  const apply = () => {
    if (warning) return;
    closeGestures(() => p.input.set(trim, {history: {label: 'Calibrate input'}}));
    close();
  };
  return (
    <Modal onRequestClose={close} dismissOnBackdropPress accessibilityLabel="Calibrate input" backdropStyle={s.backdrop}>
      <View style={s.center}>
        <View style={s.card}>
          <Text accessibilityRole="header" style={s.title}>Calibrate input</Text>
          <Text style={s.note}>Play a few of your hardest chords. Enemah holds the loudest peak before Input and Gate.</Text>
          <View style={s.measure}>
            <View style={s.row}>
              <Text style={s.note}>Dry peak</Text>
              <Text style={s.value}>{waiting ? '—' : db(peak) + 'FS'}</Text>
            </View>
            <LevelMeter label="Dry peak" value={waiting ? -60 : peak} orientation="horizontal"
              length={352} size="lg" max={0} ticks={[-60,-36,-24,-12,0]} fallRate={0} />
            <View style={s.row}>
              <Text style={s.note}>Input trim</Text>
              <Text style={s.value}>{warning ? db(current) : `${db(current)} → ${db(trim)}`}</Text>
            </View>
          </View>
          <Text style={warning && !waiting ? s.warning : s.note}>
            {warning || `Apply sets Input to match the Enemah DI peak of ${target} dBFS.`}
          </Text>
          <View style={s.buttons}>
            <Button onPress={close}>Cancel</Button>
            <Button onPress={restart}>Retry</Button>
            <Button variant="accent" onPress={apply} disabled={!!warning}>Apply</Button>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function Calibrate() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" onPress={() => closeGestures(() => setOpen(true))}>Calibrate</Button>
      {open && <Listen close={() => setOpen(false)} />}
    </>
  );
}

const s = StyleSheet.create({
  backdrop: {backgroundColor: 'rgba(0,0,0,0.58)'},
  center: {flex: 1, alignItems: 'center', justifyContent: 'center', pointerEvents: 'box-none'},
  card: {width: 428, padding: 22, gap: 16, borderRadius: 8, backgroundColor: '#20252a',
    borderWidth: 1, borderColor: '#51575b'},
  title: {fontSize: 19, fontWeight: 'bold', color: '#f2f0e6'},
  note: {fontSize: 14, color: '#d4d6d5'},
  measure: {padding: 14, gap: 10, borderRadius: 5, backgroundColor: '#14181b'},
  row: {flexDirection: 'row', justifyContent: 'space-between'},
  value: {fontSize: 14, fontWeight: 'bold', color: '#f2f0e6'},
  warning: {fontSize: 14, color: '#ff927c'},
  buttons: {flexDirection: 'row', justifyContent: 'flex-end', gap: 8},
});
