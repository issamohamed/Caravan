import { random } from '../seed/demo-day.ts'

// Two months of made-up check-ins as a small star schema, for the Tableau workbook.
// `npm run analytics` runs this under plain Node: imports need their .ts extension.
// Differences between groups and periods are inputs below, not findings.

export type Row = Record<string, string | number | null>
export type Tables = Record<'dim_date' | 'dim_patient' | 'dim_visit_type' | 'dim_question_version' | 'fact_checkin' | 'fact_step_event' | 'fact_help_request' | 'fact_import_row', Row[]>

const AGES = ['18–39', '40–64', '65–79', '80+']
const VISIT_TYPES = ['Return visit', 'New patient', 'Lab only', 'Same-day add-on']
const VISIT_SHARE = [0.45, 0.14, 0.24, 0.17]
// the phone questions below belong to these two
const ON_PHONE = [1, 4]

// both periods have 22 clinic days
const BEFORE = ['2026-08-04', '2026-09-02']
const WITH = ['2026-09-28', '2026-10-27']

// phone check-ins by age group, and how many got through each step. Same totals as the Insights page.
const PHONE_BY_AGE = [88, 141, 129, 54]
const STEPS = ['Opened check-in', 'Q1 Phone and address', 'Q2 Medicines', 'Q3 Medicine follow-up', 'Q4 Reason for visit', 'Q5 Insurance', 'Sent to the desk']
const THROUGH = [412, 405, 398, 371, 362, 355, 349]

const VERSIONS = [
  { version: 2, from: '2026-09-18' },
  { version: 3, from: '2026-10-02' },
  { version: 4, from: '2026-10-20' },
]

const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16]
const HOUR_SHARE = [0.12, 0.15, 0.15, 0.13, 0.08, 0.1, 0.11, 0.1, 0.06]
const MINUTES_BEFORE = [4.4, 4.9, 4.6, 4.1, 3.6, 4.0, 4.3, 3.9, 3.4]
const TIME_FACTOR = { finished: 0.42, stopped: 0.88, desk: 0.72 }

const DESK_AGE_SHARE = [0.16, 0.28, 0.32, 0.24]
const KNOWS_MEDICINES = [0.71, 0.58, 0.46, 0.33]
const NO_MEDICINES = [0.3, 0.14, 0.05, 0.03]
const STOP_WEIGHT = [1, 1.3, 2.2, 3.5]
const HELP_WEIGHT = [0.35, 0.7, 1.2, 2.2]
const HELP_RATE = [0, 0.008, 0.02, 0.05, 0.012, 0.075, 0]
const Q5_HELP_V4 = 0.015

const IMPORT_FILES = [
  { file: 'referrals_week39.csv', date: '2026-09-30', rows: 22 },
  { file: 'referrals_week40.csv', date: '2026-10-07', rows: 26 },
  { file: 'referrals_week41.csv', date: '2026-10-14', rows: 19 },
  { file: 'referrals_week42.csv', date: '2026-10-21', rows: 25 },
]
const IMPORT_RESULTS: { status: string; check: string; share: number }[] = [
  { status: 'Ready', check: 'Nothing to fix', share: 0.7 },
  { status: 'Review', check: 'Possible duplicate', share: 0.07 },
  { status: 'Review', check: 'Phone number length', share: 0.06 },
  { status: 'Review', check: 'ID number masked in a note', share: 0.04 },
  { status: 'Held', check: 'Date of birth missing', share: 0.05 },
  { status: 'Held', check: 'Date of birth in the future', share: 0.02 },
  { status: 'Note', check: 'Name order differs', share: 0.04 },
  { status: 'Note', check: 'One legal name', share: 0.02 },
]

function weekdays([from, to]: string[]) {
  const out: string[] = []
  for (let t = Date.parse(from); t <= Date.parse(to); t += 86_400_000) {
    const day = new Date(t)
    if (day.getUTCDay() % 6) out.push(day.toISOString().slice(0, 10))
  }
  return out
}

const dateKey = (iso: string) => Number(iso.replaceAll('-', ''))

function pick(shares: number[], rand: () => number) {
  let r = rand() * shares.reduce((a, b) => a + b, 0)
  const i = shares.findIndex((share) => (r -= share) < 0)
  return i < 0 ? shares.length - 1 : i
}

// n items without repeats; a higher weight is picked sooner
function sample<T>(items: T[], n: number, rand: () => number, weight: (item: T) => number = () => 1) {
  return items
    .map((item) => ({ item, key: rand() ** (1 / weight(item)) }))
    .toSorted((a, b) => b.key - a.key)
    .slice(0, n)
    .map((x) => x.item)
}

type Visit = { date: string; period: 'Before' | 'With Caravan'; hour: number; type: number; phone: boolean; age: number; stopAt: number | null; noMeds: boolean; knows: boolean }

export function buildEvents(seed = 2026): Tables {
  const rand = random(seed)
  const visits: Visit[] = []
  for (const period of ['Before', 'With Caravan'] as const) {
    for (const date of weekdays(period === 'Before' ? BEFORE : WITH)) {
      const n = 46 + Math.floor(rand() * 13)
      for (let i = 0; i < n; i++) visits.push({ date, period, hour: pick(HOUR_SHARE, rand), type: pick(VISIT_SHARE, rand) + 1, phone: false, age: pick(DESK_AGE_SHARE, rand), stopAt: null, noMeds: false, knows: false })
    }
  }

  const phone = sample(
    visits.filter((v) => v.period === 'With Caravan' && ON_PHONE.includes(v.type)),
    THROUGH[0],
    rand,
  )
  const ages = sample(
    PHONE_BY_AGE.flatMap((n, age) => Array.from({ length: n }, () => age)),
    THROUGH[0],
    rand,
  )
  phone.forEach((v, i) => {
    const age = ages[i]
    Object.assign(v, { phone: true, age, noMeds: rand() < NO_MEDICINES[age], knows: rand() < KNOWS_MEDICINES[age] })
  })
  for (let step = 1; step < STEPS.length; step++) {
    const going = phone.filter((v) => v.stopAt === null && !(step === 3 && v.noMeds))
    for (const v of sample(going, THROUGH[step - 1] - THROUGH[step], rand, (x) => STOP_WEIGHT[x.age])) v.stopAt = step
  }

  // a patient keeps one age group and comes at most once a day
  const patients: number[] = []
  const pools = AGES.map((_, age) => Array.from({ length: Math.ceil(visits.filter((v) => v.age === age).length * 0.7) }, () => patients.push(age)))
  const seen = new Set<string>()
  const patientFor = (v: Visit) => {
    for (;;) {
      const key = pools[v.age][Math.floor(rand() * pools[v.age].length)]
      if (seen.has(`${v.date} ${key}`)) continue
      seen.add(`${v.date} ${key}`)
      return key
    }
  }

  const questions = VERSIONS.flatMap((v) => STEPS.slice(1, 6).map((title, i) => ({ ...v, no: i + 1, title })))
  const versionOn = (date: string) => VERSIONS.findLast((v) => v.from <= date)!.version
  const questionKey = (version: number, no: number) => questions.findIndex((q) => q.version === version && q.no === no) + 1

  const checkins: Row[] = []
  const steps: Row[] = []
  const help: Row[] = []
  visits
    .toSorted((a, b) => (a.date === b.date ? a.hour - b.hour : a.date < b.date ? -1 : 1))
    .forEach((v, i) => {
      const key = i + 1
      const factor = v.period === 'Before' ? 1 : TIME_FACTOR[!v.phone ? 'desk' : v.stopAt === null ? 'finished' : 'stopped']
      // log-normal, so a few check-ins run long
      const spread = Math.exp(0.35 * Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand()))
      // question 2 sets the wording, unless they take no medicines
      const setWording = v.phone && !v.noMeds && (v.stopAt === null || v.stopAt > 2)
      checkins.push({
        checkin_key: key,
        date_key: dateKey(v.date),
        patient_key: patientFor(v),
        visit_type_key: v.type,
        arrival_hour: HOURS[v.hour],
        channel: v.phone ? 'Phone' : 'Desk',
        wording: setWording ? (v.knows ? 'Medical terms' : 'Simple words') : null,
        finished_on_phone: v.phone ? Number(v.stopAt === null) : null,
        minutes_to_checkin: Math.max(0.5, Math.round(MINUTES_BEFORE[v.hour] * factor * spread * 10) / 10),
      })
      if (!v.phone) return
      const version = versionOn(v.date)
      for (let step = 0; step <= (v.stopAt ?? STEPS.length - 1); step++) {
        const isQuestion = step > 0 && step < 6
        const skipped = step === 3 && v.noMeds
        const question = isQuestion ? questionKey(version, step) : null
        steps.push({ step_event_key: steps.length + 1, checkin_key: key, step_no: step, step: STEPS[step], question_version_key: question, outcome: v.stopAt === step ? 'stopped' : skipped ? 'skipped' : 'done' })
        const rate = step === 5 && version === 4 ? Q5_HELP_V4 : HELP_RATE[step]
        if (isQuestion && !skipped && rand() < rate * HELP_WEIGHT[v.age]) help.push({ help_key: help.length + 1, checkin_key: key, question_version_key: question, minutes_to_person: Math.round((0.5 + rand() * 3.5) * 10) / 10 })
      }
    })

  const imports = IMPORT_FILES.flatMap(({ file, date, rows }) =>
    Array.from({ length: rows }, (_, i): Row => {
      const { status, check } =
        IMPORT_RESULTS[
          pick(
            IMPORT_RESULTS.map((r) => r.share),
            rand,
          )
        ]
      return { import_row_key: 0, date_key: dateKey(date), file_name: file, row_no: i + 1, status, check_result: check }
    }),
  ).map((row, i) => ({ ...row, import_row_key: i + 1 }))

  const days = [...weekdays(BEFORE).map((d) => [d, 'Before']), ...weekdays(WITH).map((d) => [d, 'With Caravan'])]
  return {
    dim_date: days.map(([date, period]) => ({ date_key: dateKey(date), date, weekday: new Date(date).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' }), period })),
    dim_patient: patients.map((age, i) => ({ patient_key: i + 1, age_group: AGES[age] })),
    dim_visit_type: VISIT_TYPES.map((name, i) => ({ visit_type_key: i + 1, visit_type: name })),
    dim_question_version: questions.map((q, i) => ({ question_version_key: i + 1, question_set: 'Return visit', version: q.version, published_on: q.from, question_no: q.no, question: q.title })),
    fact_checkin: checkins,
    fact_step_event: steps,
    fact_help_request: help,
    fact_import_row: imports,
  }
}
