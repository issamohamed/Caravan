import { AnimatePresence, motion } from 'motion/react'
import { Check, ClipboardCheck, Lock } from 'lucide-react'
import { cn } from '../shared/util'
import { dayUpdates, harold, painWords, stops, stopTime, weekly } from './content-radonc'
import { useCheckin } from './ctx'
import { NurseHas, QuestionFrame } from './screens'
import { Callout, Choices, MultiChoices } from './ui'
import { WhyButton } from './Why'
import { WHYS } from './content-why'

/* ---------- the course so far: one dot per treatment ---------- */
export function TreatmentRing({ given, size = 148 }: { given: number; size?: number }) {
  const { of, n, week, weeks } = harold.treatment
  const r = size / 2 - 10
  const today = given < n
  return (
    <div className="flex items-center gap-5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
          {Array.from({ length: of }, (_, i) => {
            const angle = (i / of) * Math.PI * 2 - Math.PI / 2
            const cx = size / 2 + r * Math.cos(angle)
            const cy = size / 2 + r * Math.sin(angle)
            const done = i < given
            const now = today && i === n - 1
            return (
              <g key={i}>
                {now && (
                  <motion.circle
                    cx={cx}
                    cy={cy}
                    r={6}
                    fill="none"
                    stroke="var(--color-hot)"
                    strokeWidth={2}
                    initial={{ r: 6, opacity: 0.9 }}
                    animate={{ r: 12, opacity: 0 }}
                    transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
                  />
                )}
                <motion.circle
                  cx={cx}
                  cy={cy}
                  initial={false}
                  animate={{ r: now ? 6.5 : done ? 5 : 4 }}
                  className={cn(done ? 'fill-teal [.hc_&]:fill-teal-700' : now ? 'fill-hot' : 'fill-white/80 stroke-[#8c5560]/50 [.hc_&]:fill-white [.hc_&]:stroke-ink')}
                  strokeWidth={done || now ? 0 : 1.5}
                />
              </g>
            )
          })}
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-[2.6rem] font-bold leading-none tabular">{given < n ? n : given}</p>
            <p className="mt-1 text-[1rem] font-bold text-fg-muted">of {of}</p>
          </div>
        </div>
      </div>
      <div>
        <p className="text-[1.25rem] font-bold leading-tight">{given < n ? `Treatment ${n} is today` : `Treatment ${given} done`}</p>
        <p className="mt-1 text-[1.08rem] leading-snug text-fg-muted">
          Week {week} of {weeks}. One day at a time.
        </p>
      </div>
      <span className="sr-only">{given < n ? `Treatment ${n} of ${of} is today. ${n - 1} given so far.` : `${given} of ${of} treatments given.`}</span>
    </div>
  )
}

/* ---------- the day's stops ---------- */
type StopState = 'done' | 'now' | 'ready' | 'later'

function StopList({ states, detail }: { states?: StopState[]; detail?: boolean }) {
  const { s } = useCheckin()
  return (
    <ol className="relative flex flex-col gap-3">
      <span aria-hidden="true" className="absolute bottom-6 left-[1.45rem] top-6 w-[3px] rounded-full bg-[#8c5560]/25 [.hc_&]:bg-ink/40" />
      {stops.map((st, i) => {
        const state = states?.[i] ?? 'later'
        return (
          <li key={st.time} className={cn('glass relative flex flex-wrap gap-3.5 rounded-[1.4rem] p-4 [.hc_&]:border-2 [.hc_&]:border-ink', (state === 'now' || state === 'ready') && 'ring-[3px] ring-hot [.hc_&]:ring-ink')}>
            <span
              aria-hidden="true"
              className={cn(
                'relative z-10 grid size-[2.3rem] shrink-0 place-items-center rounded-full text-[1.05rem] font-bold',
                state === 'done' ? 'bg-teal text-white' : state === 'later' ? 'border-2 border-[#8c5560] bg-white text-ink' : 'bg-hot text-white',
              )}
            >
              {state === 'done' ? <Check size={20} strokeWidth={3.2} /> : i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="text-[1.25rem] font-bold leading-tight">{st.what}</span>
                <span className="text-[1.12rem] font-bold tabular text-fg-muted">{stopTime(st)}</span>
              </p>
              <p className="mt-0.5 text-[1.08rem] font-bold text-teal-700">{st.where}</p>
              {detail && <p className="mt-1 text-[1.05rem] leading-snug text-fg-muted">{s.wording === 'simple' ? st.simple : st.medical}</p>}
              {state !== 'later' && (
                <p className={cn('mt-1.5 inline-flex rounded-full px-2.5 py-0.5 text-[0.95rem] font-bold', state === 'done' ? 'bg-mist text-teal-700' : 'bg-hot-100 text-hot-800')}>
                  {state === 'done' ? 'Done' : state === 'ready' ? 'Ready for you now' : 'Next'}
                </p>
              )}
            </div>
            {detail && <WhyButton id={st.why} label="See what happens, and why" about={st.what} />}
          </li>
        )
      })}
    </ol>
  )
}

/* ---------- Today's plan: one check-in for the whole day ---------- */
export function Plan() {
  const { dispatch, now } = useCheckin()
  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-[1.05rem] font-bold text-accent-fg">
          {harold.place} · {harold.floor}
        </p>
        <h1 tabIndex={-1} className="mt-1 text-[2.15rem] font-bold leading-[1.12] tracking-[-0.01em] focus:outline-none">
          Good morning, {harold.first}
        </h1>
        <p className="mt-2 text-[1.25rem] leading-snug text-fg-muted">Here’s your day. One check-in covers all three stops.</p>
      </div>
      <section aria-label="Your treatments" className="glass rounded-[1.6rem] p-4 [.hc_&]:border-2 [.hc_&]:border-ink" data-stage-id="treatment-ring">
        <TreatmentRing given={harold.treatment.n - 1} />
      </section>
      <section aria-label="Today’s stops">
        <StopList detail />
      </section>
      <Callout tone="teal" icon={<ClipboardCheck size={22} strokeWidth={2.2} />}>
        We already have your phone, address and insurance from your first visit. Today is just 4 short questions.
      </Callout>
      <button onClick={() => dispatch({ type: 'go', screen: 'desk', at: now() })} className="mx-auto min-h-12 px-3 text-[1.15rem] font-bold text-accent-fg underline decoration-2 underline-offset-4 hover:text-hot-800">
        I’d rather check in at the desk
      </button>
    </div>
  )
}

/* ---------- Q1 Pain, 0 to 10, with words for every band ---------- */
export function Pain() {
  const { s, dispatch } = useCheckin()
  const copy = weekly.pain[s.wording]
  const value = s.answers.pain
  const pick = (n: number) => dispatch({ type: 'answer', patch: { pain: n } })
  const cell = (n: number, wide?: boolean) => {
    const on = value === n
    return (
      <label
        key={n}
        className={cn(
          'relative flex cursor-pointer flex-col items-center justify-center rounded-[1.25rem] border-2 font-bold transition-[background-color,border-color,box-shadow,transform] duration-200',
          wide ? 'min-h-[4rem] flex-row gap-3 text-[1.25rem]' : 'min-h-[4.4rem] text-[1.7rem]',
          on ? 'scale-[1.04] border-hot-700 bg-hot text-white shadow-[0_12px_24px_-12px_rgb(168_15_85/0.9)]' : 'glass-pill border-[#8c5560]/60 text-ink hover:border-hot-700/70 [.hc_&]:border-ink [.hc_&]:bg-white',
          'has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)]',
        )}
      >
        <input type="radio" name="pain" value={n} checked={on} onChange={() => pick(n)} className="sr-only" />
        <span className="tabular leading-none">{n}</span>
        {wide && <span className="text-[1.15rem]">{painWords(0, s.wording)}</span>}
        <span className="sr-only">{!wide && `, ${painWords(n, s.wording)}`}</span>
      </label>
    )
  }
  return (
    <QuestionFrame screen="pain" title={copy.title} sub={copy.sub}>
      <div role="radiogroup" aria-labelledby="q-title" data-tour="choices" data-stage-id="pain-scale" className="flex flex-col gap-2.5">
        {cell(0, true)}
        <div className="grid grid-cols-5 gap-2.5">{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => cell(n))}</div>
        <div aria-hidden="true" className="flex justify-between px-1 text-[1rem] font-bold text-fg-muted">
          <span>{painWords(1, s.wording)}</span>
          <span>{painWords(5, s.wording)}</span>
          <span>{painWords(10, s.wording)}</span>
        </div>
      </div>
      <p aria-live="polite" className="min-h-[1.6rem] text-[1.15rem] font-bold">
        {value !== null && (
          <>
            You chose {value}: {painWords(value, s.wording).toLowerCase()}.
          </>
        )}
      </p>
    </QuestionFrame>
  )
}

/* ---------- Q2 Where ---------- */
export function Where() {
  const { s, dispatch } = useCheckin()
  const q = weekly.where
  const copy = q[s.wording]
  return (
    <QuestionFrame screen="where" title={copy.title} sub={copy.sub}>
      <MultiChoices labelledBy="q-title" choices={q.choices} value={s.answers.painWhere} onChange={(v) => dispatch({ type: 'answer', patch: { painWhere: v } })} wording={s.wording} columns={2} />
      <AnimatePresence initial={false}>
        {s.answers.painWhere.includes('other') && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <label htmlFor="pain-other" className="block text-[1.1rem] font-bold">
              Where else? <span className="font-normal text-fg-muted">(optional)</span>
            </label>
            <input
              id="pain-other"
              value={s.answers.painOther}
              onChange={(e) => dispatch({ type: 'answer', patch: { painOther: e.target.value } })}
              className="mt-2 min-h-14 w-full rounded-[1.1rem] border-2 border-[#8c5560] bg-white px-4 text-[1.15rem]"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </QuestionFrame>
  )
}

/* ---------- Q3 Appetite ---------- */
export function Appetite() {
  const { s, dispatch } = useCheckin()
  const q = weekly.appetite
  const copy = q[s.wording]
  return (
    <QuestionFrame screen="appetite" title={copy.title} sub={copy.sub}>
      <Choices name="appetite" labelledBy="q-title" choices={q.choices} value={s.answers.appetite} onChange={(v) => dispatch({ type: 'answer', patch: { appetite: v as 'yes' | 'little' | 'no' } })} wording={s.wording} />
      <WhyButton id="eating" label="Why we ask this" />
    </QuestionFrame>
  )
}

/* ---------- Q4 Anything new ---------- */
export function Symptoms() {
  const { s, dispatch } = useCheckin()
  const q = weekly.symptoms
  const copy = q[s.wording]
  return (
    <QuestionFrame screen="symptoms" title={copy.title} sub={copy.sub}>
      <MultiChoices labelledBy="q-title" choices={q.choices} value={s.answers.symptoms} onChange={(v) => dispatch({ type: 'answer', patch: { symptoms: v } })} wording={s.wording} only="none" />
    </QuestionFrame>
  )
}

/* ---------- Check answers ---------- */
export function treatmentRows(s: ReturnType<typeof useCheckin>['s']) {
  const a = s.answers
  const w = s.wording
  const names = (list: { id: string; simple: string; medical: string }[], ids: string[]) => ids.map((id) => list.find((c) => c.id === id)?.[w] ?? id).join(', ')
  return [
    { label: 'Pain today', value: a.pain === null ? 'Not answered' : `${a.pain} of 10 · ${painWords(a.pain, w).toLowerCase()}`, screen: 'pain' as const },
    ...(a.pain ? [{ label: 'Where it hurts', value: a.painWhere.length ? names(weekly.where.choices, a.painWhere) + (a.painOther ? ` (${a.painOther})` : '') : 'Not answered', screen: 'where' as const }] : []),
    { label: 'Eating', value: weekly.appetite.choices.find((c) => c.id === a.appetite)?.[w] ?? 'Not answered', screen: 'appetite' as const },
    { label: 'New this week', value: a.symptoms.length ? names(weekly.symptoms.choices, a.symptoms) : 'Not answered', screen: 'symptoms' as const },
  ]
}

/* ---------- Your day: moves along as the desk marks each stop ---------- */
export function YourDay() {
  const { s, setSheet } = useCheckin()
  const update = dayUpdates[s.dayStep]
  const given = s.dayStep >= 3 ? harold.treatment.n : harold.treatment.n - 1
  const stop = stops[update.stop]
  const waiting = s.dayStep === 1 || s.dayStep === 3
  const states: StopState[] = stops.map((_, i) => (i < update.stop ? 'done' : i === update.stop ? (s.dayStep === 2 ? 'ready' : 'now') : 'later'))
  return (
    <div className="flex flex-col gap-5 pt-1">
      <div className="flex items-center gap-3">
        <motion.span
          aria-hidden="true"
          className="grid size-12 shrink-0 place-items-center rounded-full bg-teal shadow-[0_0_0_7px_rgb(210_238_239/0.9)]"
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 18 }}
        >
          <Check size={26} strokeWidth={3.2} className="text-white" />
        </motion.span>
        <h1 tabIndex={-1} className="text-[1.9rem] font-bold leading-[1.12] tracking-[-0.01em] focus:outline-none">
          You’re checked in for today.
        </h1>
      </div>
      <section aria-label="Right now" data-stage-id="day-now" data-sync="day-now" className="relative overflow-hidden rounded-[1.8rem] bg-teal-deep text-white shadow-[0_24px_44px_-22px_rgb(6_41_44/0.9)] [.hc_&]:border-2 [.hc_&]:border-ink">
        <div className="relative h-[11.5rem] overflow-hidden bg-teal-700">
          <AnimatePresence initial={false}>
            <motion.img
              key={stop.why}
              src={WHYS[stop.why].photo}
              alt={WHYS[stop.why].alt}
              initial={{ opacity: 0, scale: 1.06 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5 }}
              className="absolute inset-0 size-full object-cover"
            />
          </AnimatePresence>
          <span className="absolute bottom-3 left-4 rounded-full bg-ink px-3 py-1 text-[1rem] font-bold text-white">
            {waiting && 'Next: '}
            {stop.what}
          </span>
        </div>
        <div className="p-5 pt-4">
          <p className="flex items-center gap-2 text-[1rem] font-bold text-teal-300">
            <span aria-hidden="true" className="size-2.5 animate-live-dot rounded-full bg-hot-200" /> Right now
          </p>
          <div aria-live="polite">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={s.dayStep} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}>
                <p className="mt-2 text-[1.65rem] font-bold leading-tight">{update.title}</p>
                <p className="mt-1.5 text-[1.12rem] leading-snug text-white/85">{update.body}</p>
              </motion.div>
            </AnimatePresence>
          </div>
          <button
            onClick={() => setSheet(`why:${stop.why}`)}
            className="mt-3.5 flex min-h-14 w-full items-center justify-center rounded-full bg-white px-4 text-[1.12rem] font-bold text-teal-deep hover:bg-mist [.hc_&]:border-2 [.hc_&]:border-ink"
          >
            See what happens, and why
            <span className="sr-only">: {stop.what}</span>
          </button>
        </div>
      </section>
      <section aria-label="Today’s stops">
        <StopList states={states} />
      </section>
      <section aria-label="Your treatments" className="glass rounded-[1.6rem] p-4 [.hc_&]:border-2 [.hc_&]:border-ink">
        <TreatmentRing given={given} size={120} />
      </section>
      <Callout tone="pink" icon={<Lock size={21} strokeWidth={2.4} />}>
        Your answers went to your care team in Radiation Oncology. A nurse looks at them before your visit.
      </Callout>
      <NurseHas what="your answers for today" />
    </div>
  )
}
