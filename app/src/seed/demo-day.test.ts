import { describe, expect, it } from 'vitest'
import committedJson from '../../fixtures/demo-day/bundle.json'
import { checkCoverageEnd } from '../checks/dates'
import type { AnyResource, Appointment, Bundle, Coverage, MedicationRequest, Patient, Practitioner } from '../fhir/types'
import { buildDemoDay, DEMO_DAY, ROUTINES, type SyntheaOutput, WORDING_URL } from './demo-day'

// a small stand-in for Synthea output, with the fields the seed has to drop
const PAYERS = ['Medicare', 'Medicaid', 'Dual Eligible', 'NO_INSURANCE', 'Acme Mutual']

function synthea(n: number, change: (patient: AnyResource, i: number) => void = () => {}): SyntheaOutput {
  const patients = Array.from({ length: n }, (_, i): Bundle => {
    const id = `p${String(i).padStart(3, '0')}`
    const patient: AnyResource = {
      resourceType: 'Patient',
      id,
      extension: [{ url: 'http://hl7.org/fhir/us/core/StructureDefinition/us-core-race' }],
      identifier: [{ system: 'http://hl7.org/fhir/sid/us-ssn', value: '999-00-0000' }],
      name: [
        { use: 'official', family: `Family${i}`, given: ['Given'], prefix: ['Ms.'] },
        { use: 'maiden', family: 'Earlier' },
      ],
      telecom: [
        { system: 'phone', value: '555-010-0000' },
        { system: 'email', value: 'someone@example.com' },
      ],
      gender: 'female',
      birthDate: '1950-01-01',
      address: [{ extension: [{ url: 'http://hl7.org/fhir/StructureDefinition/geolocation' }], line: ['1 Main St'], city: 'Hastings', state: 'MN', postalCode: '55033' }],
    }
    change(patient, i)
    const med = (k: number, status: string) => ({
      resourceType: 'MedicationRequest',
      id: `${id}-m${k}`,
      status,
      intent: 'order',
      medicationCodeableConcept: { text: 'Lisinopril 10 MG Oral Tablet' },
      subject: { reference: `urn:uuid:${id}` },
      encounter: { reference: 'urn:uuid:visit' },
      authoredOn: '2020-01-01',
    })
    const claim = (k: number, start: string, payer: string) => ({ resourceType: 'Claim', id: `${id}-c${k}`, billablePeriod: { start }, insurance: [{ coverage: { display: payer } }] })
    return {
      resourceType: 'Bundle',
      type: 'transaction',
      entry: [patient, med(1, 'active'), med(2, 'stopped'), claim(1, '2026-03-01T09:00:00-06:00', PAYERS[i % PAYERS.length]), claim(2, '2020-03-01T09:00:00-06:00', 'Older Insurer')].map((resource) => ({ resource })),
    }
  })
  const practitioners: Bundle = {
    resourceType: 'Bundle',
    type: 'collection',
    entry: Array.from({ length: 6 }, (_, i) => ({
      resource: {
        resourceType: 'Practitioner',
        id: `dr${i}`,
        identifier: [{ system: 'http://hl7.org/fhir/sid/us-npi', value: `999999000${i}` }],
        name: [{ family: `Doc${i}`, given: ['Ada'], prefix: ['Dr.'] }],
        telecom: [{ system: 'phone', value: '5075550100' }],
        address: [{ line: ['1 Hospital Rd'] }],
        gender: 'male',
      },
    })),
  }
  return { patients, practitioners }
}

const resources = (b: Bundle) => (b.entry ?? []).map((e) => e.resource)
const ofType = <T>(b: Bundle, type: string) => resources(b).filter((r) => r.resourceType === type) as T[]
const minute = (iso = '') => iso.slice(11, 16)

const built = buildDemoDay(synthea(80))
const committed = committedJson as unknown as Bundle

describe.each([
  ['built from a small sample', built],
  ['the committed demo day', committed],
])('%s', (_, bundle) => {
  const patients = ofType<Patient>(bundle, 'Patient')
  const appointments = ofType<Appointment>(bundle, 'Appointment')
  const coverages = ofType<Coverage>(bundle, 'Coverage')

  it('is a transaction that writes each resource to its own id, labeled as test data', () => {
    const urls = (bundle.entry ?? []).map((e) => e.request?.url)
    expect(new Set(urls).size).toBe(urls.length)
    for (const e of bundle.entry ?? []) {
      expect(e.request).toEqual({ method: 'PUT', url: `${e.resource.resourceType}/${e.resource.id}` })
      expect(e.resource.meta).toEqual({ security: [{ system: 'http://terminology.hl7.org/CodeSystem/v3-ActReason', code: 'HTEST', display: 'test health data' }] })
    }
  })

  it('points every reference at a resource in the bundle', () => {
    const ids = new Set((bundle.entry ?? []).map((e) => e.request?.url))
    const refs = [...appointments.flatMap((a) => a.participant.map((p) => p.actor?.reference)), ...coverages.map((c) => c.beneficiary.reference), ...ofType<MedicationRequest>(bundle, 'MedicationRequest').map((m) => m.subject.reference)]
    expect(refs.filter((r) => !ids.has(r))).toEqual([])
  })

  it('books every patient once, on the demo day, inside clinic hours', () => {
    const booked = appointments.map((a) => a.participant[0].actor?.reference)
    expect(new Set(booked).size).toBe(booked.length)
    expect(booked.length).toBe(patients.length)
    for (const a of appointments) {
      expect(a.start?.slice(0, 10)).toBe(DEMO_DAY)
      expect(minute(a.start) >= '07:30' && minute(a.end) <= '17:00').toBe(true)
    }
  })

  it('never double-books a provider', () => {
    const byProvider = new Map<string | undefined, Appointment[]>()
    for (const a of appointments.filter((visit) => visit.participant[1])) {
      const key = a.participant[1].actor?.reference
      byProvider.set(key, [...(byProvider.get(key) ?? []), a])
    }
    for (const visits of byProvider.values()) {
      const sorted = visits.toSorted((a, b) => minute(a.start).localeCompare(minute(b.start)))
      sorted.slice(1).forEach((a, i) => expect(minute(a.start) >= minute(sorted[i].end)).toBe(true))
    }
  })

  it('uses all four routines, and only lab visits have no provider', () => {
    expect(new Set(appointments.map((a) => a.appointmentType?.coding?.[0].code))).toEqual(new Set(Object.keys(ROUTINES)))
    for (const a of appointments) expect(a.participant.length === 1).toBe(a.appointmentType?.coding?.[0].code === 'lab')
  })

  it('gives the coverage check exactly four cards that ended before the visit', () => {
    const flags = coverages.map((c) => checkCoverageEnd(c.period?.end, DEMO_DAY)).filter((f) => f !== null)
    expect(flags.map((f) => f.check)).toEqual(['coverage-ended', 'coverage-ended', 'coverage-ended', 'coverage-ended'])
  })

  it('saves a "Simple words" choice for five patients', () => {
    const choices = patients.flatMap((p) => p.extension?.filter((e) => e.url === WORDING_URL) ?? [])
    expect(choices).toEqual(Array.from({ length: 5 }, () => ({ url: WORDING_URL, valueCode: 'simple' })))
  })

  it('keeps no ID numbers, demographics, emails or provider contact details', () => {
    const text = JSON.stringify(bundle)
    expect(text).not.toMatch(/us-ssn|passport|Driver|us-core-race|us-core-ethnicity|geolocation|maiden|email|urn:uuid/)
    for (const d of ofType<Practitioner>(bundle, 'Practitioner')) expect(Object.keys(d).toSorted()).toEqual(['gender', 'id', 'identifier', 'meta', 'name', 'resourceType'])
  })
})

describe('buildDemoDay()', () => {
  it('builds the same day from the same input, in any order', () => {
    const input = synthea(80)
    expect(buildDemoDay({ ...input, patients: input.patients.toReversed() })).toEqual(built)
  })

  it('swaps insurers for made-up plans, keeps the public programs, and books no card for self-pay', () => {
    const plans = ofType<Coverage>(built, 'Coverage').map((c) => c.payor[0].display)
    expect(JSON.stringify(built)).not.toMatch(/Acme Mutual|Older Insurer|NO_INSURANCE|Dual Eligible/)
    expect(plans).toContain('Medicare')
    expect(plans).toContain('Medicaid')
    expect(plans).toContain('Medicare and Medicaid')
    const covered = new Set(ofType<Coverage>(built, 'Coverage').map((c) => c.beneficiary.reference))
    for (const p of ofType<Patient>(built, 'Patient')) expect(covered.has(`Patient/${p.id}`)).toBe(PAYERS[Number(p.id.slice(1)) % PAYERS.length] !== 'NO_INSURANCE')
  })

  it('keeps only active medicines, without visit links or dates', () => {
    const meds = ofType<MedicationRequest>(built, 'MedicationRequest')
    expect(meds.length).toBe(ofType<Patient>(built, 'Patient').length)
    expect(meds.every((m) => m.status === 'active' && !('authoredOn' in m) && !('encounter' in m))).toBe(true)
  })

  it('books only as many visits as there are patients', () => {
    const day = buildDemoDay(synthea(6))
    expect(ofType<Appointment>(day, 'Appointment').length).toBe(6)
  })

  it('never books a patient who has died', () => {
    const day = buildDemoDay(
      synthea(6, (p, i) => {
        if (i === 2) p.deceasedDateTime = '2025-01-01'
      }),
    )
    expect(ofType<Patient>(day, 'Patient').map((p) => p.id)).not.toContain('p002')
    expect(ofType<Appointment>(day, 'Appointment').length).toBe(5)
  })
})
