# How Caravan maps to an Epic environment

Caravan is a concept on made-up data. It isn't connected to Epic or affiliated with it. This note shows where each part would sit if a clinic already ran on Epic, and what would change before real use. It's general on purpose and doesn't describe any organization's setup.

The first question I'd ask in each area is whether Epic already does it. Some of this may be a matter of setup, not a new app.

*A term marked [verify] is one I haven't confirmed yet.*

## 1. Patient check-in

- **What Caravan does.** Patients answer a few short questions on their own phone. The desk board shows which steps are settled, and someone walks over if the patient asks for help.
- **The Epic workflow.** Checking in ahead of time through the MyChart patient portal, called eCheck-In [verify], or at a kiosk, called Welcome [verify]. At the desk, staff mark the patient as arrived on the day's schedule, which lives in Cadence [verify].
- **What would differ.** Epic would own the schedule and the arrival status. The phone would have to confirm who is holding it before showing anything. The answers would need an agreed place in the chart, and someone to review them.

## 2. Referral intake

- **What Caravan does.** It checks each row of a referral file. Clean rows are ready, and flagged rows wait for a person. The checks are tested code, but the Imports screen still shows sample results.
- **The Epic workflow.** Staff work through referrals from a shared list, called a workqueue [verify]. Outside clinics may also send them through a web portal, called EpicCare Link [verify].
- **What would differ.** Many referrals come as faxes, electronic orders or interface messages, not a tidy spreadsheet. A real version would also need the referring provider, the diagnosis and any authorization, and it would have to notice a referral sent twice.

## 3. Duplicate-chart review

- **What Caravan does.** It scores two records on name, date of birth, phone and insurance ID. A person decides and gives a reason. The scoring is tested code, but the side-by-side screen uses sample data.
- **The Epic workflow.** A master patient index scores possible matches, and trained staff review them. Epic's is called Identity [verify]. Combining two charts is a separate step, called a chart merge [verify].
- **What would differ.** The index would stay the one place that decides who is who, with no second matcher to disagree with it. The desk would flag a pair, and a records team would merge them, because a wrong merge mixes two people's medical histories.

## 4. Registration and insurance checks

- **What Caravan does.** It checks the date of birth, the phone number, and whether coverage ended before the visit. A family name written first or a single legal name gets a note, never an error.
- **The Epic workflow.** Staff confirm the patient's details in Prelude [verify], where coverage is tied to a guarantor account [verify]. Insurance can be checked with the payer electronically, called Real-Time Eligibility [verify].
- **What would differ.** An end date on file isn't proof of coverage. A real check would ask the payer, using the standard 270/271 eligibility transaction. The rules would also have to agree with the registration rules already in place, or staff would get two different answers.

## In all four areas

- **Reading and writing data.** The demo's clinic day is already stored as FHIR R4, and Epic publishes FHIR APIs. Reading is the easier half. Which changes could be written back needs checking one by one [verify].
- **The log.** Caravan's audit log would add to the record system's own log, not replace it.
- **Down days.** The desk would need a way to check people in when either system is down.
