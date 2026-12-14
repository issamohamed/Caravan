# Caravan

**The passenger seat of care.** A concept check-in system in two parts: a phone check-in that patients can actually get through, and a front desk app that shows what still needs a person.

**Reading the code?** Start with [`app/src/checks`](app/src/checks), the tested rules behind the flags on the desk board.

![A patient's phone next to the front desk app. The patient reports pain 7 of 10, and a flag for the nurse appears on their card at the desk.](docs/screenshots/both-sides.jpg)

*Both apps side by side. The patient's pain score travels to the desk and raises a flag for the nurse, with the rule that raised it.*

> All data here is made up. There are no real patients, and this isn't connected to any clinic or health record system.

## The checks

This is the part I'd look at first. Each check is a small function that reads a record and returns flags with a plain reason. None of them change anything.

| Check | What it looks for |
|---|---|
| [Duplicates](app/src/checks/duplicates.ts) | Two records that may be one person, scored on name, date of birth, phone and insurance ID. A shared name alone is never enough |
| [Names](app/src/checks/names.ts) | Spelling variants, initials and name order. These count as close, never as errors |
| [Dates](app/src/checks/dates.ts) | A date of birth that's blank, unreadable or in the future, and coverage that ended before the visit |
| [Phone numbers](app/src/checks/phone.ts) | Missing or extra digits |
| [Masking](app/src/checks/masking.ts) | Numbers shaped like an SSN or another ID, hidden in referral notes |
| [Treatment day](app/src/checks/treatment.ts) | Answers a nurse should see, such as pain of 7 or more. The limits are sample values |

The tests sit next to each file. There's also a [messy referral file](app/fixtures/referrals/referrals_week43.csv) with problems planted in it, and a [list of the flags it should raise](app/fixtures/referrals/referrals_week43.expected.json).

## The case study

The case study covers the five problems, before and after screens, the rules the build keeps and how I'd measure it. It's a page on the site, so [run the site](#try-it) and open `/case-study/`. To read it here, the text is in [CaseStudy.tsx](app/src/site/CaseStudy.tsx).

## Why I made this

I work in clinic operations in the healthcare industry, and I wanted to bring my own twist to medical intake. The way information moves on the backend, to the care team providers who need it, is dated: it gets asked for, written down, retyped and checked again, often while the patient waits.

Caravan is my take on how that could work instead. It goes after five problems:

| The problem | What Caravan does |
|---|---|
| Many older patients avoid check-in kiosks and line up at the desk | Check-in runs on their own phone, one question at a time. If they get stuck, someone from the desk comes to them |
| Referrals are retyped by hand | The file is read as it comes and every row is checked, so staff only touch the rows that need them |
| A name spelled two ways becomes two charts | Names are compared with spelling variants and name order in mind, and a person decides |
| Expired insurance is found after the visit | It shows up as a flag while the patient is still at the desk |
| The desk repeats the same steps all day | Some steps are settled before the patient arrives, and number keys mark the rest |

## For the front desk

### Desk board

Everything about one check-in on one screen. Amina has finished four of six steps, two of them before arriving. Her insurance card has expired, and she may have a second chart, so both are flagged with a next step.

![Desk board: Amina Warsame's check-in with six steps, an expired insurance card to fix, and a panel of checks marked held, review, note and passed](docs/screenshots/desk-board.jpg)

### Imports

A week of referrals in one file. Each column is matched to a standard health record field, then every row is checked: a blank date of birth, a birthday in the future, a phone number missing a digit, a number shaped like an SSN in a note. Sixteen of 24 rows are ready to save. The flagged ones wait for a person.

![Imports: six spreadsheet columns matched to record fields, and a table of rows marked held, review, note or ready, each with what the check found](docs/screenshots/imports.jpg)

### Review queue

Is "Amina Warsame Abdi" the same person as "Aamina Warsame"? An exact name match would say no and create a second chart. Caravan lays the two records side by side, shows what matches, and leaves the decision to a person, who has to give a reason.

![Review queue: two records compared field by field, with name and address marked close and date of birth, phone, insurance ID and sex marked same](docs/screenshots/review-queue.jpg)

### Question sets

The clinic writes what the phone asks. Every question has a simple and a medical wording, with a live reading level, a preview and a version history.

![Question sets: each question in simple words and medical terms with its reading grade, what each answer leads to, a phone preview and the change history](docs/screenshots/question-sets.jpg)

### Insights

Where patients stop, which questions need help, and whether the wording rule treats every age group fairly. The figures are samples that show what the page would answer.

![Insights: a check-in funnel, help requests by question, and the share of each age group that chose medical or simple wording](docs/screenshots/insights.jpg)

### Audit log

Who did what, when and why. Automatic checks are logged right next to the people.

![Audit log: a table of the day's entries with time, type, what happened, who did it, the reason given and where](docs/screenshots/audit-log.jpg)

## For patients

<p>
  <img src="app/public/shots/patient-brought.jpg" width="24%" alt="Phone screen in simple words, asking if the patient brought their pill bottles or a list">
  <img src="app/public/shots/patient-medlist.jpg" width="24%" alt="Phone screen in medical terms, with a medication list to review">
  <img src="app/public/shots/patient-treatment.jpg" width="24%" alt="Phone screen with a photo of a radiation treatment machine, why it is used and what it is like">
  <img src="app/public/shots/patient-help.jpg" width="24%" alt="Phone screen saying help is on the way and to stay where you are">
</p>

- **The wording follows the patient's answers, never their age.** The first two screens are the same question, for someone who doesn't know their medicine names and someone who does. Anyone can switch on any question.
- **Steps are explained.** Photos show what happens, why it's done and what it's like.
- **Help comes to the patient.** Nobody is sent back to stand in line, and checking in at the desk is always an option.
- **It's built for different eyes, ears and hands.** Large text, high contrast, calm motion, read aloud and big buttons.

## Rules it keeps

1. Checks flag, and people decide. Nothing is merged, changed or deleted on its own.
2. Decisions on records need a reason, and they go in the log.
3. An unfamiliar name is never treated as a mistake.
4. Numbers that look like an SSN are masked in notes.

## Try it

**Without installing anything:** download this repo and open `demo/index.html`. It links to 25 screens, and each one opens the full working app.

**The whole site,** including both apps side by side (needs Node 22.12 or newer):

```bash
cd app
npm install
npm run dev
```

Then open `/stage/` and press Play to watch a patient's visit run through both apps.

## What's working and what's staged

**Working**
- The desk board runs on a made-up clinic day with 54 patients, stored as FHIR R4, the standard format for health records. Most patients come from [Synthea](https://github.com/synthetichealth/synthea), a synthetic patient generator.
- The desk board's flags come from tested code. A deliberately messy referral file checks that it finds exactly the problems planted in it.
- Both apps update each other when they're side by side in one browser.

**Staged for the demo**
- There's no server yet, so nothing is saved or sent anywhere.
- Imports, the review queue, question sets, the audit log and Insights run on sample data written by hand.
- Card scanning, the camera and voice input are simulated.
- Editing a question doesn't change the patient app yet.

## Going further

- [How Caravan maps to an Epic environment](docs/epic-mapping.md): where each part would sit, and what would differ in production.
- [What I'd do with real data](docs/with-real-data.md): the rules I'd want, how I'd measure success, what could go wrong, and what needs a privacy and security review first.

## Built with

React, TypeScript, Tailwind CSS, Motion, Radix and Vite. Tested with Vitest, Playwright and axe for accessibility.

Photos are CC0, with sources in [the photo credits](app/src/mobile/photos/CREDITS.md).
