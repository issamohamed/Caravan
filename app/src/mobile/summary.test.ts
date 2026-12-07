import { describe, expect, it } from 'vitest'
import demoDay from '../../fixtures/demo-day/bundle.json'
import { recordsFor } from '../data/mock'
import type { Bundle } from '../fhir/types'
import { DEMO_DAY } from '../seed/day'
import { morningArrivals } from '../web/morning'
import { harold, stops } from './content-radonc'
import { preset, reducer, type Answers, type State } from './state'
import { summarize } from './summary'

const at = '10:45:00 AM'
const with_ = (s: State, patch: Partial<Answers>) => reducer(s, { type: 'answer', patch })

describe('summarize()', () => {
  it('shows where a primary care check-in stands', () => {
    expect(summarize(preset('arrival', at))).toMatchObject({ id: 'wallace', status: 'idle', statusLabel: 'Visit today · not started', of: 5, done: 0 })
    expect(summarize(preset('reason', at))).toMatchObject({ status: 'progress', statusLabel: 'In progress · question 4 of 5', q: 4, done: 3 })
    expect(summarize(preset('help', at))).toMatchObject({ status: 'help', statusLabel: 'Needs help' })
    expect(summarize(preset('done', at))).toMatchObject({ status: 'checked', statusLabel: 'Checked in · #214', done: 5 })
  })

  it('raises each primary care flag from its answer', () => {
    const base = preset('review', at)
    const texts = (patch: Partial<Answers>) => summarize(with_(base, patch)).flags.map((f) => f.text)
    expect(texts({})).toEqual(['Brought pill bottles: nurse to review', 'Reason: Hypertension follow-up'])
    expect(texts({ contact: 'changed' })).toContain('Contact info needs an update')
    expect(texts({ insurance: 'new', cardPhoto: true })).toContain('New insurance card · photo attached')
    expect(texts({ insurance: 'none' })).toContain('No insurance: talk about payment options')
    const medical = { ...preset('medlist', at), screen: 'review' as const }
    expect(summarize(medical).flags[0].text).toBe('Medicine change: Atorvastatin stopped')
  })

  it('passes a treatment day’s weekly answers to the desk with the rule that flagged them', () => {
    const sum = summarize(preset('day', at))
    expect(sum).toMatchObject({ id: 'bennett', status: 'checked', of: 4 })
    expect(sum.flags).toEqual([
      { text: 'Pain 7 of 10, up 4 from last week. Nurse to review before the visit.', tone: 'review', rule: 'Pain 7 or more, or up 3 or more from last week' },
      { text: 'Eating a little less this week. Nurse to decide on a dietitian visit.', tone: 'note', rule: 'Eating less this week' },
    ])
    expect(sum.answers.map((a) => a.label)).toEqual(['Pain today', 'Where it hurts', 'Eating this week', 'New since last week'])
  })
})

describe('Harold on the phone and on the demo day', () => {
  it('has the same stops and treatment number in both places', () => {
    const record = morningArrivals(recordsFor(demoDay as unknown as Bundle, DEMO_DAY)).find((a) => a.id === 'bennett')!
    expect(record.name).toBe(harold.full)
    expect(record.treatment).toEqual({ n: harold.treatment.n, of: harold.treatment.of })
    expect(record.stops?.map((st) => [st.time, st.what, st.where])).toEqual(stops.map((st) => [st.time, st.what, st.where]))
  })
})

describe('treatment-day wording', () => {
  // a grade score means nothing for a one- or two-word label, so only sentences are scored
  it('keeps every simple question and longer answer at grade 5 or below', async () => {
    const { readability } = await import('../shared/util')
    const { weekly } = await import('./content-radonc')
    const simple = Object.values(weekly).flatMap((q) => [q.simple.title, q.simple.sub, ...('choices' in q ? q.choices.map((c) => c.simple).filter((c) => c.split(' ').length >= 4) : [])])
    const hard = simple.filter((t) => t && readability(t).grade > 5)
    expect(hard).toEqual([])
  })
})
