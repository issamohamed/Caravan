export type Severity = 'held' | 'review' | 'note'

// same values as ImportRow['action'] in web/data.ts
export type FlagAction = 'compare' | 'request' | 'mask' | 'fixdate'

export type CheckId =
  | 'duplicate'
  | 'name-order'
  | 'single-name'
  | 'dob-missing'
  | 'dob-unreadable'
  | 'dob-future'
  | 'phone-length'
  | 'id-masked'
  | 'coverage-ended'
  | 'coverage-unreadable'
  | 'coverage-missing'
  | 'preferred-name'
  | 'pain'
  | 'appetite'
  | 'swallowing'

// `rule` is shown next to the flag when the clinic set the threshold that raised it
export type Flag = { check: CheckId; severity: Severity; finding: string; action?: FlagAction; rule?: string }
