import { motion, useScroll, useTransform } from 'motion/react'
import { useRef } from 'react'
import { PRINCIPLES } from '../principles'
import { useStill } from './kit'

/** The ground rules, each one brightening as it reaches the middle of the screen. */
export function Rules() {
  return (
    <section aria-labelledby="rules-h" className="mx-auto max-w-[1080px] px-5 py-24 sm:px-8 sm:py-32">
      <h2 id="rules-h" className="text-[13px] font-semibold uppercase tracking-[0.14em] text-accent-fg">
        The rules the build keeps
      </h2>
      <ol className="mt-10 flex flex-col gap-[clamp(32px,6svh,64px)]">
        {PRINCIPLES.map(([rule, why], i) => (
          <Rule key={rule} n={i + 1} rule={rule} why={why} />
        ))}
      </ol>
    </section>
  )
}

function Rule({ n, rule, why }: { n: number; rule: string; why: string }) {
  const still = useStill()
  const ref = useRef<HTMLLIElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.92', 'start 0.5'] })
  // never fainter than 0.55: large ink text on blush still passes 3:1 there
  const opacity = useTransform(scrollYProgress, [0, 1], [0.55, 1])
  const x = useTransform(scrollYProgress, [0, 1], [-14, 0])
  return (
    <li ref={ref} className="grid grid-cols-[3.2rem_minmax(0,1fr)] gap-x-4 sm:grid-cols-[5rem_minmax(0,1fr)] sm:gap-x-6">
      <span aria-hidden="true" className="font-logo text-[clamp(2rem,4.4vw,3.6rem)] leading-[0.9] text-accent-fg">
        {n}
      </span>
      <div>
        <motion.p style={still ? undefined : { opacity, x }} className="font-display text-[clamp(1.55rem,3.5vw,2.9rem)] font-semibold leading-[1.08] tracking-[-0.02em] text-ink">
          {rule}
        </motion.p>
        <p className="mt-3 max-w-[58ch] text-[clamp(1rem,1.4vw,1.15rem)] leading-relaxed text-fg-muted">{why}</p>
      </div>
    </li>
  )
}
