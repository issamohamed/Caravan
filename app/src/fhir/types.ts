// The slice of FHIR R4 that Caravan reads and writes, not the whole spec.

export type Coding = { system?: string; code?: string; display?: string }
export type CodeableConcept = { coding?: Coding[]; text?: string }
export type Reference = { reference?: string; display?: string }
export type Identifier = { type?: CodeableConcept; system?: string; value?: string }
export type Period = { start?: string; end?: string }
export type Extension = { url: string; valueCode?: string; [key: string]: unknown }
export type Meta = { security?: Coding[]; profile?: string[] }
export type HumanName = { use?: string; text?: string; family?: string; given?: string[]; prefix?: string[] }
export type ContactPoint = { system?: string; value?: string; use?: string }
export type Address = { line?: string[]; city?: string; state?: string; postalCode?: string; country?: string; extension?: Extension[] }

type Base<T extends string> = { resourceType: T; id: string; meta?: Meta; extension?: Extension[] }

export type Patient = Base<'Patient'> & {
  identifier?: Identifier[]
  name?: HumanName[]
  telecom?: ContactPoint[]
  gender?: string
  birthDate?: string
  address?: Address[]
  communication?: { language: CodeableConcept; preferred?: boolean }[]
  deceasedDateTime?: string
  deceasedBoolean?: boolean
}

export type Practitioner = Base<'Practitioner'> & {
  identifier?: Identifier[]
  name?: HumanName[]
  gender?: string
  telecom?: ContactPoint[]
  address?: Address[]
}

export type Coverage = Base<'Coverage'> & {
  status: string
  subscriberId?: string
  beneficiary: Reference
  period?: Period
  payor: Reference[]
}

export type MedicationRequest = Base<'MedicationRequest'> & {
  status: string
  intent: string
  medicationCodeableConcept?: CodeableConcept
  subject: Reference
  // text is how staff write it, patientInstruction how the patient reads it
  dosageInstruction?: { text?: string; patientInstruction?: string; [key: string]: unknown }[]
}

export type Appointment = Base<'Appointment'> & {
  status: string
  appointmentType?: CodeableConcept
  serviceType?: CodeableConcept[]
  specialty?: CodeableConcept[]
  basedOn?: Reference[]
  start?: string
  end?: string
  minutesDuration?: number
  participant: { actor?: Reference; status: string }[]
}

export type ServiceRequest = Base<'ServiceRequest'> & {
  status: string
  intent: string
  code?: CodeableConcept
  subject: Reference
  note?: { text: string }[]
  quantityQuantity?: { value: number; unit?: string }
  occurrencePeriod?: Period
}

export type Location = Base<'Location'> & { name: string; description?: string }

export type Claim = Base<'Claim'> & { billablePeriod?: Period; insurance?: { coverage: Reference }[] }

export type AnyResource = { resourceType: string; id?: string; [key: string]: unknown }

export type BundleEntry<R = AnyResource> = { fullUrl?: string; resource: R; request?: { method: string; url: string } }
export type Bundle<R = AnyResource> = { resourceType: 'Bundle'; type: string; entry?: BundleEntry<R>[] }
