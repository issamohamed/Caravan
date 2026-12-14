import { motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from 'motion/react'
import { useLayoutEffect, useRef, useState } from 'react'
import film from '../film.json'
import { EASE, PhoneFrame, Reveal, Shot, useMedia, useStill } from './kit'

const PHASES = [
  {
    title: 'Harold rates his pain a 7.',
    body: 'His card at the desk shows it as he taps, with a flag for the nurse and the rule that raised it.',
    from: 'Phone → Desk',
    resource: 'Observation · pain severity 0–10 (LOINC 72514-3)',
  },
  {
    title: 'The desk taps “Lab done”.',
    body: 'His phone moves on by itself: have a seat, and we’ll tell you here when Room 3 is ready.',
    from: 'Desk → Phone',
    resource: 'Appointment (lab) .status = fulfilled',
  },
]
const ALT = {
  pain: 'Screenshot: Harold’s phone asks how much pain he has today, on a scale from 0 to 10.',
  labDone: 'Screenshot: Harold’s phone says “Lab done. Have a seat.” with his next stop, treatment in Room 3.',
  painCard: 'Screenshot: Harold’s card at the desk: pain 7 of 10, up 4 from last week, with the rule that raised the flag.',
  dayCard: 'Screenshot: Harold’s card after check-in, with the lab marked done and a “Room 3 ready” button.',
}

// card shots are 403 wide; the day card is the taller of the two, so it sets the height
const CARD_W = film.dayCard.w
const CARD_H = film.dayCard.h
// the phone frame: a 3.2% bezel around a 390 × 844 screen
const BEZEL = 0.032
const SCREEN_H = (1 - 2 * BEZEL) * (844 / 390)
const FRAME_H = SCREEN_H + 2 * BEZEL

type Pt = { x: number; y: number }
type Geo = { a: string; b: string; midA: Pt; midB: Pt }

// a cubic from p0 to p3, bowed up (or down) so the two lines don't cross
function curve(p0: Pt, p3: Pt, bow: number) {
  const dx = p3.x - p0.x
  const y = bow < 0 ? Math.min(p0.y, p3.y) + bow : Math.max(p0.y, p3.y) + bow
  const p1 = { x: p0.x + dx * 0.4, y }
  const p2 = { x: p3.x - dx * 0.4, y }
  const mid = { x: (p0.x + 3 * p1.x + 3 * p2.x + p3.x) / 8, y: (p0.y + 3 * p1.y + 3 * p2.y + p3.y) / 8 }
  return { d: `M ${p0.x} ${p0.y} C ${p1.x} ${p1.y} ${p2.x} ${p2.y} ${p3.x} ${p3.y}`, mid }
}

export function Bridge() {
  const still = useStill()
  const wide = useMedia('(min-width: 1024px)')
  return still || !wide ? <BridgeStill /> : <BridgePinned />
}

function BridgePinned() {
  const ref = useRef<HTMLElement>(null)
  const scene = useRef<HTMLDivElement>(null)
  const phone = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const [geo, setGeo] = useState<Geo | null>(null)
  const [phase, setPhase] = useState(0)
  useMotionValueEvent(p, 'change', (v) => setPhase(v < 0.56 ? 0 : 1))

  // the lines run between real spots on the screenshots: the phone's Next button, the card's flag,
  // the card's lab stop and the phone's "right now" panel
  useLayoutEffect(() => {
    const measure = () => {
      const ph = phone.current
      const cd = card.current
      if (!ph || !cd) return
      const pw = ph.offsetWidth
      const screenTop = ph.offsetTop + BEZEL * pw
      const screenAt = (y: number) => screenTop + (y / 844) * SCREEN_H * pw
      const k = cd.offsetWidth / CARD_W
      const { flag } = film.painCard
      const { stop } = film.dayCard
      const { now } = film.dayPhone
      const right = ph.offsetLeft + pw * (1 - BEZEL)
      const a = curve({ x: right, y: screenAt(730) }, { x: cd.offsetLeft, y: cd.offsetTop + (flag.y + flag.h / 2) * k }, -110)
      const b = curve({ x: cd.offsetLeft, y: cd.offsetTop + (stop.y + stop.h / 2) * k }, { x: right, y: screenAt(now.y + now.h / 2) }, -70)
      setGeo({ a: a.d, b: b.d, midA: a.mid, midB: b.mid })
    }
    measure()
    const ro = new ResizeObserver(measure)
    if (scene.current) ro.observe(scene.current)
    return () => ro.disconnect()
  }, [])

  const enter = useTransform(p, [0, 0.12], [0, 1])
  const phoneX = useTransform(enter, [0, 1], [110, 0])
  const cardX = useTransform(enter, [0, 1], [-110, 0])
  const drawA = useTransform(p, [0.16, 0.38], [0, 1], { clamp: true })
  const drawB = useTransform(p, [0.6, 0.8], [0, 1], { clamp: true })
  const lineA = useTransform(p, [0.55, 0.64], [1, 0.22])
  const chipA = useTransform(p, [0.2, 0.26, 0.5, 0.56], [0, 1, 1, 0])
  const chipB = useTransform(p, [0.62, 0.68], [0, 1])
  const flagRing = useTransform(p, [0.37, 0.42, 0.52, 0.57], [0, 1, 1, 0])
  const dayCard = useTransform(p, [0.52, 0.58], [0, 1])
  const painCard = useTransform(dayCard, (v) => 1 - v)
  const labDone = useTransform(p, [0.79, 0.84], [0, 1])
  const pain = useTransform(labDone, (v) => 1 - v)
  const nowRing = useTransform(p, [0.82, 0.88], [0, 1])

  const { flag } = film.painCard
  const { now } = film.dayPhone
  return (
    <section ref={ref} aria-labelledby="bridge-h" className="relative h-[285svh]">
      <div className="sticky top-0 flex h-svh flex-col justify-center overflow-hidden">
        <div className="mx-auto w-full max-w-[1080px] px-8">
          <h2 id="bridge-h" className="text-[13px] font-semibold uppercase tracking-[0.14em] text-hot-200">
            Both sides at once
          </h2>
          <div className="mt-2 grid">
            {PHASES.map((ph, i) => (
              <motion.div
                key={ph.title}
                className="col-start-1 row-start-1 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-end gap-10"
                initial={false}
                animate={{ opacity: i === phase ? 1 : 0, y: i === phase ? 0 : i < phase ? -18 : 18 }}
                transition={{ duration: 0.42, ease: EASE }}
              >
                <h3 className="font-display text-[clamp(1.8rem,3.2vw,2.8rem)] font-semibold leading-[1.05] tracking-[-0.02em]">{ph.title}</h3>
                <p className="max-w-[44ch] text-[1.08rem] leading-relaxed text-white/80">{ph.body}</p>
              </motion.div>
            ))}
          </div>

          <div ref={scene} className="relative mt-[clamp(20px,4svh,48px)] flex items-center justify-between">
            <motion.div ref={phone} style={{ x: phoneX, opacity: enter }} className="relative w-[min(29svh,290px)] shrink-0">
              <PhoneFrame className="ring-white/15">
                <motion.div className="absolute inset-0" style={{ opacity: pain }}>
                  <Shot src="film/phone-pain.jpg" alt={ALT.pain} />
                </motion.div>
                <motion.div className="absolute inset-0" style={{ opacity: labDone }}>
                  <Shot src="film/phone-lab-done.jpg" alt={ALT.labDone} />
                </motion.div>
              </PhoneFrame>
              <Glow
                opacity={nowRing}
                tone="teal"
                style={{
                  left: `${(BEZEL + (now.x / 390) * (1 - 2 * BEZEL)) * 100}%`,
                  width: `${(now.w / 390) * (1 - 2 * BEZEL) * 100}%`,
                  top: `${((BEZEL + (now.y / 844) * SCREEN_H) / FRAME_H) * 100}%`,
                  height: `${(((now.h / 844) * SCREEN_H) / FRAME_H) * 100}%`,
                }}
              />
            </motion.div>

            <motion.div ref={card} style={{ x: cardX, opacity: enter, aspectRatio: `${CARD_W} / ${CARD_H}` }} className="relative w-[min(36svh,380px)] shrink-0">
              <motion.div className="absolute inset-x-0 top-0 overflow-hidden rounded-[26px] shadow-[0_40px_80px_-40px_rgb(0_0_0/0.7)]" style={{ opacity: painCard }}>
                <img src="film/harold-pain-card.jpg" alt={ALT.painCard} loading="lazy" decoding="async" className="block w-full" />
              </motion.div>
              <motion.div className="absolute inset-x-0 top-0 overflow-hidden rounded-[26px] shadow-[0_40px_80px_-40px_rgb(0_0_0/0.7)]" style={{ opacity: dayCard }}>
                <img src="film/harold-day-card.jpg" alt={ALT.dayCard} loading="lazy" decoding="async" className="block w-full" />
              </motion.div>
              <Glow opacity={flagRing} tone="hot" style={{ left: `${(flag.x / CARD_W) * 100}%`, width: `${(flag.w / CARD_W) * 100}%`, top: `${(flag.y / CARD_H) * 100}%`, height: `${(flag.h / CARD_H) * 100}%` }} />
            </motion.div>

            {geo && (
              <>
                <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full overflow-visible">
                  <Line d={geo.a} draw={drawA} opacity={lineA} tone="hot" />
                  <Line d={geo.b} draw={drawB} tone="teal" />
                </svg>
                <Chip at={geo.midA} opacity={chipA} {...PHASES[0]} tone="hot" />
                <Chip at={geo.midB} opacity={chipB} {...PHASES[1]} tone="teal" below />
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

const TONES = {
  hot: { core: 'var(--color-hot-200)', halo: 'rgb(249 198 212 / 0.35)', ring: '0 0 0 3px var(--color-hot), 0 0 0 9px rgb(211 21 107 / 0.25), 0 0 46px 8px rgb(211 21 107 / 0.45)' },
  teal: { core: 'var(--color-mist)', halo: 'rgb(210 238 239 / 0.3)', ring: '0 0 0 3px var(--color-teal-300), 0 0 0 9px rgb(127 220 226 / 0.25), 0 0 46px 8px rgb(127 220 226 / 0.4)' },
}

/** A line that draws itself as you scroll, with a bright dot at its tip. */
function Line({ d, draw, opacity, tone }: { d: string; draw: MotionValue<number>; opacity?: MotionValue<number>; tone: keyof typeof TONES }) {
  const path = useRef<SVGPathElement>(null)
  const dot = useRef<SVGGElement>(null)
  const c = TONES[tone]
  useMotionValueEvent(draw, 'change', (v) => {
    const el = path.current
    const g = dot.current
    if (!el || !g) return
    const pt = el.getPointAtLength(v * el.getTotalLength())
    g.setAttribute('transform', `translate(${pt.x} ${pt.y})`)
    g.style.opacity = v > 0.001 && v < 0.999 ? '1' : '0'
  })
  return (
    <motion.g style={{ opacity }}>
      <motion.path d={d} fill="none" stroke={c.halo} strokeWidth={12} strokeLinecap="round" style={{ pathLength: draw }} />
      <motion.path ref={path} d={d} fill="none" stroke={c.core} strokeWidth={2.5} strokeLinecap="round" style={{ pathLength: draw }} />
      <g ref={dot} style={{ opacity: 0 }}>
        <circle r={13} fill={c.halo} />
        <circle r={6} fill="#fff" stroke={c.core} strokeWidth={3} />
      </g>
    </motion.g>
  )
}

function Chip({ at, opacity, from, resource, tone, below }: { at: Pt; opacity: MotionValue<number>; from: string; resource: string; tone: 'hot' | 'teal'; below?: boolean }) {
  return (
    <motion.div aria-hidden="true" style={{ left: at.x, top: at.y, opacity }} className={`pointer-events-none absolute flex w-max -translate-x-1/2 flex-col items-center gap-1 ${below ? 'pt-4' : '-translate-y-full pb-4'}`}>
      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-white ${tone === 'hot' ? 'bg-hot' : 'bg-teal'}`}>{from}</span>
      <span className="rounded-[14px] bg-ink/95 px-3 py-1.5 font-mono text-[12px] text-white shadow-[0_14px_30px_-12px_rgb(0_0_0/0.7)] ring-1 ring-white/15">{resource}</span>
    </motion.div>
  )
}

function Glow({ opacity, tone, style }: { opacity: MotionValue<number>; tone: keyof typeof TONES; style: React.CSSProperties }) {
  return <motion.span aria-hidden="true" className="pointer-events-none absolute rounded-[16px]" style={{ ...style, opacity, boxShadow: TONES[tone].ring }} />
}

/** Small screens and reduced motion: the two moments side by side, then the stories. */
function BridgeStill() {
  const rows = [
    { phone: 'phone-pain', phoneAlt: ALT.pain, card: 'harold-pain-card', cardAlt: ALT.painCard, ...PHASES[0] },
    { phone: 'phone-lab-done', phoneAlt: ALT.labDone, card: 'harold-day-card', cardAlt: ALT.dayCard, ...PHASES[1] },
  ]
  return (
    <section aria-labelledby="bridge-h" className="mx-auto max-w-[1080px] px-5 py-16 sm:px-8">
      <h2 id="bridge-h" className="text-[13px] font-semibold uppercase tracking-[0.14em] text-hot-200">
        Both sides at once
      </h2>
      <ol className="mt-6 flex flex-col gap-14">
        {rows.map((r) => (
          <li key={r.title}>
            <Reveal>
              <h3 className="font-display text-[clamp(1.5rem,3vw,2.3rem)] font-semibold leading-tight tracking-[-0.02em]">{r.title}</h3>
              <p className="mt-2 max-w-[48ch] text-[1.05rem] leading-relaxed text-white/80">{r.body}</p>
              <p className="mt-3 font-mono text-[13px] text-hot-200">
                {r.from} · {r.resource}
              </p>
            </Reveal>
            <div className="mt-6 flex flex-wrap items-start gap-5">
              <PhoneFrame className="w-[min(200px,42vw)] ring-white/15">
                <Shot src={`film/${r.phone}.jpg`} alt={r.phoneAlt} />
              </PhoneFrame>
              <img src={`film/${r.card}.jpg`} alt={r.cardAlt} loading="lazy" decoding="async" className="w-[min(340px,100%)] rounded-[22px]" />
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
