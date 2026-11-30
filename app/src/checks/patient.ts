import { checkBirthDate, checkCoverageEnd } from './dates'
import { checkDuplicate, duplicateFlag, type Person } from './duplicates'
import { checkNote, MASK } from './masking'
import { isSingleName, nameTokens } from './names'
import { checkPhone } from './phone'
import type { Flag, Severity } from './types'

// The checks the desk sees for a patient on today's schedule.

export type ChartRecord = Person & { id: string }

export type PatientCheck = ChartRecord & {
  // only when it differs from the name the desk shows
  legalName?: string | null
  // the record's family name field
  family?: string | null
  // referral note; stored notes are already masked
  note?: string | null
  // null when there's no card on file
  coverage: { end?: string | null } | null
}

const WORST_FIRST: Severity[] = ['held', 'review', 'note']

export function checkPatient(p: PatientCheck, records: ChartRecord[], visitDate: string): { flags: Flag[]; passed: string[] } {
  const flags: Flag[] = []
  const passed: string[] = []
  const run = (flag: Flag | null, passLabel: string | null) => {
    if (flag) flags.push(flag)
    else if (passLabel) passed.push(passLabel)
  }
  const legal = p.legalName ?? p.name

  run(checkBirthDate(p.dob, visitDate), 'Date of birth plausible')
  run(checkPhone(p.phone), p.phone ? 'Phone format' : null)
  run(p.coverage ? checkCoverageEnd(p.coverage.end, visitDate) : { check: 'coverage-missing', severity: 'review', finding: 'No insurance card on file. Ask for one, or mark self-pay for today.', action: 'request' }, 'Card current')

  const note = checkNote(p.note)
  const storedMask: Flag | null = p.note?.includes(MASK) ? { check: 'id-masked', severity: 'review', finding: 'A number shaped like an ID was masked in the referral note. Confirm the mask in the review queue.', action: 'mask' } : null
  run(note.flag ?? storedMask, p.note ? 'No ID numbers in notes' : null)

  const best = records
    .filter((r) => r.id !== p.id)
    .map((r) => checkDuplicate({ ...p, name: legal }, r))
    .filter((c) => c.flagged)
    .toSorted((a, b) => b.score - a.score)[0]
  run(best ? duplicateFlag(best) : null, 'No duplicate record')

  // compares the typed order with the record's own family field, never a guess from the name
  const tokens = nameTokens(p.name).map((t) => t.key)
  const family = nameTokens(p.family ?? '').map((t) => t.key)
  if (family.length && tokens.length > family.length && family.every((key, i) => tokens[i] === key)) {
    flags.push({ check: 'name-order', severity: 'note', finding: 'Family name comes first. It’s kept as entered; don’t flip it on forms.' })
  }
  if (isSingleName(legal)) flags.push({ check: 'single-name', severity: 'note', finding: 'One legal name only. Accepted as entered; no placeholder last name added.' })
  if (p.legalName && p.legalName !== p.name) flags.push({ check: 'preferred-name', severity: 'note', finding: 'Expected, not an error. The desk shows the preferred name; billing keeps the legal name.' })

  return { flags: flags.toSorted((a, b) => WORST_FIRST.indexOf(a.severity) - WORST_FIRST.indexOf(b.severity)), passed }
}
