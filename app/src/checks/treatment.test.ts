import { describe, expect, it } from 'vitest'
import { weeklyFlags, type Weekly } from './treatment'

const week = (w: Partial<Weekly>): Weekly => ({ pain: 0, lastPain: 0, appetite: 'no', symptoms: ['none'], ...w })
const checks = (w: Partial<Weekly>) => weeklyFlags(week(w)).map((f) => f.check)

describe('weeklyFlags()', () => {
  it('flags pain from 7, not 6', () => {
    expect(checks({ pain: 6, lastPain: 6 })).toEqual([])
    expect(checks({ pain: 7, lastPain: 7 })).toEqual(['pain'])
  })

  it('flags a rise of 3, not 2, even when the score is low', () => {
    expect(checks({ pain: 5, lastPain: 3 })).toEqual([])
    expect(checks({ pain: 6, lastPain: 3 })).toEqual(['pain'])
  })

  it('says how the score moved, and shows the rule that raised it', () => {
    expect(weeklyFlags(week({ pain: 7, lastPain: 3 }))[0]).toEqual({
      check: 'pain',
      severity: 'review',
      finding: 'Pain 7 of 10, up 4 from last week. Nurse to review before the visit.',
      rule: 'Pain 7 or more, or up 3 or more from last week',
    })
    expect(weeklyFlags(week({ pain: 8, lastPain: null }))[0].finding).toBe('Pain 8 of 10. Nurse to review before the visit.')
  })

  it('uses the clinic’s own thresholds when it sets them', () => {
    expect(weeklyFlags(week({ pain: 6, lastPain: 6 }), { painAtLeast: 5, painRise: 3 }).map((f) => f.check)).toEqual(['pain'])
  })

  it('passes eating less and trouble swallowing to the nurse', () => {
    expect(checks({ appetite: 'little' })).toEqual(['appetite'])
    expect(checks({ appetite: 'yes', symptoms: ['tired', 'swallow'] })).toEqual(['appetite', 'swallowing'])
    expect(checks({ appetite: null, symptoms: ['skin', 'tired'] })).toEqual([])
  })
})
