import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, type ReactNode } from 'react'
import { toast } from 'sonner'
import { preset } from '../mobile/state'
import { summarize, type Summary } from '../mobile/summary'
import { embedded, listen, send, type BridgeMsg, type PhoneId } from '../shared/bridge'
import { DEMO_NOW } from '../seed/day'
import { fmtClock24, makeDemoClock } from '../shared/util'
import { fromSummary } from './phoneSync'
import {
  auditSeed,
  fieldMap as seedFieldMap,
  importRows as seedRows,
  phoneCheckins as seedPhone,
  questionSets as seedSets,
  queue as seedQueue,
  routines as seedRoutines,
  DESK_USER,
  type Arrival,
  type AuditEntry,
  type AuditType,
  type ImportRow,
  type PhoneCheckin,
  type QItem,
  type QSet,
  type QueueItem,
  type Routine,
  type RoutineStep,
  type StepState,
} from './data'

export const clock = makeDemoClock(DEMO_NOW.hours, DEMO_NOW.minutes, 0)
export const nowHM = () => fmtClock24(clock())

export type ImportState = {
  file: string
  at: string
  stage: 'review' | 'committed'
  rows: ImportRow[]
  map: { source: string; target: string; rule: string; sensitive?: boolean }[]
  mapDirty: boolean
  recent: { file: string; meta: string; status: 'review' | 'committed' }[]
}

export type LiveEvent = { id: number; text: string; kind: 'checked' | 'help' | 'started'; phoneId?: string }

export type WebState = {
  arrivals: Arrival[]
  selected: string
  phone: PhoneCheckin[]
  imp: ImportState
  queue: QueueItem[]
  qsets: QSet[]
  routines: Routine[]
  audit: AuditEntry[]
  live: boolean
  tick: number
  lastSync: number
  liveEvent: LiveEvent | null
  // on /stage/: the real patient app drives these phone cards, so the scripted morning leaves them alone
  stage: boolean
  // a card to draw the eye to, once
  spot: string | null
}

export const initial = (arrivals: Arrival[], opts: { stage?: boolean } = {}): WebState => ({
  arrivals: structuredClone(arrivals),
  selected: 'warsame',
  phone: structuredClone(seedPhone),
  imp: {
    file: 'referrals_week43.csv',
    at: '10:12',
    stage: 'review',
    rows: structuredClone(seedRows),
    map: structuredClone(seedFieldMap),
    mapDirty: false,
    recent: [
      { file: 'referrals_week43.csv', meta: '24 rows · today 10:12', status: 'review' },
      { file: 'adt_sample_batch.hl7', meta: '9 messages · today 08:30', status: 'committed' },
      { file: 'fhir_sandbox_patients.json', meta: '12 patients · Oct 27', status: 'committed' },
    ],
  },
  queue: structuredClone(seedQueue),
  qsets: structuredClone(seedSets),
  routines: structuredClone(seedRoutines),
  audit: structuredClone(auditSeed),
  live: !opts.stage,
  tick: 0,
  lastSync: Date.now(),
  liveEvent: null,
  stage: !!opts.stage,
  spot: null,
})

export type Act =
  | { type: 'replace'; state: WebState }
  | { type: 'select'; id: string }
  | { type: 'step'; id: string; step: string; state: StepState; note?: string }
  | { type: 'arrival'; id: string; patch: Partial<Arrival> }
  | { type: 'phone'; id: string; patch: Partial<PhoneCheckin> }
  | { type: 'imp'; patch: Partial<ImportState> }
  | { type: 'row'; row: number; patch: Partial<ImportRow> }
  | { type: 'queue'; id: string; patch: Partial<QueueItem> }
  | { type: 'qitem'; set: string; item: string; patch: Partial<QItem> }
  | { type: 'publish'; set: string; what: string; by: string }
  | { type: 'routine'; id: string; patch: Partial<Routine> }
  | { type: 'rstep'; id: string; step: string; patch: Partial<RoutineStep> }
  | { type: 'audit'; entry: Omit<AuditEntry, 'id' | 'time'> }
  | { type: 'live'; on: boolean }
  | { type: 'tick' }
  | { type: 'sync' }
  | { type: 'stagePhone'; summary: Summary; event?: string }
  | { type: 'spot'; id: string | null }

let auditId = 2000
let liveId = 1

function addAudit(s: WebState, e: Omit<AuditEntry, 'id' | 'time'>): WebState {
  return { ...s, audit: [{ ...e, id: auditId++, time: nowHM() }, ...s.audit] }
}

/** The scripted "live" morning: a few phone check-ins move along while you watch. */
function runTick(s0: WebState): WebState {
  let s = { ...s0, tick: s0.tick + 1, lastSync: Date.now() }
  const t = s.tick
  const upd = (id: string, patch: Partial<PhoneCheckin>) => {
    s = { ...s, phone: s.phone.map((p) => (p.id === id ? { ...p, ...patch } : p)) }
  }
  const osei = s.phone.find((p) => p.id === 'osei')
  if (osei && osei.state === 'progress') {
    if (t === 1) upd('osei', { q: 4, answers: [...osei.answers, { label: 'Medicines', value: 'Brought a list' }] })
    if (t === 2) upd('osei', { q: 5, answers: [...osei.answers, { label: 'Reason for visit', value: 'A check-up' }] })
    if (t === 3) {
      upd('osei', { state: 'checked', q: 5, number: '216', at: nowHM(), note: 'Brought a medicine list for the nurse.', answers: [...osei.answers, { label: 'Insurance', value: 'Same card as before' }] })
      s = addAudit(s, { type: 'phone', what: 'Linda Osei checked in by phone (#216)', who: 'Patient', reason: '—', where: 'Phone app' })
      s.liveEvent = { id: liveId++, text: 'Linda Osei just checked in by phone (#216).', kind: 'checked', phoneId: 'osei' }
    }
  }
  if (t === 4 && !s.phone.some((p) => p.id === 'holm')) {
    s = {
      ...s,
      phone: [...s.phone, { id: 'holm', name: 'Grace Holm', time: '11:00', provider: 'Dr. Shah', state: 'progress', q: 1, wording: 'simple', note: `Started on her phone at ${nowHM()}.`, at: nowHM(), answers: [] }],
    }
    s = addAudit(s, { type: 'phone', what: 'Grace Holm started checking in by phone', who: 'Patient', reason: '—', where: 'Phone app' })
    s.liveEvent = { id: liveId++, text: 'Grace Holm started checking in on her phone.', kind: 'started', phoneId: 'holm' }
  }
  // Harold's treatment-day check-in, replayed from the phone's own answers
  const harold = (route: 'pain' | 'where' | 'symptoms' | 'day') => {
    const prev = s.phone.find((p) => p.id === 'bennett')
    if (!prev || prev.state === 'checked' || s.stage) return
    s = { ...s, phone: s.phone.map((p) => (p.id === 'bennett' ? fromSummary(summarize(preset(route, '')), nowHM(), p) : p)) }
  }
  if (t === 2 && !s.stage) {
    harold('pain')
    s = addAudit(s, { type: 'phone', what: 'Harold Bennett started his treatment-day check-in by phone', who: 'Patient', reason: '—', where: 'Phone app' })
    s.liveEvent = { id: liveId++, text: 'Harold Bennett started checking in for his treatment day.', kind: 'started', phoneId: 'bennett' }
  }
  if (t === 3) harold('where')
  if (t === 5) harold('symptoms')
  if (t === 6 && !s.stage && s.phone.find((p) => p.id === 'bennett')?.state !== 'checked') {
    harold('day')
    s = addAudit(s, { type: 'phone', what: 'Harold Bennett checked in for his treatment day: lab, treatment and weekly visit', who: 'Patient', reason: '—', where: 'Phone app' })
    s.liveEvent = { id: liveId++, text: 'Harold Bennett checked in for the day. His answers are ready for rooming.', kind: 'checked', phoneId: 'bennett' }
  }
  const holm = s.phone.find((p) => p.id === 'holm')
  if (holm && holm.state === 'progress' && t === 5) upd('holm', { q: 2, answers: [{ label: 'Phone and address', value: 'Something changed', flag: true }] })
  if (holm && holm.state === 'progress' && t === 7) {
    upd('holm', { state: 'help', note: 'Asked for help on question 2. Near the elevators.' })
    s = addAudit(s, { type: 'phone', what: 'Grace Holm asked for help on question 2', who: 'Patient', reason: '—', where: 'Phone app' })
    s.liveEvent = { id: liveId++, text: 'Grace Holm is asking for help on question 2.', kind: 'help', phoneId: 'holm' }
  }
  return s
}

export function reducer(s: WebState, a: Act): WebState {
  switch (a.type) {
    case 'replace':
      return a.state
    case 'select':
      return { ...s, selected: a.id }
    case 'step':
      return {
        ...s,
        arrivals: s.arrivals.map((x) => (x.id === a.id ? { ...x, steps: { ...x.steps, [a.step]: a.state }, stepNotes: a.note !== undefined ? { ...x.stepNotes, [a.step]: a.note } : x.stepNotes } : x)),
      }
    case 'arrival':
      return { ...s, arrivals: s.arrivals.map((x) => (x.id === a.id ? { ...x, ...a.patch } : x)) }
    case 'phone':
      return { ...s, phone: s.phone.map((x) => (x.id === a.id ? { ...x, ...a.patch } : x)) }
    case 'imp':
      return { ...s, imp: { ...s.imp, ...a.patch } }
    case 'row':
      return { ...s, imp: { ...s.imp, rows: s.imp.rows.map((r) => (r.row === a.row ? { ...r, ...a.patch } : r)) } }
    case 'queue':
      return { ...s, queue: s.queue.map((q) => (q.id === a.id ? { ...q, ...a.patch } : q)) }
    case 'qitem':
      return { ...s, qsets: s.qsets.map((q) => (q.id === a.set ? { ...q, items: q.items.map((it) => (it.id === a.item ? { ...it, ...a.patch } : it)) } : q)) }
    case 'publish':
      return {
        ...s,
        qsets: s.qsets.map((q) =>
          q.id === a.set
            ? { ...q, status: 'live', version: q.version + 1, published: 'today', by: a.by, items: q.items.map((it) => ({ ...it, edited: false })), history: [{ v: q.version + 1, when: 'Today', by: a.by, what: a.what }, ...q.history] }
            : q,
        ),
      }
    case 'routine':
      return { ...s, routines: s.routines.map((r) => (r.id === a.id ? { ...r, ...a.patch } : r)) }
    case 'rstep':
      return { ...s, routines: s.routines.map((r) => (r.id === a.id ? { ...r, steps: r.steps.map((st) => (st.id === a.step ? { ...st, ...a.patch } : st)) } : r)) }
    case 'audit':
      return addAudit(s, a.entry)
    case 'live':
      return { ...s, live: a.on }
    case 'tick':
      return runTick(s)
    case 'sync':
      return { ...s, lastSync: Date.now() }
    case 'stagePhone':
      return fromPhone(s, a.summary)
    case 'spot':
      return { ...s, spot: a.id }
  }
}

/** A message from the real patient app on /stage/: update the card, and log and announce the moments that matter. */
function fromPhone(s0: WebState, sum: Summary): WebState {
  const prev = s0.phone.find((p) => p.id === sum.id)
  if (!prev) return s0
  const next = fromSummary(sum, nowHM(), prev)
  let s: WebState = { ...s0, lastSync: Date.now(), phone: s0.phone.map((p) => (p.id === sum.id ? next : p)) }
  const first = sum.name.split(' ')[0]
  const say = (what: string, text: string, kind: LiveEvent['kind']) => {
    s = addAudit(s, { type: 'phone', what, who: 'Patient', reason: '—', where: 'Phone app' })
    s.liveEvent = { id: liveId++, text, kind, phoneId: sum.id }
  }
  const was = prev.state
  if (next.state === 'help' && was !== 'help' && was !== 'going') say(`${sum.name} asked for help on ${sum.q ? `question ${sum.q}` : 'the phone'}`, `${sum.name} is asking for help${sum.q ? ` on question ${sum.q}` : ''}.`, 'help')
  else if (next.state === 'checked' && was !== 'checked')
    say(
      sum.visit === 'radonc' ? `${sum.name} checked in for the treatment day by phone` : `${sum.name} checked in by phone (#${sum.checkinNo})`,
      sum.visit === 'radonc' ? `${sum.name} checked in for the day. The answers are ready for rooming.` : `${sum.name} just checked in by phone (#${sum.checkinNo}).`,
      'checked',
    )
  else if (sum.status === 'desk' && prev.note !== next.note) say(`${sum.name} chose to check in at the desk`, `${first} is coming to the desk to check in.`, 'started')
  else if (was === 'idle' && next.state === 'progress') say(`${sum.name} started checking in by phone`, `${sum.name} started checking in on the phone.`, 'started')
  else if ((was === 'help' || was === 'going') && next.state === 'progress') s = addAudit(s, { type: 'phone', what: `${sum.name} cancelled the help request`, who: 'Patient', reason: '—', where: 'Phone app' })
  return s
}

type StoreCtx = {
  s: WebState
  dispatch: (a: Act) => void
  /** Run a change and offer Undo in a toast. */
  undoable: (message: string, acts: Act[], opts?: { description?: string }) => void
  log: (type: AuditType, what: string, reason?: string, where?: string) => void
  go: (route: string, focus?: string) => void
  reply: (msg: DeskReply) => void
}

// a desk reply for any phone card; only the ones a real phone is behind get sent
type DeskReply = { [K in Extract<BridgeMsg, { id: PhoneId }>['type']]: Omit<Extract<BridgeMsg, { type: K }>, 'id'> & { id: string } }[Extract<BridgeMsg, { id: PhoneId }>['type']]

const Ctx = createContext<StoreCtx | null>(null)

export function StoreProvider({ children, go, arrivals }: { children: ReactNode; go: (route: string, focus?: string) => void; arrivals: Arrival[] }) {
  const onStage = useMemo(() => embedded(), [])
  const [s, dispatch] = useReducer(reducer, arrivals, (a) => initial(a, { stage: onStage }))
  const ref = useRef(s)
  ref.current = s

  /** Send a desk reply to the patient's phone, when the phone is really on the other end. */
  const reply = useCallback(
    (msg: DeskReply) => {
      if (onStage && (msg.id === 'wallace' || msg.id === 'bennett')) send('clinic', msg as BridgeMsg, nowHM())
    },
    [onStage],
  )

  useEffect(() => {
    if (!onStage) return
    // the visitor is using the clinic if they clicked or typed in it in the last few seconds
    let touched = 0
    const mark = () => (touched = Date.now())
    window.addEventListener('pointerdown', mark, true)
    window.addEventListener('keydown', mark, true)
    let seen = false
    let spotTimer = 0
    send('clinic', { type: 'ready' }, nowHM())
    const stop = listen(({ msg }) => {
      if (msg.type === 'reset') {
        seen = false
        dispatch({ type: 'replace', state: initial(arrivals, { stage: true }) })
        // back to the start: Home, with every panel closed
        go('home')
      } else if (msg.type === 'phone') {
        dispatch({ type: 'stagePhone', summary: msg.summary })
        // the phone's opening summary isn't news; its first real event is
        if (!msg.event) return
        const idle = Date.now() - touched > 8000
        if (!seen && idle) go('phone')
        seen = true
        if (!idle) return
        dispatch({ type: 'spot', id: msg.summary.id })
        window.clearTimeout(spotTimer)
        spotTimer = window.setTimeout(() => dispatch({ type: 'spot', id: null }), 2400)
      }
    })
    return () => {
      stop()
      window.clearTimeout(spotTimer)
      window.removeEventListener('pointerdown', mark, true)
      window.removeEventListener('keydown', mark, true)
    }
  }, [onStage, arrivals, go])

  useEffect(() => {
    if (!s.live) return
    const id = window.setInterval(() => dispatch({ type: 'tick' }), 9000)
    return () => window.clearInterval(id)
  }, [s.live])

  useEffect(() => {
    const e = s.liveEvent
    if (!e) return
    if (e.kind === 'help' && e.phoneId) {
      const pid = e.phoneId
      toast(e.text, {
        description: 'A staff member should go to them.',
        duration: 9000,
        action: {
          label: 'I’m going',
          onClick: () => {
            dispatch({ type: 'phone', id: pid, patch: { state: 'going', note: `${DESK_USER.first} is walking over.` } })
            dispatch({ type: 'audit', entry: { type: 'phone', what: `Answered a help request from ${ref.current.phone.find((p) => p.id === pid)?.name}`, who: DESK_USER.initials, reason: 'Walked over to help', where: DESK_USER.desk } })
            reply({ type: 'going', id: pid, by: DESK_USER.first })
          },
        },
      })
    } else toast(e.text, { duration: 4500 })
  }, [s.liveEvent, reply])

  const undoable = useCallback((message: string, acts: Act[], opts?: { description?: string }) => {
    const before = ref.current
    acts.forEach(dispatch)
    toast.success(message, {
      description: opts?.description,
      duration: 6000,
      action: {
        label: 'Undo',
        onClick: () => {
          dispatch({ type: 'replace', state: { ...before, live: ref.current.live, tick: ref.current.tick } })
          toast('Undone.', { duration: 2200 })
        },
      },
    })
  }, [])

  const log = useCallback((type: AuditType, what: string, reason = '—', where = DESK_USER.desk) => dispatch({ type: 'audit', entry: { type, what, who: DESK_USER.initials, reason, where } }), [])

  const value = useMemo(() => ({ s, dispatch, undoable, log, go, reply }), [s, undoable, log, go, reply])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore() {
  const c = useContext(Ctx)
  if (!c) throw new Error('StoreProvider missing')
  return c
}

/* ---------- derived counts used across pages ---------- */
export function useCounts() {
  const { s } = useStore()
  return useMemo(() => {
    const help = s.phone.filter((p) => p.state === 'help').length
    const reviewOpen = s.queue.filter((q) => q.status === 'open').length
    // phone check-ins for people who aren't on the arrivals list yet
    const phoneOnly = s.phone.filter((p) => !s.arrivals.some((a) => a.name === p.name))
    const arrivalsToday = s.arrivals.length + phoneOnly.length
    const checkedToday = s.arrivals.filter((a) => a.status === 'checked-in').length + phoneOnly.filter((p) => p.state === 'checked').length
    const byPhone = s.arrivals.filter((a) => a.status === 'checked-in' && a.channel === 'phone').length + phoneOnly.filter((p) => p.state === 'checked').length
    const heldRows = s.imp.rows.filter((r) => r.status === 'held').length
    const readyRows = s.imp.rows.filter((r) => r.status === 'ready').length
    const reviewRows = s.imp.rows.filter((r) => r.status === 'review').length
    return { help, reviewOpen, checkedToday, byPhone, heldRows, readyRows, reviewRows, arrivalsToday }
  }, [s])
}
