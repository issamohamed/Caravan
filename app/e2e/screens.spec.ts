import { expect, test } from '@playwright/test'
import { SCREENS, seriousViolations, settle, watchErrors } from './helpers'

for (const sc of SCREENS.patient) {
  test(`patient · ${sc.num} ${sc.title}`, async ({ page }) => {
    const errors = watchErrors(page)
    await page.goto(`/patient/#${sc.id}`)
    await expect(page.getByRole('heading', { name: sc.heading }).first()).toBeVisible()
    await settle(page)
    expect(await seriousViolations(page)).toEqual([])
    expect(errors).toEqual([])
  })
}

for (const sc of SCREENS.clinic) {
  test(`clinic · ${sc.num} ${sc.title}`, async ({ page }) => {
    const errors = watchErrors(page)
    await page.goto(`/clinic/#/${sc.id}`)
    await expect(page.getByRole('heading', { name: sc.heading }).first()).toBeVisible()
    await settle(page)
    expect(await seriousViolations(page)).toEqual([])
    expect(errors).toEqual([])
  })
}

test('clinic · dark mode has no serious violations', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  const errors = watchErrors(page)
  await page.goto('/clinic/#/desk')
  await expect(page.getByRole('heading', { name: 'Arrivals' })).toBeVisible()
  await settle(page)
  expect(await seriousViolations(page)).toEqual([])
  expect(errors).toEqual([])
})

test('patient · “Why we ask this” shows a photo and follows the wording the patient chose', async ({ page }) => {
  await page.goto('/patient/#appetite')
  await page.getByRole('radio', { name: 'Medical terms' }).click()
  const open = page.getByRole('button', { name: 'Why we ask this' })
  await open.click()
  const sheet = page.getByRole('dialog', { name: 'Why we ask about appetite' })
  await expect(sheet.getByRole('img', { name: /A scale with a round dial/ })).toBeVisible()
  // reading starts at the top of the sheet, not at its first button
  await expect(sheet).toBeFocused()
  await settle(page)
  expect(await seriousViolations(page)).toEqual([])
  await sheet.getByRole('button', { name: 'Got it' }).click()
  await expect(sheet).toBeHidden()
  await expect(open).toBeFocused()
})

test('patient · the header still fits at the largest text size on a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  for (const screen of ['plan', 'meds']) {
    await page.goto(`/patient/#${screen}`)
    await page.getByRole('button', { name: 'Text size and display' }).click()
    await page.getByText('Largest', { exact: true }).click()
    await page.getByRole('button', { name: 'Done' }).last().click()
    const box = await page.getByRole('button', { name: 'Read aloud' }).boundingBox()
    expect(box!.x + box!.width, screen).toBeLessThanOrEqual(360)
  }
})
