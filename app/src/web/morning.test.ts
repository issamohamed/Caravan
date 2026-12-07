import { describe, expect, it } from 'vitest'
import demoDay from '../../fixtures/demo-day/bundle.json'
import { recordsFor } from '../data/mock'
import type { Bundle } from '../fhir/types'
import { DEMO_DAY } from '../seed/day'
import { morningArrivals, toCheck } from './morning'

const arrivals = morningArrivals(recordsFor(demoDay as unknown as Bundle, DEMO_DAY))
const STORIES = ['kerr', 'nguyen', 'warsame', 'delgado', 'lee', 'sukarni', 'webb', 'wallace', 'bennett']
const checksOf = (id: string) => arrivals.find((a) => a.id === id)!.checks.map((c) => `${c.tone}: ${c.title}`)

describe('the demo day on the desk board', () => {
  it('lists all 54 visits in time order', () => {
    expect(arrivals).toHaveLength(54)
    expect(arrivals.map((a) => a.time)).toEqual(arrivals.map((a) => a.time).toSorted())
  })

  it('gives each story its problem, found by the check engine', () => {
    expect(Object.fromEntries(STORIES.map((id) => [id, checksOf(id)]))).toEqual({
      kerr: [],
      nguyen: ['note: Family name comes first'],
      warsame: ['held: Coverage ended 09/30/2026', 'review: Possible duplicate record', 'note: Preferred name differs from legal name'],
      delgado: ['review: Number masked in referral note'],
      lee: [],
      sukarni: ['note: One legal name only'],
      webb: ['held: Coverage ended 12/31/2024'],
      wallace: [],
      bennett: [],
    })
  })

  it('flags the Synthea patients only for the cards the seed set up: four ended, three missing', () => {
    const titles = arrivals.filter((a) => !STORIES.includes(a.id)).flatMap((a) => a.checks.map((c) => c.title.replace(/ \d.*/, '')))
    expect(titles.toSorted()).toEqual([...Array<string>(4).fill('Coverage ended'), ...Array<string>(3).fill('No insurance card on file')])
  })

  it('opens at 10:41 with Warsame at the desk, Webb held and the rest where their visit times put them', () => {
    const count = (status: string) => arrivals.filter((a) => a.status === status).length
    expect(arrivals.find((a) => a.id === 'warsame')).toMatchObject({ status: 'at-desk', name: 'Amina Warsame', legalName: 'Aamina Warsame', pronouns: 'she/her', interpreter: 'Somali · in person' })
    expect(arrivals.find((a) => a.id === 'webb')?.status).toBe('held')
    expect({ checkedIn: count('checked-in'), waiting: count('waiting'), atDesk: count('at-desk'), held: count('held'), expected: count('expected') }).toEqual({ checkedIn: 13, waiting: 4, atDesk: 1, held: 1, expected: 35 })
  })

  it('shows Harold’s treatment day as one visit with three stops, on treatment 12 of 28', () => {
    expect(arrivals.find((a) => a.id === 'bennett')).toMatchObject({
      time: '10:50',
      routine: 'treatment',
      visit: 'Treatment day · Radiation Oncology',
      provider: 'Dr. N. Lund',
      status: 'expected',
      treatment: { n: 12, of: 28 },
      stops: [
        { time: '10:50', what: 'Lab draw', where: 'Lab, room L-12' },
        { time: '11:20', what: 'Radiation treatment', where: 'Treatment Room 3' },
        { time: '11:50', what: 'Weekly visit', where: 'Exam rooms, Lower Level', who: 'Dr. N. Lund' },
      ],
    })
  })

  it('has a state for every step of every patient’s routine', () => {
    for (const a of arrivals) expect(Object.values(a.steps).every((state) => ['desk', 'early', 'open', 'todo', 'skipped'].includes(state))).toBe(true)
  })
})

describe('toCheck()', () => {
  it('uses the first sentence as the title and the rest as the body', () => {
    expect(toCheck({ check: 'coverage-ended', severity: 'held', finding: 'Coverage ended 09/30/2026. Ask for a current card before the visit is billed.' })).toEqual({
      tone: 'held',
      title: 'Coverage ended 09/30/2026',
      body: 'Ask for a current card before the visit is billed.',
    })
  })

  it('gives a duplicate a short heading and a link to compare', () => {
    expect(toCheck({ check: 'duplicate', severity: 'review', finding: 'Possible duplicate. Phone matches an existing record.' })).toEqual({
      tone: 'review',
      title: 'Possible duplicate record',
      body: 'Phone matches an existing record.',
      link: { label: 'Compare records', to: 'review' },
    })
  })
})
