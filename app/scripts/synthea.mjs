// Generates the synthetic population in .synthea/output (not committed).
// Needs Java 17+ and the Synthea v4.0.0 jar in .synthea/:
//   https://github.com/synthetichealth/synthea/releases/download/v4.0.0/synthea-with-dependencies.jar
import { spawnSync } from 'node:child_process'
import { existsSync, rmSync } from 'node:fs'

const JAR = '.synthea/synthea-with-dependencies.jar'
const OUT = '.synthea/output/'

if (!existsSync(JAR)) {
  console.error(`Missing ${JAR}. Download Synthea v4.0.0 (link at the top of scripts/synthea.mjs) into .synthea/ and run this again.`)
  process.exit(1)
}

// Synthea overwrites but never deletes, so clear old runs first
rmSync(OUT, { recursive: true, force: true })

const args = [
  '-jar',
  JAR,
  ['-s', '42'],
  ['-cs', '42'],
  // fixed "today", or ages and dates shift with the day it runs
  ['-r', '20261028'],
  ['-p', '200'],
  `--exporter.baseDirectory=${OUT}`,
  '--exporter.years_of_history=2',
  '--generate.only_alive_patients=true',
  '--generate.append_numbers_to_person_names=false',
  'Minnesota',
].flat()

const { status } = spawnSync('java', args, { stdio: 'inherit' })
process.exit(status ?? 1)
