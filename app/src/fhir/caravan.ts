import type { Coding } from './types'

// Caravan's own FHIR systems and extensions.
// .example is reserved, so these can never point at a real site.
const CARAVAN = 'https://caravan.example/fhir'
export const MRN_SYSTEM = `${CARAVAN}/mrn`
export const ROUTINE_SYSTEM = `${CARAVAN}/CodeSystem/routine`
// what the patient picked on the Wording switch last time
export const WORDING_URL = `${CARAVAN}/StructureDefinition/wording`

export const PRONOUNS_URL = 'http://hl7.org/fhir/StructureDefinition/individual-pronouns'
export const NPI_SYSTEM = 'http://hl7.org/fhir/sid/us-npi'

export const TEST_DATA: Coding = { system: 'http://terminology.hl7.org/CodeSystem/v3-ActReason', code: 'HTEST', display: 'test health data' }
export const testData = () => ({ security: [TEST_DATA] })
export const MR_TYPE = { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/v2-0203', code: 'MR' }] }
