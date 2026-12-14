// The demo day, and the moment the desk board opens on.
export const DEMO_DAY = '2026-10-28'
export const DEMO_NOW = { hours: 10, minutes: 41 }
const OFFSET = '-05:00' // Minnesota, before the clocks change on Nov 1

// everyone lives in one made-up town, so no address points to a real place
export const TOWN = { city: 'Lakeford', state: 'MN', postalCode: '00000' }

export const ROUTINES = {
  return: { name: 'Return visit', minutes: 20 },
  new: { name: 'New patient', minutes: 40 },
  lab: { name: 'Lab only', minutes: 10 },
  sameday: { name: 'Same-day add-on', minutes: 20 },
  // a day of linked stops; each stop sets its own length
  treatment: { name: 'Treatment day', minutes: 15 },
} as const
export type RoutineId = keyof typeof ROUTINES

// minutes after midnight -> FHIR instant, on the demo day unless another day is given
export const at = (minutes: number, day = DEMO_DAY) => `${day}T${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}:00${OFFSET}`
export const hm = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))
