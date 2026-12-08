import { expect as base, test, type FrameLocator, type Page } from '@playwright/test'
import { seriousViolations, settle, watchErrors } from './helpers'

// two whole apps in one page: give them longer on a busy machine
const expect = base.configure({ timeout: 15_000 })
test.describe.configure({ timeout: 90_000 })

const phone = (page: Page) => page.frameLocator('iframe[title^="Patient app"]')
const desk = (page: Page) => page.frameLocator('iframe[title^="Clinic app"]')
const next = (f: FrameLocator) => f.locator('[data-sync="phone-actions"] > :first-child').click()
const logCount = (page: Page) => page.getByRole('button', { name: /Sync log/ })

async function open(page: Page, persona: 'harold' | 'dorothy') {
  await page.goto(`/stage/?persona=${persona}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Both sides at once' })).toBeVisible()
  await expect(page.getByText('Both apps are connected')).toBeVisible()
}

test.describe('both sides at once', () => {
  test.skip(({ isMobile }) => isMobile, 'side by side needs a wide screen')

  test('Harold’s answers reach the desk, and the desk moves his day along', async ({ page }) => {
    const errors = watchErrors(page)
    await open(page, 'harold')
    const card = desk(page).locator('[data-sync="bennett"]')

    await next(phone(page))
    await expect(card).toContainText('question 1 of 4')
    await expect(desk(page).getByRole('heading', { level: 1, name: 'Phone check-ins' })).toBeVisible()

    await phone(page).locator('label:has(input[name="pain"][value="7"])').click()
    await next(phone(page))
    await expect(card).toContainText('Pain 7 of 10, up 4 from last week.')

    await phone(page).locator('label', { hasText: 'Lower back' }).click()
    await next(phone(page))
    await phone(page).locator('label', { hasText: 'A little less' }).click()
    await next(phone(page))
    await phone(page).locator('label', { hasText: 'More tired than usual' }).click()
    await next(phone(page))
    await next(phone(page))
    await expect(phone(page).getByRole('heading', { name: 'You’re checked in for today.' })).toBeVisible()
    await expect(card).toContainText('Checked in for the day')

    await card.getByRole('button', { name: 'Lab done' }).click()
    await expect(phone(page).locator('[data-sync="day-now"]')).toContainText('Lab done. Have a seat.')
    await card.getByRole('button', { name: 'Room 3 ready' }).click()
    await expect(phone(page).locator('[data-sync="day-now"]')).toContainText('Treatment Room 3 is ready for you.')

    await card.getByRole('button', { name: 'Pre-rooming' }).click()
    await desk(page).getByRole('button', { name: 'Send to nurse' }).click()
    await expect(phone(page).locator('[data-sync="nurse-has"]')).toHaveText('The nurse has your answers for today.')

    await logCount(page).click()
    const log = page.getByRole('region', { name: 'Sync log' })
    await expect(log.getByRole('listitem').first()).toContainText('Harold’s answers sent to the nurse')
    await expect(log).toContainText('LOINC 72514-3')
    await expect(log).toContainText('Lab done for Harold')
    // let the last pulse fade before checking contrast
    await expect(page.locator('main svg > g')).toHaveCount(0, { timeout: 6000 })
    await settle(page)
    expect(await seriousViolations(page)).toEqual([])
    expect(errors).toEqual([])
  })

  test('a help request names who is coming, and “Mark helped” returns Dorothy to her question', async ({ page }) => {
    await open(page, 'dorothy')
    await next(phone(page))
    await phone(page).getByRole('button', { name: 'Get help from the desk' }).click()
    const sheet = phone(page).getByRole('dialog')
    await expect(sheet).toContainText('Someone at the desk sees it')

    const card = desk(page).locator('[data-sync="wallace"]')
    await expect(card).toContainText('Needs help')
    await card.getByRole('button', { name: 'I’m going' }).click()
    await expect(sheet).toContainText('Dana from the front desk is coming to you now.')

    await card.getByRole('button', { name: 'Mark helped' }).click()
    await expect(sheet).toBeHidden()
    await expect(phone(page).locator('#phone-main')).toHaveAttribute('data-screen', 'contact')
  })

  test('Reset puts both apps back at the start', async ({ page }) => {
    await open(page, 'dorothy')
    await next(phone(page))
    await expect(desk(page).locator('[data-sync="wallace"]')).toContainText('question 1 of 5')
    await page.getByRole('button', { name: 'Reset' }).click()
    await expect(phone(page).locator('#phone-main')).toHaveAttribute('data-screen', 'arrival')
    await expect(desk(page).locator('[data-sync="wallace"]')).toContainText('Not started')
    await expect(logCount(page)).toContainText('0')
  })
})

test('on a small screen, the two sides are tabs with a count of what’s new', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'tabs are for small screens')
  await open(page, 'harold')
  await next(phone(page))
  const deskTab = page.getByRole('tab', { name: /Desk/ })
  await expect(deskTab).toContainText('1')
  await deskTab.click()
  await expect(deskTab).toHaveAttribute('aria-selected', 'true')
  await expect(desk(page).locator('[data-sync="bennett"]')).toContainText('question 1 of 4')
  await settle(page)
  expect(await seriousViolations(page)).toEqual([])
})
