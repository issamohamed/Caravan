# The Tableau dashboard, step by step

Five charts on how check-in is going, made from sample data. Open [`caravan-check-ins.twbx`](caravan-check-ins.twbx) in Tableau Public (2026.3 or newer). The data is packed inside, so it's one file.

> The data is made up. I typed in how much faster check-in gets, so the dashboard shows what it could answer. It doesn't prove that Caravan works.

Checked in Tableau Public 2026.3: it opens, and the numbers on the charts match the SQL.

## How the data gets there

1. **Events become tables.** [`data/`](data) holds one row for each check-in, each step on the phone, each help request and each referral row. Those are the four `fact_` tables. The `dim_` tables hold the words they point to, such as the age group or the question. There are no names.
2. **SQL joins the tables.** The three numbered files in [`sql/`](sql) swap the codes for words and save the results in [`extracts/`](extracts). The workbook holds the same rows as Tableau extracts (`.hyper` files), because Tableau Public only opens workbooks that use them.
3. **Tableau counts and draws.** It does the adding and averaging itself, so a filter updates every number.
4. **SQL checks Tableau.** Each `check_` file works out one chart's numbers without Tableau. If the two disagree, something is wrong. The Insights page in the clinic app shows these same results.

To make the data again, run `npm run analytics` in `app/`. It writes the tables, prints every chart's numbers and updates the Insights page. It doesn't change the workbook.

## The charts

A chart in Tableau is mostly four choices: what goes on Rows, on Columns, on Color, and what to filter.

### Where patients stop

**Asks:** at which step do people give up?

| Rows | Columns |
|---|---|
| Step | Sum of Got through |

`Got through` is 1 if the person got past the step and 0 if they left there. Adding it up counts the people. Someone who takes no medicines skips question 3, and that still counts as getting through.

**Look for:** the biggest drop between two bars. Here it's 27 people at the medicine follow-up.

### Help requests by question

**Asks:** which question confuses people, and did rewording it help?

| Rows | Columns | Color | Filter |
|---|---|---|---|
| Step, then Question version | Help requests per 100 | Question version | Versions 3 and 4 |

The formula is `100 * SUM([Help requests]) / SUM([Was shown])`.

**Why a rate:** version 3 was live for 12 clinic days and version 4 for 6. Plain counts would make version 4 look better just because fewer people saw it.

**Look for:** question 5 fell from 10.1 to 1.9. That's 19 requests and then 2. Small counts move around by chance, so I'd want more weeks before calling it fixed.

### Check-in time by hour

**Asks:** when is check-in slow, and is it faster now?

| Rows | Columns | Color |
|---|---|---|
| Median of Minutes to check in | Arrival hour | Period |

**Why the median:** it's the middle check-in. A few very long ones pull an average up, but not the median.

**Why every check-in counts, not only the phone ones:** people who pick the phone may be quicker anyway. Leaving the desk out would flatter the result.

### What the referral checks found

**Asks:** how many referral rows need a person?

| Rows | Columns | Color | Sort |
|---|---|---|---|
| Check result | Sum of Referral rows | Who acts | Most rows first |

**Look for:** gray rows can be saved as they are. Pink rows wait for someone.

### Fairness check by age group

**Asks:** is any age group doing worse than the rest?

| Rows | Columns | Filter |
|---|---|---|
| Age group | Average of Chose medical terms, Finished on the phone, and Asked for help | Phone only |

**The trick:** each of those fields is 1 for yes and 0 for no. The average of ones and zeros is the share who said yes, so no formula is needed.

**Look for:** people 80 and older finish less often and ask for help more. Age never sets the wording, and this chart is how you'd notice if it started to matter.

### The four numbers on top

Phone check-ins started, the share who finished, the share who asked for help, and the median minutes now and before. The medians use a formula like `MEDIAN(IF [Period] = 'Before' THEN [Minutes to check in] END)`.

## Good first changes

1. Drag **Visit type** to Filters on the check-in time chart, then right-click it and pick Show Filter.
2. Put **Age group** on Color in "Where patients stop".
3. Change the median to an average, and see which hours move the most.
