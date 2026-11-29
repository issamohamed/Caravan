import type { AnyResource, Appointment, Bundle, Claim, Coding, Coverage, MedicationRequest, Patient, Practitioner } from '../fhir/types'

// Turns Synthea output into one clinic day. Same input and seed, same day.
// `npm run seed` runs this under plain Node, so only type imports here.

export const DEMO_DAY = '2026-10-28'
const OFFSET = '-05:00' // Minnesota, before the clocks change on Nov 1

// .example is reserved, so these can never point at a real site
const CARAVAN = 'https://caravan.example/fhir'
export const MRN_SYSTEM = `${CARAVAN}/mrn`
export const ROUTINE_SYSTEM = `${CARAVAN}/CodeSystem/routine`
// what the patient picked on the Wording switch last time
export const WORDING_URL = `${CARAVAN}/StructureDefinition/wording`

const TEST_DATA: Coding = { system: 'http://terminology.hl7.org/CodeSystem/v3-ActReason', code: 'HTEST', display: 'test health data' }

export const ROUTINES = {
  return: { name: 'Return visit', minutes: 20 },
  new: { name: 'New patient', minutes: 40 },
  lab: { name: 'Lab only', minutes: 10 },
  sameday: { name: 'Same-day add-on', minutes: 20 },
} as const
export type RoutineId = keyof typeof ROUTINES

const PROVIDERS = 3
const SAME_DAY = 4
const EXPIRED_ENDS = ['2026-09-30', '2026-06-30', '2026-10-15', '2025-12-31']
const SIMPLE_WORDING = 5
const PLANS = ['Northstar Health Plan', 'Prairie Lake Health', 'Red Pine Health Plan']

export type SyntheaOutput = { patients: Bundle[]; practitioners: Bundle }

// mulberry32
export function random(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffle<T>(items: T[], rand: () => number): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

function unique(n: number, make: () => string): string[] {
  const seen = new Set<string>()
  while (seen.size < n) seen.add(make())
  return [...seen]
}

const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
const meta = () => ({ security: [TEST_DATA] })
const digits = (rand: () => number, n: number) => Array.from({ length: n }, () => Math.floor(rand() * 10)).join('')
const LETTERS = 'ABCDEFGHJKLMNPRSTUVWXYZ'
const letters = (rand: () => number, n: number) => Array.from({ length: n }, () => LETTERS[Math.floor(rand() * LETTERS.length)]).join('')

function readPatient(bundle: Bundle) {
  const resources: AnyResource[] = (bundle.entry ?? []).map((e) => e.resource)
  const patient = resources.find((r): r is Patient => r.resourceType === 'Patient')
  if (!patient || patient.deceasedDateTime || patient.deceasedBoolean) return null
  const meds = resources.filter((r): r is MedicationRequest => r.resourceType === 'MedicationRequest' && r.status === 'active').toSorted(byId)
  const time = (c: Claim) => Date.parse(c.billablePeriod?.start ?? '') || 0
  const latest = resources.filter((r): r is Claim => r.resourceType === 'Claim').reduce<Claim | null>((a, c) => (!a || time(c) > time(a) ? c : a), null)
  return { patient, meds, payer: latest?.insurance?.[0]?.coverage.display }
}

// Synthea uses real insurers' names. Only the public programs keep theirs.
function planFor(payer: string | undefined, rand: () => number): string | null {
  if (!payer || payer === 'NO_INSURANCE') return null
  if (payer === 'Medicare' || payer === 'Medicaid') return payer
  if (payer === 'Dual Eligible') return 'Medicare and Medicaid'
  return PLANS[Math.floor(rand() * PLANS.length)]
}

type Slot = { start: number; routine: RoutineId; provider: number | null }

// minutes after midnight; providers book 20-minute slots with a lunch break, the lab books every 10
function schedule(rand: () => number): Slot[] {
  const slots: Slot[] = []
  const open: { start: number; provider: number }[] = []
  for (let provider = 0; provider < PROVIDERS; provider++) {
    for (const [from, to] of [
      [8 * 60, 12 * 60],
      [13 * 60, 17 * 60],
    ]) {
      for (let t = from; t < to;) {
        if (rand() < 0.5) {
          open.push({ start: t, provider })
          t += 20
          continue
        }
        const routine: RoutineId = rand() < 0.2 && t + 40 <= to ? 'new' : 'return'
        slots.push({ start: t, routine, provider })
        t += ROUTINES[routine].minutes
      }
    }
  }
  // add-ons are booked that morning into whatever is still open
  for (const s of shuffle(open, rand).slice(0, SAME_DAY)) slots.push({ ...s, routine: 'sameday' })
  for (let t = 7 * 60 + 30; t < 12 * 60; t += 10) if (rand() < 0.35) slots.push({ start: t, routine: 'lab', provider: null })
  return slots.toSorted((a, b) => a.start - b.start || (a.provider ?? -1) - (b.provider ?? -1))
}

const at = (minutes: number) => `${DEMO_DAY}T${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}:00${OFFSET}`

export function buildDemoDay({ patients, practitioners }: SyntheaOutput, seed = 42): Bundle {
  const rand = random(seed)
  const doctors = shuffle(
    (practitioners.entry ?? []).map((e) => e.resource).filter((r): r is Practitioner => r.resourceType === 'Practitioner'),
    rand,
  ).slice(0, PROVIDERS)
  const people = patients.flatMap((b) => readPatient(b) ?? []).toSorted((a, b) => byId(a.patient, b.patient))
  const slots = schedule(rand).filter((s) => s.provider === null || s.provider < doctors.length)
  const chosen = shuffle(people, rand).slice(0, slots.length)

  const mrns = unique(chosen.length, () => `S-${digits(rand, 6)}`)
  const memberIds = unique(chosen.length, () => `${letters(rand, 3)}-${digits(rand, 3)}-${digits(rand, 3)}`)
  const plans = chosen.map((c) => planFor(c.payer, rand))
  const canExpire = chosen.flatMap((_, i) => (plans[i] && plans[i] !== 'Medicare' ? [i] : []))
  const expired = new Map(
    shuffle(canExpire, rand)
      .slice(0, EXPIRED_ENDS.length)
      .map((i, n) => [i, EXPIRED_ENDS[n]]),
  )
  // picked at random, never from age or anything else about the patient
  const simple = new Set(shuffle([...chosen.keys()], rand).slice(0, SIMPLE_WORDING))

  const out: (Practitioner | Patient | Coverage | MedicationRequest | Appointment)[] = doctors.map((d) => ({
    resourceType: 'Practitioner',
    id: d.id,
    meta: meta(),
    identifier: d.identifier?.filter((i) => i.system === 'http://hl7.org/fhir/sid/us-npi'),
    name: d.name?.map(({ family, given, prefix }) => ({ family, given, prefix })),
    gender: d.gender,
  }))

  chosen.forEach(({ patient: p }, i) => {
    out.push({
      resourceType: 'Patient',
      id: p.id,
      meta: meta(),
      ...(simple.has(i) ? { extension: [{ url: WORDING_URL, valueCode: 'simple' }] } : {}),
      identifier: [{ type: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/v2-0203', code: 'MR' }] }, system: MRN_SYSTEM, value: mrns[i] }],
      name: p.name?.filter((n) => n.use === 'official').map(({ use, family, given }) => ({ use, family, given })),
      telecom: p.telecom?.filter((t) => t.system === 'phone'),
      gender: p.gender,
      birthDate: p.birthDate,
      address: p.address?.map(({ line, city, state, postalCode, country }) => ({ line, city, state, postalCode, country })),
      communication: p.communication,
    })
  })

  chosen.forEach(({ patient: p }, i) => {
    const plan = plans[i]
    if (!plan) return
    const end = expired.get(i)
    out.push({
      resourceType: 'Coverage',
      id: `coverage-${p.id}`,
      meta: meta(),
      // still "active": nobody updated the record, which is the problem the desk has to catch
      status: 'active',
      subscriberId: memberIds[i],
      beneficiary: { reference: `Patient/${p.id}` },
      period: end ? { start: '2025-01-01', end } : plan === 'Medicare' ? { start: '2026-01-01' } : { start: '2026-01-01', end: '2026-12-31' },
      payor: [{ display: plan }],
    })
  })

  for (const { patient: p, meds } of chosen) {
    for (const m of meds) {
      out.push({
        resourceType: 'MedicationRequest',
        id: m.id,
        meta: meta(),
        status: m.status,
        intent: m.intent,
        medicationCodeableConcept: m.medicationCodeableConcept,
        subject: { reference: `Patient/${p.id}` },
        dosageInstruction: m.dosageInstruction,
      })
    }
  }

  chosen.forEach(({ patient: p }, i) => {
    const slot = slots[i]
    const { name, minutes } = ROUTINES[slot.routine]
    const doctor = slot.provider === null ? null : doctors[slot.provider]
    out.push({
      resourceType: 'Appointment',
      id: `appt-${String(i + 1).padStart(3, '0')}`,
      meta: meta(),
      status: 'booked',
      appointmentType: { coding: [{ system: ROUTINE_SYSTEM, code: slot.routine, display: name }], text: name },
      start: at(slot.start),
      end: at(slot.start + minutes),
      minutesDuration: minutes,
      participant: [{ actor: { reference: `Patient/${p.id}` }, status: 'accepted' }, ...(doctor ? [{ actor: { reference: `Practitioner/${doctor.id}` }, status: 'accepted' }] : [])],
    })
  })

  return {
    resourceType: 'Bundle',
    type: 'transaction',
    entry: out.map((resource) => ({ resource, request: { method: 'PUT', url: `${resource.resourceType}/${resource.id}` } })),
  }
}
