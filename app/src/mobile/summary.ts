import { weeklyFlags } from '../checks/treatment'
import { patient, questions } from './content'
import { harold, painWords, weekly } from './content-radonc'
import { questionNumber, questionTotal, type HelpMode, type State } from './state'

// What the front desk sees of a phone check-in. The patient app's desk panel draws it,
// and the stage page sends it to the clinic app.

export type SummaryStatus = 'idle' | 'progress' | 'review' | 'help' | 'desk' | 'checked'
export type SummaryFlag = { text: string; tone: 'review' | 'note'; rule?: string }

export type Summary = {
  id: 'wallace' | 'bennett'
  visit: State['visit']
  name: string
  when: string
  status: SummaryStatus
  statusLabel: string
  // the question on screen, and how many are done
  q: number
  done: number
  of: number
  wording: State['wording']
  wordingBy: State['wordingBy']
  help: HelpMode
  flags: SummaryFlag[]
  answers: { label: string; value: string; flag?: boolean }[]
  checkinNo: string
  dayStep: number
  lastEvent?: { text: string; resource?: string }
}

const reasonText = (s: State) => (s.answers.reason === 'other' ? s.answers.reasonText || 'Something else' : questions.reason.choices.find((c) => c.id === s.answers.reason)?.medical)

function primary(s: State) {
  const a = s.answers
  const flags: SummaryFlag[] = []
  const changed = a.medList.filter((m) => (a.medStatus[m.id] ?? 'taking') !== 'taking')
  const medChange = s.wording === 'medical' && a.meds === 'yes' && changed.length > 0
  if (medChange) flags.push({ text: `Medicine change: ${changed.map((m) => `${m.name} ${a.medStatus[m.id]}`).join(', ')}`, tone: 'review' })
  if (a.brought === 'yes') flags.push({ text: 'Brought pill bottles: nurse to review', tone: 'note' })
  if (a.contact === 'changed') flags.push({ text: 'Contact info needs an update', tone: 'review' })
  if (a.insurance === 'new') flags.push({ text: a.cardPhoto ? 'New insurance card · photo attached' : 'New insurance card · scan at desk', tone: 'review' })
  if (a.insurance === 'none') flags.push({ text: 'No insurance: talk about payment options', tone: 'review' })
  if (a.reason) flags.push({ text: `Reason: ${reasonText(s)}`, tone: 'note' })

  const answers: Summary['answers'] = []
  if (a.contact) answers.push({ label: 'Phone and address', value: a.contact === 'same' ? 'No changes' : `Something changed${a.contactNote ? `: ${a.contactNote}` : ''}`, flag: a.contact === 'changed' })
  if (a.meds) {
    const knows = questions.meds.choices.find((c) => c.id === a.meds)?.simple ?? ''
    const value = medChange ? changed.map((m) => `${m.name}: ${a.medStatus[m.id]}`).join(', ') : a.brought ? `${knows} · ${questions.brought.choices.find((c) => c.id === a.brought)?.simple.toLowerCase()}` : knows
    answers.push({ label: 'Medicines', value, flag: medChange || a.brought === 'yes' })
  }
  if (a.reason) answers.push({ label: 'Reason for visit', value: reasonText(s) ?? '' })
  if (a.insurance)
    answers.push({ label: 'Insurance', value: a.insurance === 'same' ? 'Same card as before' : a.insurance === 'new' ? (a.cardPhoto ? 'New card · photo attached' : 'New card') : 'No insurance now', flag: a.insurance !== 'same' })
  return { flags, answers }
}

function treatment(s: State) {
  const a = s.answers
  const raised = weeklyFlags({ pain: a.pain, lastPain: harold.lastPain, appetite: a.appetite, symptoms: a.symptoms })
  const flags: SummaryFlag[] = raised.map((f) => ({ text: f.finding, tone: f.severity === 'review' ? 'review' : 'note', rule: f.rule }))
  const has = (check: string) => raised.some((f) => f.check === check)
  const names = (list: { id: string; simple: string }[], ids: string[]) => ids.map((id) => list.find((c) => c.id === id)?.simple ?? id).join(', ')
  const answers: Summary['answers'] = []
  if (a.pain !== null) answers.push({ label: 'Pain today', value: `${a.pain} of 10, ${painWords(a.pain, 'simple').toLowerCase()} · last week ${harold.lastPain}`, flag: has('pain') })
  if (a.painWhere.length) answers.push({ label: 'Where it hurts', value: names(weekly.where.choices, a.painWhere) + (a.painOther ? ` (${a.painOther})` : '') })
  if (a.appetite) answers.push({ label: 'Eating this week', value: weekly.appetite.choices.find((c) => c.id === a.appetite)?.simple ?? '', flag: has('appetite') })
  if (a.symptoms.length) answers.push({ label: 'New since last week', value: names(weekly.symptoms.choices, a.symptoms), flag: has('swallowing') })
  return { flags, answers }
}

export function summarize(s: State): Summary {
  const radonc = s.visit === 'radonc'
  const n = questionNumber(s.screen)
  const of = questionTotal(s.visit)
  const status: SummaryStatus = s.help !== 'off' ? 'help' : s.screen === 'done' ? 'checked' : s.screen === 'desk' ? 'desk' : n ? 'progress' : s.screen === 'review' ? 'review' : 'idle'
  const checkinNo = radonc ? harold.checkinNo : patient.checkinNo
  const statusLabel = {
    help: 'Needs help',
    checked: radonc ? 'Checked in for the day' : `Checked in · #${checkinNo}`,
    desk: 'Coming to the desk',
    progress: `In progress · question ${n} of ${of}`,
    review: 'Checking answers',
    idle: radonc ? 'Treatment day · not started' : 'Visit today · not started',
  }[status]
  const { flags, answers } = radonc ? treatment(s) : primary(s)
  const event = s.events[0]
  return {
    id: radonc ? 'bennett' : 'wallace',
    visit: s.visit,
    name: radonc ? harold.full : patient.full,
    when: radonc ? `10:50 AM · Treatment day, ${harold.place}` : `${patient.visitTime} · ${patient.provider}`,
    status,
    statusLabel,
    q: n ?? (s.screen === 'review' || s.screen === 'done' ? of : 0),
    done: s.screen === 'done' || s.screen === 'review' ? of : n ? n - 1 : 0,
    of,
    wording: s.wording,
    wordingBy: s.wordingBy,
    help: s.help,
    flags,
    answers,
    checkinNo,
    dayStep: s.dayStep,
    ...(event ? { lastEvent: { text: event.text, resource: event.resource } } : {}),
  }
}
