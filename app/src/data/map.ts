import { displayDate } from '../checks/dates'
import { checkPatient, type ChartRecord } from '../checks/patient'
import type { Flag } from '../checks/types'
import { MRN_SYSTEM, PRONOUNS_URL, ROUTINE_SYSTEM, WORDING_URL } from '../fhir/caravan'
import type { Appointment, HumanName, Patient, Practitioner, Reference } from '../fhir/types'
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
  // a day of linked stops, when there's more than one
  stops?: Stop[]
  // which treatment of a course today's is
  treatment?: { n: number; of: number }
}

export type Stop = { time: string; what: string; where: string; who?: string }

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
  const places = new Map(records.locations.map((l) => [l.id, l]))
  const referrals = new Map(records.referrals.map((r) => [r.id, r]))
  const coverage = new Map(records.coverages.map((c) => [idOf(c.beneficiary.reference), c]))
  const chart = (p: Patient): ChartRecord => ({ id: p.id, name: nameText(p.name?.find((n) => n.use === 'official') ?? p.name?.[0]), dob: p.birthDate, phone: phoneOf(p), memberId: coverage.get(p.id)?.subscriberId })
  const charts = records.patients.map(chart)
  const doctorOf = (r?: Reference) => (r?.reference?.startsWith('Practitioner/') ? doctors.get(idOf(r.reference) ?? '') : undefined)
  const placeOf = (r?: Reference) => (r?.reference?.startsWith('Location/') ? places.get(idOf(r.reference) ?? '')?.name : undefined)
  const actors = (a: Appointment) => a.participant.slice(1).flatMap((x) => (x.actor ? [x.actor] : []))

  // one check-in a day: a patient's appointments for the day become one visit
  const days = new Map<string, Appointment[]>()
  for (const a of records.appointments.toSorted((x, y) => (x.start ?? '').localeCompare(y.start ?? ''))) {
    const id = idOf(a.participant[0]?.actor?.reference)
    if (id) days.set(id, [...(days.get(id) ?? []), a])
  }

  return [...days.entries()].flatMap(([id, appts]) => {
    const patient = patients.get(id)
    if (!patient || !patient.birthDate) return []
    const a = appts[0]
    const doctor = appts.flatMap(actors).map(doctorOf).find(Boolean)
    const { name, legalName, family } = patientNames(patient)
    const card = coverage.get(patient.id)
    const asked = appts.flatMap((x) => x.basedOn ?? []).flatMap((b) => referrals.get(idOf(b.reference) ?? '') ?? [])
    const note =
      asked
        .flatMap((r) => r.note ?? [])
        .map((n) => n.text)
        .join(' ') || null
    const course = asked.find((r) => r.quantityQuantity)
    const given = course ? records.earlier.filter((x) => x.status === 'fulfilled' && x.basedOn?.some((b) => b.reference === `ServiceRequest/${course.id}`)).length : 0
    const { flags, passed } = checkPatient({ ...chart(patient), name, legalName, family, note, coverage: card ? { end: card.period?.end } : null }, charts, day)
    const label = appts.length > 1 ? a.appointmentType?.text : (a.serviceType?.[0]?.text ?? a.appointmentType?.text)
    return [
      {
        id: patient.id,
        time: a.start?.slice(11, 16) ?? '',
        status: a.status,
        routine: a.appointmentType?.coding?.find((c) => c.system === ROUTINE_SYSTEM)?.code ?? 'return',
        visit: [label, a.specialty?.[0]?.text].filter(Boolean).join(' · '),
        provider: doctor ? providerName(doctor) : (actors(a)[0]?.display ?? 'Lab'),
        name,
        legalName,
        pronouns: extensionText(patient, PRONOUNS_URL),
        dob: displayDate(patient.birthDate),
        age: ageOn(patient.birthDate, day),
        mrn: patient.identifier?.find((i) => i.system === MRN_SYSTEM)?.value ?? '',
        wording: extensionText(patient, WORDING_URL),
        flags,
        passed,
        ...(appts.length > 1
          ? {
              stops: appts.map((x) => {
                const who = actors(x).map(doctorOf).find(Boolean)
                return { time: x.start?.slice(11, 16) ?? '', what: x.serviceType?.[0]?.text ?? '', where: actors(x).map(placeOf).find(Boolean) ?? actors(x)[0]?.display ?? '', ...(who ? { who: providerName(who) } : {}) }
              }),
            }
          : {}),
        ...(course?.quantityQuantity ? { treatment: { n: given + 1, of: course.quantityQuantity.value } } : {}),
      },
    ]
  })
}
