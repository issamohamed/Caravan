import { AnimatePresence, MotionConfig, motion, useReducedMotion } from 'motion/react'
import { ArrowLeft, ArrowRight, ListTree, RotateCcw, X } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { accept, describe, envelope, type Envelope, type Side } from '../shared/bridge'
import { Logo } from '../shared/Logo'
import { cn } from '../shared/util'
import { Beams, type Beam, type Rect } from './Beams'
import { chapterStart, STORIES, type IO, type StoryId } from './stories'
import { Spotlight, StoryBar, useStoryPlayer } from './Storyteller'

const ROOT = '../'

export type LogEntry = { id: number; at: string; from: Side; text: string; resource: string }

// '10:41 AM' and '10:41' both read as 10:41
export function hm(at: string) {
  const m = /(\d{1,2}):(\d{2})/.exec(at)
  if (!m) return at
  const h = Number(m[1]) + (/PM/i.test(at) && Number(m[1]) < 12 ? 12 : 0)
  return `${String(h).padStart(2, '0')}:${m[2]}`
}

// which element a message leaves from, and which it lands on, in each app
function anchors(env: Envelope): [string[], string[]] {
  const m = env.msg
  // the patient's side starts from the button they tapped
  if (m.type === 'phone') return [m.event?.kind === 'help' ? ['[data-tour="help"]', '[role="dialog"]'] : ['[data-sync="phone-actions"] > :first-child', '#phone-main h1'], [`[data-sync="${m.summary.id}"]`]]
  if (m.type === 'dayStep')
    return [
      [`[data-sync="${m.id}-stops"]`, `[data-sync="${m.id}"]`],
      ['[data-sync="day-now"]', '#phone-main h1'],
    ]
  if (m.type === 'nurse')
    return [
      [`[data-sync="${m.id}-prerooming"]`, '[data-stage-id="send-to-nurse"]', `[data-sync="${m.id}"]`],
      ['[data-sync="nurse-has"]', '#phone-main h1'],
    ]
  if (m.type === 'going' || m.type === 'helped') return [[`[data-sync="${m.id}"]`], ['[role="dialog"]', '#phone-main h1']]
  return [[], []]
}

// an element inside a (scaled) iframe, in the overlay's coordinates, kept inside the visible frame.
// found is false when it fell back to the frame's edge.
function measure(frame: HTMLIFrameElement | null, selectors: string[], box: DOMRect): (Rect & { found: boolean }) | null {
  if (!frame) return null
  const fr = frame.getBoundingClientRect()
  if (!fr.width) return null
  const scale = fr.width / (frame.offsetWidth || fr.width)
  let r: DOMRect | undefined
  try {
    for (const sel of selectors) {
      const el = frame.contentDocument?.querySelector(sel)
      const rect = el?.getBoundingClientRect()
      if (rect && rect.width && rect.height) {
        r = rect
        break
      }
    }
  } catch {
    /* not reachable: fall back to the frame's edge */
  }
  let x0 = fr.left,
    y0 = fr.top + fr.height * 0.3,
    x1 = fr.right,
    y1 = fr.top + fr.height * 0.4
  if (r) {
    x0 = Math.max(fr.left, fr.left + r.left * scale)
    y0 = Math.max(fr.top, fr.top + r.top * scale)
    x1 = Math.min(fr.right, fr.left + r.right * scale)
    y1 = Math.min(fr.bottom, fr.top + r.bottom * scale)
    if (x1 - x0 < 8 || y1 - y0 < 8) return measure(frame, [], box)
  }
  return { x: x0 - box.left, y: y0 - box.top, w: x1 - x0, h: y1 - y0, found: !!r }
}

function useSize<T extends HTMLElement>(): [RefObject<T | null>, { w: number; h: number }] {
  const ref = useRef<T>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, size]
}

function useWide() {
  const q = '(min-width: 1200px)'
  const [wide, setWide] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const mq = window.matchMedia(q)
    const on = () => setWide(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return wide
}

const params = new URLSearchParams(window.location.search)
const startStory = (): StoryId => {
  const p = params.get('persona')
  return p === 'dorothy' || p === 'jordan' ? p : 'harold'
}

export function Stage() {
  const [storyId, setStoryId] = useState<StoryId>(startStory)
  const story = STORIES[storyId]
  const [nonce, setNonce] = useState(0)
  const [log, setLog] = useState<LogEntry[]>([])
  const [beams, setBeams] = useState<Beam[]>([])
  const [ready, setReady] = useState<Record<Side, boolean>>({ patient: false, clinic: false })
  const [tab, setTab] = useState<Side>('patient')
  const [unread, setUnread] = useState<Record<Side, number>>({ patient: 0, clinic: 0 })
  const [logOpen, setLogOpen] = useState(false)
  const [spoken, setSpoken] = useState('')
  const [spot, setSpot] = useState<Rect | null>(null)
  const wide = useWide()
  const reduce = useReducedMotion()

  const patient = useRef<HTMLIFrameElement>(null)
  const clinic = useRef<HTMLIFrameElement>(null)
  const overlay = useRef<HTMLDivElement>(null)
  const [main, size] = useSize<HTMLDivElement>()
  const lastPhone = useRef<Envelope | null>(null)
  const seq = useRef(1)
  // while a story catches up to a chapter, the messages fly by too fast to draw
  const quiet = useRef(false)
  const deepLink = useRef(params.get('chapter'))
  const live = useRef({ wide, tab, reduce, narrating: false })

  const beam = useCallback((env: Envelope, text: string, resource: string) => {
    if (!live.current.wide || quiet.current) return
    const [src, dst] = anchors(env)
    const [from, to] = env.from === 'patient' ? [patient.current, clinic.current] : [clinic.current, patient.current]
    const box0 = overlay.current?.getBoundingClientRect()
    // measure where it left from now, before the sending app moves on
    const a = box0 && measure(from, src, box0)
    // and give the receiving app a moment to draw what the message changed (longer if it's changing pages)
    const land = (tries: number) => {
      const box = overlay.current?.getBoundingClientRect()
      if (!box || !a) return
      const b = measure(to, dst, box)
      if (!b) return
      if (!b.found && tries > 0) return void window.setTimeout(() => land(tries - 1), 300)
      const calm = !!patient.current?.contentDocument?.querySelector('[data-calm]')
      const id = seq.current++
      setBeams((bs) => [...bs.slice(-2), { id, from: env.from as Side, a, b, label: text, resource, still: !!live.current.reduce || calm }])
      window.setTimeout(() => setBeams((bs) => bs.filter((x) => x.id !== id)), 2600)
    }
    window.setTimeout(() => land(2), 220)
  }, [])

  // the relay: whatever one app says goes to the other, and nothing from anywhere else gets through
  useEffect(() => {
    const on = (e: MessageEvent) => {
      const origin = window.location.origin
      const env = accept(e, { origin, source: patient.current?.contentWindow }) ?? accept(e, { origin, source: clinic.current?.contentWindow })
      if (!env || env.from === 'stage') return
      const to = env.from === 'patient' ? clinic.current : patient.current
      if (env.msg.type === 'ready') {
        setReady((r) => ({ ...r, [env.from]: true }))
        // the clinic may load after the phone has already said where it is
        if (env.from === 'clinic' && lastPhone.current) to?.contentWindow?.postMessage(lastPhone.current, origin)
        return
      }
      if (env.msg.type === 'phone') lastPhone.current = env
      to?.contentWindow?.postMessage(env, origin)
      // the phone's opening summary keeps the desk in step; it isn't news
      if (env.msg.type === 'phone' && !env.msg.event) return
      const { text, resource } = describe(env)
      const entry: LogEntry = { id: seq.current++, at: hm(env.at), from: env.from as Side, text, resource }
      setLog((l) => [entry, ...l].slice(0, 80))
      // a story narrates in its own words; otherwise say what just went across
      if (!live.current.narrating) setSpoken(`${env.from === 'patient' ? 'Phone to desk' : 'Desk to phone'}: ${text}.`)
      const receiver: Side = env.from === 'patient' ? 'clinic' : 'patient'
      if (!live.current.wide && live.current.tab !== receiver) setUnread((u) => ({ ...u, [receiver]: u[receiver] + 1 }))
      beam(env, text, resource)
    }
    window.addEventListener('message', on)
    return () => window.removeEventListener('message', on)
  }, [beam])

  const resetApps = useCallback(async () => {
    lastPhone.current = null
    const env = envelope('stage', { type: 'reset' }, '')
    for (const f of [patient.current, clinic.current]) f?.contentWindow?.postMessage(env, window.location.origin)
    setLog([])
    setBeams([])
    setUnread({ patient: 0, clinic: 0 })
    await new Promise((r) => window.setTimeout(r, 650))
  }, [])
  const setQuiet = useCallback((q: boolean) => {
    quiet.current = q
  }, [])

  // what a story uses to work both apps: real elements, real clicks
  const io = useMemo<IO>(() => {
    const doc = (side: Side) => {
      try {
        return (side === 'patient' ? patient.current : clinic.current)?.contentDocument ?? null
      } catch {
        return null
      }
    }
    return {
      has: (side, sel) => !!doc(side)?.querySelector(sel),
      wait: (ms) => new Promise((r) => window.setTimeout(r, quiet.current ? Math.min(ms, 240) : ms)),
      click: async (side, sel, text) => {
        for (let t = 0; t < 60; t++) {
          const el = [...(doc(side)?.querySelectorAll<HTMLElement>(sel) ?? [])].find((e) => !text || e.textContent?.includes(text))
          if (el && !(el as HTMLButtonElement).disabled) {
            el.click()
            return true
          }
          await new Promise((r) => window.setTimeout(r, 50))
        }
        return false
      },
    }
  }, [])

  const player = useStoryPlayer(story, io, resetApps, setQuiet)
  live.current = { wide, tab, reduce, narrating: player.playing || player.busy }
  const takeOver = useRef(player.takeOver)
  takeOver.current = player.takeOver

  // a real click or key press inside either app pauses the story
  const watch = (frame: HTMLIFrameElement | null) => {
    const w = frame?.contentWindow
    if (!w) return
    const on = (e: Event) => e.isTrusted && takeOver.current()
    w.addEventListener('pointerdown', on, true)
    w.addEventListener('keydown', on, true)
  }

  const both = ready.patient && ready.clinic
  useEffect(() => {
    if (!both || !deepLink.current) return
    const chapter = deepLink.current
    deepLink.current = null
    void player.seek(chapter, false)
  }, [both, player])

  const pick = useCallback((s: Side) => {
    setTab(s)
    setUnread((u) => ({ ...u, [s]: 0 }))
  }, [])

  // the spotlight follows what the story points at, and the other side steps back
  const focus = player.started && !player.busy && !player.driving ? player.step?.focus : undefined
  useEffect(() => {
    if (!focus) {
      setSpot(null)
      return
    }
    if (!live.current.wide && player.playing) pick(focus.side)
    const tick = () => {
      const box = overlay.current?.getBoundingClientRect()
      const m = box && measure(focus.side === 'patient' ? patient.current : clinic.current, [focus.sel], box)
      const next = m && m.found ? { x: Math.round(m.x), y: Math.round(m.y), w: Math.round(m.w), h: Math.round(m.h) } : null
      setSpot((cur) => (cur && next && cur.x === next.x && cur.y === next.y && cur.w === next.w && cur.h === next.h ? cur : next))
    }
    tick()
    const id = window.setInterval(tick, 250)
    return () => window.clearInterval(id)
  }, [focus?.side, focus?.sel, player.playing, pick]) // eslint-disable-line react-hooks/exhaustive-deps
  const dim: Side | null = focus && spot ? (focus.side === 'patient' ? 'clinic' : 'patient') : null

  // Space plays and pauses, the arrows move between chapters, Esc stops and closes the log
  useEffect(() => {
    const on = (e: globalThis.KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, select, [role="tab"], [contenteditable="true"]')) return
      const at = Math.max(0, player.chapterIndex)
      if (e.key === ' ' && !t.closest('button, a')) {
        e.preventDefault()
        if (player.playing) player.pause()
        else player.play()
      } else if (e.key === 'ArrowRight' && player.started && at + 1 < story.chapters.length) void player.seek(story.chapters[at + 1].id, player.playing)
      else if (e.key === 'ArrowLeft' && player.started) void player.seek(story.chapters[Math.max(0, at - (player.index === chapterStart(story, story.chapters[at].id) ? 1 : 0))].id, player.playing)
      else if (e.key === 'Escape') {
        player.pause()
        setLogOpen(false)
      }
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [player, story])

  const reset = () => {
    player.stop()
    void resetApps()
    setSpoken('Both apps are back at the start.')
  }

  const choose = (id: StoryId) => {
    if (id === storyId) return
    const next = STORIES[id]
    lastPhone.current = null
    setStoryId(id)
    setNonce((n) => n + 1)
    setReady((r) => ({ patient: false, clinic: (next.clinicAs ?? null) === (story.clinicAs ?? null) ? r.clinic : false }))
    if ((next.clinicAs ?? null) === (story.clinicAs ?? null)) clinic.current?.contentWindow?.postMessage(envelope('stage', { type: 'reset' }, ''), window.location.origin)
    setLog([])
    setBeams([])
    setUnread({ patient: 0, clinic: 0 })
    try {
      history.replaceState(null, '', `?persona=${id}`)
    } catch {
      /* fine without it */
    }
    setSpoken(`Now showing ${next.title}.`)
  }

  // the phone at full size when there's room, never larger
  const labelH = 34
  const phoneScale = size.h ? Math.min(1, (size.h - labelH - 26) / 844) : 0.85
  const patientSrc = `${ROOT}patient/?embed=stage&p=${story.id}-${nonce}#${story.route}`
  const clinicSrc = `${ROOT}clinic/?embed=stage${story.clinicAs ? `&as=${story.clinicAs}` : ''}#/home`
  const dimmed = '[filter:brightness(0.5)_saturate(0.75)]'

  return (
    <MotionConfig reducedMotion="user">
      <div className="stage-ground flex h-dvh flex-col overflow-hidden font-sans text-white">
        <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-6 pb-2 pt-4">
          <div className="flex min-w-0 items-center gap-4">
            <a href={ROOT} aria-label="Caravan gallery" className="rounded-full">
              <Logo size="text-[1.9rem]" dot="text-hot-200" className="text-white" />
            </a>
            <span aria-hidden="true" className="h-7 w-px bg-white/20" />
            <div className="min-w-0">
              <h1 className="font-display text-[1.15rem] font-semibold leading-tight">Both sides at once</h1>
              <p className="hidden text-[0.8rem] text-white/65 2xl:block">The real patient app and the real clinic app, sending each other messages.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Whose story" className="glass-dark flex rounded-full p-1">
              {(Object.keys(STORIES) as StoryId[]).map((id) => (
                <button
                  key={id}
                  aria-pressed={storyId === id}
                  onClick={() => choose(id)}
                  className={cn('min-h-10 rounded-full px-3.5 text-[0.84rem] font-medium transition-colors', storyId === id ? 'bg-white text-ink' : 'text-white/85 hover:bg-white/10')}
                >
                  {STORIES[id].label}
                </button>
              ))}
            </div>
            <button onClick={reset} className="glass-dark flex min-h-11 items-center gap-2 rounded-full px-4 text-[0.86rem] font-medium hover:bg-white/15">
              <RotateCcw size={15} aria-hidden="true" /> Reset
            </button>
            <span className="hidden rounded-full bg-white/10 px-3.5 py-2 text-[0.78rem] font-medium text-hot-200 lg:inline-flex">Sample data · no real patients</span>
            <a href={ROOT} className="flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[0.86rem] font-medium text-white/90 hover:bg-white/10">
              <ArrowLeft size={15} aria-hidden="true" /> All screens
            </a>
          </div>
        </header>

        {!wide && (
          <div role="tablist" aria-label="Which side" className="mx-6 mt-1 flex gap-1 self-start rounded-full bg-white/10 p-1">
            {(['patient', 'clinic'] as Side[]).map((s) => (
              <button
                key={s}
                id={`tab-${s}`}
                role="tab"
                aria-selected={tab === s}
                aria-controls={`panel-${s}`}
                tabIndex={tab === s ? 0 : -1}
                onClick={() => pick(s)}
                onKeyDown={(e: KeyboardEvent) => (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && pick(s === 'patient' ? 'clinic' : 'patient')}
                ref={(el) => {
                  if (el && tab === s && document.activeElement?.getAttribute('role') === 'tab') el.focus()
                }}
                className={cn('flex min-h-11 items-center gap-2 rounded-full px-5 text-[0.9rem] font-medium', tab === s ? 'bg-white text-ink' : 'text-white/85 hover:bg-white/10')}
              >
                {s === 'patient' ? 'Patient' : 'Desk'}
                {unread[s] > 0 && (
                  <span className="grid min-w-5 place-items-center rounded-full bg-hot px-1.5 text-[0.72rem] font-semibold text-white">
                    {unread[s]}
                    <span className="sr-only"> new</span>
                  </span>
                )}
              </button>
            ))}
          </div>
        )}

        <main ref={main} className={cn('relative min-h-0 flex-1 px-6 pb-2 pt-2', wide ? 'flex gap-14' : 'flex flex-col')}>
          <section
            id="panel-patient"
            role={wide ? undefined : 'tabpanel'}
            aria-labelledby={wide ? 'side-patient' : 'tab-patient'}
            className={cn('flex min-h-0 shrink-0 flex-col items-center transition-[filter] duration-500', !wide && tab !== 'patient' && 'hidden', !wide && 'flex-1', dim === 'patient' && dimmed)}
          >
            <SideLabel id="side-patient" tone="patient">
              Patient · on their own phone
            </SideLabel>
            <div className="mt-2.5 shrink-0" style={{ width: 390 * phoneScale, height: 844 * phoneScale }}>
              <div
                className="origin-top-left overflow-hidden rounded-[48px] shadow-[0_0_0_10px_#141112,0_0_0_11px_rgb(255_255_255/0.18),0_40px_80px_-30px_rgb(0_0_0/0.75)]"
                style={{ width: 390, height: 844, transform: `scale(${phoneScale})` }}
              >
                <iframe key={nonce} ref={patient} src={patientSrc} onLoad={() => watch(patient.current)} title={`Patient app: ${story.title}`} className="size-full border-0 bg-blush" />
              </div>
            </div>
          </section>

          <section
            id="panel-clinic"
            role={wide ? undefined : 'tabpanel'}
            aria-labelledby={wide ? 'side-clinic' : 'tab-clinic'}
            className={cn('flex min-h-0 min-w-0 flex-1 flex-col transition-[filter] duration-500', !wide && tab !== 'clinic' && 'hidden', dim === 'clinic' && dimmed)}
          >
            <SideLabel id="side-clinic" tone="clinic">
              {story.clinicAs === 'nurse' ? 'Nurse · Caravan for clinics' : 'Front desk · Caravan for clinics'}
            </SideLabel>
            <ClinicFrame key={story.clinicAs ?? 'desk'} frame={clinic} src={clinicSrc} wide={wide} label={story.clinicAs === 'nurse' ? 'clinic · Nurse station' : 'clinic · Desk 4'} onLoad={() => watch(clinic.current)} />
          </section>

          <div ref={overlay} className="pointer-events-none absolute inset-0">
            <Spotlight rect={spot} note={focus && spot ? player.step?.note : undefined} bounds={size} />
            <Beams beams={beams} />
          </div>
        </main>

        <footer className="relative flex items-center gap-4 border-t border-white/10 bg-[#06292c]/75 px-6 py-2.5">
          {both ? (
            <StoryBar player={player} />
          ) : (
            <p className="flex flex-1 items-center gap-2 text-[0.9rem] text-white/75">
              <span aria-hidden="true" className="size-2 rounded-full bg-white/40" /> Connecting the two apps…
            </p>
          )}
          <p className="sr-only" aria-live="polite">
            {spoken}
          </p>
          <button onClick={() => setLogOpen((o) => !o)} aria-expanded={logOpen} aria-controls="sync-log" className="flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-white/10 px-4 text-[0.86rem] font-medium hover:bg-white/15">
            <ListTree size={15} aria-hidden="true" /> Sync log
            <motion.span key={log.length} initial={{ scale: log.length ? 1.25 : 1 }} animate={{ scale: 1 }} className="rounded-full bg-white/15 px-2 font-mono text-[0.75rem]">
              {log.length}
            </motion.span>
          </button>
          <AnimatePresence>{logOpen && <SyncLog log={log} close={() => setLogOpen(false)} />}</AnimatePresence>
        </footer>
      </div>
    </MotionConfig>
  )
}

function SideLabel({ id, tone, children }: { id: string; tone: Side; children: ReactNode }) {
  return (
    <h2 id={id} className="flex h-6 shrink-0 items-center gap-2 self-start text-[0.78rem] font-semibold uppercase tracking-[0.1em] text-white/75">
      <span aria-hidden="true" className={cn('size-2 rounded-full', tone === 'patient' ? 'bg-hot-200' : 'bg-teal-300')} />
      {children}
    </h2>
  )
}

function Direction({ from }: { from: Side }) {
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.72rem] font-semibold', from === 'patient' ? 'bg-hot text-white' : 'bg-teal text-white')}>
      {from === 'patient' ? 'Phone' : 'Desk'} <ArrowRight size={11} strokeWidth={2.6} aria-hidden="true" /> {from === 'patient' ? 'Desk' : 'Phone'}
    </span>
  )
}

// the clinic is built for a desktop screen: give it one, scaled to the space
function ClinicFrame({ frame, src, wide, label, onLoad }: { frame: RefObject<HTMLIFrameElement | null>; src: string; wide: boolean; label: string; onLoad: () => void }) {
  const [box, size] = useSize<HTMLDivElement>()
  const logicalW = wide ? Math.max(1240, size.w) : Math.max(1024, size.w)
  const scale = size.w ? size.w / logicalW : 1
  const bar = 34
  return (
    <div ref={box} className="mt-2.5 min-h-0 flex-1 overflow-hidden rounded-[22px] bg-surface-solid shadow-[0_40px_80px_-30px_rgb(0_0_0/0.75)] ring-1 ring-white/20">
      <div aria-hidden="true" className="flex items-center gap-2 bg-[#06292c] px-4 text-[0.74rem] text-white/60" style={{ height: bar }}>
        <span className="size-2.5 rounded-full bg-white/20" />
        <span className="size-2.5 rounded-full bg-white/20" />
        <span className="size-2.5 rounded-full bg-white/20" />
        <span className="ml-3 font-mono">{label}</span>
      </div>
      <div className="origin-top-left" style={{ width: logicalW, height: Math.max(0, (size.h - bar) / scale), transform: `scale(${scale})` }}>
        <iframe ref={frame} src={src} onLoad={onLoad} title="Clinic app: the front desk" className="size-full border-0" />
      </div>
    </div>
  )
}

function SyncLog({ log, close }: { log: LogEntry[]; close: () => void }) {
  return (
    <motion.section
      id="sync-log"
      aria-labelledby="sync-log-h"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.2 }}
      className="absolute bottom-[calc(100%+10px)] right-6 z-30 flex max-h-[min(520px,60vh)] w-[min(560px,calc(100vw-48px))] flex-col rounded-[24px] bg-[#082f33]/95 p-4 shadow-[0_30px_60px_-20px_rgb(0_0_0/0.8)] ring-1 ring-white/15 backdrop-blur-xl"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="sync-log-h" className="font-display text-[1.05rem] font-semibold">
            Sync log
          </h2>
          <p className="text-[0.78rem] text-white/65">Every message between the two apps. Simulated writes: nothing leaves your browser.</p>
        </div>
        <button onClick={close} aria-label="Close the sync log" className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-white/10">
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      {log.length ? (
        // it scrolls, so it takes focus for keyboard users
        <div role="region" aria-label="Messages, newest first" tabIndex={0} className="mt-3 min-h-0 overflow-y-auto rounded-[14px] pr-1">
          <ol className="flex flex-col gap-1.5">
            {log.map((e) => (
              <li key={e.id} className="grid grid-cols-[3.2rem_auto_1fr] items-start gap-x-3 gap-y-0.5 rounded-[14px] bg-white/[0.06] px-3 py-2 text-[0.84rem]">
                <span className="pt-0.5 font-mono text-[0.75rem] text-white/60">{e.at}</span>
                <Direction from={e.from} />
                <span className="min-w-0">
                  {e.text}
                  <span className="block font-mono text-[0.72rem] text-teal-300/90">{e.resource}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <p className="mt-3 rounded-[14px] bg-white/[0.06] px-3 py-3 text-[0.86rem] text-white/75">No messages yet. Answer a question on the phone, or tap a button on the desk.</p>
      )}
    </motion.section>
  )
}
