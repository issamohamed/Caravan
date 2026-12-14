import bloodPressure from './photos/blood-pressure.jpg'
import bloodTube from './photos/blood-tube.jpg'
import pillOrganizer from './photos/pill-organizer.jpg'
import scale from './photos/scale.jpg'
import machine from './photos/treatment-machine.jpg'

// Why a step happens and what it's like, with a photo. General information only, never advice.
// Where each photo comes from: photos/CREDITS.md

export type WhyId = 'lab' | 'treatment' | 'weekly' | 'eating' | 'medicines' | 'vitals'
type Words = { title: string; why: string; like: string }
export type Why = { photo: string; alt: string; simple: Words; medical: Words }

export const WHYS: Record<WhyId, Why> = {
  lab: {
    photo: bloodTube,
    alt: 'A gloved hand holds one small, empty blood test tube with a purple cap.',
    simple: {
      title: 'Your blood test',
      why: 'Treatment can lower your blood counts. This test shows your care team how you are doing.',
      like: 'You feel a quick pinch in your arm. They fill one or two small tubes like this one.',
    },
    medical: {
      title: 'Lab draw: complete blood count',
      why: 'Radiation can lower blood counts. A weekly CBC tracks your white cells, red cells and platelets.',
      like: 'A standard draw from a vein in your arm. One or two small tubes.',
    },
  },
  treatment: {
    photo: machine,
    alt: 'A radiation treatment machine: a large gray arm that turns around a flat table.',
    simple: {
      title: 'Your radiation treatment',
      why: 'The machine aims at one spot. When you lie still, it can reach the same spot each time.',
      like: 'You lie on the table. The big arm moves around you, but it does not touch you. Staff can see and hear you the whole time.',
    },
    medical: {
      title: 'Radiation treatment: linear accelerator',
      why: 'The linear accelerator delivers each fraction to the planned site. Holding still keeps you lined up with the plan.',
      like: 'The gantry rotates around the table without touching you. Your therapists see and hear you from outside the room.',
    },
  },
  weekly: {
    photo: scale,
    alt: 'A scale with a round dial, on a wood floor.',
    simple: {
      title: 'Your weekly visit',
      why: 'Dr. Lund checks how you feel each week. Your weight helps show if you are eating enough.',
      like: 'First you step on a scale. Then you talk with Dr. Lund. Bring up anything new.',
    },
    medical: {
      title: 'On-treatment visit',
      why: 'Dr. Lund reviews side effects and your progress. Weight is tracked each week to catch low intake.',
      like: 'Weight and rooming first, then time with Dr. Lund.',
    },
  },
  eating: {
    photo: scale,
    alt: 'A scale with a round dial, on a wood floor.',
    simple: {
      title: 'Why we ask about eating',
      why: 'Treatment can make it hard to eat. If we know, your care team can help.',
      like: 'Staff will check your weight today. You do not need to weigh yourself at home.',
    },
    medical: {
      title: 'Why we ask about appetite',
      why: 'Low intake can lead to weight loss during treatment. A nurse reads your answer and decides if a dietitian visit would help.',
      like: 'Your weight is measured at rooming, never reported on the phone.',
    },
  },
  medicines: {
    photo: pillOrganizer,
    alt: 'A weekly pill box with a lid for each day, and some pills next to it.',
    simple: {
      title: 'Why we ask about your medicines',
      why: 'Some medicines do not mix well. Your care team needs to know what you take now.',
      like: 'The nurse looks at your bottles or list with you. Then you take them home again.',
    },
    medical: {
      title: 'Why we reconcile medications',
      why: 'Comparing your record with what you actually take catches interactions, duplicates and old doses.',
      like: 'The nurse goes over each name, dose and schedule with you in the room.',
    },
  },
  vitals: {
    photo: bloodPressure,
    alt: 'A blood pressure cuff around a person’s upper arm, joined by a tube to a small monitor.',
    simple: {
      title: 'First, your blood pressure',
      why: 'High blood pressure often has no signs. A quick check lets your doctor see it.',
      like: 'A cuff hugs your arm, then lets go. Sit back and rest your arm.',
    },
    medical: {
      title: 'First, your vital signs',
      why: 'High blood pressure often has no symptoms, so it is measured at each visit.',
      like: 'An automatic cuff inflates on your upper arm, then releases. Rest your arm at heart level.',
    },
  },
}
