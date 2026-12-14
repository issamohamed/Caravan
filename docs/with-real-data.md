# What I'd do with real data

Caravan has only seen made-up patients. Its checks pass their tests, but the problems in those tests were planted to be found. Real records are messier. This is what I'd want in place before trusting it, and what I'd watch for.

## The validation rules I'd want, and why

| Rule | Why | In Caravan today |
|---|---|---|
| Date of birth is there, readable and not in the future | It's one of the strongest fields for telling people apart | Yes |
| Date of birth isn't too far in the past | A wrong century gets through otherwise | No. A birth year of 1850 passes |
| Phone number has the right number of digits | It's how the clinic reaches the patient, and it helps with matching | Yes, for US numbers only |
| Address is real and complete | Mail goes there, and a misspelled street makes matching harder | No |
| Coverage is active on the day of the visit | A card can be fine today and ended by the appointment | Partly. It checks the end date, not the start date |
| The insurer confirms the coverage | The date on file can be wrong | No |
| A new person isn't already on file | A second chart splits a patient's history in two | Yes. It needs more than a matching name |
| The same referral isn't in the file twice, or sent again later | Each copy can turn into an extra call or an extra visit | No. Rows are compared with existing records, not with each other |
| A referral has a reason and a referring provider | Without them, someone has to call and ask | No |
| Numbers shaped like an SSN are hidden in notes | Notes get copied and read by many people | Yes |

Every rule would raise a flag with a plain reason. None would change a record, and none would keep a patient from being seen. I'd go through the list with the people who'd work the flags, and drop any rule nobody acts on.

## How I'd measure success

I'd measure the current process first, for long enough to see a normal month. Without that, there's nothing to compare with, and I wouldn't promise a number. Then I'd run the checks quietly next to the existing process before anyone relied on them.

| What I'd want | How I'd count it | What could fool me |
|---|---|---|
| Fewer retyped referrals | Share of referrals saved with nothing typed by hand | Rows that save quickly and get corrected later |
| Fewer duplicate charts | New charts later confirmed as duplicates, per 1,000 new charts | Duplicates can take months to surface, so recent months always look good |
| Less desk time per check-in | Median minutes of staff time per check-in, for each visit type | Work that moved to the patient or a coworker instead of going away |
| Insurance problems found in time | Share found by check-in instead of after the visit | Checking more often finds more problems, so the total can rise at first |
| Flags worth reading | Share of flags a person agreed with, plus a hand check of rows with no flag | The first number says nothing about what was missed |
| Works for every patient | Phone check-ins finished and help requests, by age group and language | A good average can hide a group that's doing worse |

The number of flags isn't on the list. More flags isn't a better result.

## What could go wrong

### Two people flagged as one

Twins share a birthday and often a phone and a plan. A father and son can share a name, a phone and a plan. Two strangers can share a common name and a birthday. Caravan flags all three today. Asking a person is the right outcome, but if most flags turn out to be nothing, people stop reading them and click through. That's how two patients end up in one chart, with one person's allergies on the other's record.

I'd set the scoring using pairs that staff have already decided on. I'd also remember when someone says "not the same person", so the same pair doesn't come back every visit, and I'd leave merging to a records team.

### A name treated as an error

Family name first, one legal name, two last names, accents, and spellings that differ between documents are all normal. Caravan keeps names as entered and never holds a row because of one. With real data, the problem could come back from a connected system that insists on a last name or drops accents. Then someone types a placeholder to get past the screen, and that creates the next duplicate.

The list of spelling variants is also short and written by hand, so it knows some names better than others. Caravan misses a nickname like Bob for Robert, or a new last name, when the only other match is the birthday. I'd check whether people with some kinds of names get flagged, or missed, more than others.

### Too much hidden in notes

The masking only looks at the shape of a number. Nine or more digits in a row are hidden. That covers an SSN, but also a provider's 10-digit ID, some authorization numbers, and a phone or fax number typed without dashes. Those are often the reason the note was written. Caravan doesn't keep the original, so someone would have to go back to the referral to find it.

I'd look at the word before the number, such as "fax" or "auth", before hiding it. I'd also count how often people have to go back to the original.

### Too little hidden in notes

An 8-digit record number gets through today, and so does an SSN typed with an unusual dash. Names and birthdays in a note aren't touched at all. Masking lowers the risk. It doesn't make a note safe to share.

### "Ready" read as "correct"

A row marked ready passed the checks that exist. It can still be wrong. I'd have someone look over a small sample of ready rows every week.

## What would need privacy and security review first

Before any real patient information (PHI) touched this, I'd want privacy, security and compliance to go through it. This is the list I'd bring them. It doesn't replace their review.

- **Where the data lives.** Today everything stays in the browser and there's no server. Real use needs hosting approved for PHI, encryption, and signed agreements with every vendor involved.
- **Who can see what.** Caravan has no sign-in. It would need real accounts, roles, a timeout, and access limited to what each job needs.
- **Whether it's really the patient.** The phone shows a name, medicines and an insurance card. A link can be forwarded or opened on a shared phone, so it needs an identity check and an expiry.
- **What other people can see.** The desk board puts names and flags on a screen near a public counter.
- **Notes and photos.** Referral notes, typed answers and card photos can hold anything. Someone has to decide where they're stored, for how long, and who can open them.
- **Read aloud and voice.** Read aloud uses the browser's own voice, and some browsers do that work on an outside server. Voice input is simulated today, and a real version raises the same question.
- **The audit log.** It holds names and typed reasons, so it needs the same protection as a chart, plus a way to show nobody edited it.
- **The connection to the record system.** It should read and write only what each screen needs, and be tested on a copy with made-up patients first.
- **Testing and tuning.** Real records should never be copied to a laptop, a test system, a screenshot or this repo. Setting the matching scores with real pairs would have to happen inside an approved environment.
- **When something goes wrong.** Who gets told, who can turn it off, and how the desk checks people in that day.
