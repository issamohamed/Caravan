import type { Appointment, Coverage, Location, MedicationRequest, Patient, Practitioner, ServiceRequest } from '../fhir/types'

// One clinic day as FHIR resources: what the screens are built from.
export type DayRecords = {
  appointments: Appointment[]
  // visits before the day, to count where a course of treatments is
  earlier: Appointment[]
  // everyone on file, so the duplicate check can look past today's list
  patients: Patient[]
  coverages: Coverage[]
  practitioners: Practitioner[]
  locations: Location[]
  referrals: ServiceRequest[]
  medications: MedicationRequest[]
}

// The bundled demo day today; a FHIR server behind the same interface later.
export interface CaravanData {
  day(date: string): Promise<DayRecords>
}
