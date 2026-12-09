// Gallery screenshots from the production build. Run with `npm run shots`.
import { chromium } from '@playwright/test'
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { preview } from 'vite'

const SCREENS = JSON.parse(readFileSync('src/site/screens.json', 'utf8'))
const OUT = 'public/shots'
const PORT = 4179
const BASE = `http://localhost:${PORT}/`
// fixed time so greetings and clocks don't change between runs
const MORNING = new Date('2026-10-28T09:20:00')

mkdirSync(OUT, { recursive: true })
const server = await preview({ preview: { port: PORT, strictPort: true, open: false }, logLevel: 'warn' })
const browser = await chromium.launch()

async function shoot(context, url, path, opts = {}) {
  const page = await context.newPage()
  await page.clock.setFixedTime(MORNING)
  await page.goto(url, { waitUntil: 'networkidle' })
  if (opts.heading) await page.getByRole('heading', { name: opts.heading }).first().waitFor()
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(500)
  await page.screenshot({ path, type: path.endsWith('.png') ? 'png' : 'jpeg', ...(path.endsWith('.png') ? {} : { quality: 82 }), fullPage: !!opts.fullPage })
  await page.close()
  console.log(`  ${path}`)
}

// Harold's pain answer on its way to the desk: the story is paused on the step where the
// desk's flag lights up, and the shot waits until the pulse has landed. Real time, full motion.
async function shootStage(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'no-preference', colorScheme: 'light' })
  const page = await context.newPage()
  await page.goto(`${BASE}stage/?persona=harold&chapter=answers`, { waitUntil: 'networkidle' })
  const caption = page.locator('footer [aria-live] p').first()
  await caption.filter({ hasText: 'Pain comes first' }).waitFor({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Carry on with the story' }).click()
  await caption.filter({ hasText: 'Next sends it' }).waitFor({ timeout: 15_000 })
  await page.locator('main svg > g').first().waitFor()
  await page.waitForTimeout(Number(process.env.STAGE_WAIT ?? 600))
  await page.screenshot({ path: `${OUT}/stage.jpg`, type: 'jpeg', quality: 84 })
  await context.close()
  console.log(`  ${OUT}/stage.jpg`)
}

// Sharp (2x) shots for the scroll scenes on the home page, plus where things sit in them,
// so the scenes can zoom to a card or draw a line to a flag. Written to public/film and src/site/film.json.
const FILM = 'public/film'
async function shootFilm(browser) {
  mkdirSync(FILM, { recursive: true })
  const meta = {}
  const rel = async (inner, outer) => {
    const [a, b] = [await inner.boundingBox(), await outer.boundingBox()]
    return { x: Math.round(a.x - b.x), y: Math.round(a.y - b.y), w: Math.round(a.width), h: Math.round(a.height) }
  }
  const save = async (target, name) => {
    await target.screenshot({ path: `${FILM}/${name}.jpg`, type: 'jpeg', quality: 80 })
    console.log(`  ${FILM}/${name}.jpg`)
  }

  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce', colorScheme: 'light' })
  for (const id of ['arrival', 'contact', 'brought', 'medlist', 'help', 'done']) {
    const page = await phone.newPage()
    await page.clock.setFixedTime(MORNING)
    await page.goto(`${BASE}patient/#${id}`, { waitUntil: 'networkidle' })
    await page
      .getByRole('heading', { name: SCREENS.patient.find((s) => s.id === id).heading })
      .first()
      .waitFor()
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(400)
    await save(page, `phone-${id}`)
    await page.close()
  }
  await phone.close()

  const desk = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, reducedMotion: 'reduce', colorScheme: 'light' })
  for (const id of ['desk', 'phone']) {
    const page = await desk.newPage()
    await page.clock.setFixedTime(MORNING)
    await page.goto(`${BASE}clinic/#/${id}`, { waitUntil: 'networkidle' })
    await page
      .getByRole('heading', { name: SCREENS.clinic.find((s) => s.id === id).heading })
      .first()
      .waitFor()
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(500)
    if (id === 'phone') meta.board = { w: 1280, h: 800, focus: await rel(page.locator('[data-sync]', { hasText: 'Robert Kim' }).first(), page.locator('body')) }
    await save(page, `desk-${id}`)
    await page.close()
  }
  await desk.close()

  // Harold through the stage, big enough that neither app is scaled down
  const wide = await browser.newContext({ viewport: { width: 1800, height: 1180 }, deviceScaleFactor: 2, reducedMotion: 'reduce', colorScheme: 'light' })
  const page = await wide.newPage()
  await page.goto(`${BASE}stage/?persona=harold`, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: /^Play / }).waitFor({ timeout: 30_000 })
  const p = page.frameLocator('iframe[title^="Patient app"]')
  const d = page.frameLocator('iframe[title^="Clinic app"]')
  const next = () => p.locator('[data-sync="phone-actions"] > :first-child').click()
  const quiet = async () => {
    await page
      .locator('main svg > g')
      .first()
      .waitFor({ state: 'detached', timeout: 8000 })
      .catch(() => {})
    await d
      .locator('[data-spot]')
      .first()
      .waitFor({ state: 'detached', timeout: 8000 })
      .catch(() => {})
    // keep the card clear of the clinic's sticky header
    await card.evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await page.waitForTimeout(400)
  }
  const card = d.locator('[data-sync="bennett"]')
  await next()
  await p.locator('label:has(input[name="pain"][value="7"])').click()
  await page.waitForTimeout(400)
  const frame = page.locator('iframe[title^="Patient app"]')
  await save(frame, 'phone-pain')
  await next()
  await card.getByText('Pain 7 of 10').waitFor()
  await quiet()
  meta.painCard = { ...(await rel(card, card)), flag: await rel(d.locator('[data-sync="bennett-flags"]'), card) }
  await save(card, 'harold-pain-card')
  for (const pick of ['Lower back', 'A little less', 'More tired than usual']) {
    await p.locator('label', { hasText: pick }).click()
    await next()
  }
  await next()
  await card.getByText('Checked in for the day').waitFor()
  await card.getByRole('button', { name: 'Lab done' }).click()
  await p.locator('[data-sync="day-now"]').getByText('Lab done. Have a seat.').waitFor()
  await quiet()
  meta.dayPhone = { now: await rel(p.locator('[data-sync="day-now"]'), p.locator('body')) }
  await save(frame, 'phone-lab-done')
  meta.dayCard = { ...(await rel(card, card)), stop: await rel(card.getByText(/^Lab/).first(), card) }
  await save(card, 'harold-day-card')
  await wide.close()

  writeFileSync('src/site/film.json', JSON.stringify(meta, null, 2) + '\n')
  console.log('  src/site/film.json')
}

try {
  if (process.argv.includes('--film')) {
    await shootFilm(browser)
    process.exit(0)
  }
  console.log('Patient screens')
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'reduce', colorScheme: 'light' })
  for (const sc of SCREENS.patient) await shoot(phone, `${BASE}patient/#${sc.id}`, `${OUT}/patient-${sc.id}.jpg`, { heading: sc.heading })

  console.log('Clinic screens')
  const desk = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'reduce', colorScheme: 'light' })
  for (const sc of SCREENS.clinic) await shoot(desk, `${BASE}clinic/#/${sc.id}`, `${OUT}/clinic-${sc.id}.jpg`, { heading: sc.heading })
  await shoot(desk, `${BASE}design/static-mockups/01-glass-combined/01-desk-board.html`, `${OUT}/mockup-desk-board.jpg`)

  console.log('Both sides at once')
  await shootStage(browser)

  console.log('Scroll scenes')
  await shootFilm(browser)

  console.log('Gallery, for the README')
  cpSync(OUT, 'dist/shots', { recursive: true })
  const wide = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce', colorScheme: 'light' })
  await shoot(wide, `${BASE}#patient`, '../docs/screenshots/site-gallery.png', { heading: 'The passenger seat of care.' })
} finally {
  await browser.close()
  await new Promise((resolve) => server.httpServer.close(resolve))
}
