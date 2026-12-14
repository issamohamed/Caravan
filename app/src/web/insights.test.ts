import { describe, expect, it } from 'vitest'
import { buildEvents, type Row } from '../analytics/events'
import { ageBands, checkinByHour, funnel, helpByQuestion, keyNumbers, rowsReady } from './insights'

// Works the numbers out again without SQL. If one fails after a change to the events, run `npm run analytics`.
const t = buildEvents()
const phone = t.fact_checkin.filter((c) => c.channel === 'Phone')
const asked = new Set(t.fact_help_request.map((h) => h.checkin_key))
const ageOf = new Map(t.dim_patient.map((p) => [p.patient_key, p.age_group]))
const periodOf = new Map(t.dim_date.map((d) => [d.date_key, d.period]))
const share = (rows: Row[], yes: (r: Row) => boolean) => Math.round((rows.filter(yes).length / rows.length) * 100)
const median = (rows: Row[]) => {
  const m = rows.map((r) => Number(r.minutes_to_checkin)).toSorted((a, b) => a - b)
  const middle = (m[(m.length - 1) >> 1] + m[m.length >> 1]) / 2
  // hundredths first, so 2.35 stored as 2.3499 still rounds up
  return Math.round(Math.round(middle * 100) / 10) / 10
}
const during = (period: string) => t.fact_checkin.filter((c) => periodOf.get(c.date_key) === period)

describe('the numbers on the Insights page', () => {
  it('has the right key numbers', () => {
    expect(keyNumbers).toMatchObject({
      started: phone.length,
      finished: share(phone, (c) => c.finished_on_phone === 1),
      help: share(phone, (c) => asked.has(c.checkin_key)),
      before: median(during('Before')),
      after: median(during('With Caravan')),
    })
    expect(rowsReady).toBe(share(t.fact_import_row, (r) => r.status === 'Ready' || r.status === 'Note'))
  })

  it('agrees with itself: the funnel and the age table give the same totals', () => {
    const overall = (pick: 'completion' | 'help') => ageBands.reduce((sum, a) => sum + a[pick] * a.n, 0) / funnel[0].n
    expect(ageBands.reduce((sum, a) => sum + a.n, 0)).toBe(funnel[0].n)
    expect(funnel[0].n).toBe(keyNumbers.started)
    expect(Math.abs(overall('completion') - (funnel[6].n / funnel[0].n) * 100)).toBeLessThan(1)
    expect(Math.abs(overall('help') - keyNumbers.help)).toBeLessThan(1)
  })

  it('counts who stopped at each step', () => {
    expect(funnel.map((f) => f.stopped)).toEqual(funnel.map((_, step) => t.fact_step_event.filter((e) => e.step_no === step && e.outcome === 'stopped').length))
  })

  it('gives help requests per 100 times a question was shown', () => {
    for (const [v, asks, shown] of [
      [3, 'v3Asked', 'v3Shown'],
      [4, 'v4Asked', 'v4Shown'],
    ] as const) {
      for (const h of helpByQuestion) {
        const key = t.dim_question_version.find((q) => q.version === v && q.question === h.question)!.question_version_key
        expect(h[shown]).toBe(t.fact_step_event.filter((e) => e.question_version_key === key && e.outcome !== 'skipped').length)
        expect(h[asks]).toBe(t.fact_help_request.filter((r) => r.question_version_key === key).length)
        expect(h[v === 3 ? 'v3' : 'v4']).toBeCloseTo((h[asks] / h[shown]) * 100, 1)
      }
    }
  })

  it('has the right shares for each age group', () => {
    for (const a of ageBands) {
      const group = phone.filter((c) => ageOf.get(c.patient_key) === a.band)
      const chose = group.filter((c) => c.wording !== null)
      expect(a).toEqual({ band: a.band, n: group.length, medical: share(chose, (c) => c.wording === 'Medical terms'), completion: share(group, (c) => c.finished_on_phone === 1), help: share(group, (c) => asked.has(c.checkin_key)) })
    }
  })

  it('has the median minutes for each hour', () => {
    const at = (hour: number, period: string) => median(during(period).filter((c) => c.arrival_hour === hour))
    expect(checkinByHour).toEqual([8, 9, 10, 11, 12, 1, 2, 3, 4].map((h) => ({ h: String(h), before: at(h < 8 ? h + 12 : h, 'Before'), after: at(h < 8 ? h + 12 : h, 'With Caravan') })))
  })
})
