# Brief: "Clinic view" tab with a care-pathway funnel

A build brief for the local Qwen model (or anyone). It adds one tab to Matthew's surveillance dashboard. Paste this whole file as the task.

## Context

- The code is Matthew's, on branch `GAS-Early-Warning-&-Disease-Intelligence`. Work on a new branch made from it, called `clinic-view`.
- `surveillance/run.py` builds a `results` dict, writes `surveillance/out/results.json`, and embeds it into `surveillance/dashboard_template.html` to make one offline file, `surveillance/out/dashboard.html`.
- The template already has helpers: `$`, `el(tag, attrs, ...kids)`, `chart(host, options)`, `fmtMonth`, and a `TABS` array of `[key, label, renderFn]`. Each tab is a `<section id="tab-KEY" class="hide">`. Reuse these; add no libraries.
- Data: CSVs in `strep-a-synthetic/data/`. Definitions follow `docs/DATA_MODEL.md` on `main`.

## Who it's for

A clinic or ACCHO manager. They want to know, for their community and month: how many visits there were (and how many distinct people), how many were tested, how many were positive, how many got treated, and how fast. Plain English, no statistics.

## What to build

### 1. `surveillance/gas_surveillance/pathway.py`

A function `build(data_dir) -> dict` using pandas only. Join `gas_visits`, `gas_tests`, `gas_treatment`, `gas_outcomes` on `visit_id`, and `communities` for names and regions.

For every community (alphabetical by name) and every month from 2023-01 to 2025-12, by `visit_date`, count these steps:

| Step | Rule |
|---|---|
| presented | every visit (also report `people`: distinct `participant_id`, since one person can visit several times) |
| tested | visit has a row in `gas_tests` |
| valid | final result is `Strep A detected` or `Strep A not detected`. Final result = `result_2_if_repeat` if not blank, else `result_1` |
| positive | final result `Strep A detected` |
| treated | positive and `treated_for_gas_skin_infection` = `Yes` |
| referred | `referred_for_follow_up` = `Yes`, among ALL visits (1,191 referrals are not positives, so this is a separate pathway, not a step after "treated") |
| followed_up | referred and `follow_up_completed` = `Yes` |

Also per community-month:

- `median_hours_poct` and `median_hours_culture`: median `result_turnaround_hours`, split by `test_type` (`PoCT` and `Laboratory culture`).
- `median_days_visit_to_treat`: median `days_to_treatment` for treated positives. The data dictionary defines this as days from VISIT to treatment, not from result; label it that way.
- `poct_live`: the month is on or after the community's `poct_start_date`.

Provide the same numbers split by presentation: `skin` (`diagnosis` = `GAS impetigo`) and `throat` (`GAS Pharyngitis`), plus `all`. Also provide a region total (sum of its communities) and a network total.

Return `{"months": [...], "communities": [{"id", "name", "region", "poct_start", "by": {"all": {...}, "skin": {...}, "throat": {...}}}], "regions": [...], "network": {...}}`. Each step is a list with one number per month.

In `run.py`, add `results["pathway"] = pathway.build(args.data)` before the JSON is written.

### 2. A "Clinic view" tab, first in `TABS`

- **Pickers:** community or region (alphabetical, never sorted by any number), presentation (all, skin, throat), and period (one month, last 3 months, last 12 months). Default: the first community, all presentations, last 3 complete months (September to November 2025). The data ends on 15 December 2025, so mark December 2025 as "partial month" wherever it appears. Compute months directly from `visit_date`, not from weekly totals.
- **Funnel:** horizontal bars, one per step, in order: presented, tested, valid result, positive, treated. Beside it, a separate two-step pathway starting from all visits: referred, follow-up completed. Do not draw it under "treated". Each bar shows its count and its share of the step before. Label the drops in words about records, not people: "12 positive visits with no treatment recorded", "4 referrals with follow-up completion not recorded". Never say someone missed care.
- **Speed:** three tiles: point-of-care result (median hours), culture result (median hours), days from visit to treatment (median, treated positives). Say "before point-of-care started" or "since point-of-care started" for the period shown.
- **Trend:** a monthly line chart (use `chart`) of tests, positives and treated, with November to April shaded as the wet season.
- **Small numbers:** any count from 1 to 4 shows as "<5" and its bar is drawn at a fixed small width. Keep a toggle to show them, as the other tabs do.
- **Read-out:** 3 to 5 plain-English sentences built from the numbers on screen by a template function in JavaScript (no AI needed for it to work). Example: "From September to November 2025 Boab Hill Clinic recorded 41 visits by 33 people with sores or sore throats. 38 were tested and 15 were positive. 13 positive visits have treatment recorded, most on the day of the visit. 2 positive visits have no treatment recorded, and 4 referrals have no completed follow-up recorded." Strengths-based wording; never compare with other communities.
- **Optional AI draft:** a button "Draft with local AI" that POSTs the same numbers (as JSON) to `http://127.0.0.1:18089/v1/chat/completions` with temperature 0, asking for 3 to 5 sentences that use only those numbers. If the request fails, keep the template text and say the AI is offline.
- **Approval:** under the read-out, an editable text box, an "Approved by" field (role, never a patient name) and an Approve button. Save `{scope, period, numbers, draft, final_text, approved_by, approved_at}` to `localStorage`, show "Approved by X at time", and add a "Download approvals" button that saves all of them as one JSON file. This is the audit trail for "where a person says yes".
- **Caption:** "Synthetic data. Locations and communities are invented."

## Rules

- Synthetic data only. No diagnosis, triage or treatment advice.
- No ranking: lists are alphabetical, and a community is only compared with its own past.
- The AI never computes numbers; it only rewrites numbers it is given, and a person approves the text.
- Keep the dashboard one offline file. Don't break the existing tabs.

## Checks (whole network, all presentations, all 36 months)

| Step | Expected |
|---|---|
| presented | 12,567 (8,133 people) |
| tested | 11,509 |
| valid | 11,479 |
| positive | 4,885 |
| treated | 4,382 |
| referred | 3,885 |
| followed_up | 2,699 |

Add a test in `surveillance/tests/` that asserts these totals. Then run `python surveillance/run.py --quick`, open `surveillance/out/dashboard.html`, and check the tab in a browser.
