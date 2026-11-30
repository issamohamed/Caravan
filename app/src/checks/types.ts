export type Severity = 'held' | 'review' | 'note'

// same values as ImportRow['action'] in web/data.ts
export type FlagAction = 'compare' | 'request' | 'mask' | 'fixdate'

export type CheckId = 'duplicate' | 'name-order' | 'single-name' | 'dob-missing' | 'dob-unreadable' | 'dob-future' | 'phone-length' | 'id-masked' | 'coverage-ended' | 'coverage-unreadable' | 'coverage-missing' | 'preferred-name'

export type Flag = { check: CheckId; severity: Severity; finding: string; action?: FlagAction }
