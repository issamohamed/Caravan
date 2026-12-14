import { expect, test } from 'vitest'
import { readability } from '../shared/util'
import { stops } from './content-radonc'
import { WHYS } from './content-why'
import creditsFile from './photos/CREDITS.md?raw'

const steps = Object.entries(WHYS)

test.each(steps)('%s: simple words stay at grade 5 or below', (_, w) => {
  expect(readability(w.simple.why).grade).toBeLessThanOrEqual(5)
  expect(readability(w.simple.like).grade).toBeLessThanOrEqual(5)
})

test.each(steps)('%s: both wordings are filled in and the photo has alt text', (_, w) => {
  for (const words of [w.simple, w.medical]) for (const text of Object.values(words)) expect(text.length).toBeGreaterThan(0)
  expect(w.alt.length).toBeGreaterThan(20)
})

test('every photo is credited, as public domain or CC0', () => {
  const credits = creditsFile.split('\n')
  for (const [, w] of steps) {
    const file = w.photo.split('/').pop()!.split('?')[0]
    const row = credits.find((l) => l.includes(`\`${file}\``))
    expect(`${file} ${row}`).toMatch(/CC0|Public domain/)
  }
})

test('each stop of the treatment day explains itself', () => {
  expect(stops.map((s) => s.why)).toEqual(['lab', 'treatment', 'weekly'])
})
