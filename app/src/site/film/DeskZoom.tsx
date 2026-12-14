import { motion, useMotionValueEvent, useScroll, useTransform } from 'motion/react'
import { useRef, useState } from 'react'
import film from '../film.json'
import { BrowserFrame, EASE, Reveal, Shot, useStill } from './kit'

const CAPTIONS = [
  { title: 'The desk sees who needs a hand.', body: 'A help request reaches the board as it’s sent, with the question the patient stopped on and where they’re sitting.' },
  { title: 'Every phone, on one board.', body: 'Where each patient is, the wording they chose, and what needs a person. Checks flag. People decide.' },
]
const ALT = 'Screenshot: the desk’s Phone check-ins page. Robert Kim needs help on question 2, Linda Osei is on question 3, and James Park is checked in.'

export function DeskZoom() {
  return useStill() ? <DeskStill /> : <DeskPinned />
}

const { w: W, h: H, focus } = film.board
// the card's middle, as a share of the screenshot
const FX = (focus.x + focus.w / 2) / W
const FY = (focus.y + focus.h / 2) / H
// close enough that the card fills most of the window
const ZOOM = Math.min(W / (focus.w * 1.2), H / (focus.h * 1.3))
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** Where the screenshot sits at a point v (0 close up, 1 the whole board), as a transform from its top left. */
export function zoomAt(v: number) {
  const s = Math.pow(ZOOM, 1 - v)
  // the card's middle travels from the window's middle to its own place on the board
  const tx = clamp(0.5 + (FX - 0.5) * v - s * FX, 1 - s, 0)
  const ty = clamp(0.5 + (FY - 0.5) * v - s * FY, 1 - s, 0)
  return `translate(${(tx * 100).toFixed(3)}%, ${(ty * 100).toFixed(3)}%) scale(${s.toFixed(4)})`
}

function DeskPinned() {
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const t = useTransform(scrollYProgress, [0.15, 0.75], [0, 1], { clamp: true })
  const eased = useTransform(t, (v) => v * v * (3 - 2 * v))
  const transform = useTransform(eased, zoomAt)
  const ring = useTransform(t, [0, 0.35], [1, 0])
  const [far, setFar] = useState(false)
  useMotionValueEvent(t, 'change', (v) => setFar(v > 0.55))

  return (
    <section ref={ref} aria-labelledby="desk-h" className="relative h-[235svh]">
      <div className="sticky top-0 flex h-svh flex-col items-center justify-center gap-[clamp(18px,3svh,34px)] overflow-hidden px-5 sm:px-8">
        <div className="w-full max-w-[1120px]">
          <h2 id="desk-h" className="text-[13px] font-semibold uppercase tracking-[0.14em] text-accent-fg">
            Caravan for clinics
          </h2>
          <div className="mt-2 grid">
            {CAPTIONS.map((c, i) => (
              <motion.div
                key={c.title}
                className="col-start-1 row-start-1 grid gap-x-10 gap-y-2 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:items-end"
                initial={false}
                animate={{ opacity: (i === 1) === far ? 1 : 0, y: (i === 1) === far ? 0 : i === 1 ? 18 : -18 }}
                transition={{ duration: 0.42, ease: EASE }}
              >
                <h3 className="font-display text-[clamp(1.6rem,3.4vw,2.9rem)] font-semibold leading-[1.05] tracking-[-0.02em]">{c.title}</h3>
                <p className="max-w-[46ch] text-[clamp(0.98rem,1.3vw,1.12rem)] leading-relaxed text-fg-muted">{c.body}</p>
              </motion.div>
            ))}
          </div>
        </div>
        <BrowserFrame className="w-[min(1120px,100%,calc((100svh-15rem)*1.52))] shrink-0">
          <motion.div className="absolute inset-0 origin-top-left will-change-transform" style={{ transform }}>
            <Shot src="film/desk-phone.jpg" alt={ALT} />
            <motion.span
              aria-hidden="true"
              style={{ opacity: ring, left: `${(focus.x / W) * 100}%`, top: `${(focus.y / H) * 100}%`, width: `${(focus.w / W) * 100}%`, height: `${(focus.h / H) * 100}%` }}
              className="absolute rounded-[22px] shadow-[0_0_0_2px_var(--color-hot),0_0_0_8px_rgb(211_21_107/0.18),0_0_50px_6px_rgb(211_21_107/0.3)]"
            />
          </motion.div>
        </BrowserFrame>
      </div>
    </section>
  )
}

function DeskStill() {
  return (
    <section aria-labelledby="desk-h" className="mx-auto max-w-[1180px] px-5 py-16 sm:px-8">
      <h2 id="desk-h" className="text-[13px] font-semibold uppercase tracking-[0.14em] text-accent-fg">
        Caravan for clinics
      </h2>
      <div className="mt-3 grid gap-6 md:grid-cols-2">
        {CAPTIONS.map((c) => (
          <div key={c.title}>
            <h3 className="font-display text-[clamp(1.5rem,2.8vw,2.2rem)] font-semibold leading-tight tracking-[-0.02em]">{c.title}</h3>
            <p className="mt-2 text-[1.05rem] leading-relaxed text-fg-muted">{c.body}</p>
          </div>
        ))}
      </div>
      <Reveal className="mt-8">
        <BrowserFrame>
          <Shot src="film/desk-phone.jpg" alt={ALT} />
        </BrowserFrame>
      </Reveal>
    </section>
  )
}
