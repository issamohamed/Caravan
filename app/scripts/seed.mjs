// Builds fixtures/demo-day/bundle.json from the Synthea output. Run `npm run synthea` first.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { buildDemoDay } from '../src/seed/demo-day.ts'

const IN = '.synthea/output/fhir'
const OUT = 'fixtures/demo-day/bundle.json'

if (!existsSync(IN)) {
  console.error(`No Synthea output in ${IN}. Run \`npm run synthea\` first.`)
  process.exit(1)
}

const files = readdirSync(IN).filter((f) => f.endsWith('.json'))
const read = (f) => JSON.parse(readFileSync(`${IN}/${f}`, 'utf8'))
const practitioners = read(files.find((f) => f.startsWith('practitionerInformation')))
const patients = files.filter((f) => !f.includes('Information')).map(read)

const bundle = buildDemoDay({ patients, practitioners })
mkdirSync('fixtures/demo-day', { recursive: true })
writeFileSync(OUT, `${JSON.stringify(bundle, null, 2)}\n`)

const count = {}
for (const { resource: r } of bundle.entry) {
  const key = r.resourceType === 'Appointment' ? `Appointment (${r.appointmentType.coding[0].code})` : r.resourceType
  count[key] = (count[key] ?? 0) + 1
}
console.log(`Wrote ${OUT} from ${patients.length} patients:`)
for (const [key, n] of Object.entries(count)) console.log(`  ${String(n).padStart(3)}  ${key}`)
