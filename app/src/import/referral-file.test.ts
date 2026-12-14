import { describe, expect, it } from 'vitest'
import csvText from '../../fixtures/referrals/referrals_week43.csv?raw'
import expected from '../../fixtures/referrals/referrals_week43.expected.json'
import records from '../../fixtures/referrals/records.json'
import { MASK } from '../checks/masking'
import { checkRow } from '../checks/row'
import { referralRowsFromCsv } from './referrals'

const rows = referralRowsFromCsv(csvText)
const results = rows.map((row) => checkRow(row, records, expected.today))

describe('the messy referral file', () => {
  it('has the 24 rows the expected results describe', () => {
    expect(rows.map((r) => r.name)).toEqual(expected.rows.map((r) => r.name))
  })

  it('produces exactly the expected flags, row by row', () => {
    const actual = results.map((r) => ({
      row: r.row,
      name: r.name,
      status: r.status,
      flags: r.flags.map(({ check, severity, action }) => (action ? { check, severity, action } : { check, severity })),
    }))
    expect(actual).toEqual(expected.rows)
  })

  it('covers every seeded problem', () => {
    const seeded = new Set(expected.rows.flatMap((r) => r.flags.map((f) => f.check)))
    expect([...seeded].toSorted()).toEqual(['dob-future', 'dob-missing', 'duplicate', 'id-masked', 'name-order', 'phone-length', 'single-name'])
  })

  it('links the spelling-variant row to the right record', () => {
    expect(results[2].matches.map((m) => m.recordId)).toEqual(['S-204118'])
  })

  it('keeps only a masked copy of the note with the SSN-shaped number', () => {
    expect(results[10].note).toBe(`Prior chart lists SSN ${MASK}. Please update.`)
    expect(JSON.stringify(results)).not.toContain('000-12-3456')
  })

  it('leaves phone numbers and dates in notes alone', () => {
    expect(results[5].note).toContain('(555) 555-0161')
    expect(results[8].note).toContain('10/20/2026')
  })
})
