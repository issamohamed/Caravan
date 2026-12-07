import demoDay from '../../fixtures/demo-day/bundle.json'
import type { Bundle } from '../fhir/types'
import type { CaravanData, DayRecords } from './types'

export function recordsFor(bundle: Bundle, date: string): DayRecords {
  const all = (bundle.entry ?? []).map((e) => e.resource)
  const of = <T>(type: string) => all.filter((r) => r.resourceType === type) as unknown as T[]
  const appointments = of<DayRecords['appointments'][number]>('Appointment')
  return {
    appointments: appointments.filter((a) => a.start?.startsWith(date)),
    earlier: appointments.filter((a) => (a.start ?? '').slice(0, 10) < date),
    patients: of('Patient'),
    coverages: of('Coverage'),
    practitioners: of('Practitioner'),
    locations: of('Location'),
    referrals: of('ServiceRequest'),
    medications: of('MedicationRequest'),
  }
}

// Serves the seeded demo day that ships with the site, so no server is needed.
export class MockAdapter implements CaravanData {
  bundle: Bundle
  constructor(bundle: Bundle = demoDay as unknown as Bundle) {
    this.bundle = bundle
  }
  async day(date: string) {
    return recordsFor(this.bundle, date)
  }
}
