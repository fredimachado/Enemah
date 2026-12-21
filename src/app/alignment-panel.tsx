import { Button, Knob, Plot, Toggle } from '@soundor/components';
import { StyleSheet, Text, View, useParameter } from '@soundor/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { history } from 'soundor:history';
import { streams } from 'soundor:native';
import { closeGestures, parameters as p } from './gestures';
import { capture, estimateDelay, traces, type Capture } from './alignment';

export function AlignmentPanel() {
  const active = useParameter(p.align);
  const invert = useParameter(p.invert);
  const a = useParameter(p.rectoDelay);
  const b = useParameter(p.jcmDelay);
  const [held, setHeld] = useState(false);
  const [frame, setFrame] = useState<Capture>();
  const [warning, setWarning] = useState('');
  const recent = useRef<Capture[]>([]);

  useEffect(() => {
    if (held) return;
    const receive = (data: Float32Array) => {
      const next = capture(data);
      if (!next) return;
      const frames = recent.current;
      if (frames[0]?.rate !== next.rate) frames.length = 0;
      frames.push(next);
      if (frames.length > 4) frames.shift();
      setFrame(next);
    };
    const last = streams.ampWaveforms.get();
    if (last && !recent.current.length) receive(last);
    return streams.ampWaveforms.subscribe(receive);
  }, [held]);

  const lines = useMemo(() => traces(frame, active ? a : 0, active ? b : 0, invert),
    [frame, active, a, b, invert]);

  function apply(auto: boolean) {
    const lag = auto ? estimateDelay(recent.current, invert) : 0;
    if (lag === null) {
      setWarning(frame ? 'No clear match. Try another chord.' : 'Play a chord, then click Auto Align.');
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
        <Button size="sm" onPress={() => { setHeld(!held); setWarning(''); }} disabled={!frame}>
          {held ? 'Resume' : 'Freeze'}
        </Button>
        <Text style={s.note}>{warning || (!frame ? 'Play a chord to capture both amps' :
          held ? 'Frozen' : active ? 'Delays applied' : 'Delays bypassed')}</Text>
      </View>
      <View style={s.row}>
        <View style={s.graph}>
          <Plot width={437} height={168} accessibilityLabel="Amp waveforms">
            <Plot.XAxis domain={[0, 6]} ticks={[0, 1, 2, 3, 4, 5, 6]} format={ms => `${ms} ms`} />
            <Plot.YAxis domain={[-1, 1]} ticks={[-1, 0, 1]} />
            <Plot.Grid />
            {frame && <Plot.Line points={lines.a} color="coral" hideInReadout />}
            {frame && <Plot.Line points={lines.b} color="lime" hideInReadout />}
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
