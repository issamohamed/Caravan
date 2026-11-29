import { expect, it } from 'vitest'
import { expectedResults, RECORDS, referralCsv } from './seeded-referrals'

// if these fail after editing seeded-referrals.ts, run `npm run fixtures`

const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`

it('the referral file matches the generator', async () => {
  await expect(referralCsv()).toMatchFileSnapshot('../../fixtures/referrals/referrals_week43.csv')
})

it('the expected results match the generator', async () => {
  await expect(json(expectedResults())).toMatchFileSnapshot('../../fixtures/referrals/referrals_week43.expected.json')
})

it('the records on file match the generator', async () => {
  await expect(json(RECORDS)).toMatchFileSnapshot('../../fixtures/referrals/records.json')
})
