import { describe, expect, it } from 'vitest'
import { MASK } from './masking'
import { checkPatient, type PatientCheck } from './patient'

const TODAY = '2026-10-28'
const clean: PatientCheck = { id: 'a', name: 'Thomas Kerr', family: 'Kerr', dob: '1961-07-02', phone: '555-555-0110', memberId: 'ABC-123-456', coverage: { end: '2026-12-31' } }
const checks = (p: Partial<PatientCheck>, records = [clean]) => checkPatient({ ...clean, ...p }, records, TODAY).flags.map((f) => f.check)

describe('checkPatient()', () => {
  it('passes a clean record and says what it checked', () => {
    expect(checkPatient(clean, [clean], TODAY)).toEqual({ flags: [], passed: ['Date of birth plausible', 'Phone format', 'Card current', 'No duplicate record'] })
  })

  it('holds a card that ended before the visit, and asks for one when there is none', () => {
    expect(checks({ coverage: { end: '2026-09-30' } })).toEqual(['coverage-ended'])
    expect(checkPatient({ ...clean, coverage: null }, [], TODAY).flags).toEqual([{ check: 'coverage-missing', severity: 'review', finding: 'No insurance card on file. Ask for one, or mark self-pay for today.', action: 'request' }])
  })

  it('flags a note that was masked when stored, and masks one that wasn’t', () => {
    expect(checks({ note: `Prior chart lists SSN ${MASK}, please update.` })).toEqual(['id-masked'])
    expect(checks({ note: 'SSN 000-12-3456' })).toEqual(['id-masked'])
    expect(checkPatient({ ...clean, note: 'Prefers mornings.' }, [], TODAY).passed).toContain('No ID numbers in notes')
  })

  it('compares the legal name against the other records, but not against itself', () => {
    const aamina = { id: 'w', name: 'Amina Warsame', legalName: 'Aamina Warsame', family: 'Warsame', dob: '1988-03-14', phone: '(555) 555-0142', memberId: 'XJH-448-210', coverage: { end: '2026-12-31' } }
    const referral = { id: 'r', name: 'Amina Warsame Abdi', dob: '03/14/1988', phone: '555-555-0142', memberId: 'xjh448210' }
    expect(checkPatient(aamina, [aamina, referral], TODAY).flags.map((f) => f.check)).toEqual(['duplicate', 'preferred-name'])
    expect(checkPatient(aamina, [aamina], TODAY).flags.map((f) => f.check)).toEqual(['preferred-name'])
  })

  it('notes a family name typed first only when the record says it’s the family name', () => {
    expect(checks({ name: 'Nguyen Thi Lan', family: 'Nguyen' })).toEqual(['name-order'])
    expect(checks({ name: 'Nguyen Thi Lan', family: 'Lan' })).toEqual([])
    expect(checks({ name: 'Nguyen Thi Lan', family: null })).toEqual([])
    expect(checks({ name: 'Kerr', family: 'Kerr' })).toEqual(['single-name'])
  })

  it('accepts one legal name as a note, never an error', () => {
    expect(checkPatient({ ...clean, name: 'Sukarni', family: null }, [], TODAY).flags).toEqual([{ check: 'single-name', severity: 'note', finding: 'One legal name only. Accepted as entered; no placeholder last name added.' }])
  })

  it('puts held flags first, then review, then notes', () => {
    expect(checks({ name: 'Sukarni', family: null, phone: '555-0142', coverage: { end: '2025-01-01' } })).toEqual(['coverage-ended', 'phone-length', 'single-name'])
  })
})
