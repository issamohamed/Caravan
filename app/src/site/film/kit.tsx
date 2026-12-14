import { motion, useReducedMotion } from 'motion/react'
import { Fragment, useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { cn } from '../../shared/util'

export const EASE = [0.22, 1, 0.36, 1] as const

/** The visitor asked for less motion: every scene then lays out still, with the same words and pictures. */
export const useStill = () => useReducedMotion() ?? false

export function useMedia(query: string) {
  const [on, setOn] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const m = window.matchMedia(query)
    const change = () => setOn(m.matches)
    m.addEventListener('change', change)
    return () => m.removeEventListener('change', change)
  }, [query])
  return on
}

/** Rises into place the first time it scrolls into view. */
export function Reveal({ children, className, delay = 0, y = 32 }: { children: ReactNode; className?: string; delay?: number; y?: number }) {
  const still = useStill()
  if (still) return <div className={className}>{children}</div>
  return (
    <motion.div className={className} initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '0px 0px -10% 0px' }} transition={{ duration: 0.72, ease: EASE, delay }}>
      {children}
    </motion.div>
  )
}

/** Props for a motion element that rises in when it scrolls into view; i staggers siblings. */
export const riseIn = (still: boolean, i = 0, y = 28) =>
  still ? {} : { initial: { opacity: 0, y }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '0px 0px -8% 0px' }, transition: { duration: 0.65, ease: EASE, delay: i * 0.07 } }

/** A headline whose words rise one after another from behind a line. Screen readers get the plain sentence. */
export function Words({ text, delay = 0, step = 0.06 }: { text: string; delay?: number; step?: number }) {
  const still = useStill()
  const words = text.split(' ')
  return words.map((w, i) => (
    <Fragment key={i}>
      {/* the padding leaves room for descenders, the negative margin gives it back */}
      <span className="-mb-[0.16em] -mt-[0.08em] inline-block overflow-hidden pb-[0.16em] pt-[0.08em] align-top">
        <motion.span className="inline-block" initial={still ? false : { y: '112%' }} animate={{ y: 0 }} transition={{ duration: 0.85, ease: EASE, delay: delay + i * step }}>
          {w}
        </motion.span>
      </span>
      {i < words.length - 1 ? ' ' : ''}
    </Fragment>
  ))
}

/** A plain phone: an ink bezel around a screen with the app's own corners. Sized by its width. */
export function PhoneFrame({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div className={cn('relative rounded-[15%/7.2%] bg-ink p-[3.2%] shadow-[0_60px_110px_-50px_rgb(35_31_32/0.7),0_30px_70px_-34px_rgb(122_22_66/0.5)] ring-1 ring-black/50', className)} style={style}>
      <div className="relative aspect-[390/844] overflow-hidden rounded-[12.6%/5.8%] bg-blush">{children}</div>
    </div>
  )
}

/** A browser window around a clinic screenshot. */
export function BrowserFrame({ children, className, label = 'clinic · Desk 4' }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <div className={cn('overflow-hidden rounded-[22px] bg-teal-deep shadow-[0_70px_120px_-60px_rgb(11_79_84/0.85),0_30px_60px_-40px_rgb(35_31_32/0.5)] ring-1 ring-black/25', className)}>
      <div aria-hidden="true" className="flex h-[clamp(26px,2.6vw,36px)] items-center gap-[0.45em] px-[1.1em] text-[clamp(9px,0.9vw,12px)]">
        <span className="size-[0.8em] rounded-full bg-white/25" />
        <span className="size-[0.8em] rounded-full bg-white/25" />
        <span className="size-[0.8em] rounded-full bg-white/25" />
        <span className="ml-3 font-mono text-white/80">{label}</span>
      </div>
      <div className="relative aspect-[1280/800] overflow-hidden bg-blush">{children}</div>
    </div>
  )
}

export function Shot({ src, alt = '', className, eager }: { src: string; alt?: string; className?: string; eager?: boolean }) {
  return <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} className={cn('block size-full select-none object-cover object-top', className)} />
}
