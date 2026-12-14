import { starterMeds, type Med, type MedStatus, type Wording } from './content'
import { dayUpdates, harold, weekly } from './content-radonc'

export const SCREENS = ['arrival', 'contact', 'meds', 'brought', 'medlist', 'reason', 'insurance', 'review', 'done', 'desk', 'help', 'plan', 'treatment', 'pain', 'where', 'appetite', 'symptoms', 'day'] as const
export type Route = (typeof SCREENS)[number]
// 'help', 'treatment' and 'day' are starting points, not screens of their own
export type Screen = Exclude<Route, 'help' | 'treatment' | 'day'>
// a primary care visit, or a radiation oncology treatment day
export type VisitKind = 'primary' | 'radonc'
export const TREATMENT_ROUTES: readonly Route[] = ['plan', 'treatment', 'pain', 'where', 'appetite', 'symptoms', 'day']

export type Answers = {
  contact: 'same' | 'changed' | null
  contactNote: string
  meds: 'yes' | 'some' | 'no' | 'none' | null
  brought: 'yes' | 'no' | 'someone' | null
  medStatus: Record<string, MedStatus>
  medChange: Record<string, string>
  medList: Med[]
  reason: string | null
  reasonText: string
  insurance: 'same' | 'new' | 'none' | null
  cardPhoto: boolean
  pain: number | null
  painWhere: string[]
  painOther: string
  appetite: 'yes' | 'little' | 'no' | null
  symptoms: string[]
}

export type HelpMode = 'off' | 'open' | 'min'
// desk: the event came from the desk's side, so the phone doesn't send it back
export type DeskEvent = { id: number; at: string; kind: 'fhir' | 'help' | 'info'; text: string; resource?: string; desk?: boolean }

export type State = {
  visit: VisitKind
  screen: Screen
  history: Screen[]
  wording: Wording
  wordingBy: 'default' | 'answer' | 'patient'
  answers: Answers
  editingFromReview: boolean
  help: HelpMode
  helpStartedAt: number | null
  // who tapped “I’m going” at the desk, when the desk is really on the other end
  helper: string | null
  // the desk sent the answers on to the nurse
  nurse: boolean
  sentAt: string | null
  nudge: number
  events: DeskEvent[]
  // how far the desk has moved a treatment day along (an index into dayUpdates)
  dayStep: number
}

export const emptyAnswers = (): Answers => ({
  contact: null,
  contactNote: '',
  meds: null,
  brought: null,
  medStatus: Object.fromEntries(starterMeds.map((m) => [m.id, 'taking' as MedStatus])),
  medChange: {},
  medList: [...starterMeds],
  reason: null,
  reasonText: '',
  insurance: null,
  cardPhoto: false,
  pain: null,
  painWhere: [],
  painOther: '',
  appetite: null,
  symptoms: [],
})

let eventId = 1
const ev = (at: string, kind: DeskEvent['kind'], text: string, resource?: string): DeskEvent => ({ id: eventId++, at, kind, text, resource })
const fromDesk = (at: string, text: string, resource: string): DeskEvent => ({ ...ev(at, 'info', text, resource), desk: true })

export function questionNumber(s: Screen): number | null {
  return ({ contact: 1, meds: 2, brought: 3, medlist: 3, reason: 4, insurance: 5, pain: 1, where: 2, appetite: 3, symptoms: 4 } as Partial<Record<Screen, number>>)[s] ?? null
}

export const questionTotal = (v: VisitKind) => (v === 'radonc' ? 4 : 5)

/* ---------- Presets: each per-screen file opens with believable answers already in place ---------- */
export function preset(route: Route, at: string): State {
  if (TREATMENT_ROUTES.includes(route)) return treatmentPreset(route, at)
  const base: State = {
    visit: 'primary',
    dayStep: 0,
    screen: 'arrival',
    history: [],
    wording: 'simple',
    wordingBy: 'default',
    answers: emptyAnswers(),
    editingFromReview: false,
    help: 'off',
    helpStartedAt: null,
    helper: null,
    nurse: false,
    sentAt: null,
    nudge: 0,
    events: [ev(at, 'info', 'Visit found for today · 11:00 AM with Dr. Patel', 'Appointment/appt-wallace')],
  }
  const a = base.answers
  const arrived = () => base.events.unshift(ev(at, 'fhir', 'Patient tapped “I’m at the clinic”', 'Appointment.status = arrived'))

  switch (route) {
    case 'arrival':
      return base
    case 'contact':
      arrived()
      return { ...base, screen: 'contact', history: ['arrival'] }
    case 'meds':
    case 'help':
      arrived()
      a.contact = 'same'
      base.events.unshift(ev(at, 'fhir', 'Answered question 1 · contact info unchanged', 'QuestionnaireResponse item 1'))
      if (route === 'help') base.events.unshift(ev(at, 'help', 'Help requested on question 2', 'Communication → Desk 2'))
      return { ...base, screen: 'meds', history: ['arrival', 'contact'], help: route === 'help' ? 'open' : 'off', helpStartedAt: route === 'help' ? Date.now() : null }
    case 'brought':
      arrived()
      a.contact = 'same'
      a.meds = 'some'
      return { ...base, screen: 'brought', history: ['arrival', 'contact', 'meds'], wording: 'simple', wordingBy: 'answer' }
    case 'medlist':
      arrived()
      a.contact = 'same'
      a.meds = 'yes'
      a.medStatus.ato = 'stopped'
      return { ...base, screen: 'medlist', history: ['arrival', 'contact', 'meds'], wording: 'medical', wordingBy: 'answer' }
    case 'reason':
    case 'insurance':
    case 'review':
    case 'done': {
      arrived()
      a.contact = 'same'
      a.meds = 'some'
      a.brought = 'yes'
      const hist: Screen[] = ['arrival', 'contact', 'meds', 'brought']
      if (route === 'reason') return { ...base, screen: 'reason', history: hist, wordingBy: 'answer' }
      a.reason = 'bp'
      if (route === 'insurance') return { ...base, screen: 'insurance', history: [...hist, 'reason'], wordingBy: 'answer' }
      a.insurance = 'same'
      if (route === 'review') return { ...base, screen: 'review', history: [...hist, 'reason', 'insurance'], wordingBy: 'answer' }
      base.events.unshift(ev(at, 'fhir', 'Check-in sent to the front desk', 'QuestionnaireResponse.status = completed'))
      return { ...base, screen: 'done', history: [], wordingBy: 'answer', sentAt: at }
    }
    case 'desk':
      return { ...base, screen: 'desk', history: ['arrival'] }
    default:
      return treatmentPreset(route, at)
  }
}

function treatmentPreset(route: Route, at: string): State {
  const base: State = {
    visit: 'radonc',
    dayStep: 0,
    screen: 'plan',
    history: [],
    wording: 'simple',
    wordingBy: 'default',
    answers: emptyAnswers(),
    editingFromReview: false,
    help: 'off',
    helpStartedAt: null,
    helper: null,
    nurse: false,
    sentAt: null,
    nudge: 0,
    events: [ev(at, 'info', `Treatment day found · 3 stops from 10:50 · treatment ${harold.treatment.n} of ${harold.treatment.of}`, 'Appointment ×3 · Radiation Oncology')],
  }
  const a = base.answers
  const order: Screen[] = ['plan', 'pain', 'where', 'appetite', 'symptoms']
  if (route === 'plan' || route === 'treatment') return base
  base.events.unshift(ev(at, 'fhir', 'Patient tapped “I’m here for today”', 'Appointment.status = arrived · lab, treatment, visit'))
  const fill: Partial<Answers> = {}
  if (route !== 'pain') fill.pain = 7
  if (route !== 'pain' && route !== 'where') fill.painWhere = ['lower-back']
  if (route === 'symptoms' || route === 'day') fill.appetite = 'little'
  if (route === 'day') fill.symptoms = ['tired']
  Object.assign(a, fill)
  if (route === 'day') {
    base.events.unshift(ev(at, 'fhir', 'Weekly questions sent to the desk', 'QuestionnaireResponse.status = completed'))
    return { ...base, screen: 'done', sentAt: at }
  }
  const i = order.indexOf(route as Screen)
  return { ...base, screen: route as Screen, history: order.slice(0, i) }
}

export const DAY_LOG = [
  null,
  { text: 'The desk marked the lab draw done', resource: 'Appointment (lab) .status = fulfilled' },
  { text: 'The desk sent “Treatment Room 3 is ready”', resource: 'Communication → patient phone' },
  { text: `Treatment ${harold.treatment.n} of ${harold.treatment.of} given`, resource: 'Appointment (treatment) .status = fulfilled' },
  { text: 'Called in for the weekly visit', resource: 'Communication → patient phone' },
]

const choiceText = (list: { id: string; simple: string }[], ids: string[]) => ids.map((id) => list.find((c) => c.id === id)?.simple.toLowerCase() ?? id).join(', ')

/* ---------- Reducer ---------- */
export type Action =
  | { type: 'go'; screen: Screen; at: string }
  | { type: 'back' }
  | { type: 'answer'; patch: Partial<Answers> }
  | { type: 'wording'; wording: Wording; at: string }
  | { type: 'next'; at: string }
  | { type: 'editFromReview'; screen: Screen }
  | { type: 'help'; mode: HelpMode; at: string }
  | { type: 'helpCancel'; at: string }
  | { type: 'send'; at: string }
  | { type: 'load'; state: State }
  | { type: 'log'; event: Omit<DeskEvent, 'id'> }
  // the desk moves a treatment day along: lab done, room ready, treatment done, called in
  | { type: 'dayStep'; step: number; at: string }
  // replies from the desk
  | { type: 'deskGoing'; by: string; at: string }
  | { type: 'deskHelped'; by: string; at: string }
  | { type: 'deskNurse'; at: string }

const push = (s: State, to: Screen): State => ({ ...s, history: [...s.history, s.screen], screen: to, nudge: 0 })

function nextScreen(s: State): { to: Screen | null; patch?: Partial<State>; log?: string; resource?: string } {
  const a = s.answers
  const fromReview = (to: Screen) => (s.editingFromReview ? 'review' : to)
  switch (s.screen) {
    case 'arrival':
      return { to: 'contact', log: 'Patient tapped “I’m at the clinic”' }
    case 'contact':
      if (!a.contact) return { to: null }
      return { to: fromReview('meds'), log: `Answered question 1 · ${a.contact === 'same' ? 'contact info unchanged' : 'contact info needs an update'}` }
    case 'meds': {
      if (!a.meds) return { to: null }
      const auto: Wording = a.meds === 'yes' ? 'medical' : 'simple'
      const wording = s.wordingBy === 'patient' ? s.wording : auto
      const patch: Partial<State> = { wording, wordingBy: s.wordingBy === 'patient' ? 'patient' : 'answer' }
      if (a.meds === 'none') return { to: fromReview('reason'), patch, log: 'Answered question 2 · no current medications' }
      return { to: wording === 'medical' ? 'medlist' : 'brought', patch, log: `Answered question 2 · wording set to ${wording === 'medical' ? 'medical terms' : 'simple words'}` }
    }
    case 'brought':
      if (!a.brought) return { to: null }
      return { to: fromReview('reason'), log: 'Answered question 3 · medicines' }
    case 'medlist': {
      const changed = Object.entries(a.medStatus).filter(([, v]) => v !== 'taking').length
      return { to: fromReview('reason'), log: `Answered question 3 · ${changed ? `${changed} medicine change${changed > 1 ? 's' : ''}` : 'no medicine changes'}` }
    }
    case 'reason':
      if (!a.reason) return { to: null }
      return { to: fromReview('insurance'), log: 'Answered question 4 · reason for visit' }
    case 'insurance':
      if (!a.insurance) return { to: null }
      return { to: 'review', log: 'Answered question 5 · insurance' }
    case 'plan':
      return { to: 'pain', log: 'Patient tapped “I’m here for today”', resource: 'Appointment.status = arrived · lab, treatment, visit' }
    case 'pain':
      if (a.pain === null) return { to: null }
      return { to: a.pain === 0 ? fromReview('appetite') : 'where', log: `Answered question 1 · pain ${a.pain} of 10`, resource: 'Observation · pain severity 0–10 (LOINC 72514-3)' }
    case 'where':
      if (!a.painWhere.length) return { to: null }
      return { to: fromReview('appetite'), log: `Answered question 2 · ${choiceText(weekly.where.choices, a.painWhere)}` }
    case 'appetite':
      if (!a.appetite) return { to: null }
      return { to: fromReview('symptoms'), log: `Answered question 3 · ${weekly.appetite.choices.find((c) => c.id === a.appetite)?.simple.toLowerCase()}` }
    case 'symptoms':
      if (!a.symptoms.length) return { to: null }
      return { to: 'review', log: `Answered question 4 · ${choiceText(weekly.symptoms.choices, a.symptoms)}` }
    default:
      return { to: null }
  }
}

export function reducer(s: State, act: Action): State {
  switch (act.type) {
    case 'load':
      return act.state
    case 'go':
      return push(s, act.screen)
    case 'back': {
      if (!s.history.length) return s
      const prev = s.history[s.history.length - 1]
      return { ...s, screen: prev, history: s.history.slice(0, -1), nudge: 0, editingFromReview: prev === 'review' ? false : s.editingFromReview }
    }
    case 'answer':
      return { ...s, answers: { ...s.answers, ...act.patch }, nudge: 0 }
    case 'wording': {
      let screen = s.screen
      if (screen === 'brought' && act.wording === 'medical') screen = 'medlist'
      else if (screen === 'medlist' && act.wording === 'simple') screen = 'brought'
      return {
        ...s,
        wording: act.wording,
        wordingBy: 'patient',
        screen,
        events: [ev(act.at, 'info', `Patient switched wording to ${act.wording === 'medical' ? 'medical terms' : 'simple words'}`), ...s.events],
      }
    }
    case 'next': {
      const r = nextScreen(s)
      if (!r.to) return { ...s, nudge: s.nudge + 1 }
      const after = { ...push({ ...s, ...r.patch }, r.to), editingFromReview: r.to === 'review' ? false : s.editingFromReview }
      if (r.to === 'review') after.history = after.history.filter((h) => h !== 'review')
      const resource = r.resource ?? (s.screen === 'arrival' ? 'Appointment.status = arrived' : `QuestionnaireResponse item ${questionNumber(s.screen) ?? ''}`.trim())
      return r.log ? { ...after, events: [ev(act.at, 'fhir', r.log, resource), ...after.events] } : after
    }
    case 'editFromReview':
      return { ...push(s, act.screen), editingFromReview: true }
    case 'help': {
      if (act.mode === 'open' && s.help === 'off') {
        return { ...s, help: 'open', helpStartedAt: Date.now(), events: [ev(act.at, 'help', `Help requested on ${labelFor(s.screen)}`, 'Communication → Desk 2'), ...s.events] }
      }
      return { ...s, help: act.mode }
    }
    case 'helpCancel':
      return { ...s, help: 'off', helpStartedAt: null, helper: null, events: [ev(act.at, 'help', 'Patient cancelled the help request', 'Communication.status = revoked'), ...s.events] }
    case 'send':
      return {
        ...s,
        screen: 'done',
        history: [],
        sentAt: act.at,
        help: 'off',
        helper: null,
        events: [ev(act.at, 'fhir', 'Check-in sent to the front desk', 'QuestionnaireResponse.status = completed'), ...s.events],
      }
    case 'log':
      return { ...s, events: [{ ...act.event, id: eventId++ }, ...s.events] }
    case 'dayStep': {
      const log = DAY_LOG[act.step]
      if (s.visit !== 'radonc' || act.step <= s.dayStep || act.step >= dayUpdates.length || !log) return s
      return { ...s, dayStep: act.step, events: [{ ...ev(act.at, 'fhir', log.text, log.resource), desk: true }, ...s.events] }
    }
    case 'deskGoing':
      if (s.help === 'off') return s
      return { ...s, helper: act.by, events: [fromDesk(act.at, `${act.by} is walking over`, 'Communication.status = in-progress'), ...s.events] }
    case 'deskHelped':
      if (s.help === 'off') return s
      return { ...s, help: 'off', helpStartedAt: null, helper: null, events: [fromDesk(act.at, `${act.by} helped at the patient’s side`, 'Communication.status = completed'), ...s.events] }
    case 'deskNurse':
      return s.nurse ? s : { ...s, nurse: true, events: [fromDesk(act.at, 'The desk sent the answers to the nurse', 'Task → nurse worklist'), ...s.events] }
  }
}

export function labelFor(s: Screen) {
  const n = questionNumber(s)
  if (n) return `question ${n}`
  return ({ arrival: 'the welcome screen', plan: 'today’s plan', review: 'the review screen', done: 'the done screen', desk: 'the desk screen' } as Record<string, string>)[s] ?? s
}
