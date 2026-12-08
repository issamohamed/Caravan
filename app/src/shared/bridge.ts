import { DAY_LOG } from '../mobile/state'
import type { Summary } from '../mobile/summary'

// The messages the patient app and the clinic app send each other. On /stage/ the page relays
// them between two same-origin iframes. Later the API's real-time channel carries the same ones.

export const BRIDGE = 'caravan/1'

export type Side = 'patient' | 'clinic'
export type PhoneId = Summary['id']

export type BridgeMsg =
  // an app has loaded and is listening
  | { type: 'ready' }
  // patient → desk: the desk's view of the phone, sent with each new event on the phone
  | { type: 'phone'; summary: Summary; event?: { text: string; resource?: string; kind: 'fhir' | 'help' | 'info' } }
  // desk → patient
  | { type: 'going'; id: PhoneId; by: string }
  | { type: 'helped'; id: PhoneId; by: string }
  | { type: 'nurse'; id: PhoneId }
  | { type: 'dayStep'; id: PhoneId; step: number; label: string }
  // page → both apps
  | { type: 'reset' }

export type Envelope = { bridge: typeof BRIDGE; from: Side | 'stage'; at: string; msg: BridgeMsg }

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null
const str = (x: unknown) => typeof x === 'string' && x.length > 0 && x.length < 200
const phoneId = (x: unknown) => x === 'wallace' || x === 'bennett'

function isMsg(m: unknown): m is BridgeMsg {
  if (!isObj(m)) return false
  switch (m.type) {
    case 'ready':
    case 'reset':
      return true
    case 'phone':
      return isObj(m.summary) && phoneId(m.summary.id) && Array.isArray(m.summary.answers) && Array.isArray(m.summary.flags)
    case 'going':
    case 'helped':
      return phoneId(m.id) && str(m.by)
    case 'nurse':
      return phoneId(m.id)
    case 'dayStep':
      return phoneId(m.id) && Number.isInteger(m.step) && (m.step as number) > 0 && (m.step as number) < 10 && str(m.label)
    default:
      return false
  }
}

export function isEnvelope(x: unknown): x is Envelope {
  return isObj(x) && x.bridge === BRIDGE && (x.from === 'patient' || x.from === 'clinic' || x.from === 'stage') && typeof x.at === 'string' && isMsg(x.msg)
}

/** Keep a message only if it came from the expected window on our own origin and has the right shape. */
export function accept(e: { origin: string; source: unknown; data: unknown }, expect: { origin: string; source: unknown }): Envelope | null {
  if (e.origin !== expect.origin || e.source !== expect.source || expect.source == null) return null
  return isEnvelope(e.data) ? e.data : null
}

export const envelope = (from: Envelope['from'], msg: BridgeMsg, at: string): Envelope => ({ bridge: BRIDGE, from, at, msg })

/** What a message stands for, in words and as a FHIR resource. The stage's log and beams use it. */
export function describe(env: Envelope): { text: string; resource: string } {
  const m = env.msg
  const who = (id: PhoneId) => (id === 'bennett' ? 'Harold' : 'Dorothy')
  switch (m.type) {
    case 'ready':
      return { text: `${env.from === 'patient' ? 'Patient app' : 'Clinic app'} connected`, resource: '—' }
    case 'reset':
      return { text: 'Both apps reset', resource: '—' }
    case 'phone':
      return { text: m.event?.text ?? m.summary.statusLabel, resource: m.event?.resource ?? 'QuestionnaireResponse' }
    case 'going':
      return { text: `${m.by} is going to ${who(m.id)}`, resource: 'Communication.status = in-progress' }
    case 'helped':
      return { text: `${m.by} marked ${who(m.id)} helped`, resource: 'Communication.status = completed' }
    case 'nurse':
      return { text: `${who(m.id)}’s answers sent to the nurse`, resource: 'Task → nurse worklist' }
    case 'dayStep':
      return { text: `${m.label} for ${who(m.id)}`, resource: DAY_LOG[m.step]?.resource ?? 'Communication → patient phone' }
  }
}

/* ---------- inside an app on /stage/ ---------- */

/** True when this app runs inside the stage page. */
export function embedded() {
  try {
    return new URLSearchParams(window.location.search).get('embed') === 'stage' && window.parent !== window
  } catch {
    return false
  }
}

export function send(from: Side, msg: BridgeMsg, at: string) {
  window.parent.postMessage(envelope(from, msg, at), window.location.origin)
}

/** Listen for messages the stage page relays. Returns a function that stops listening. */
export function listen(handler: (env: Envelope) => void) {
  const on = (e: MessageEvent) => {
    const env = accept(e, { origin: window.location.origin, source: window.parent })
    if (env) handler(env)
  }
  window.addEventListener('message', on)
  return () => window.removeEventListener('message', on)
}
