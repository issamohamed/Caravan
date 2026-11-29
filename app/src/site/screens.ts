import data from './screens.json'

// also read by scripts/export-demo.mjs, scripts/screenshots.mjs and the e2e tests
export type AppKind = 'patient' | 'clinic'
export type ScreenInfo = { id: string; file: string; num: string; title: string; heading: string; desc: string }

export const SCREENS: Record<AppKind, ScreenInfo[]> = data

export const screenPath = (app: AppKind, id: string) => (app === 'patient' ? `patient/#${id}` : `clinic/#/${id}`)

export const shotPath = (app: AppKind | 'mockup', id: string) => `shots/${app}-${id}.jpg`

export const SHOT_SIZE = { patient: { width: 390, height: 844 }, clinic: { width: 1280, height: 800 } } as const

export const patientTourPath = 'patient/?tour#arrival'
export const clinicTourPath = 'clinic/?tour#/home'
