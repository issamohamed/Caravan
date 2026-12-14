import { ChevronRight, Square, Volume2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useCheckin } from './ctx'
import { readAloud, stopReading } from './read-aloud'
import { BigButton, Sheet } from './ui'
import { WHYS, type WhyId } from './content-why'

/** A photo and a label. Opens the explanation for one step. */
export function WhyButton({ id, label, about }: { id: WhyId; label: string; about?: string }) {
  const { setSheet } = useCheckin()
  return (
    <button
      data-stage-id={`why-${id}`}
      onClick={() => setSheet(`why:${id}`)}
      className="flex min-h-[4.4rem] w-full items-center gap-3.5 rounded-[1.25rem] border-2 border-[#8c5560]/40 bg-white/80 p-1.5 pr-3 text-left hover:bg-white [.hc_&]:border-ink [.hc_&]:bg-white"
    >
      <img src={WHYS[id].photo} alt="" width={880} height={660} className="h-[3.7rem] w-[4.9rem] shrink-0 rounded-[0.95rem] object-cover" />
      <span className="flex-1 text-[1.15rem] font-bold leading-tight text-ink">
        {label}
        {about && <span className="sr-only">: {about}</span>}
      </span>
      <ChevronRight size={24} strokeWidth={2.6} aria-hidden="true" className="shrink-0 text-hot-700" />
    </button>
  )
}

export function WhySheet() {
  const { s, sheet, setSheet, phoneEl, say } = useCheckin()
  const id = sheet.startsWith('why:') ? (sheet.slice(4) as WhyId) : null
  const [reading, setReading] = useState(false)
  useEffect(() => {
    setReading(false)
    return stopReading
  }, [id])
  if (!id) return null
  const step = WHYS[id]
  const words = step[s.wording]
  const toggle = () => {
    if (reading) {
      stopReading()
      return setReading(false)
    }
    if (readAloud([words.title, words.why, words.like], () => setReading(false))) setReading(true)
    else say('Read aloud isn’t available in this browser.')
  }
  return (
    <Sheet open onOpenChange={(o) => !o && setSheet('none')} title={words.title} container={phoneEl} fromTop>
      <figure className="m-0">
        <img src={step.photo} alt={step.alt} width={880} height={660} className="aspect-[3/2] w-full rounded-[1.4rem] object-cover [.hc_&]:border-2 [.hc_&]:border-ink" />
        <figcaption className="mt-1.5 text-[1rem] text-fg-muted">Sample photo. Yours may look different.</figcaption>
      </figure>
      <h3 className="mt-4 text-[1.15rem] font-bold text-teal-700">Why we do this</h3>
      <p className="mt-0.5 text-[1.2rem] leading-snug">{words.why}</p>
      <h3 className="mt-3.5 text-[1.15rem] font-bold text-teal-700">What it’s like</h3>
      <p className="mt-0.5 text-[1.2rem] leading-snug">{words.like}</p>
      <div className="mt-5 flex flex-col gap-2.5">
        <BigButton tone="dark" onClick={() => setSheet('none')}>
          Got it
        </BigButton>
        <button onClick={toggle} aria-pressed={reading} className="flex min-h-14 items-center justify-center gap-2.5 rounded-full border-2 border-ink bg-white text-[1.15rem] font-bold">
          {reading ? <Square size={19} strokeWidth={2.6} aria-hidden="true" /> : <Volume2 size={22} strokeWidth={2.4} aria-hidden="true" />}
          {reading ? 'Stop reading' : 'Read this to me'}
        </button>
      </div>
    </Sheet>
  )
}
