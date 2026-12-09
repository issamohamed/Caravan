import { AnimatePresence, motion, useMotionValueEvent, useScroll, useTransform } from 'motion/react'
import { useRef, useState } from 'react'
import { cn } from '../../shared/util'
import { EASE, PhoneFrame, Reveal, Shot, useStill } from './kit'

type Step = { shots: { id: string; alt: string }[]; kicker: string; title: string; body: string }

const STEPS: Step[] = [
  {
    shots: [{ id: 'arrival', alt: 'Screenshot: the arrival screen, with the visit time, the doctor and a button to start.' }],
    kicker: 'Arrive',
    title: 'Check in on your own phone.',
    body: 'No kiosk and no line. Five short questions, about three minutes.',
  },
  {
    shots: [{ id: 'contact', alt: 'Screenshot: question 1 of 5 asks if the phone number and address are still right.' }],
    kicker: 'Answer',
    title: 'One question per screen.',
    body: 'Big type and big buttons. Back is on every screen, and nothing moves on until you tap Next.',
  },
  {
    shots: [
      { id: 'brought', alt: 'Screenshot: in simple words, “Did you bring your pill bottles or a list?”' },
      { id: 'medlist', alt: 'Screenshot: in medical terms, “Your medication list”, with each medicine and its dose.' },
    ],
    kicker: 'Your words',
    title: 'Wording follows your answers, never your age.',
    body: 'Not sure about your medicines? Simple words. Know them well? Medical terms. You can switch on any screen.',
  },
  {
    shots: [{ id: 'help', alt: 'Screenshot: “Help is on the way.” Someone from the desk is coming, and the answers are saved.' }],
    kicker: 'Help',
    title: 'Stuck? A person comes to you.',
    body: '“Get help from the desk” is on every screen. Nobody is sent back to stand in line.',
  },
  {
    shots: [{ id: 'done', alt: 'Screenshot: “You’re checked in.” Please have a seat. A nurse will call you by name.' }],
    kicker: 'Done',
    title: 'Checked in. Have a seat.',
    body: 'The desk already has your answers. A nurse will call you by name.',
  },
]

export function PhoneStory() {
  return useStill() ? <StoryStill /> : <StoryPinned />
}

// each step gets this much scrolling, in svh
const PER_STEP = 85

function StoryPinned() {
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const n = STEPS.length
  const [pos, setPos] = useState({ step: 0, sub: 0 })
  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    const x = Math.min(n - 0.001, Math.max(0, v * n))
    const step = Math.floor(x)
    const sub = STEPS[step].shots.length > 1 && x - step > 0.5 ? 1 : 0
    setPos((p) => (p.step === step && p.sub === sub ? p : { step, sub }))
  })
  // the phone turns a little as the story goes by
  const turn = useTransform(scrollYProgress, [0, 1], [-9, 9])
  const lift = useTransform(scrollYProgress, [0, 0.08, 0.92, 1], [40, 0, 0, -40])
  const shot = STEPS[pos.step].shots[pos.sub].id

  // a step's label scrolls the page to the middle of that step
  const jump = (i: number) => {
    const el = ref.current
    if (!el) return
    const top = el.getBoundingClientRect().top + window.scrollY
    window.scrollTo({ top: top + ((i + 0.35) / n) * (el.offsetHeight - window.innerHeight), behavior: 'smooth' })
  }

  return (
    <section ref={ref} aria-labelledby="phone-story-h" className="relative" style={{ height: `${n * PER_STEP + 100}svh` }}>
      <div className="sticky top-0 flex h-svh items-center overflow-hidden">
        <div className="mx-auto grid w-full max-w-[1180px] items-center gap-6 px-5 sm:px-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] md:gap-16">
          <div className="flex justify-center [perspective:1400px]">
            <motion.div style={{ rotateY: turn, y: lift }} className="relative w-[min(25svh,58vw)] md:w-[min(36svh,340px)]">
              <PhoneFrame>
                {STEPS.flatMap((s) => s.shots).map((s) => (
                  <motion.div key={s.id} className="absolute inset-0" initial={false} animate={{ opacity: s.id === shot ? 1 : 0, scale: s.id === shot ? 1 : 1.03 }} transition={{ duration: 0.55, ease: EASE }}>
                    <Shot src={`film/phone-${s.id}.jpg`} alt={s.alt} />
                  </motion.div>
                ))}
              </PhoneFrame>
              <AnimatePresence>{pos.step === 2 && <SwitchRing key="ring" />}</AnimatePresence>
            </motion.div>
          </div>

          <div className="relative">
            <h2 id="phone-story-h" className="text-[13px] font-semibold uppercase tracking-[0.14em] text-accent-fg">
              Caravan for patients
            </h2>
            <div className="mt-3 grid min-h-[13.5rem] md:min-h-[17rem]">
              {STEPS.map((s, i) => (
                <motion.article
                  key={s.kicker}
                  className="col-start-1 row-start-1 self-start"
                  initial={false}
                  animate={{ opacity: i === pos.step ? 1 : 0, y: i === pos.step ? 0 : i < pos.step ? -24 : 24 }}
                  transition={{ duration: 0.55, ease: EASE }}
                >
                  <h3 className="font-display text-[clamp(1.7rem,3.6vw,3.1rem)] font-semibold leading-[1.05] tracking-[-0.02em]">{s.title}</h3>
                  <p className="mt-4 max-w-[34ch] text-[clamp(1.02rem,1.5vw,1.2rem)] leading-relaxed text-fg-muted">{s.body}</p>
                </motion.article>
              ))}
            </div>
            <ol aria-label="Check-in steps" className="mt-6 hidden gap-1.5 sm:flex">
              {STEPS.map((s, i) => (
                <li key={s.kicker}>
                  <button
                    onClick={() => jump(i)}
                    aria-current={i === pos.step ? 'step' : undefined}
                    className={cn('inline-flex min-h-9 items-center rounded-full px-3.5 text-[13px] font-medium transition-colors', i === pos.step ? 'bg-ink text-white' : 'text-fg-muted hover:bg-white/60 hover:text-ink')}
                  >
                    {s.kicker}
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  )
}

/** On the wording step: a ring around the screen's own Wording switch, which flips as the screen changes. */
function SwitchRing() {
  return (
    <motion.span
      aria-hidden="true"
      initial={{ opacity: 0, scale: 1.25 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.5, ease: EASE }}
      // where the switch sits on the 390 × 844 screen, inside the 3.2% bezel
      className="pointer-events-none absolute left-[27.2%] top-[18.6%] h-[6.5%] w-[63.6%] rounded-full shadow-[0_0_0_3px_var(--color-hot),0_0_0_9px_rgb(211_21_107/0.22),0_0_42px_8px_rgb(211_21_107/0.35)]"
    />
  )
}

/** With reduced motion: the same steps, one under another, nothing pinned. */
function StoryStill() {
  return (
    <section aria-labelledby="phone-story-h" className="mx-auto max-w-[1180px] px-5 py-16 sm:px-8">
      <h2 id="phone-story-h" className="text-[13px] font-semibold uppercase tracking-[0.14em] text-accent-fg">
        Caravan for patients
      </h2>
      <ol className="mt-6 flex flex-col gap-12">
        {STEPS.map((s) => (
          <li key={s.kicker} className="grid items-center gap-6 md:grid-cols-[auto_minmax(0,1fr)] md:gap-12">
            <div className="flex gap-4">
              {s.shots.map((sh) => (
                <PhoneFrame key={sh.id} className="w-[min(200px,40vw)]">
                  <Shot src={`film/phone-${sh.id}.jpg`} alt={sh.alt} />
                </PhoneFrame>
              ))}
            </div>
            <Reveal>
              <h3 className="font-display text-[clamp(1.6rem,3vw,2.4rem)] font-semibold leading-tight tracking-[-0.02em]">{s.title}</h3>
              <p className="mt-3 max-w-[40ch] text-[1.1rem] leading-relaxed text-fg-muted">{s.body}</p>
            </Reveal>
          </li>
        ))}
      </ol>
    </section>
  )
}
