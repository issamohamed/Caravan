import { describe, expect, it } from 'vitest'
import committedJson from '../../fixtures/demo-day/bundle.json'
import { checkCoverageEnd } from '../checks/dates'
import type { AnyResource, Appointment, Bundle, Coverage, MedicationRequest, Patient, Practitioner, ServiceRequest } from '../fhir/types'
import { WORDING_URL } from '../fhir/caravan'
import { DEMO_DAY, ROUTINES, TOWN } from './day'
import { buildDemoDay, type SyntheaOutput } from './demo-day'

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
      address: [{ extension: [{ url: 'http://hl7.org/fhir/StructureDefinition/geolocation' }], line: ['1 Main St'], city: 'Realtown', state: 'ZZ', postalCode: '12345' }],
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
        telecom: [{ system: 'phone', value: '5555550100' }],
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
// the sample's own patients, not the hand-written stories
const fromSample = (id = '') => /^(Patient\/)?p\d{3}$/.test(id)
const sampleVisits = (b: Bundle) => ofType<Appointment>(b, 'Appointment').filter((a) => fromSample(a.participant[0].actor?.reference))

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
    const refs = [
      ...appointments.flatMap((a) => [...a.participant.map((p) => p.actor?.reference), ...(a.basedOn ?? []).map((b) => b.reference)]),
      ...coverages.map((c) => c.beneficiary.reference),
      ...ofType<MedicationRequest>(bundle, 'MedicationRequest').map((m) => m.subject.reference),
      ...ofType<ServiceRequest>(bundle, 'ServiceRequest').map((r) => r.subject.reference),
    ].filter((r) => r !== undefined)
    expect(refs.filter((r) => !ids.has(r))).toEqual([])
  })

  const today = appointments.filter((a) => a.start?.startsWith(DEMO_DAY))
  const routineOf = (a: Appointment) => a.appointmentType?.coding?.[0].code

  it('books every patient once on the demo day, inside clinic hours, unless it’s a treatment day of linked stops', () => {
    const byPatient = new Map<string | undefined, Appointment[]>()
    for (const a of today) byPatient.set(a.participant[0].actor?.reference, [...(byPatient.get(a.participant[0].actor?.reference) ?? []), a])
    for (const visits of byPatient.values()) expect(visits.length === 1 || visits.every((a) => routineOf(a) === 'treatment')).toBe(true)
    // the one record nobody booked: the duplicate the referral import made
    expect(patients.filter((p) => !byPatient.has(`Patient/${p.id}`)).map((p) => p.id)).toEqual(['warsame-referral'])
    for (const a of today) expect(minute(a.start) >= '07:30' && minute(a.end) <= '17:00').toBe(true)
  })

  it('keeps earlier visits only for the treatments already given in a course', () => {
    const earlier = appointments.filter((a) => !a.start?.startsWith(DEMO_DAY))
    expect(earlier).toHaveLength(11)
    for (const a of earlier) expect([a.status, (a.start ?? '') < DEMO_DAY, a.basedOn?.[0].reference]).toEqual(['fulfilled', true, 'ServiceRequest/course-bennett'])
  })

  it('never double-books a provider or a room', () => {
    const byActor = new Map<string, Appointment[]>()
    for (const a of today) {
      for (const p of a.participant.slice(1)) if (p.actor?.reference) byActor.set(p.actor.reference, [...(byActor.get(p.actor.reference) ?? []), a])
    }
    for (const visits of byActor.values()) {
      const sorted = visits.toSorted((a, b) => minute(a.start).localeCompare(minute(b.start)))
      sorted.slice(1).forEach((a, i) => expect(minute(a.start) >= minute(sorted[i].end)).toBe(true))
    }
  })

  it('uses every routine, and only lab work and treatment-room stops have no doctor', () => {
    expect(new Set(today.map(routineOf))).toEqual(new Set(Object.keys(ROUTINES)))
    for (const a of today) {
      const withDoctor = routineOf(a) !== 'lab' && !(routineOf(a) === 'treatment' && a.serviceType?.[0].text !== 'Weekly visit')
      expect(a.participant.some((p) => p.actor?.reference?.startsWith('Practitioner/'))).toBe(withDoctor)
    }
  })

  it('has the hand-written stories where they stand at 10:41', () => {
    const status = Object.fromEntries(appointments.map((a) => [a.id, `${minute(a.start)} ${a.status}`]))
    const stories = ['kerr', 'nguyen', 'warsame', 'delgado', 'bennett-lab', 'lee', 'wallace', 'sukarni', 'bennett-treatment', 'webb', 'bennett-visit']
    expect(stories.map((id) => status[`appt-${id}`])).toEqual([
      '10:20 checked-in',
      '10:30 arrived',
      '10:40 arrived',
      '10:45 booked',
      '10:50 booked',
      '11:00 booked',
      '11:00 booked',
      '11:15 booked',
      '11:20 booked',
      '11:30 arrived',
      '11:50 booked',
    ])
  })

  it('gives the coverage check six cards that ended before the visit: four sampled, plus Warsame and Webb', () => {
    const ended = coverages.filter((c) => checkCoverageEnd(c.period?.end, DEMO_DAY)?.check === 'coverage-ended').map((c) => c.beneficiary.reference)
    expect(ended.length).toBe(6)
    expect(ended).toEqual(expect.arrayContaining(['Patient/warsame', 'Patient/webb']))
  })

  it('saves a "Simple words" choice for five patients', () => {
    const choices = patients.flatMap((p) => p.extension?.filter((e) => e.url === WORDING_URL) ?? [])
    expect(choices).toEqual(Array.from({ length: 5 }, () => ({ url: WORDING_URL, valueCode: 'simple' })))
  })

  it('moves every address to the generic town', () => {
    const addresses = patients.flatMap((p) => p.address ?? [])
    expect(addresses.length).toBeGreaterThan(40)
    for (const { city, state, postalCode } of addresses) expect({ city, state, postalCode }).toEqual({ ...TOWN, state: undefined })
  })

  it('keeps no ID numbers, demographics, emails or provider contact details', () => {
    const text = JSON.stringify(bundle)
    expect(text).not.toMatch(/us-ssn|passport|Driver|us-core-race|us-core-ethnicity|geolocation|maiden|email|urn:uuid/)
    for (const d of ofType<Practitioner>(bundle, 'Practitioner')) expect(['telecom', 'address'].filter((key) => key in d)).toEqual([])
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
    for (const p of ofType<Patient>(built, 'Patient').filter((x) => fromSample(x.id))) expect(covered.has(`Patient/${p.id}`)).toBe(PAYERS[Number(p.id.slice(1)) % PAYERS.length] !== 'NO_INSURANCE')
  })

  it('keeps only active medicines, without visit links or dates', () => {
    const meds = ofType<MedicationRequest>(built, 'MedicationRequest').filter((m) => fromSample(m.subject.reference))
    expect(meds.length).toBe(sampleVisits(built).length)
    expect(meds.every((m) => m.status === 'active' && !('authoredOn' in m) && !('encounter' in m))).toBe(true)
  })

  it('books only as many visits as there are patients', () => {
    expect(sampleVisits(buildDemoDay(synthea(6))).length).toBe(6)
  })

  it('never books a patient who has died', () => {
    const day = buildDemoDay(
      synthea(6, (p, i) => {
        if (i === 2) p.deceasedDateTime = '2025-01-01'
      }),
    )
    expect(ofType<Patient>(day, 'Patient').map((p) => p.id)).not.toContain('p002')
    expect(sampleVisits(day).length).toBe(5)
  })
})
