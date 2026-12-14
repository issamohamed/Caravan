import type { Side } from '../shared/bridge'

// Guided stories for /stage/. Each step is a caption, an optional spotlight with a short note on
// the design choice, and an action done with real clicks in the real apps: no video, no fake state.

export type IO = {
  // click the first element matching sel (and containing text), waiting for it to appear
  click: (side: Side, sel: string, text?: string) => Promise<boolean>
  has: (side: Side, sel: string) => boolean
  wait: (ms: number) => Promise<void>
}

export type Step = {
  chapter: string
  caption: string
  note?: string
  focus?: { side: Side; sel: string }
  act?: (io: IO) => Promise<unknown>
  // how long to stay on the step at normal speed, after its action
  hold: number
}

export type StoryId = 'harold' | 'dorothy' | 'jordan'
export type Story = {
  id: StoryId
  label: string
  title: string
  // where the phone starts, and who is signed in to the clinic
  route: string
  clinicAs?: 'nurse'
  chapters: { id: string; label: string }[]
  steps: Step[]
}

const next = (io: IO) => io.click('patient', '[data-sync="phone-actions"] > :first-child')
const pick = async (io: IO, text: string) => {
  await io.click('patient', 'label', text)
  await io.wait(360)
  return next(io)
}
// a desk action on Phone check-ins: open that page first if the clinic is somewhere else
const desk = async (io: IO, sel: string, text?: string) => {
  if (!io.has('clinic', '[data-tour="nav-phone"][aria-current="page"]')) {
    await io.click('clinic', '[data-tour="nav-phone"]')
    await io.wait(400)
  }
  return io.click('clinic', sel, text)
}
const closePanel = async (io: IO) => {
  if (io.has('clinic', '[role="dialog"]')) await io.click('clinic', '[role="dialog"] button[aria-label="Close panel"]')
  await io.wait(300)
}

// Harold's weekly answers, start to finish
const haroldChecksIn = async (io: IO) => {
  await next(io)
  await io.click('patient', 'label:has(input[name="pain"][value="7"])')
  await io.wait(300)
  await next(io)
  await pick(io, 'Lower back')
  await pick(io, 'A little less')
  await pick(io, 'More tired than usual')
  return next(io)
}

const harold: Story = {
  id: 'harold',
  label: 'Harold · treatment day',
  title: 'Harold’s treatment day',
  route: 'plan',
  chapters: [
    { id: 'arrive', label: 'Arrives' },
    { id: 'answers', label: 'Weekly questions' },
    { id: 'desk', label: 'The desk' },
    { id: 'rooming', label: 'Rooming' },
  ],
  steps: [
    {
      chapter: 'arrive',
      caption: 'Harold is here for treatment 12 of 28. One check-in covers his lab, his treatment and his weekly visit.',
      focus: { side: 'patient', sel: '[data-stage-id="treatment-ring"]' },
      note: 'The count comes from his record. He never types it.',
      hold: 4000,
    },
    {
      chapter: 'arrive',
      caption: 'Before he starts, he can see the machine, why it’s used and what it’s like.',
      focus: { side: 'patient', sel: '[role="dialog"]' },
      note: 'Every stop has a photo and a reason, so nothing in the room is a surprise.',
      act: (io) => io.click('patient', '[data-stage-id="why-treatment"]'),
      hold: 4200,
    },
    {
      chapter: 'arrive',
      caption: 'He taps “I’m here for today”.',
      focus: { side: 'patient', sel: '[data-sync="phone-actions"] > :first-child' },
      act: async (io) => {
        await io.click('patient', '[role="dialog"] button', 'Got it')
        await io.wait(300)
        return next(io)
      },
      hold: 2200,
    },
    {
      chapter: 'answers',
      caption: 'Four short questions, once a week. Pain comes first. He taps 7.',
      focus: { side: 'patient', sel: '[data-stage-id="pain-scale"]' },
      note: 'Every number has words with it, so the number is never the only cue.',
      act: (io) => io.click('patient', 'label:has(input[name="pain"][value="7"])'),
      hold: 3000,
    },
    {
      chapter: 'answers',
      caption: 'Next sends it. Pain 7, up 4 from last week, meets the clinic’s rule, so the desk sees a flag for the nurse.',
      focus: { side: 'clinic', sel: '[data-sync="bennett-flags"]' },
      note: 'Checks flag. People decide. The rule that raised the flag is shown with it.',
      act: next,
      hold: 4500,
    },
    { chapter: 'answers', caption: 'Where it hurts: his lower back.', focus: { side: 'patient', sel: '#phone-main' }, act: (io) => pick(io, 'Lower back'), hold: 2200 },
    {
      chapter: 'answers',
      caption: 'He’s been eating a little less this week.',
      focus: { side: 'clinic', sel: '[data-sync="bennett-flags"]' },
      note: 'The nurse decides about a dietitian visit. Caravan only routes the answer.',
      act: (io) => pick(io, 'A little less'),
      hold: 3800,
    },
    { chapter: 'answers', caption: 'Anything new since last week? He’s more tired than usual.', focus: { side: 'patient', sel: '#phone-main' }, act: (io) => pick(io, 'More tired than usual'), hold: 2200 },
    {
      chapter: 'answers',
      caption: 'He checks his answers and sends them to his care team.',
      focus: { side: 'patient', sel: '[data-sync="day-now"]' },
      note: 'From here his phone shows one thing: what to do right now.',
      act: next,
      hold: 3700,
    },
    { chapter: 'desk', caption: 'At the desk, Dana sees one card for his whole day.', focus: { side: 'clinic', sel: '[data-sync="bennett"]' }, hold: 3100 },
    {
      chapter: 'desk',
      caption: 'His blood is drawn. Dana taps “Lab done”, and his phone moves on.',
      focus: { side: 'patient', sel: '[data-sync="day-now"]' },
      note: 'He never has to come back to the counter to ask what’s next.',
      act: (io) => desk(io, '[data-stage-id="day-step-1"]'),
      hold: 3800,
    },
    { chapter: 'desk', caption: 'Treatment Room 3 is ready. His phone tells him where to go.', focus: { side: 'patient', sel: '[data-sync="day-now"]' }, act: (io) => desk(io, '[data-stage-id="day-step-2"]'), hold: 3000 },
    {
      chapter: 'rooming',
      caption: 'Before he reaches the room, his answers are ready to confirm.',
      focus: { side: 'clinic', sel: '[data-sync="bennett-prerooming"]' },
      note: 'Answers from the phone are confirmed in the room. Weight is always measured there.',
      act: (io) => desk(io, '[data-sync="bennett"] button', 'Pre-rooming'),
      hold: 4400,
    },
    { chapter: 'rooming', caption: 'Dana sends them to the nurse. Harold’s phone says so.', focus: { side: 'patient', sel: '[data-sync="nurse-has"]' }, act: (io) => io.click('clinic', '[data-stage-id="send-to-nurse"]'), hold: 3100 },
    {
      chapter: 'rooming',
      caption: 'Treatment 12 is done. 16 to go.',
      focus: { side: 'patient', sel: '[data-sync="day-now"]' },
      note: 'One check-in, three stops, and no lines.',
      act: async (io) => {
        await closePanel(io)
        return desk(io, '[data-stage-id="day-step-3"]')
      },
      hold: 4500,
    },
  ],
}

const dorothy: Story = {
  id: 'dorothy',
  label: 'Dorothy · return visit',
  title: 'Dorothy checking in on her own',
  route: 'arrival',
  chapters: [
    { id: 'arrive', label: 'Arrives' },
    { id: 'answers', label: 'Her answers' },
    { id: 'help', label: 'Help' },
    { id: 'done', label: 'Checked in' },
  ],
  steps: [
    { chapter: 'arrive', caption: 'Dorothy is here for her 11:00 visit with Dr. Patel. She checks in on her own phone.', focus: { side: 'patient', sel: '#phone-main' }, hold: 3100 },
    {
      chapter: 'arrive',
      caption: 'First she makes the text bigger.',
      focus: { side: 'patient', sel: '#phone-main' },
      note: 'Text size, high contrast and calm motion stay on for her whole visit.',
      act: async (io) => {
        await io.click('patient', '[aria-label="Text size and display"]')
        await io.wait(550)
        await io.click('patient', '[role="dialog"] label', 'Largest')
        await io.wait(850)
        return io.click('patient', '[role="dialog"] button', 'Done')
      },
      hold: 2800,
    },
    { chapter: 'arrive', caption: 'She taps “I’m at the clinic”.', focus: { side: 'patient', sel: '[data-sync="phone-actions"] > :first-child' }, act: next, hold: 2200 },
    { chapter: 'answers', caption: 'Her phone number and address are still right.', focus: { side: 'patient', sel: '#phone-main' }, act: (io) => pick(io, 'Yes, that’s right'), hold: 2300 },
    {
      chapter: 'answers',
      caption: 'Does she know her medicines? “Not really.”',
      focus: { side: 'patient', sel: '#phone-main' },
      note: 'Her answer picks simple words for the next question. Her age never does.',
      act: (io) => pick(io, 'Not really'),
      hold: 4000,
    },
    { chapter: 'answers', caption: 'She brought her pill bottles, so the nurse can go through them with her.', focus: { side: 'clinic', sel: '[data-sync="wallace"]' }, act: (io) => pick(io, 'Yes, I brought them'), hold: 3100 },
    {
      chapter: 'help',
      caption: 'Question 4 asks why she’s here. She isn’t sure what to pick, so she asks for help.',
      focus: { side: 'clinic', sel: '[data-sync="wallace"]' },
      note: 'Help brings a person to her. She never goes back to stand in line.',
      act: (io) => io.click('patient', '[data-tour="help"]'),
      hold: 4200,
    },
    {
      chapter: 'help',
      caption: 'Dana sees it at once and taps “I’m going”. Dorothy’s phone shows who is coming.',
      focus: { side: 'patient', sel: '[role="dialog"]' },
      act: (io) => desk(io, '[data-sync="wallace"] button', 'I’m going'),
      hold: 3600,
    },
    {
      chapter: 'help',
      caption: 'Dana helps at her side, then marks it done. Dorothy is back on question 4 with every answer kept.',
      focus: { side: 'patient', sel: '#phone-main' },
      act: (io) => desk(io, '[data-sync="wallace"] button', 'Mark helped'),
      hold: 3600,
    },
    { chapter: 'done', caption: 'It’s a check-up.', focus: { side: 'patient', sel: '#phone-main' }, act: (io) => pick(io, 'A check-up'), hold: 2000 },
    { chapter: 'done', caption: 'Same insurance card as before.', focus: { side: 'patient', sel: '#phone-main' }, act: (io) => pick(io, 'Yes, same card'), hold: 2000 },
    { chapter: 'done', caption: 'She checks her answers and sends them.', focus: { side: 'patient', sel: '#phone-main' }, act: next, hold: 2500 },
    {
      chapter: 'done',
      caption: 'Checked in. The desk has her answers, and a note for the nurse about her pill bottles.',
      focus: { side: 'clinic', sel: '[data-sync="wallace"]' },
      note: 'Simple words were her choice, so staff can match them when they talk with her.',
      hold: 4500,
    },
  ],
}

const jordan: Story = {
  id: 'jordan',
  label: 'Jordan · nurse',
  title: 'Jordan following the flags',
  route: 'plan',
  clinicAs: 'nurse',
  chapters: [
    { id: 'flags', label: 'Flags' },
    { id: 'rooming', label: 'Rooming' },
    { id: 'queue', label: 'Review queue' },
    { id: 'audit', label: 'Audit log' },
  ],
  steps: [
    { chapter: 'flags', caption: 'Jordan is a nurse. Harold checks in on his phone for his treatment day.', focus: { side: 'patient', sel: '#phone-main' }, act: haroldChecksIn, hold: 1900 },
    {
      chapter: 'flags',
      caption: 'Two flags wait for the nurse, each with the clinic’s rule that raised it.',
      focus: { side: 'clinic', sel: '[data-sync="bennett-flags"]' },
      note: 'Flags never decide anything. They route answers to the right person.',
      hold: 4400,
    },
    {
      chapter: 'rooming',
      caption: 'Pre-rooming shows Harold’s answers, ready to confirm when he reaches the room.',
      focus: { side: 'clinic', sel: '[data-sync="bennett-prerooming"]' },
      act: (io) => desk(io, '[data-sync="bennett"] button', 'Pre-rooming'),
      hold: 3400,
    },
    {
      chapter: 'rooming',
      caption: 'Jordan confirms the pain score with him in the room.',
      focus: { side: 'clinic', sel: '[data-sync="bennett-prerooming"] li' },
      act: (io) => io.click('clinic', '[data-sync="bennett-prerooming"] button', 'Confirm'),
      hold: 3000,
    },
    { chapter: 'rooming', caption: 'Weight is measured in the room, never on the phone.', focus: { side: 'clinic', sel: '[data-sync="bennett-prerooming"] li:has(#weight)' }, hold: 3000 },
    {
      chapter: 'rooming',
      caption: 'Jordan sends the answers to the nurse worklist. Harold’s phone shows that the nurse has them.',
      focus: { side: 'patient', sel: '[data-sync="nurse-has"]' },
      act: (io) => io.click('clinic', '[data-stage-id="send-to-nurse"]'),
      hold: 3400,
    },
    {
      chapter: 'queue',
      caption: 'The review queue holds possible duplicate charts and held import rows. Each one waits for a person.',
      focus: { side: 'clinic', sel: '[aria-label="Queue"]' },
      note: 'Nothing is merged, changed or deleted on its own.',
      act: async (io) => {
        await closePanel(io)
        return io.click('clinic', '[data-tour="nav-review"]')
      },
      hold: 4500,
    },
    {
      chapter: 'queue',
      caption: 'Side by side, close matches are marked. A different spelling is a note, never an error.',
      focus: { side: 'clinic', sel: '[aria-label="Side by side"]' },
      hold: 3700,
    },
    { chapter: 'audit', caption: 'Every decision lands in the audit log: who, what, why and where.', focus: { side: 'clinic', sel: '[aria-label="Audit entries"]' }, act: (io) => io.click('clinic', '[data-tour="nav-audit"]'), hold: 3600 },
    {
      chapter: 'audit',
      caption: 'Including what Jordan just did, signed JN.',
      focus: { side: 'clinic', sel: '[aria-label="Audit entries"] tbody tr:first-child' },
      note: 'Each entry is stored as a FHIR AuditEvent.',
      hold: 4500,
    },
  ],
}

export const STORIES: Record<StoryId, Story> = { harold, dorothy, jordan }

/** The first step of a chapter, or -1. */
export const chapterStart = (story: Story, chapter: string) => story.steps.findIndex((s) => s.chapter === chapter)
