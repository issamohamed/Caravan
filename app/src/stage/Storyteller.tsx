import { AnimatePresence, motion } from 'motion/react'
import { Pause, Play, RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { cn } from '../shared/util'
import type { Rect } from './Beams'
import { chapterStart, type IO, type Step, type Story } from './stories'

const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms))
export const SPEEDS = [1, 1.5, 2] as const

export type Player = ReturnType<typeof useStoryPlayer>

/**
 * Plays a story step by step. Each step's action runs once; pausing in the middle of a step and
 * resuming carries on from there. Jumping to a chapter resets both apps and replays the earlier
 * steps quickly, so every chapter starts from the same place.
 */
export function useStoryPlayer(story: Story, io: IO, resetApps: () => Promise<void>, setQuiet: (q: boolean) => void) {
  const [index, setIndex] = useState(0)
  const [started, setStarted] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [busy, setBusy] = useState(false)
  const [driving, setDriving] = useState(false)
  const [done, setDone] = useState(false)
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1)
  const speedRef = useRef(speed)
  speedRef.current = speed
  const acted = useRef(-1)
  const run = useRef(0)
  const seeking = useRef(0)

  const stop = useCallback(() => {
    run.current++
    seeking.current++
    acted.current = -1
    setIndex(0)
    setStarted(false)
    setPlaying(false)
    setBusy(false)
    setDriving(false)
    setDone(false)
  }, [])

  useEffect(stop, [story.id, stop])

  useEffect(() => {
    if (!playing || busy) return
    const mine = ++run.current
    const alive = () => run.current === mine
    void (async () => {
      const step = story.steps[index]
      if (!step) return
      if (acted.current < index) {
        acted.current = index
        await step.act?.(io)
      }
      // hold in short slices, so a pause or a new speed takes effect at once
      let left = step.hold
      while (left > 0 && alive()) {
        await sleep(100)
        left -= 100 * speedRef.current
      }
      if (!alive()) return
      if (index + 1 < story.steps.length) setIndex(index + 1)
      else {
        setPlaying(false)
        setDone(true)
      }
    })()
    return () => {
      run.current++
    }
  }, [playing, busy, index, story, io])

  const seek = useCallback(
    async (chapter: string, autoplay: boolean) => {
      const target = chapterStart(story, chapter)
      if (target < 0) return
      const mine = ++seeking.current
      run.current++
      setPlaying(false)
      setDriving(false)
      setDone(false)
      setStarted(true)
      setBusy(true)
      setIndex(target)
      setQuiet(true)
      await resetApps()
      for (let k = 0; k < target; k++) {
        if (seeking.current !== mine) return
        await story.steps[k].act?.(io)
        await io.wait(160)
      }
      if (seeking.current !== mine) return
      acted.current = target - 1
      setQuiet(false)
      setBusy(false)
      setPlaying(autoplay)
    },
    [story, io, resetApps, setQuiet],
  )

  const play = useCallback(() => {
    if (busy) return
    setDriving(false)
    if (done) {
      void seek(story.chapters[0].id, true)
      return
    }
    setStarted(true)
    setPlaying(true)
  }, [busy, done, seek, story])

  const pause = useCallback(() => setPlaying(false), [])
  // a real click or key press in either app: the visitor takes over
  const takeOver = useCallback(() => {
    setPlaying((p) => {
      if (p) setDriving(true)
      return false
    })
  }, [])

  const step: Step | null = started ? (story.steps[index] ?? null) : null
  const chapterIndex = step ? story.chapters.findIndex((c) => c.id === step.chapter) : -1
  return { story, index, step, chapterIndex, started, playing, busy, driving, done, speed, setSpeed, play, pause, takeOver, seek, stop }
}

/** The bar along the bottom: play, the caption, chapter marks and speed. */
export function StoryBar({ player }: { player: Player }) {
  const { story, step, chapterIndex, started, playing, busy, driving, done, speed, setSpeed, play, pause, seek, index } = player
  const caption = busy
    ? `Catching up to “${story.chapters[chapterIndex]?.label ?? ''}”…`
    : driving
      ? 'You’re driving now. Press Play to carry on from here.'
      : !started
        ? `Press Play to watch ${story.title}. Or use either app yourself.`
        : (step?.caption ?? '')
  const playLabel = playing ? 'Pause the story' : done ? `Play ${story.title} again` : started ? 'Carry on with the story' : `Play ${story.title}`

  return (
    <div className="flex min-w-0 flex-1 items-center gap-4">
      <button
        onClick={playing ? pause : play}
        disabled={busy}
        aria-label={playLabel}
        data-stage-id="story-play"
        className={cn(
          'grid size-12 shrink-0 place-items-center rounded-full text-white shadow-[0_12px_26px_-12px_rgb(211_21_107/0.9)] transition-colors disabled:opacity-60',
          playing ? 'bg-white/15 hover:bg-white/25' : 'bg-hot hover:bg-hot-600',
        )}
      >
        {playing ? <Pause size={20} fill="currentColor" aria-hidden="true" /> : done ? <RotateCcw size={19} aria-hidden="true" /> : <Play size={20} fill="currentColor" className="translate-x-px" aria-hidden="true" />}
      </button>

      <div className="min-w-0 flex-1">
        <div aria-live="polite" className="min-h-[2.6em]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={caption}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.22 }}
              className={cn('text-[0.97rem] font-medium leading-snug', driving ? 'text-hot-200' : 'text-white')}
            >
              {caption}
            </motion.p>
          </AnimatePresence>
        </div>
        <ol aria-label="Chapters" className="mt-1.5 flex gap-1.5">
          {story.chapters.map((c, i) => {
            const start = chapterStart(story, c.id)
            const count = story.steps.filter((s) => s.chapter === c.id).length
            const here = i === chapterIndex
            const fill = !started || i > chapterIndex ? 0 : i < chapterIndex || done ? 1 : (index - start + (busy ? 0 : 1)) / count
            return (
              <li key={c.id} style={{ flexGrow: count }} className="min-w-0 basis-0">
                <button
                  onClick={() => void seek(c.id, true)}
                  disabled={busy}
                  aria-current={here ? 'step' : undefined}
                  aria-label={`Chapter ${i + 1} of ${story.chapters.length}: ${c.label}`}
                  className="group flex min-h-9 w-full flex-col justify-center gap-1 rounded-lg px-0.5 text-left disabled:cursor-wait"
                >
                  <span className={cn('truncate text-[0.72rem] font-semibold uppercase tracking-[0.08em] transition-colors', here ? 'text-white' : 'text-white/60 group-hover:text-white/85')}>{c.label}</span>
                  <span aria-hidden="true" className="block h-1 overflow-hidden rounded-full bg-white/15">
                    <span className="block h-full rounded-full bg-hot-200 transition-[width] duration-500" style={{ width: `${Math.round(fill * 100)}%` }} />
                  </span>
                </button>
              </li>
            )
          })}
        </ol>
      </div>

      <div role="group" aria-label="Speed" className="hidden shrink-0 rounded-full bg-white/10 p-1 sm:flex">
        {SPEEDS.map((s) => (
          <button
            key={s}
            aria-pressed={speed === s}
            onClick={() => setSpeed(s)}
            className={cn('min-h-9 min-w-11 rounded-full px-2 font-mono text-[0.78rem] font-medium', speed === s ? 'bg-white text-ink' : 'text-white/80 hover:bg-white/10')}
          >
            {s}×
          </button>
        ))}
      </div>
    </div>
  )
}

/** A ring around what the story is pointing at, with a short note on the design choice. */
export function Spotlight({ rect, note, bounds }: { rect: Rect | null; note?: string; bounds: { w: number; h: number } }) {
  if (!rect) return null
  const pad = 8
  const r = { x: rect.x - pad, y: rect.y - pad, w: rect.w + pad * 2, h: rect.h + pad * 2 }
  // the note sits beside the ring where there's room: right, then left, then below
  const W = 290
  const side = r.x + r.w + 16 + W < bounds.w ? 'right' : r.x - 16 - W > 0 ? 'left' : 'below'
  const pos =
    side === 'right'
      ? { left: r.x + r.w + 16, top: Math.min(Math.max(8, r.y), bounds.h - 120) }
      : side === 'left'
        ? { left: r.x - 16 - W, top: Math.min(Math.max(8, r.y), bounds.h - 120) }
        : { left: Math.min(Math.max(8, r.x), bounds.w - W - 8), top: Math.min(r.y + r.h + 12, bounds.h - 110) }
  return (
    <>
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute z-10 rounded-[24px] ring-[3px] ring-hot-200 shadow-[0_0_0_6px_rgb(249_198_212/0.18),0_0_40px_6px_rgb(249_198_212/0.25)]"
        initial={false}
        animate={{ left: r.x, top: r.y, width: r.w, height: r.h, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 32 }}
      />
      <AnimatePresence>
        {note && (
          <motion.aside
            key={note}
            aria-label="Why it works this way"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, delay: 0.15 }}
            className="pointer-events-none absolute z-30 rounded-[20px] bg-ink/95 px-4 py-3 text-[0.86rem] leading-snug text-white shadow-[0_24px_50px_-20px_rgb(0_0_0/0.8)] ring-1 ring-white/15"
            style={{ ...pos, width: W }}
          >
            <span className="mb-1 block text-[0.68rem] font-semibold uppercase tracking-[0.1em] text-hot-200">Why it works this way</span>
            {note}
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  )
}
