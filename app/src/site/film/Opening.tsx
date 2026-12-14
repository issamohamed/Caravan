import { ArrowRight, Columns2, Compass } from 'lucide-react'
import { motion, useScroll, useTransform } from 'motion/react'
import { useRef } from 'react'
import { SampleTag } from '../SiteChrome'
import { clinicTourPath, patientTourPath } from '../screens'
import { BrowserFrame, EASE, PhoneFrame, Shot, useStill, Words } from './kit'

const rise = (delay: number, still: boolean) => (still ? {} : { initial: { opacity: 0, y: 22 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.75, ease: EASE, delay } })

/** The first screen: the headline rises in, then the desk and the phone float up. Scrolling tips the desk flat. */
export function Opening() {
  const still = useStill()
  const devices = useRef<HTMLDivElement>(null)
  const { scrollY } = useScroll()
  const { scrollYProgress } = useScroll({ target: devices, offset: ['start end', 'center center'] })
  const textOpacity = useTransform(scrollY, [0, 420], [1, 0])
  const textY = useTransform(scrollY, [0, 600], [0, -90])
  const tilt = useTransform(scrollYProgress, [0, 1], [18, 0])
  const deskScale = useTransform(scrollYProgress, [0, 1], [0.92, 1])
  const phoneY = useTransform(scrollYProgress, [0, 1], [140, 0])
  const phoneX = useTransform(scrollYProgress, [0, 1], [-30, 0])

  return (
    <section aria-labelledby="hero-h" className="relative pb-10">
      <motion.div style={still ? undefined : { opacity: textOpacity, y: textY }} className="mx-auto flex max-w-[1240px] flex-col items-center px-5 pt-10 text-center sm:px-8 sm:pt-14">
        <motion.div {...rise(0.05, still)}>
          <SampleTag />
        </motion.div>
        <h1 id="hero-h" className="mt-6 max-w-[13ch] font-logo text-[clamp(3.1rem,9.2vw,7.6rem)] font-normal leading-[0.96] tracking-[-0.02em]">
          <Words text="The passenger seat of care." delay={0.15} />
        </h1>
        <motion.p {...rise(0.65, still)} className="mt-6 max-w-[620px] text-[clamp(1.05rem,1.6vw,1.25rem)] leading-relaxed text-fg-muted">
          Caravan is a concept check-in system built from a front desk’s point of view: an age-friendly phone check-in for patients, and a web app for the desk that flags problems and lets people decide.
        </motion.p>
        <motion.div {...rise(0.8, still)} className="mt-8 flex flex-wrap justify-center gap-3">
          <a href="stage/" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-ink px-6 text-[15px] font-semibold text-white shadow-solid hover:bg-ink/85">
            <Columns2 size={18} aria-hidden="true" /> See both sides at once
          </a>
          <a href={patientTourPath} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-hot px-6 text-[15px] font-semibold text-white shadow-solid hover:bg-hot-600">
            <Compass size={18} aria-hidden="true" /> Take the patient tour
          </a>
          <a href={clinicTourPath} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-teal-deep px-6 text-[15px] font-semibold text-white shadow-solid hover:bg-teal-700">
            <Compass size={18} aria-hidden="true" /> Take the clinic tour
          </a>
          <a href="case-study/" className="glass-pill inline-flex min-h-12 items-center gap-2 rounded-full border border-line-strong/70 px-6 text-[15px] font-medium text-ink hover:bg-white/80">
            Read the case study <ArrowRight size={17} aria-hidden="true" />
          </a>
        </motion.div>
        <motion.ul {...rise(0.95, still)} className="mt-7 flex flex-wrap justify-center gap-2 text-[14px]" aria-label="How to use this gallery">
          {['Every screen is the real, working app', 'Buttons, keys and forms all work', 'Wording follows answers, never age'].map((t) => (
            <li key={t} className="glass-pill rounded-full px-4 py-2">
              {t}
            </li>
          ))}
        </motion.ul>
      </motion.div>

      <div ref={devices} className="relative mx-auto mt-12 max-w-[1180px] px-5 [perspective:1800px] sm:mt-14 sm:px-8">
        <motion.div style={still ? undefined : { rotateX: tilt, scale: deskScale, transformOrigin: '50% 100%' }}>
          <motion.div {...(still ? {} : { initial: { opacity: 0, y: 80 }, animate: { opacity: 1, y: 0 }, transition: { duration: 1.05, ease: EASE, delay: 0.35 } })}>
            <BrowserFrame>
              <Shot src="film/desk-desk.jpg" alt="Screenshot: the clinic’s desk board, with today’s arrivals, their check-in steps and flags." eager />
            </BrowserFrame>
          </motion.div>
        </motion.div>
        <motion.div className="absolute -bottom-[6%] left-[1%] w-[clamp(92px,21%,270px)] sm:left-[2%]" style={still ? undefined : { y: phoneY, x: phoneX }}>
          <motion.div {...(still ? {} : { initial: { opacity: 0, y: 120 }, animate: { opacity: 1, y: 0 }, transition: { duration: 1.05, ease: EASE, delay: 0.55 } })}>
            <PhoneFrame>
              <Shot src="film/phone-arrival.jpg" alt="Screenshot: Dorothy’s phone, ready to check in for her 11:00 visit." eager />
            </PhoneFrame>
          </motion.div>
        </motion.div>
      </div>
    </section>
  )
}
