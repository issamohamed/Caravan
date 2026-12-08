import { describe, expect, it } from 'vitest'
import { emptyAnswers, preset, reducer, SCREENS, type Action, type Answers, type State } from './state'

const at = '9:20:00 AM'
const run = (s: State, ...acts: Action[]) => acts.reduce(reducer, s)
const next: Action = { type: 'next', at }
const answer = (patch: Partial<Answers>): Action => ({ type: 'answer', patch })

describe('presets', () => {
  it.each(SCREENS)('%s opens on a real screen with a history that leads to it', (route) => {
    const s = preset(route, at)
    expect(SCREENS).toContain(s.screen)
    expect(s.history).not.toContain(s.screen)
    expect(s.events.length).toBeGreaterThan(0)
  })

  it('opens the help screen on question 2 with help already requested', () => {
    const s = preset('help', at)
    expect(s.screen).toBe('meds')
    expect(s.help).toBe('open')
    expect(s.events[0].kind).toBe('help')
  })

  it('opens the medical terms screen with the medical wording', () => {
    expect(preset('medlist', at)).toMatchObject({ screen: 'medlist', wording: 'medical', wordingBy: 'answer' })
  })
})

describe('moving through the questions', () => {
  it('never moves on without an answer, and nudges instead', () => {
    const s = run(preset('contact', at), next)
    expect(s.screen).toBe('contact')
    expect(s.nudge).toBe(1)
    expect(run(s, next).nudge).toBe(2)
  })

  it('clears the nudge once the patient answers', () => {
    const s = run(preset('contact', at), next, answer({ contact: 'same' }))
    expect(s.nudge).toBe(0)
  })

  it('logs each answer as a QuestionnaireResponse item', () => {
    const s = run(preset('contact', at), answer({ contact: 'same' }), next)
    expect(s.screen).toBe('meds')
    expect(s.events[0]).toMatchObject({ kind: 'fhir', resource: 'QuestionnaireResponse item 1' })
  })

  it('marks the appointment as arrived when the patient starts', () => {
    const s = run(preset('arrival', at), next)
    expect(s.screen).toBe('contact')
    expect(s.events[0].resource).toBe('Appointment.status = arrived')
  })
})

describe('question 2 sets the wording', () => {
  const after = (meds: 'yes' | 'some' | 'no' | 'none') => run(preset('meds', at), answer({ meds }), next)

  it('“Yes, I know them” leads to the medication list in medical terms', () => {
    expect(after('yes')).toMatchObject({ screen: 'medlist', wording: 'medical', wordingBy: 'answer' })
  })

  it.each(['some', 'no'] as const)('“%s” leads to the pill-bottle question in simple words', (meds) => {
    expect(after(meds)).toMatchObject({ screen: 'brought', wording: 'simple', wordingBy: 'answer' })
  })

  it('“I don’t take any” skips question 3', () => {
    expect(after('none').screen).toBe('reason')
  })

  it('keeps a wording the patient chose themselves', () => {
    const s = run(preset('meds', at), { type: 'wording', wording: 'simple', at }, answer({ meds: 'yes' }), next)
    expect(s).toMatchObject({ screen: 'brought', wording: 'simple', wordingBy: 'patient' })
  })

  it('has no age, birth date or other demographic in the state it decides from', () => {
    const keys = [...Object.keys(preset('meds', at)), ...Object.keys(emptyAnswers())].map((k) => k.toLowerCase())
    for (const banned of ['age', 'dob', 'birth', 'language', 'race', 'disability']) expect(keys.some((k) => k.includes(banned))).toBe(false)
  })
})

describe('the wording switch', () => {
  it('swaps question 3 between its two versions', () => {
    const toMedical = run(preset('brought', at), { type: 'wording', wording: 'medical', at })
    expect(toMedical).toMatchObject({ screen: 'medlist', wording: 'medical', wordingBy: 'patient' })
    const back = run(toMedical, { type: 'wording', wording: 'simple', at })
    expect(back.screen).toBe('brought')
  })

  it('tells the desk the patient switched', () => {
    const s = run(preset('contact', at), { type: 'wording', wording: 'medical', at })
    expect(s.events[0].text).toMatch(/switched wording to medical terms/)
  })
})

describe('changing an answer from the review screen', () => {
  it('goes straight back to the review screen after saving', () => {
    const s = run(preset('review', at), { type: 'editFromReview', screen: 'contact' }, answer({ contact: 'changed' }), next)
    expect(s.screen).toBe('review')
    expect(s.editingFromReview).toBe(false)
    expect(s.history.filter((h) => h === 'review')).toHaveLength(0)
  })

  it('Back from the edited question returns to review too', () => {
    const s = run(preset('review', at), { type: 'editFromReview', screen: 'reason' }, { type: 'back' })
    expect(s.screen).toBe('review')
    expect(s.editingFromReview).toBe(false)
  })
})

describe('Back', () => {
  it('does nothing on the first screen', () => {
    const s = preset('arrival', at)
    expect(run(s, { type: 'back' })).toBe(s)
  })

  it('returns to the previous screen', () => {
    expect(run(preset('meds', at), { type: 'back' }).screen).toBe('contact')
  })
})

describe('help from the desk', () => {
  it('logs one help request and keeps the answers', () => {
    const start = run(preset('reason', at), answer({ reason: 'bp' }))
    const s = run(start, { type: 'help', mode: 'open', at })
    expect(s.help).toBe('open')
    expect(s.screen).toBe('reason')
    expect(s.answers).toEqual(start.answers)
    expect(s.events.filter((e) => e.kind === 'help')).toHaveLength(1)
  })

  it('minimising and reopening doesn’t send a second request', () => {
    const s = run(preset('contact', at), { type: 'help', mode: 'open', at }, { type: 'help', mode: 'min', at }, { type: 'help', mode: 'open', at })
    expect(s.events.filter((e) => e.kind === 'help')).toHaveLength(1)
  })

  it('cancelling tells the desk', () => {
    const s = run(preset('contact', at), { type: 'help', mode: 'open', at }, { type: 'helpCancel', at })
    expect(s.help).toBe('off')
    expect(s.events[0].resource).toBe('Communication.status = revoked')
  })
})

describe('sending the check-in', () => {
  it('finishes on the done screen and closes any help request', () => {
    const s = run(preset('review', at), { type: 'help', mode: 'min', at }, { type: 'send', at })
    expect(s).toMatchObject({ screen: 'done', history: [], help: 'off', sentAt: at })
    expect(s.events[0].resource).toBe('QuestionnaireResponse.status = completed')
  })
})

describe('a treatment day', () => {
  it('checks in for the whole day, then asks only the four weekly questions', () => {
    let s = run(preset('plan', at), next)
    expect(s.events[0]).toMatchObject({ text: 'Patient tapped “I’m here for today”', resource: 'Appointment.status = arrived · lab, treatment, visit' })
    expect(s.screen).toBe('pain')
    s = run(s, answer({ pain: 7 }), next, answer({ painWhere: ['lower-back'] }), next, answer({ appetite: 'little' }), next, answer({ symptoms: ['tired'] }), next)
    expect(s.screen).toBe('review')
    expect([...s.history, s.screen]).toEqual(['plan', 'pain', 'where', 'appetite', 'symptoms', 'review'])
    expect(s.events.find((e) => e.text.includes('pain 7'))?.resource).toBe('Observation · pain severity 0–10 (LOINC 72514-3)')
  })

  it('never shows contact or insurance on a treatment day', () => {
    const seen = new Set<string>()
    let s = preset('plan', at)
    for (const act of [next, answer({ pain: 4 }), next, answer({ painWhere: ['chest'] }), next, answer({ appetite: 'no' }), next, answer({ symptoms: ['none'] }), next, { type: 'send', at } as Action]) {
      s = reducer(s, act)
      seen.add(s.screen)
    }
    expect([...seen]).not.toContain('contact')
    expect([...seen]).not.toContain('insurance')
    expect(s.screen).toBe('done')
  })

  it('skips where it hurts when there is no pain', () => {
    expect(run(preset('pain', at), answer({ pain: 0 }), next).screen).toBe('appetite')
  })

  it('lets the desk move the day forward, one step at a time, and never back', () => {
    let s = preset('day', at)
    s = run(s, { type: 'dayStep', step: 1, at }, { type: 'dayStep', step: 2, at })
    expect(s.dayStep).toBe(2)
    expect(s.events[0]).toMatchObject({ text: 'The desk sent “Treatment Room 3 is ready”', resource: 'Communication → patient phone' })
    expect(run(s, { type: 'dayStep', step: 1, at }).dayStep).toBe(2)
    expect(run(preset('arrival', at), { type: 'dayStep', step: 1, at }).dayStep).toBe(0)
  })
})

describe('replies from the desk', () => {
  it('shows who is coming, then closes help on the same question with every answer kept', () => {
    const asked = run(preset('reason', at), answer({ reason: 'checkup' }), { type: 'help', mode: 'open', at })
    const going = run(asked, { type: 'deskGoing', by: 'Dana', at })
    expect(going).toMatchObject({ helper: 'Dana', help: 'open' })
    expect(going.events[0]).toMatchObject({ text: 'Dana is walking over', desk: true })
    const helped = run(going, { type: 'deskHelped', by: 'Dana', at })
    expect(helped).toMatchObject({ help: 'off', helper: null, screen: 'reason' })
    expect(helped.answers).toEqual(asked.answers)
  })

  it('ignores “I’m going” once the patient no longer needs help', () => {
    const s = run(preset('reason', at), { type: 'help', mode: 'open', at }, { type: 'helpCancel', at }, { type: 'deskGoing', by: 'Dana', at })
    expect(s.helper).toBeNull()
  })

  it('notes that the nurse has the answers, once', () => {
    const s = run(preset('done', at), { type: 'deskNurse', at }, { type: 'deskNurse', at })
    expect(s.nurse).toBe(true)
    expect(s.events.filter((e) => e.resource === 'Task → nurse worklist')).toHaveLength(1)
  })
})
