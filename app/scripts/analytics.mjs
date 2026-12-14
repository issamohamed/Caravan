// Writes the sample tables in ../tableau/data, runs the SQL over them, and saves
// the files Tableau reads in ../tableau/extracts. Each chart's numbers are printed,
// and saved in fixtures/insights.json for the Insights page.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { buildEvents } from '../src/analytics/events.ts'

const OUT = '../tableau'
const cell = (v) => (v === null ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v))
const csv = (rows) => [Object.keys(rows[0]).join(','), ...rows.map((r) => Object.values(r).map(cell).join(','))].join('\n') + '\n'

const db = new DatabaseSync(':memory:')
for (const dir of ['data', 'extracts']) mkdirSync(`${OUT}/${dir}`, { recursive: true })

for (const [name, rows] of Object.entries(buildEvents())) {
  writeFileSync(`${OUT}/data/${name}.csv`, csv(rows))
  const columns = Object.keys(rows[0])
  const type = (c) => (rows.every((r) => r[c] === null || Number.isInteger(r[c])) ? 'INTEGER' : typeof rows[0][c] === 'number' ? 'REAL' : 'TEXT')
  db.exec(`CREATE TABLE ${name} (${columns.map((c) => `${c} ${type(c)}`).join(', ')})`)
  const insert = db.prepare(`INSERT INTO ${name} VALUES (${columns.map(() => '?').join(', ')})`)
  for (const row of rows) insert.run(...Object.values(row))
}

const charts = {}
for (const file of readdirSync(`${OUT}/sql`).toSorted()) {
  const rows = db.prepare(readFileSync(`${OUT}/sql/${file}`, 'utf8')).all()
  if (file.startsWith('check_')) {
    charts[file.replace(/^check_|\.sql$/g, '')] = rows
    console.log(`\n${file}`)
    console.table(rows)
  } else {
    const name = file.replace(/^\d_|\.sql$/g, '')
    writeFileSync(`${OUT}/extracts/${name}.csv`, csv(rows))
    console.log(`Wrote extracts/${name}.csv, ${rows.length} rows`)
  }
}
writeFileSync('fixtures/insights.json', JSON.stringify(charts, null, 2) + '\n')
