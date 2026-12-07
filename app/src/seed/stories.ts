import { MR_TYPE, MRN_SYSTEM, NPI_SYSTEM, PRONOUNS_URL, ROUTINE_SYSTEM, testData } from '../fhir/caravan.ts'
import type { Address, Appointment, Coverage, HumanName, Location, MedicationRequest, Patient, Practitioner, ServiceRequest } from '../fhir/types'
import { at, DEMO_DAY, hm, ROUTINES, type RoutineId } from './day.ts'

// Hand-written patients, each showing a problem the desk runs into.
// They share the demo day with the Synthea patients.

const DOCTORS: [id: string, given: string, family: string][] = [
  ['osei', 'Maya', 'Osei'],
  ['hale', 'Ruth', 'Hale'],
  ['shah', 'Priya', 'Shah'],
  ['brandt', 'Lars', 'Brandt'],
  ['patel', 'Anita', 'Patel'],
  ['lund', 'Naomi', 'Lund'],
]

// Radiation Oncology is on the lower level of the same clinic
const PLACES: [id: string, name: string][] = [
  ['rad-lab', 'Lab, room L-12'],
  ['rad-room-3', 'Treatment Room 3'],
  ['rad-exam', 'Exam rooms, Lower Level'],
]

type Stop = { key: string; time: string; minutes: number; service: string; place: string; doctor?: string; treatment?: true }

type Story = {
  id: string
  mrn: string
  name: HumanName[]
  gender: string
  birthDate: string
  phone: string
  plan: { name: string; memberId: string; end?: string }
  language?: [code: string, display: string]
  pronouns?: string
  address?: Address
  // medical wording, then how the patient reads it
  meds?: [name: string, sig: string, simple: string][]
  // a course of treatments; the ones before today were given on weekdays from `started`
  course?: { of: number; started: string }
  // no visit: a record on file that isn't booked today
  visit?: {
    time: string
    routine: RoutineId
    // where things stand at 10:41
    status: 'booked' | 'arrived' | 'checked-in'
    doctor?: string
    // a department instead of a doctor
    performer?: string
    service?: string
    specialty?: string
    // stored masked, as the import left it
    note?: string
    // a day of linked stops instead of one appointment
    stops?: Stop[]
  }
}

const official = (given: string, family: string): HumanName => ({ use: 'official', family, given: [given] })

export const STORIES: Story[] = [
  {
    id: 'kerr',
    mrn: 'S-118402',
    name: [official('Thomas', 'Kerr')],
    gender: 'male',
    birthDate: '1961-07-02',
    phone: '(507) 555-0110',
    plan: { name: 'Northstar Health Plan', memberId: 'KTR-310-552', end: '2026-12-31' },
    visit: { time: '10:20', routine: 'lab', status: 'checked-in' },
  },
  {
    id: 'nguyen',
    mrn: 'S-230871',
    // typed family name first, as the patient writes it
    name: [{ use: 'official', text: 'Nguyen Thi Lan', family: 'Nguyen', given: ['Thi', 'Lan'] }],
    gender: 'female',
    birthDate: '1974-11-19',
    phone: '(507) 555-0123',
    plan: { name: 'Prairie Lake Health', memberId: 'PLH-204-871', end: '2026-12-31' },
    visit: { time: '10:30', routine: 'new', status: 'arrived', doctor: 'osei', specialty: 'Cardiology' },
  },
  {
    id: 'warsame',
    mrn: 'S-204118',
    name: [official('Aamina', 'Warsame'), { use: 'usual', family: 'Warsame', given: ['Amina'] }],
    gender: 'female',
    birthDate: '1988-03-14',
    phone: '(507) 555-0142',
    plan: { name: 'Northstar Health Plan', memberId: 'XJH-448-210', end: '2026-09-30' },
    language: ['so', 'Somali'],
    pronouns: 'she/her',
    visit: { time: '10:40', routine: 'return', status: 'arrived', doctor: 'hale', specialty: 'Dermatology' },
  },
  {
    // made by the 10:12 referral import: the same person under another spelling
    id: 'warsame-referral',
    mrn: 'S-604311',
    name: [{ use: 'official', family: 'Warsame Abdi', given: ['Amina'] }],
    gender: 'female',
    birthDate: '1988-03-14',
    phone: '507-555-0142',
    plan: { name: 'Northstar Health Plan', memberId: 'xjh448210' },
  },
  {
    id: 'delgado',
    mrn: 'S-309554',
    name: [official('Rosa', 'Delgado')],
    gender: 'female',
    birthDate: '1957-05-30',
    phone: '(507) 555-0156',
    plan: { name: 'Medicare', memberId: 'RDM-557-309' },
    visit: { time: '10:45', routine: 'lab', status: 'booked', performer: 'Radiology', service: 'Imaging', note: 'Prior chart lists SSN [number hidden], please update.' },
  },
  {
    id: 'lee',
    mrn: 'S-412090',
    name: [official('Daniel', 'Lee')],
    gender: 'male',
    birthDate: '1990-01-08',
    phone: '(507) 555-0164',
    plan: { name: 'Red Pine Health Plan', memberId: 'DLR-901-412', end: '2026-12-31' },
    visit: { time: '11:00', routine: 'return', status: 'booked', doctor: 'shah', specialty: 'Endocrinology' },
  },
  {
    id: 'sukarni',
    mrn: 'S-500327',
    name: [{ use: 'official', text: 'Sukarni', given: ['Sukarni'] }],
    gender: 'male',
    birthDate: '1949-09-23',
    phone: '(507) 555-0178',
    plan: { name: 'Medicare', memberId: 'SKM-327-500' },
    language: ['id', 'Indonesian'],
    visit: { time: '11:15', routine: 'new', status: 'booked', doctor: 'brandt', specialty: 'Neurology' },
  },
  {
    id: 'webb',
    mrn: 'S-511876',
    name: [official('Marcus', 'Webb')],
    gender: 'male',
    birthDate: '1962-04-02',
    phone: '(507) 555-0189',
    plan: { name: 'Northstar Health Plan', memberId: 'MWN-876-511', end: '2024-12-31' },
    visit: { time: '11:30', routine: 'sameday', status: 'arrived', doctor: 'patel' },
  },
  {
    // the patient app's patient
    id: 'wallace',
    mrn: 'S-418207',
    name: [official('Dorothy', 'Wallace')],
    gender: 'female',
    birthDate: '1948-06-12',
    phone: '(507) 555-0187',
    address: { line: ['418 Birchwood Lane', 'Apt 2'], city: 'Owatonna', state: 'MN', postalCode: '55060' },
    plan: { name: 'Northstar Health Plan', memberId: 'NHP-221-4410', end: '2026-12-31' },
    meds: [
      ['Lisinopril 10 mg tablet', '1 tab PO daily (AM)', '1 pill every morning'],
      ['Metformin 500 mg tablet', '1 tab PO BID with meals', '1 pill with breakfast and dinner'],
      ['Atorvastatin 20 mg tablet', '1 tab PO QHS', '1 pill at bedtime'],
    ],
    visit: { time: '11:00', routine: 'return', status: 'booked', doctor: 'patel' },
  },
  {
    // week 3 of 6: one check-in for the lab, the treatment and the weekly visit
    id: 'bennett',
    mrn: 'S-712954',
    name: [official('Harold', 'Bennett')],
    gender: 'male',
    birthDate: '1955-02-09',
    phone: '(507) 555-0193',
    plan: { name: 'Medicare', memberId: 'HBM-954-712' },
    course: { of: 28, started: '2026-10-13' },
    visit: {
      time: '10:50',
      routine: 'treatment',
      status: 'booked',
      specialty: 'Radiation Oncology',
      stops: [
        { key: 'lab', time: '10:50', minutes: 10, service: 'Lab draw', place: 'rad-lab' },
        { key: 'treatment', time: '11:20', minutes: 15, service: 'Radiation treatment', place: 'rad-room-3', treatment: true },
        { key: 'visit', time: '11:50', minutes: 20, service: 'Weekly visit', place: 'rad-exam', doctor: 'lund' },
      ],
    },
  },
]

// weekdays from `from` up to, not including, `to`
function weekdays(from: string, to: string) {
  const out: string[] = []
  for (let d = new Date(`${from}T12:00:00Z`); d.toISOString().slice(0, 10) < to; d.setUTCDate(d.getUTCDate() + 1)) {
    if (d.getUTCDay() % 6 !== 0) out.push(d.toISOString().slice(0, 10))
  }
  return out
}

export function storyResources() {
  const practitioners: Practitioner[] = DOCTORS.map(([id, given, family], i) => ({
    resourceType: 'Practitioner',
    id,
    meta: testData(),
    identifier: [{ system: NPI_SYSTEM, value: `999900000${i + 1}` }],
    name: [{ family, given: [given], prefix: ['Dr.'] }],
  }))

  const patients: Patient[] = STORIES.map((s) => ({
    resourceType: 'Patient',
    id: s.id,
    meta: testData(),
    ...(s.pronouns ? { extension: [{ url: PRONOUNS_URL, extension: [{ url: 'value', valueCodeableConcept: { text: s.pronouns } }] }] } : {}),
    identifier: [{ type: MR_TYPE, system: MRN_SYSTEM, value: s.mrn }],
    name: s.name,
    telecom: [{ system: 'phone', value: s.phone, use: 'mobile' }],
    gender: s.gender,
    birthDate: s.birthDate,
    ...(s.address ? { address: [{ ...s.address, country: 'US' }] } : {}),
    communication: [{ language: { coding: [{ system: 'urn:ietf:bcp:47', code: s.language?.[0] ?? 'en-US', display: s.language?.[1] ?? 'English (United States)' }] }, preferred: true }],
  }))

  const coverages: Coverage[] = STORIES.map((s) => ({
    resourceType: 'Coverage',
    id: `coverage-${s.id}`,
    meta: testData(),
    status: 'active',
    subscriberId: s.plan.memberId,
    beneficiary: { reference: `Patient/${s.id}` },
    period: s.plan.end ? { start: `${s.plan.end.slice(0, 4)}-01-01`, end: s.plan.end } : { start: '2026-01-01' },
    payor: [{ display: s.plan.name }],
  }))

  const referrals: ServiceRequest[] = STORIES.flatMap(({ id, visit }) =>
    visit?.note
      ? [
          {
            resourceType: 'ServiceRequest',
            id: `referral-${id}`,
            meta: testData(),
            status: 'active',
            intent: 'order',
            code: { text: visit.service ?? ROUTINES[visit.routine].name },
            subject: { reference: `Patient/${id}` },
            note: [{ text: visit.note }],
          } satisfies ServiceRequest,
        ]
      : [],
  )

  const courses: ServiceRequest[] = STORIES.flatMap(({ id, course }) =>
    course
      ? [
          {
            resourceType: 'ServiceRequest',
            id: `course-${id}`,
            meta: testData(),
            status: 'active',
            intent: 'order',
            code: { text: 'Radiation treatment course' },
            subject: { reference: `Patient/${id}` },
            quantityQuantity: { value: course.of, unit: 'treatments' },
            occurrencePeriod: { start: course.started },
          } satisfies ServiceRequest,
        ]
      : [],
  )

  const locations: Location[] = PLACES.map(([id, name]) => ({ resourceType: 'Location', id, meta: testData(), name, description: 'Radiation Oncology, Lower Level' }))

  const medications: MedicationRequest[] = STORIES.flatMap(({ id, meds }) =>
    (meds ?? []).map(([name, sig, simple], i) => ({
      resourceType: 'MedicationRequest',
      id: `med-${id}-${i + 1}`,
      meta: testData(),
      status: 'active',
      intent: 'order',
      medicationCodeableConcept: { text: name },
      subject: { reference: `Patient/${id}` },
      dosageInstruction: [{ text: sig, patientInstruction: simple }],
    })),
  )

  const stopAppointment = (id: string, key: string, v: NonNullable<Story['visit']>, st: Stop, status: string, day = DEMO_DAY): Appointment => {
    const start = hm(st.time)
    return {
      resourceType: 'Appointment',
      id: `appt-${id}-${key}`,
      meta: testData(),
      status,
      appointmentType: { coding: [{ system: ROUTINE_SYSTEM, code: v.routine, display: ROUTINES[v.routine].name }], text: ROUTINES[v.routine].name },
      serviceType: [{ text: st.service }],
      ...(v.specialty ? { specialty: [{ text: v.specialty }] } : {}),
      ...(st.treatment ? { basedOn: [{ reference: `ServiceRequest/course-${id}` }] } : {}),
      start: at(start, day),
      end: at(start + st.minutes, day),
      minutesDuration: st.minutes,
      participant: [
        { actor: { reference: `Patient/${id}` }, status: 'accepted' },
        ...(st.doctor ? [{ actor: { reference: `Practitioner/${st.doctor}` }, status: 'accepted' }] : []),
        { actor: { reference: `Location/${st.place}` }, status: 'accepted' },
      ],
    }
  }

  const appointments: Appointment[] = STORIES.flatMap(({ id, visit: v, course }): Appointment[] => {
    if (!v) return []
    if (v.stops) {
      const given = v.stops.find((st) => st.treatment)
      const earlier = course && given ? weekdays(course.started, DEMO_DAY).map((day, i) => stopAppointment(id, `t${String(i + 1).padStart(2, '0')}`, v, given, 'fulfilled', day)) : []
      return [...earlier, ...v.stops.map((st) => stopAppointment(id, st.key, v, st, v.status))]
    }
    const { name, minutes } = ROUTINES[v.routine]
    const start = hm(v.time)
    const other = v.doctor ? { reference: `Practitioner/${v.doctor}` } : v.performer ? { display: v.performer } : null
    return [
      {
        resourceType: 'Appointment',
        id: `appt-${id}`,
        meta: testData(),
        status: v.status,
        appointmentType: { coding: [{ system: ROUTINE_SYSTEM, code: v.routine, display: name }], text: name },
        ...(v.service ? { serviceType: [{ text: v.service }] } : {}),
        ...(v.specialty ? { specialty: [{ text: v.specialty }] } : {}),
        ...(v.note ? { basedOn: [{ reference: `ServiceRequest/referral-${id}` }] } : {}),
        start: at(start),
        end: at(start + minutes),
        minutesDuration: minutes,
        participant: [{ actor: { reference: `Patient/${id}` }, status: 'accepted' }, ...(other ? [{ actor: other, status: 'accepted' }] : [])],
      } satisfies Appointment,
    ]
  })

  return { practitioners, locations, patients, coverages, referrals: [...referrals, ...courses], medications, appointments }
}
