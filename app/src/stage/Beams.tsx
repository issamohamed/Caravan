import { animate, AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef } from 'react'
import type { Side } from '../shared/bridge'

export type Rect = { x: number; y: number; w: number; h: number }
// still: reduced motion, or the patient chose Calm motion. Then the beam doesn't travel; it fades.
export type Beam = { id: number; from: Side; a: Rect; b: Rect; label: string; resource: string; still: boolean }

const COLORS: Record<Side, { core: string; halo: string }> = {
  patient: { core: 'var(--color-hot)', halo: 'var(--color-hot-200)' },
  clinic: { core: 'var(--color-teal)', halo: 'var(--color-teal-300)' },
}
const TRAVEL = 0.65

// a cubic curve from the side of one element to the facing side of the other, lifted into an arc
export function geometry(a: Rect, b: Rect) {
  const right = b.x + b.w / 2 > a.x + a.w / 2
  const p0 = { x: right ? a.x + a.w : a.x, y: a.y + Math.min(a.h / 2, 120) }
  const p3 = { x: right ? b.x : b.x + b.w, y: b.y + Math.min(b.h / 2, 120) }
  const dx = p3.x - p0.x
  const lift = Math.min(150, Math.abs(dx) * 0.22 + 36)
  const p1 = { x: p0.x + dx * 0.42, y: Math.min(p0.y, p3.y) - lift }
  const p2 = { x: p3.x - dx * 0.42, y: Math.min(p0.y, p3.y) - lift }
  const at = (t: number) => {
    const u = 1 - t
    return {
      x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
      y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
    }
  }
  return { d: `M ${p0.x} ${p0.y} C ${p1.x} ${p1.y} ${p2.x} ${p2.y} ${p3.x} ${p3.y}`, mid: at(0.5), end: p3 }
}

function BeamPath({ beam }: { beam: Beam }) {
  const path = useRef<SVGPathElement>(null)
  const comet = useRef<SVGGElement>(null)
  const { d } = geometry(beam.a, beam.b)
  const c = COLORS[beam.from]

  useEffect(() => {
    if (beam.still) return
    const p = path.current
    const g = comet.current
    if (!p || !g) return
    const len = p.getTotalLength()
    const run = animate(0, 1, {
      duration: TRAVEL,
      ease: [0.45, 0, 0.2, 1],
      onUpdate: (t) => {
        const pt = p.getPointAtLength(t * len)
        g.setAttribute('transform', `translate(${pt.x} ${pt.y})`)
      },
    })
    return () => run.stop()
  }, [beam.still])

  const { a, b } = beam
  return (
    <motion.g initial={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.5 } }}>
      {/* where it starts */}
      <motion.rect x={a.x - 4} y={a.y - 4} width={a.w + 8} height={a.h + 8} rx={20} fill="none" stroke={c.halo} strokeWidth={2} initial={{ opacity: 0 }} animate={{ opacity: [0, 0.9, 0] }} transition={{ duration: 1.1 }} />
      {/* the line itself: a soft halo under a thin core */}
      <motion.path
        d={d}
        fill="none"
        stroke={c.halo}
        strokeOpacity={0.35}
        strokeWidth={10}
        strokeLinecap="round"
        initial={beam.still ? { opacity: 0 } : { pathLength: 0 }}
        animate={beam.still ? { opacity: [0, 1, 1, 0] } : { pathLength: 1, opacity: [1, 1, 0] }}
        transition={beam.still ? { duration: 2.4, times: [0, 0.15, 0.7, 1] } : { pathLength: { duration: TRAVEL, ease: [0.45, 0, 0.2, 1] }, opacity: { duration: 2.4, times: [0, 0.6, 1] } }}
      />
      <motion.path
        ref={path}
        d={d}
        fill="none"
        stroke={c.core}
        strokeWidth={2.5}
        strokeLinecap="round"
        strokeDasharray={beam.still ? '2 7' : undefined}
        initial={beam.still ? { opacity: 0 } : { pathLength: 0 }}
        animate={beam.still ? { opacity: [0, 1, 1, 0] } : { pathLength: 1, opacity: [1, 1, 0] }}
        transition={beam.still ? { duration: 2.4, times: [0, 0.15, 0.7, 1] } : { pathLength: { duration: TRAVEL, ease: [0.45, 0, 0.2, 1] }, opacity: { duration: 2.4, times: [0, 0.6, 1] } }}
      />
      {!beam.still && (
        <motion.g ref={comet} initial={{ opacity: 1 }} animate={{ opacity: [1, 1, 0] }} transition={{ duration: TRAVEL + 0.25, times: [0, 0.8, 1] }}>
          <circle r={11} fill={c.halo} opacity={0.45} />
          <circle r={6} fill="#fff" stroke={c.core} strokeWidth={3} />
        </motion.g>
      )}
      {/* where it lands */}
      <motion.rect
        x={b.x - 5}
        y={b.y - 5}
        width={b.w + 10}
        height={b.h + 10}
        rx={22}
        fill={c.halo}
        fillOpacity={0.12}
        stroke={c.core}
        strokeWidth={3}
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 1, 1, 0] }}
        transition={{ duration: 2, delay: beam.still ? 0 : TRAVEL - 0.1, times: [0, 0.12, 0.6, 1] }}
      />
    </motion.g>
  )
}

function BeamChip({ beam }: { beam: Beam }) {
  const { mid } = geometry(beam.a, beam.b)
  const toDesk = beam.from === 'patient'
  return (
    <motion.div
      className="absolute flex w-max max-w-[480px] -translate-x-1/2 -translate-y-full flex-col items-center gap-1 pb-3"
      style={{ left: mid.x, top: Math.max(mid.y, 64) }}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0, transition: { delay: beam.still ? 0 : 0.18, duration: 0.3 } }}
      exit={{ opacity: 0, y: -6, transition: { duration: 0.35 } }}
    >
      <span className={toDesk ? 'rounded-full bg-hot px-2.5 py-0.5 text-[11px] font-semibold text-white' : 'rounded-full bg-teal px-2.5 py-0.5 text-[11px] font-semibold text-white'}>{toDesk ? 'Phone → Desk' : 'Desk → Phone'}</span>
      <span className="rounded-[14px] bg-ink/95 px-3 py-1.5 text-center font-mono text-[11.5px] leading-snug text-white shadow-[0_14px_30px_-12px_rgb(0_0_0/0.7)] ring-1 ring-white/15">{beam.resource}</span>
    </motion.div>
  )
}

/** The pulses between the two apps. Purely visual: the log and an aria-live line say the same in words. */
export function Beams({ beams }: { beams: Beam[] }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20">
      <svg className="absolute inset-0 size-full overflow-visible">
        <AnimatePresence>
          {beams.map((b) => (
            <BeamPath key={b.id} beam={b} />
          ))}
        </AnimatePresence>
      </svg>
      <AnimatePresence>
        {beams.map((b) => (
          <BeamChip key={b.id} beam={b} />
        ))}
      </AnimatePresence>
    </div>
  )
}
