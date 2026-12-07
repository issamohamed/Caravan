import type { Summary } from '../mobile/summary'
import type { PhoneCheckin } from './data'

// A patient's phone summary -> their card on Phone check-ins. Used by the stage page,
// and by the scripted morning when it replays a phone check-in.
export function fromSummary(sum: Summary, at: string, prev?: PhoneCheckin, display?: { large?: boolean }): PhoneCheckin {
  const radonc = sum.visit === 'radonc'
  const q = sum.status === 'review' ? sum.of : Math.max(1, sum.q)
  const going = prev?.state === 'going' && sum.status === 'help'
  const state: PhoneCheckin['state'] = going ? 'going' : sum.status === 'help' ? 'help' : sum.status === 'checked' ? 'checked' : sum.status === 'progress' || sum.status === 'review' ? 'progress' : 'idle'
  const note =
    state === 'going'
      ? (prev?.note ?? '')
      : state === 'help'
        ? `Asked for help on ${sum.status === 'help' && sum.q ? `question ${sum.q}` : 'the phone'}. Waiting where they are.`
        : state === 'checked'
          ? radonc
            ? 'Checked in for the day: lab, treatment and weekly visit.'
            : sum.flags.some((f) => f.text.startsWith('Brought'))
              ? 'For the nurse: review medicines from the bottles she brought.'
              : 'Checked in by phone.'
          : sum.status === 'desk'
            ? 'Coming to the desk to check in instead.'
            : state === 'progress'
              ? `On question ${q} of ${sum.of} on their phone.`
              : (prev?.note ?? '')
  return {
    ...(prev ?? { id: sum.id, name: sum.name, time: sum.when.split(' ')[0], provider: '' }),
    id: sum.id,
    name: sum.name,
    state,
    q,
    of: sum.of,
    wording: sum.wording,
    large: display?.large ?? prev?.large,
    note,
    answers: sum.answers,
    flags: sum.flags,
    dayStep: sum.dayStep,
    at: state === 'idle' ? prev?.at : state === 'checked' && prev?.state !== 'checked' ? at : (prev?.at ?? at),
    number: state === 'checked' ? sum.checkinNo : undefined,
  }
}
