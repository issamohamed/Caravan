import type { Flag } from './types'

// The weekly questions on a treatment day. The clinic sets these thresholds on the
// Question sets page; the values here are samples. A flag only sends the answer to
// a nurse. Nothing here says what an answer means.

export type TreatmentRules = { painAtLeast: number; painRise: number }
export const SAMPLE_RULES: TreatmentRules = { painAtLeast: 7, painRise: 3 }

export type Weekly = {
  pain: number | null
  lastPain?: number | null
  appetite: 'yes' | 'little' | 'no' | null
  symptoms: string[]
}

export function weeklyFlags(a: Weekly, rules: TreatmentRules = SAMPLE_RULES): Flag[] {
  const flags: Flag[] = []
  if (a.pain !== null) {
    const rise = a.lastPain == null ? null : a.pain - a.lastPain
    if (a.pain >= rules.painAtLeast || (rise !== null && rise >= rules.painRise)) {
      const change = rise === null ? '' : rise > 0 ? `, up ${rise} from last week` : rise < 0 ? `, down ${-rise} from last week` : ', same as last week'
      flags.push({
        check: 'pain',
        severity: 'review',
        finding: `Pain ${a.pain} of 10${change}. Nurse to review before the visit.`,
        rule: `Pain ${rules.painAtLeast} or more, or up ${rules.painRise} or more from last week`,
      })
    }
  }
  if (a.appetite === 'yes' || a.appetite === 'little') {
    flags.push({ check: 'appetite', severity: 'note', finding: `Eating ${a.appetite === 'yes' ? 'less' : 'a little less'} this week. Nurse to decide on a dietitian visit.`, rule: 'Eating less this week' })
  }
  if (a.symptoms.includes('swallow')) {
    flags.push({ check: 'swallowing', severity: 'review', finding: 'Trouble swallowing is new this week. Nurse to review before the visit.', rule: 'Trouble swallowing' })
  }
  return flags
}
