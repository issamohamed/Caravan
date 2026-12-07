import type { CheckId, Flag } from '../checks/types'
import { toVisits, type Visit } from '../data/map'
import type { DayRecords } from '../data/types'
import { DEMO_DAY, DEMO_NOW, hm } from '../seed/day'
import { routines, type Arrival, type Check, type StepState } from './data'

// Check-in progress at 10:41, when the board opens. Who the patients are and
// what's wrong with their records comes from FHIR; this part is still scripted.

type Progress = Partial<Pick<Arrival, 'stepNotes' | 'arrivedAt' | 'waitMin' | 'channel' | 'interpreter'>> & { steps: Record<string, StepState>; atDesk?: boolean }

// step states are stored by step id, so reordering a routine never scrambles a patient's progress
const S = (routineId: string, states: StepState[]): Record<string, StepState> => {
  const r = routines.find((x) => x.id === routineId)!
  return Object.fromEntries(r.steps.map((st, i) => [st.id, states[i] ?? 'todo']))
}

const STORY_PROGRESS: Record<string, Progress> = {
  kerr: { arrivedAt: '10:14', steps: S('lab', ['desk', 'early', 'desk']) },
  nguyen: { arrivedAt: '10:31', waitMin: 8, channel: 'phone', steps: S('new', ['todo', 'todo', 'early', 'early', 'early', 'early', 'todo', 'skipped', 'todo']) },
  warsame: {
    arrivedAt: '10:36',
    atDesk: true,
    channel: 'phone',
    interpreter: 'Somali · in person',
    steps: S('return', ['desk', 'desk', 'open', 'early', 'early', 'skipped']),
    stepNotes: { insurance: 'Card on file ended 09/30/2026' },
  },
  delgado: { steps: S('lab', ['todo', 'early', 'todo']) },
  lee: { channel: 'phone', steps: S('return', ['todo', 'early', 'early', 'early', 'skipped', 'skipped']) },
  sukarni: { interpreter: 'Indonesian · phone', steps: S('new', ['todo', 'todo', 'todo', 'todo', 'early', 'todo', 'todo', 'early', 'todo']) },
  webb: { steps: S('sameday', ['todo', 'early', 'open', 'early', 'todo']), stepNotes: { insurance: 'No current card on file' } },
}

const NOW = DEMO_NOW.hours * 60 + DEMO_NOW.minutes
const clockText = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

function progressFor(v: Visit): Progress {
  const routine = routines.find((r) => r.id === v.routine)!
  const start = hm(v.time)
  if (v.status === 'checked-in') return { arrivedAt: clockText(start - 6), steps: Object.fromEntries(routine.steps.map((st) => [st.id, st.where === 'desk' ? 'desk' : 'early'])) }
  const steps = Object.fromEntries(routine.steps.map((st) => [st.id, 'todo' as StepState]))
  if (v.status === 'arrived') return { arrivedAt: clockText(start - 4), waitMin: Math.max(1, NOW - start + 4), steps }
  return { steps }
}

// The finding's first sentence becomes the title, unless a shorter heading reads better on the board.
const HEADINGS: Partial<Record<CheckId, { title: string; dropFirstSentence: boolean; link?: Check['link'] }>> = {
  duplicate: { title: 'Possible duplicate record', dropFirstSentence: true, link: { label: 'Compare records', to: 'review' } },
  'id-masked': { title: 'Number masked in referral note', dropFirstSentence: false, link: { label: 'Open review queue', to: 'review' } },
  'preferred-name': { title: 'Preferred name differs from legal name', dropFirstSentence: false },
}

export function toCheck(f: Flag): Check {
  const [first, ...rest] = f.finding.split(/(?<=\.) /)
  const heading = HEADINGS[f.check]
  if (!heading) return { tone: f.severity, title: first.replace(/\.$/, ''), body: rest.join(' ') }
  return { tone: f.severity, title: heading.title, body: heading.dropFirstSentence ? rest.join(' ') : f.finding, ...(heading.link ? { link: heading.link } : {}) }
}

export function toArrival(v: Visit): Arrival {
  const p = STORY_PROGRESS[v.id] ?? progressFor(v)
  const checks = v.flags.map(toCheck)
  const status: Arrival['status'] = v.status === 'checked-in' ? 'checked-in' : v.status !== 'arrived' ? 'expected' : p.atDesk ? 'at-desk' : checks.some((c) => c.tone === 'held') ? 'held' : 'waiting'
  return {
    id: v.id,
    time: v.time,
    name: v.name,
    legalName: v.legalName,
    pronouns: v.pronouns,
    dob: v.dob,
    age: v.age,
    mrn: v.mrn,
    visit: v.visit,
    provider: v.provider,
    status,
    waitMin: p.waitMin,
    arrivedAt: p.arrivedAt,
    routine: v.routine,
    steps: p.steps,
    stepNotes: p.stepNotes,
    checks,
    passed: v.passed,
    interpreter: p.interpreter,
    channel: p.channel ?? 'desk',
    ...(v.stops ? { stops: v.stops } : {}),
    ...(v.treatment ? { treatment: v.treatment } : {}),
  }
}

export const morningArrivals = (records: DayRecords) => toVisits(records, DEMO_DAY).map(toArrival)
