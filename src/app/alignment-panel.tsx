import { Button, Knob, Plot, Toggle } from '@soundor/components';
import { StyleSheet, Text, View, useParameter } from '@soundor/react';
import { useEffect, useMemo, useState } from 'react';
import { history } from 'soundor:history';
import { ampResponses } from 'soundor:native';
import { closeGestures, parameters as p } from './gestures';
import { responses, estimateDelay, traces } from './alignment';

// Only amp settings affect the probe. Delay and polarity move the existing
// traces immediately, and routing or master trim do not change them.
const probeControls = Object.values(p).filter(({id}) =>
  id === 'input' || (/^(recto|orange|jcm)/.test(id) && !/(On|Delay)$/.test(id)));
const probe = () => responses(ampResponses());

export function AlignmentPanel() {
  const active = useParameter(p.align);
  const invert = useParameter(p.invert);
  const a = useParameter(p.rectoDelay);
  const b = useParameter(p.jcmDelay);
  const [frame, setFrame] = useState(probe);
  const [warning, setWarning] = useState('');

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        setFrame(probe());
        setWarning('');
      }, 120);
    };
    const unsubscribe = probeControls.map(control => control.subscribe(schedule));
    return () => {
      clearTimeout(timer);
      unsubscribe.forEach(stop => stop());
    };
  }, []);

  const lines = useMemo(() => traces(frame, active ? a : 0, active ? b : 0, invert),
    [frame, active, a, b, invert]);

  function apply(auto: boolean) {
    // A click can come before the last knob edit has settled.
    const current = auto ? probe() : frame;
    if (auto) setFrame(current);
    const lag = auto ? estimateDelay(current, invert) : 0;
    if (lag === null) {
      setWarning('No clear match. Check gain and polarity.');
      return;
    }
    setWarning('');
    closeGestures(() => history.transaction(auto ? 'Auto Align' : 'Reset delays', () => {
      p.rectoDelay.set(Math.max(0, -lag));
      p.jcmDelay.set(Math.max(0, lag));
      if (auto) p.align.set(true);
    }));
  }

  return (
    <View style={s.panel}>
      <View style={s.row}>
        <Toggle parameter={p.align} label="Alignment" color="lime" />
        <Button size="sm" onPress={() => apply(true)}>Auto Align</Button>
        <Button size="sm" onPress={() => apply(false)}>Reset delays</Button>
        <Text style={s.note}>{warning || (active ? 'Amp impulse responses  •  Delays applied' :
          'Amp impulse responses  •  Delays bypassed')}</Text>
      </View>
      <View style={s.row}>
        <View style={s.graph}>
          <Plot width={437} height={168} accessibilityLabel="Amp impulse responses">
            <Plot.XAxis domain={[0, 6]} ticks={[0, 1, 2, 3, 4, 5, 6]} format={ms => `${ms} ms`} />
            <Plot.YAxis domain={[-1, 1]} ticks={[-1, 0, 1]} />
            <Plot.Grid />
            <Plot.Line points={lines.a} color="coral" hideInReadout />
            <Plot.Line points={lines.b} color="lime" hideInReadout />
          </Plot>
        </View>
        <View style={s.dial}>
          <Text style={[s.head, {color:'#ff8469'}]}>A / RECTO</Text>
          <Knob parameter={p.rectoDelay} label="Delay" accessibilityLabel="Rectifier Delay" size="md" resetOnHome />
        </View>
        <View style={s.dial}>
          <Text style={[s.head, {color:'#ffd173'}]}>B / JCM</Text>
          <Knob parameter={p.jcmDelay} label="Delay" accessibilityLabel="JCM Delay" size="md" resetOnHome />
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  panel: {width: 662, gap: 12},
  row: {flexDirection: 'row', gap: 10, alignItems: 'center'},
  graph: {width: 437},
  dial: {width: 99, gap: 12, alignItems: 'center'},
  head: {fontSize: 12, letterSpacing: 1, fontWeight: 'bold'},
  note: {flex: 1, textAlign: 'right', color: '#c7cbd0', fontSize: 11},
});
