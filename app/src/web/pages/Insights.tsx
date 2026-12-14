import { Download, ExternalLink, Scale } from 'lucide-react'
import { toast } from 'sonner'
import { downloadText, toCsv } from '../../shared/util'
import { ChartFrame, Funnel, GroupedBars, LineCompare, StackedPercent } from '../charts'
import { ageBands, checkinByHour, funnel, helpByQuestion, keyNumbers } from '../insights'
import { Button, Card, Chip, H2, PageHeader } from '../ui'

export function Insights() {
  const biggest = funnel.reduce((a, b) => (b.stopped > a.stopped ? b : a))
  const insurance = helpByQuestion[4]
  const oldest = ageBands[ageBands.length - 1]
  const exportAll = () => {
    const rows = [
      ...funnel.map((f) => ({ chart: 'funnel', key: f.step, value: f.n, extra: '' })),
      ...helpByQuestion.map((h) => ({ chart: 'help_by_question', key: h.q, value: h.v4, extra: `v3=${h.v3};shown=${h.v4Shown};v3_shown=${h.v3Shown}` })),
      ...ageBands.map((a) => ({ chart: 'wording_by_age', key: a.band, value: a.medical, extra: `completion=${a.completion};help=${a.help};n=${a.n}` })),
      ...checkinByHour.map((c) => ({ chart: 'checkin_minutes_by_hour', key: c.h, value: c.after, extra: `before=${c.before}` })),
    ]
    if (downloadText('caravan-insights.csv', toCsv(rows))) toast.success('Chart data downloaded. It loads straight into Tableau Public or Power BI.')
  }
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={<Chip tone="review">Synthetic data · last 30 days · Desk 2 and Desk 4</Chip>}
        title="Insights"
        description="Where patients drop off, which questions need help, and whether the wording rule treats every age group fairly."
        actions={
          <>
            <Button icon={<Download size={16} aria-hidden="true" />} onClick={exportAll}>
              Export data
            </Button>
            <Button variant="teal" icon={<ExternalLink size={15} aria-hidden="true" />} onClick={() => toast('Demo: this would open the published Tableau Public workbook.')}>
              Open in Tableau
            </Button>
          </>
        }
      />

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Key numbers">
        {[
          [keyNumbers.started, 'phone check-ins started'],
          [`${keyNumbers.finished}%`, 'finished on the phone'],
          [`${keyNumbers.after} min`, `median check-in, was ${keyNumbers.before} min`],
          [`${keyNumbers.help}%`, 'asked for help at least once'],
        ].map(([n, l], i) => (
          <li key={l} className={i === 1 ? 'glass rounded-[24px] !bg-mist-bg p-5' : 'glass rounded-[24px] p-5'}>
            <p className="font-display text-[34px] font-semibold leading-none tabular">{n}</p>
            <p className="mt-1.5 text-sm text-fg-muted">{l}</p>
          </li>
        ))}
      </ul>

      <div className="grid gap-5 xl:grid-cols-2">
        <ChartFrame
          title="Where patients stop"
          subtitle={`${funnel[0].n - funnel[funnel.length - 1].n} of ${funnel[0].n} didn’t finish. The biggest drop, ${biggest.stopped}, is at the ${biggest.step.replace(/^Q\d /, '').toLowerCase()}.`}
          table={{ head: ['Step', 'Check-ins', 'Stopped here'], rows: funnel.map((f, i) => [f.step, f.n, i ? f.stopped : '—']) }}
        >
          <Funnel data={funnel} />
        </ChartFrame>
        <ChartFrame
          title="Help requests by question"
          subtitle={`Per 100 times each question was shown. Rewording question 5 took it from ${insurance.v3} to ${insurance.v4}, but on only ${insurance.v3Asked} and ${insurance.v4Asked} requests. It needs more weeks.`}
          table={{ head: ['Question', 'Version 3, per 100', 'Version 4, per 100'], rows: helpByQuestion.map((h) => [h.question, `${h.v3} (${h.v3Asked} of ${h.v3Shown})`, `${h.v4} (${h.v4Asked} of ${h.v4Shown})`]) }}
        >
          <GroupedBars data={helpByQuestion} a="v3" b="v4" aLabel="Version 3" bLabel="Version 4" max={Math.max(...helpByQuestion.flatMap((h) => [h.v3, h.v4])) * 1.15} />
        </ChartFrame>
      </div>

      <ChartFrame
        title="Fairness check: who gets which wording"
        subtitle="Wording follows answers, not age. This checks that older patients aren’t pushed into simple words, and shows where help is still needed."
        table={{ head: ['Age', 'Medical terms', 'Simple words', 'Finished', 'Asked for help', 'Check-ins'], rows: ageBands.map((a) => [a.band, `${a.medical}%`, `${100 - a.medical}%`, `${a.completion}%`, `${a.help}%`, a.n]) }}
      >
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div>
            <div className="mb-3 flex gap-4 text-[12px] text-fg-muted" aria-hidden="true">
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-teal-deep dark:bg-teal" /> Chose medical terms
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-hot-100 ring-1 ring-hot/40" /> Chose simple words
              </span>
            </div>
            <StackedPercent
              rows={ageBands.map((a) => ({
                label: a.band,
                a: a.medical,
                aLabel: 'Medical',
                bLabel: 'Simple',
                extra: (
                  <span className="flex gap-1.5 text-[12px]">
                    <Chip tone="info">{a.completion}% finished</Chip>
                    <Chip tone={a.help > 10 ? 'review' : 'info'}>{a.help}% help</Chip>
                  </span>
                ),
              }))}
            />
          </div>
          <Card className="!bg-mist-bg self-start p-5">
            <p className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.08em] text-teal-fg">
              <Scale size={14} aria-hidden="true" /> What this shows
            </p>
            <ul className="mt-2 list-disc space-y-2 pl-4 text-sm text-teal-fg">
              <li>{oldest.medical}% of patients 80 and older chose medical terms. The app didn’t assume.</li>
              <li>
                They ask for help more often than patients overall ({oldest.help}% against {keyNumbers.help}%), and fewer finish ({oldest.completion}% against {keyNumbers.finished}%).
              </li>
              <li>Next to try: a photo option for pill bottles on question 3.</li>
            </ul>
          </Card>
        </div>
      </ChartFrame>

      <ChartFrame
        title="Check-in time by hour"
        subtitle="Median minutes from arrival to checked in. Hover a point to compare."
        table={{ head: ['Hour', 'Before (min)', 'With Caravan (min)'], rows: checkinByHour.map((c) => [`${c.h}:00`, c.before, c.after]) }}
      >
        <LineCompare data={checkinByHour} />
      </ChartFrame>

      <Card className="flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="max-w-2xl">
          <H2>How these numbers are made</H2>
          <p className="mt-1 text-sm text-fg-muted">
            Every check-in, phone step and help request is an event in a small star schema, and one SQL query works out each chart. The events are made up, and so is the gap between before and with Caravan. This page shows what the clinic
            could learn, not that Caravan works. Before is August 4 to September 2, and with Caravan is September 28 to October 27.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 font-mono text-[12px]">
          {['fact_checkin', 'fact_step_event', 'fact_help_request', 'dim_date', 'dim_patient', 'dim_question_version'].map((t) => (
            <span key={t} className="rounded-full bg-surface-strong px-3 py-1.5 ring-1 ring-line">
              {t}
            </span>
          ))}
        </div>
      </Card>
    </div>
  )
}
