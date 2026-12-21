import { history } from 'soundor:history';
import type { Parameter } from 'soundor:parameters';
import { closeGestures, parameters as p } from './gestures';

export type EqAmp = 'recto' | 'jcm';
type EqChoice = ReturnType<typeof p.rectoInEqType.get>;

export interface InputParameters {
  readonly inEq: Parameter<boolean>;
  readonly inEqType: Parameter<EqChoice>;
  readonly inEqFreq: Parameter<number>;
  readonly inEqQ: Parameter<number>;
  readonly inEqGain: Parameter<number>;
  readonly inLowCut: Parameter<number>;
  readonly inHighCut: Parameter<number>;
  readonly definition: Parameter<number>;
}

export const ampInputs = {
  recto: {
    inEq: p.rectoInEq, inEqType: p.rectoInEqType, inEqFreq: p.rectoInEqFreq, inEqQ: p.rectoInEqQ,
    inEqGain: p.rectoInEqGain, inLowCut: p.rectoInLowCut, inHighCut: p.rectoInHighCut, definition: p.rectoDefinition,
  },
  jcm: {
    inEq: p.jcmInEq, inEqType: p.jcmInEqType, inEqFreq: p.jcmInEqFreq, inEqQ: p.jcmInEqQ,
    inEqGain: p.jcmInEqGain, inLowCut: p.jcmInLowCut, inHighCut: p.jcmInHighCut, definition: p.jcmDefinition,
  },
} as const satisfies Record<EqAmp, InputParameters>;

export type SelectedInput = (typeof ampInputs)[EqAmp];

export function copyInput(from: EqAmp): void {
  const source = ampInputs[from];
  const destination = ampInputs[from === 'recto' ? 'jcm' : 'recto'];
  closeGestures(() => history.transaction(from === 'recto' ? 'Copy A to B' : 'Copy B to A', () => {
    destination.inEq.set(source.inEq.get());
    destination.inEqType.set(source.inEqType.get());
    destination.inEqFreq.set(source.inEqFreq.get());
    destination.inEqQ.set(source.inEqQ.get());
    destination.inEqGain.set(source.inEqGain.get());
    destination.inLowCut.set(source.inLowCut.get());
    destination.inHighCut.set(source.inHighCut.get());
    destination.definition.set(source.definition.get());
  }));
}
