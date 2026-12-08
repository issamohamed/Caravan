import { motion } from 'motion/react'
import { Check, ClipboardCheck, Scale, Smartphone } from 'lucide-react'
import { useState } from 'react'
import { deskSteps } from '../../mobile/content-radonc'
import { cn } from '../../shared/util'
import type { PhoneCheckin } from '../data'
import { useStore } from '../store'
import { Button, Chip } from '../ui'

// the stop each step of the day points at: lab, then treatment (waiting, then ready), then the visit
const STOP_AT = [0, 1, 1, 2, 2]

/** The day's stops as stepped chips: done, now, or later. */
export function StopChips({ p }: { p: PhoneCheckin }) {
  const step = p.dayStep ?? 0
  const at = p.state === 'checked' ? STOP_AT[step] : -1
  return (
    <ol className="flex items-center gap-1" aria-label="Today’s stops" data-sync={`${p.id}-stops`}>
      {(p.stops ?? []).map((st, i) => {
        const done = i < at
        const now = i === at
        return (
          <li key={st.time} className="flex min-w-0 flex-1 items-center gap-1">
            <span
              className={cn(
                'flex min-h-8 min-w-0 flex-1 items-center justify-center gap-1 rounded-full px-2 text-[12px] font-semibold transition-colors',
                done ? 'bg-done-bg text-done-fg' : now ? 'bg-accent-fg text-white ring-2 ring-hot/30 dark:bg-hot' : 'bg-surface-sunk text-fg-muted ring-1 ring-inset ring-line',
              )}
            >
              {done && <Check size={12} strokeWidth={3} aria-hidden="true" />}
              <span className="truncate">{st.what}</span>
              <span className={cn('font-mono text-[11px]', now && 'text-white')}>{st.time}</span>
              <span className="sr-only">{done ? ', done' : now ? (step === 2 ? ', room ready' : ', next') : ''}</span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

/** The one button that moves the day along. */
export function DayControl({ p, onStep }: { p: PhoneCheckin; onStep?: (step: number) => void }) {
  const { dispatch, log, reply } = useStore()
  const step = p.dayStep ?? 0
  if (p.state !== 'checked' || step >= deskSteps.length) return null
  const label = deskSteps[step]
  return (
    <Button
      size="sm"
      variant="teal"
      className="flex-1"
      data-stage-id={`day-step-${step + 1}`}
      onClick={() => {
        dispatch({ type: 'phone', id: p.id, patch: { dayStep: step + 1 } })
        reply({ type: 'dayStep', id: p.id, step: step + 1, label })
        log('phone', `${label} for ${p.name}`, 'Moved the treatment day along', step === 0 ? 'Lab' : step === 1 || step === 2 ? 'Treatment Room 3' : 'Exam rooms')
        onStep?.(step + 1)
      }}
    >
      {label}
    </Button>
  )
}

/** Rooming starts before the patient reaches the room: their phone answers, ready to confirm. */
export function PreRooming({ p }: { p: PhoneCheckin }) {
  const { log } = useStore()
  const [confirmed, setConfirmed] = useState<string[]>([])
  const [weight, setWeight] = useState('')
  const confirm = (label: string) => {
    if (confirmed.includes(label)) return
    setConfirmed((c) => [...c, label])
    log('checkin', `Confirmed “${label}” from ${p.name}’s phone`, 'Pre-rooming', 'Exam rooms')
  }
  const first = p.name.split(' ')[0]
  if (!p.answers.length) return <p className="rounded-[20px] bg-surface-strong px-4 py-3 text-sm text-fg-muted ring-1 ring-line">No answers yet. They appear here as {first} answers on the phone.</p>
  return (
    <div className="flex flex-col gap-5" data-sync={`${p.id}-prerooming`}>
      <div className="flex items-start gap-3 rounded-[20px] bg-done-bg px-4 py-3 text-[13.5px] text-done-fg">
        <ClipboardCheck size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
        <p>
          {first} answered these on the phone{p.at ? ` at ${p.at}` : ''}. Confirm each one in the room, then measure weight. The phone never measures anything.
        </p>
      </div>
      <ul className="flex flex-col gap-2.5">
        {p.answers.map((a) => {
          const ok = confirmed.includes(a.label)
          return (
            <motion.li key={a.label} layout className={cn('flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[20px] px-4 py-3 ring-1', a.flag ? 'bg-review-bg/60 ring-review-fg/20' : 'bg-surface-strong ring-line')}>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] text-fg-muted">{a.label}</p>
                <p className="mt-0.5 font-medium">{a.value}</p>
                <p className={cn('mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-semibold', ok ? 'bg-done-bg text-done-fg' : 'bg-surface-sunk text-fg-muted')}>
                  {ok ? <Check size={12} strokeWidth={3} aria-hidden="true" /> : <Smartphone size={12} aria-hidden="true" />}
                  {ok ? 'Confirmed in the room' : 'From the patient’s phone · confirm in the room'}
                </p>
              </div>
              <Button size="sm" variant={ok ? 'ghost' : 'glass'} aria-pressed={ok} onClick={() => confirm(a.label)}>
                {ok ? 'Confirmed' : 'Confirm'}
              </Button>
            </motion.li>
          )
        })}
        <li className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[20px] bg-surface-strong px-4 py-3 ring-1 ring-line">
          <label htmlFor="weight" className="min-w-0 flex-1">
            <span className="block text-[12px] text-fg-muted">Weight</span>
            <span className="mt-0.5 flex items-center gap-1.5 font-medium">
              <Scale size={15} aria-hidden="true" /> Measured in the room
            </span>
          </label>
          <span className="flex items-center gap-2">
            <input
              id="weight"
              inputMode="decimal"
              value={weight}
              onChange={(e) => setWeight(e.target.value.replace(/[^\d.]/g, ''))}
              placeholder="lb"
              className="h-11 w-24 rounded-full bg-surface-solid px-4 text-right font-mono text-sm ring-1 ring-line-strong"
            />
          </span>
        </li>
      </ul>
      {!!p.flags?.length && (
        <section aria-labelledby="flags-h">
          <h3 id="flags-h" className="text-[12px] font-semibold uppercase tracking-[0.08em] text-fg-subtle">
            For the nurse, by the clinic’s rules
          </h3>
          <ul className="mt-2 flex flex-col gap-2">
            {p.flags.map((f) => (
              <li key={f.text} className="rounded-[20px] bg-surface-solid px-4 py-3 ring-1 ring-line">
                <div className="flex items-start gap-2">
                  <Chip tone={f.tone}>{f.tone === 'review' ? 'Review' : 'Note'}</Chip>
                  <p className="text-sm font-medium">{f.text}</p>
                </div>
                {f.rule && <p className="mt-2 font-mono text-[11.5px] text-fg-muted">Rule: {f.rule} · set by the clinic, sample value</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
