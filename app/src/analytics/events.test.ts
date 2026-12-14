import { describe, expect, it } from 'vitest'
import checkins from '../../../tableau/data/fact_checkin.csv?raw'
import help from '../../../tableau/data/fact_help_request.csv?raw'
import imports from '../../../tableau/data/fact_import_row.csv?raw'
import steps from '../../../tableau/data/fact_step_event.csv?raw'
import { buildEvents, type Row } from './events'

const t = buildEvents()
const ids = (rows: Row[], key: string) => new Set(rows.map((r) => r[key]))
const phone = t.fact_checkin.filter((c) => c.channel === 'Phone')

describe('buildEvents()', () => {
  it('gives the same tables every time', () => {
    expect(buildEvents()).toEqual(t)
  })

  it('counts people through each step the same way as the Insights page', () => {
    const through = Array.from({ length: 7 }, (_, step) => t.fact_step_event.filter((e) => e.step_no === step && e.outcome !== 'stopped').length)
    expect(through).toEqual([412, 405, 398, 371, 362, 355, 349])
    expect(phone.length).toBe(412)
    expect(phone.filter((c) => c.finished_on_phone === 1).length).toBe(349)
  })

  it.each([
    ['fact_checkin', 'date_key', 'dim_date'],
    ['fact_checkin', 'patient_key', 'dim_patient'],
    ['fact_checkin', 'visit_type_key', 'dim_visit_type'],
    ['fact_step_event', 'checkin_key', 'fact_checkin'],
    ['fact_step_event', 'question_version_key', 'dim_question_version'],
    ['fact_help_request', 'checkin_key', 'fact_checkin'],
    ['fact_help_request', 'question_version_key', 'dim_question_version'],
    ['fact_import_row', 'date_key', 'dim_date'],
  ] as const)('%s only points to a %s that exists', (fact, key, dim) => {
    const known = ids(t[dim], key)
    expect(t[fact].filter((r) => r[key] !== null && !known.has(r[key]))).toEqual([])
  })

  it('only counts help on a question the person was shown, once each', () => {
    const shown = new Set(t.fact_step_event.filter((e) => e.outcome !== 'skipped').map((e) => `${e.checkin_key} ${e.question_version_key}`))
    const asked = t.fact_help_request.map((h) => `${h.checkin_key} ${h.question_version_key}`)
    expect(asked.filter((a) => !shown.has(a))).toEqual([])
    expect(new Set(asked).size).toBe(asked.length)
  })

  it('never has a patient twice on one day', () => {
    expect(new Set(t.fact_checkin.map((c) => `${c.date_key} ${c.patient_key}`)).size).toBe(t.fact_checkin.length)
  })

  it.each([
    ['fact_checkin', checkins],
    ['fact_step_event', steps],
    ['fact_help_request', help],
    ['fact_import_row', imports],
  ] as const)('matches the saved %s.csv, so run `npm run analytics` after a change', (name, file) => {
    expect(file.trim().split('\n').slice(1)).toEqual(t[name].map((r) => Object.values(r).join(',')))
  })
})
