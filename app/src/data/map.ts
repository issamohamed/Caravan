import { displayDate } from '../checks/dates'
import { checkPatient, type ChartRecord } from '../checks/patient'
import type { Flag } from '../checks/types'
import { MRN_SYSTEM, PRONOUNS_URL, ROUTINE_SYSTEM, WORDING_URL } from '../fhir/caravan'
import type { Appointment, HumanName, Patient, Practitioner } from '../fhir/types'
import type { DayRecords } from './types'

// FHIR -> what the screens show.

export type Visit = {
  // the patient's id; each patient is booked once a day
  id: string
  time: string
  status: string
  routine: string
  visit: string
  provider: string
  name: string
  legalName?: string
  pronouns?: string
  dob: string
  age: number
  mrn: string
  wording?: string
  flags: Flag[]
  passed: string[]
}

export const idOf = (reference?: string) => reference?.split('/')[1]

export const nameText = (n?: HumanName) => (n ? (n.text ?? [...(n.given ?? []), n.family].filter(Boolean).join(' ')) : '')

// the name the desk uses, and the legal one when it differs
export function patientNames(p: Patient) {
  const official = p.name?.find((n) => n.use === 'official') ?? p.name?.[0]
  const name = nameText(p.name?.find((n) => n.use === 'usual') ?? official)
  const legal = nameText(official)
  return { name, legalName: legal !== name ? legal : undefined, family: official?.family }
}

// "Dr. M. Osei"
export function providerName(d: Practitioner) {
  const n = d.name?.[0]
  return [n?.prefix?.[0], n?.given?.[0] ? `${n.given[0][0]}.` : null, n?.family].filter(Boolean).join(' ')
}

export function ageOn(birthDate: string, day: string) {
  const [y, m, d] = birthDate.split('-').map(Number)
  const [Y, M, D] = day.split('-').map(Number)
  return Y - y - (M < m || (M === m && D < d) ? 1 : 0)
}

function extensionText(p: Patient, url: string) {
  const ext = p.extension?.find((e) => e.url === url)
  if (!ext) return undefined
  if (ext.valueCode) return ext.valueCode
  const inner = (ext.extension as { url: string; valueCodeableConcept?: { text?: string } }[] | undefined)?.find((e) => e.url === 'value')
  return inner?.valueCodeableConcept?.text
}

const phoneOf = (p: Patient) => p.telecom?.find((t) => t.system === 'phone')?.value

export function toVisits(records: DayRecords, day: string): Visit[] {
  const patients = new Map(records.patients.map((p) => [p.id, p]))
  const doctors = new Map(records.practitioners.map((d) => [d.id, d]))
  const referrals = new Map(records.referrals.map((r) => [r.id, r]))
  const coverage = new Map(records.coverages.map((c) => [idOf(c.beneficiary.reference), c]))
  const chart = (p: Patient): ChartRecord => ({ id: p.id, name: nameText(p.name?.find((n) => n.use === 'official') ?? p.name?.[0]), dob: p.birthDate, phone: phoneOf(p), memberId: coverage.get(p.id)?.subscriberId })
  const charts = records.patients.map(chart)

  return records.appointments
    .toSorted((a, b) => (a.start ?? '').localeCompare(b.start ?? ''))
    .flatMap((a: Appointment) => {
      const patient = patients.get(idOf(a.participant[0]?.actor?.reference) ?? '')
      if (!patient || !patient.birthDate) return []
      const other = a.participant.slice(1).find((x) => x.actor)?.actor
      const doctor = doctors.get(idOf(other?.reference) ?? '')
      const { name, legalName, family } = patientNames(patient)
      const card = coverage.get(patient.id)
      const note =
        (a.basedOn ?? [])
          .flatMap((b) => referrals.get(idOf(b.reference) ?? '')?.note ?? [])
          .map((n) => n.text)
          .join(' ') || null
      const { flags, passed } = checkPatient({ ...chart(patient), name, legalName, family, note, coverage: card ? { end: card.period?.end } : null }, charts, day)
      return [
        {
          id: patient.id,
          time: a.start?.slice(11, 16) ?? '',
          status: a.status,
          routine: a.appointmentType?.coding?.find((c) => c.system === ROUTINE_SYSTEM)?.code ?? 'return',
          visit: [a.serviceType?.[0]?.text ?? a.appointmentType?.text, a.specialty?.[0]?.text].filter(Boolean).join(' · '),
          provider: doctor ? providerName(doctor) : (other?.display ?? 'Lab'),
          name,
          legalName,
          pronouns: extensionText(patient, PRONOUNS_URL),
          dob: displayDate(patient.birthDate),
          age: ageOn(patient.birthDate, day),
          mrn: patient.identifier?.find((i) => i.system === MRN_SYSTEM)?.value ?? '',
          wording: extensionText(patient, WORDING_URL),
          flags,
          passed,
        },
      ]
    })
}
