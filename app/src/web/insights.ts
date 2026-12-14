import results from '../../fixtures/insights.json'

// Each list is the result of one check_ query in tableau/sql, saved by `npm run analytics`.

const tenth = (n: number) => Math.round(n * 10) / 10
const percent = (part: number, whole: number) => Math.round((part / whole) * 100)

const [key] = results.key_numbers
export const keyNumbers = {
  started: key.phone_checkins,
  finished: Math.round(key.pct_finished),
  help: Math.round(key.pct_asked_for_help),
  before: tenth(key.median_minutes_before),
  after: tenth(key.median_minutes_with),
  faster: percent(key.median_minutes_before - key.median_minutes_with, key.median_minutes_before),
}

export const funnel = results.where_patients_stop.map((r) => ({ step: r.step, n: r.got_through, stopped: r.stopped_here ?? 0 }))

const version = (v: number) => results.help_by_question.filter((r) => r.question_version === `Version ${v}`)
export const helpByQuestion = version(3).map((was) => {
  const now = version(4).find((r) => r.question === was.question)!
  return { q: was.question.slice(0, 2), question: was.question, v3: was.help_per_100, v4: now.help_per_100, v3Asked: was.help_requests, v3Shown: was.times_shown, v4Asked: now.help_requests, v4Shown: now.times_shown }
})

export const ageBands = results.fairness_by_age.map((r) => ({
  band: r.age_group,
  medical: Math.round(r.pct_medical_terms),
  completion: Math.round(r.pct_finished),
  help: Math.round(r.pct_asked_for_help),
  n: r.phone_checkins,
}))

const minutes = (period: string) => results.minutes_by_hour.filter((r) => r.period === period)
export const checkinByHour = minutes('Before').map((r, i) => ({
  h: String(((r.arrival_hour - 1) % 12) + 1),
  before: tenth(r.median_minutes),
  after: tenth(minutes('With Caravan')[i].median_minutes),
}))

const rows = (list: { referral_rows: number }[]) => list.reduce((sum, r) => sum + r.referral_rows, 0)
/** Share of referral rows that could be saved without anyone stepping in. */
export const rowsReady = percent(rows(results.referral_rows.filter((r) => r.who_acts === 'No one needed')), rows(results.referral_rows))
