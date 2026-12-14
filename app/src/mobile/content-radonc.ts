import type { Choice } from './content'
import type { WhyId } from './content-why'

// Harold's treatment day. It mirrors his record on the demo day; a test keeps the two in step
// until the patient app reads the data layer itself.
export const harold = {
  first: 'Harold',
  full: 'Harold Bennett',
  place: 'Radiation Oncology',
  floor: 'Lower Level',
  doctor: 'Dr. Naomi Lund',
  doctorShort: 'Dr. Lund',
  treatment: { n: 12, of: 28, week: 3, weeks: 6 },
  // last week's answer, from his record
  lastPain: 3,
  checkinNo: '231',
}

export type DayStop = { time: string; what: string; where: string; simple: string; medical: string; minutes: string; why: WhyId }

export const stops: DayStop[] = [
  { time: '10:50', what: 'Lab draw', where: 'Lab, room L-12', simple: 'A quick blood test, like every week.', medical: 'Weekly complete blood count.', minutes: 'About 10 minutes', why: 'lab' },
  { time: '11:20', what: 'Radiation treatment', where: 'Treatment Room 3', simple: 'Your treatment. You lie still while the machine works.', medical: 'Fraction 12 of 28.', minutes: 'About 15 minutes', why: 'treatment' },
  {
    time: '11:50',
    what: 'Weekly visit',
    where: 'Exam rooms, Lower Level',
    simple: 'Dr. Lund checks how you’re doing. Staff will weigh you first.',
    medical: 'On-treatment visit with rooming and weight.',
    minutes: 'About 20 minutes',
    why: 'weekly',
  },
]

const clock12 = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return `${h > 12 ? h - 12 : h}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`
}
export const stopTime = (s: DayStop) => clock12(s.time)

export const weekly = {
  pain: {
    num: 1,
    simple: { title: 'How much pain do you have today?', sub: 'Tap a number. 0 means no pain. 10 means the worst pain you can imagine.' },
    medical: { title: 'Rate your pain right now, from 0 to 10.', sub: 'Numeric rating scale: 0 is no pain, 10 is the worst imaginable.' },
  },
  where: {
    num: 2,
    simple: { title: 'Where is the pain?', sub: 'Tap all that apply.' },
    medical: { title: 'Pain location', sub: 'Select every site that applies.' },
    choices: [
      { id: 'head-neck', simple: 'Head or neck', medical: 'Head and neck' },
      { id: 'chest', simple: 'Chest', medical: 'Chest wall' },
      { id: 'belly', simple: 'Belly', medical: 'Abdomen' },
      { id: 'upper-back', simple: 'Upper back', medical: 'Thoracic back' },
      { id: 'lower-back', simple: 'Lower back', medical: 'Lumbar back' },
      { id: 'hips-legs', simple: 'Hips or legs', medical: 'Hips or lower limbs' },
      { id: 'arms', simple: 'Arms or hands', medical: 'Upper limbs' },
      { id: 'other', simple: 'Somewhere else', medical: 'Other site' },
    ] as Choice[],
  },
  appetite: {
    num: 3,
    simple: { title: 'Have you been eating less than usual this week?', sub: 'Staff will check your weight at your visit.' },
    medical: { title: 'Reduced appetite or intake this week?', sub: 'Weight is measured at rooming.' },
    choices: [
      { id: 'yes', simple: 'Yes, a lot less', medical: 'Yes, clearly reduced' },
      { id: 'little', simple: 'A little less', medical: 'Somewhat reduced' },
      { id: 'no', simple: 'No, about the same', medical: 'No change' },
    ] as Choice[],
  },
  symptoms: {
    num: 4,
    simple: { title: 'Anything new since last week?', sub: 'Tap all that apply.' },
    medical: { title: 'New symptoms since last week?', sub: 'Select all that apply.' },
    choices: [
      { id: 'skin', simple: 'Skin changes where I get treatment', medical: 'Skin reaction in the treatment field' },
      { id: 'tired', simple: 'More tired than usual', medical: 'Fatigue' },
      { id: 'swallow', simple: 'Trouble swallowing', medical: 'Dysphagia' },
      { id: 'none', simple: 'Nothing new', medical: 'No new symptoms' },
    ] as Choice[],
  },
}

// words for each band of the pain scale, so a number is never the only cue
export function painWords(n: number, wording: 'simple' | 'medical') {
  if (n === 0) return wording === 'simple' ? 'No pain' : 'None'
  if (n <= 3) return wording === 'simple' ? 'A little pain' : 'Mild'
  if (n <= 6) return wording === 'simple' ? 'Some pain' : 'Moderate'
  return wording === 'simple' ? 'A lot of pain' : 'Severe'
}

// the desk's buttons for moving the day along, in order
export const deskSteps = ['Lab done', 'Room 3 ready', 'Treatment done', 'Call in']

// what the phone says as the day moves along; the desk moves it
export const dayUpdates = [
  { title: 'Go to the lab first.', body: 'Lower Level, room L-12. Take the elevator down one floor.', stop: 0 },
  { title: 'Lab done. Have a seat.', body: 'Your treatment is at 11:20. We’ll tell you here when Room 3 is ready.', stop: 1 },
  { title: 'Treatment Room 3 is ready for you.', body: 'Go to Room 3 now. Someone will meet you at the door.', stop: 1 },
  { title: `Treatment ${harold.treatment.n} done. ${harold.treatment.of - harold.treatment.n} to go.`, body: 'Have a seat for your weekly visit with Dr. Lund at 11:50.', stop: 2 },
  { title: 'Dr. Lund’s team will call you in soon.', body: 'Stay in the waiting area. They’ll say your name.', stop: 2 },
]
