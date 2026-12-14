import { describe, expect, it } from 'vitest'
import { MASK } from '../checks/masking'
import { MRN_SYSTEM, PRONOUNS_URL, ROUTINE_SYSTEM, WORDING_URL } from '../fhir/caravan'
import type { Appointment, Bundle, Patient, Reference, ServiceRequest } from '../fhir/types'
import { ageOn, patientNames, providerName, toVisits } from './map'
import { recordsFor } from './mock'
import type { DayRecords } from './types'

const DAY = '2026-10-28'

const patient = (id: string, extra: Partial<Patient> = {}): Patient => ({
  resourceType: 'Patient',
  id,
  identifier: [{ system: MRN_SYSTEM, value: `S-${id}` }],
  name: [{ use: 'official', family: 'Kerr', given: ['Thomas'] }],
  telecom: [{ system: 'phone', value: '(555) 555-0110' }],
  birthDate: '1961-07-02',
  ...extra,
})

const visit = (id: string, start: string, extra: Partial<Appointment> = {}): Appointment => ({
  resourceType: 'Appointment',
  id: `appt-${id}`,
  status: 'booked',
  appointmentType: { coding: [{ system: ROUTINE_SYSTEM, code: 'return' }], text: 'Return visit' },
  start: `${DAY}T${start}:00-05:00`,
  participant: [{ actor: { reference: `Patient/${id}` }, status: 'accepted' }],
  ...extra,
})

const records = (r: Partial<DayRecords>): DayRecords => ({ appointments: [], earlier: [], patients: [], coverages: [], practitioners: [], locations: [], referrals: [], medications: [], ...r })

describe('patientNames()', () => {
  it('shows the preferred name and keeps the legal one when they differ', () => {
    expect(
      patientNames(
        patient('a', {
          name: [
            { use: 'official', family: 'Warsame', given: ['Aamina'] },
            { use: 'usual', family: 'Warsame', given: ['Amina'] },
          ],
        }),
      ),
    ).toEqual({ name: 'Amina Warsame', legalName: 'Aamina Warsame', family: 'Warsame' })
  })

  it('keeps a name the way it was typed', () => {
    expect(patientNames(patient('a', { name: [{ use: 'official', text: 'Nguyen Thi Lan', family: 'Nguyen', given: ['Thi', 'Lan'] }] })).name).toBe('Nguyen Thi Lan')
    expect(patientNames(patient('a', { name: [{ use: 'official', text: 'Sukarni', given: ['Sukarni'] }] }))).toEqual({ name: 'Sukarni', legalName: undefined, family: undefined })
  })
})

describe('providerName() and ageOn()', () => {
  it('writes a doctor as title, initial and family name', () => {
    expect(providerName({ resourceType: 'Practitioner', id: 'd', name: [{ prefix: ['Dr.'], given: ['Maya'], family: 'Osei' }] })).toBe('Dr. M. Osei')
  })

  it('counts a birthday only once it has passed', () => {
    expect(ageOn('1988-03-14', '2026-10-28')).toBe(38)
    expect(ageOn('1974-11-19', '2026-10-28')).toBe(51)
    expect(ageOn('1974-10-28', '2026-10-28')).toBe(52)
  })
})

describe('toVisits()', () => {
  const day = records({
    patients: [
      patient('a', {
        extension: [
          { url: WORDING_URL, valueCode: 'simple' },
          { url: PRONOUNS_URL, extension: [{ url: 'value', valueCodeableConcept: { text: 'he/him' } }] },
        ],
      }),
      patient('b', { name: [{ use: 'official', family: 'Delgado', given: ['Rosa'] }], birthDate: '1957-05-30' }),
    ],
    practitioners: [{ resourceType: 'Practitioner', id: 'osei', name: [{ prefix: ['Dr.'], given: ['Maya'], family: 'Osei' }] }],
    coverages: [{ resourceType: 'Coverage', id: 'c', status: 'active', subscriberId: 'KTR-310-552', beneficiary: { reference: 'Patient/a' }, period: { end: '2026-12-31' }, payor: [{ display: 'Northstar Health Plan' }] }],
    referrals: [{ resourceType: 'ServiceRequest', id: 'r', status: 'active', intent: 'order', subject: { reference: 'Patient/b' }, note: [{ text: `Prior chart lists SSN ${MASK}.` }] }],
    appointments: [
      visit('b', '10:45', {
        serviceType: [{ text: 'Imaging' }],
        basedOn: [{ reference: 'ServiceRequest/r' }],
        participant: [
          { actor: { reference: 'Patient/b' }, status: 'accepted' },
          { actor: { display: 'Radiology' }, status: 'accepted' },
        ],
      }),
      visit('a', '10:20', {
        status: 'checked-in',
        specialty: [{ text: 'Cardiology' }],
        participant: [
          { actor: { reference: 'Patient/a' }, status: 'accepted' },
          { actor: { reference: 'Practitioner/osei' }, status: 'accepted' },
        ],
      }),
      visit('missing', '11:00'),
    ],
  })
  const [a, b, ...rest] = toVisits(day, DAY)

  it('lists visits by time and skips one whose patient isn’t on file', () => {
    expect([a.id, b.id, rest.length]).toEqual(['a', 'b', 0])
  })

  it('reads who, when and with whom', () => {
    expect(a).toMatchObject({
      time: '10:20',
      status: 'checked-in',
      routine: 'return',
      visit: 'Return visit · Cardiology',
      provider: 'Dr. M. Osei',
      name: 'Thomas Kerr',
      dob: '07/02/1961',
      age: 65,
      mrn: 'S-a',
      pronouns: 'he/him',
      wording: 'simple',
    })
    expect(b).toMatchObject({ visit: 'Imaging', provider: 'Radiology', wording: undefined })
  })

  it('runs the checks against the visit day, including the referral note and the card', () => {
    expect(a.flags).toEqual([])
    expect(a.passed).toContain('Card current')
    expect(b.flags.map((f) => f.check)).toEqual(['coverage-missing', 'id-masked'])
  })
})

describe('toVisits() on a treatment day', () => {
  const stop = (key: string, start: string, service: string, actors: Reference[], extra: Partial<Appointment> = {}) =>
    visit('h', start, {
      id: `appt-h-${key}`,
      appointmentType: { coding: [{ system: ROUTINE_SYSTEM, code: 'treatment' }], text: 'Treatment day' },
      serviceType: [{ text: service }],
      specialty: [{ text: 'Radiation Oncology' }],
      participant: [{ actor: { reference: 'Patient/h' }, status: 'accepted' }, ...actors.map((actor) => ({ actor, status: 'accepted' }))],
      ...extra,
    })
  const onCourse = { basedOn: [{ reference: 'ServiceRequest/course-h' }] }
  const earlier = (day: number, status = 'fulfilled') => ({ ...stop(`t${day}`, '11:20', 'Radiation treatment', [{ reference: 'Location/room-3' }], { ...onCourse, status }), start: `2026-10-${day}T11:20:00-05:00` })
  const course: ServiceRequest = { resourceType: 'ServiceRequest', id: 'course-h', status: 'active', intent: 'order', subject: { reference: 'Patient/h' }, quantityQuantity: { value: 28, unit: 'treatments' } }
  const [day] = toVisits(
    records({
      patients: [patient('h', { name: [{ use: 'official', family: 'Bennett', given: ['Harold'] }] })],
      practitioners: [{ resourceType: 'Practitioner', id: 'lund', name: [{ prefix: ['Dr.'], given: ['Naomi'], family: 'Lund' }] }],
      locations: [
        { resourceType: 'Location', id: 'lab', name: 'Lab, room L-12' },
        { resourceType: 'Location', id: 'room-3', name: 'Treatment Room 3' },
        { resourceType: 'Location', id: 'exam', name: 'Exam rooms' },
      ],
      referrals: [course],
      appointments: [
        stop('visit', '11:50', 'Weekly visit', [{ reference: 'Practitioner/lund' }, { reference: 'Location/exam' }]),
        stop('treatment', '11:20', 'Radiation treatment', [{ reference: 'Location/room-3' }], onCourse),
        stop('lab', '10:50', 'Lab draw', [{ reference: 'Location/lab' }]),
      ],
      earlier: [earlier(26), earlier(27), earlier(23, 'cancelled')],
    }),
    DAY,
  )

  it('makes the day one visit that starts at the first stop', () => {
    expect(day).toMatchObject({ id: 'h', time: '10:50', routine: 'treatment', visit: 'Treatment day · Radiation Oncology', provider: 'Dr. N. Lund' })
  })

  it('lists each stop with where it is and who sees the patient', () => {
    expect(day.stops).toEqual([
      { time: '10:50', what: 'Lab draw', where: 'Lab, room L-12' },
      { time: '11:20', what: 'Radiation treatment', where: 'Treatment Room 3' },
      { time: '11:50', what: 'Weekly visit', where: 'Exam rooms', who: 'Dr. N. Lund' },
    ])
  })

  it('counts today’s treatment from the ones already given, not the cancelled one', () => {
    expect(day.treatment).toEqual({ n: 3, of: 28 })
  })
})

describe('recordsFor()', () => {
  it('returns only that day’s visits but every record on file', () => {
    const bundle: Bundle = { resourceType: 'Bundle', type: 'transaction', entry: [{ resource: patient('a') }, { resource: visit('a', '10:20') }] }
    expect(recordsFor(bundle, DAY).appointments).toHaveLength(1)
    expect(recordsFor(bundle, '2026-10-29')).toMatchObject({ appointments: [], earlier: [{ id: 'appt-a' }], patients: [{ id: 'a' }] })
  })
})
