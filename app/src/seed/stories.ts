import { MR_TYPE, MRN_SYSTEM, NPI_SYSTEM, PRONOUNS_URL, ROUTINE_SYSTEM, testData } from '../fhir/caravan.ts'
import type { Appointment, Coverage, HumanName, Patient, Practitioner, ServiceRequest } from '../fhir/types'
import { at, hm, ROUTINES, type RoutineId } from './day.ts'

// Hand-written patients, each showing a problem the desk runs into.
// They share the demo day with the Synthea patients.

const DOCTORS: [id: string, given: string, family: string][] = [
  ['osei', 'Maya', 'Osei'],
  ['hale', 'Ruth', 'Hale'],
  ['shah', 'Priya', 'Shah'],
  ['brandt', 'Lars', 'Brandt'],
  ['patel', 'Anita', 'Patel'],
]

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
]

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

  const appointments: Appointment[] = STORIES.flatMap(({ id, visit: v }) => {
    if (!v) return []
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

  return { practitioners, patients, coverages, referrals, appointments }
}
