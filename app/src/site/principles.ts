// the project's ground rules, shown on the home page and in the case study
export const PRINCIPLES: [string, string][] = [
  ['Wording follows the patient’s answers, never their age.', 'Question 2 picks simple words or medical terms for what follows. Every question screen has a switch, and nothing reads age, language, race or disability.'],
  ['Help brings a person to the patient.', 'No screen ever sends a patient back to stand in line. Checking in at the desk is always an option.'],
  ['Checks flag; people decide.', 'Nothing is merged, changed or deleted automatically.'],
  ['Every decision has a reason and an audit entry.', 'Each one is stored as a FHIR AuditEvent, and every change in the web app can be undone.'],
  ['Names are compared with care.', 'Different spellings and name orders are a “close” match or a note, never an error.'],
  ['ID-shaped numbers in free text are masked.', 'They are never stored unmasked.'],
  ['The clinic can change questions without an app release.', 'Question sets are versioned FHIR Questionnaires, with both wordings side by side.'],
  ['Accessibility is part of the feature.', 'Large text, high contrast, calm motion, read aloud, real buttons and radios, and a chart table behind every chart.'],
]
