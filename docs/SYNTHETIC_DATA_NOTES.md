# Hack for Hearts synthetic dataset: first look

Source: the organisers' ZIP (https://hackathon.perthai.org/data/strep-a-synthetic.zip), the same content as `perth-ai/hack-for-hearts-data`. Everything is synthetic (Interfuze, CC BY-NC 4.0). Do not use it to describe or rank real places.

Ground rules from the dataset: no diagnosing or triaging patients, and no scoring or ranking communities.

## Shape

- 19 CSV tables plus `data_dictionary.csv`. The PoCT analyser runs are also provided as raw HL7 v2.5 ORU^R30 messages (`gas_poct_hl7_messages.txt`, 6,200 messages).
- **Strep A program** (2023-01 to 2025-12):
  - 8,133 participants, 12,567 visits, 11,509 tests (5,922 PoCT, 5,587 culture), 6,200 analyser runs.
  - 59 communities. 43 are in the program and 38 have a PoCT start date.
- **ARF/RHD register:** 10,394 patients, 7,702 ARF episodes, 7,441 RHD diagnoses, 58,148 echocardiograms, 1,987 surgeries and 568,433 scheduled BPG doses.
- **Links between the two parts are thin:** only 349 participants have a `patient_id`, and only 49 ARF episodes have a `preceding_gas_visit_id`.
- **Final test result:** use `result_2_if_repeat` if it is present, otherwise `result_1`.

## Numbers that support our pitch (swab pair + follow-up tracker)

| What | Number |
|---|---|
| Turnaround: PoCT vs culture | median 0.7 h vs 84 h (p90 1 h vs 113 h) |
| Days from a positive result to treatment | PoCT median 0 days (p90 2) vs culture median 4 days (p90 6) |
| Positive but never treated | 187 after PoCT, 316 after culture |
| Referred for follow-up but follow-up not completed | 1,186 of 3,885 (31%) |
| PoCT tests without a valid final result (invalid, indeterminate or aborted, even after a repeat) | 30 |
| First runs needing a repeat | 278 repeat runs |
| PoCT checked against culture | 1,833 pairs. Agreement: 751 both positive, 995 both negative, 40 PoCT+/culture−, 17 PoCT−/culture+ (about 98% sensitivity, 96% specificity, synthetic) |
| Samples not collected to protocol | 649 |
| BPG prophylaxis doses | 43% missed and 14% late. Only 37% of patient-years reach 80–100% delivery |

## Useful for the demo

- **HL7 import with a dry run:** parse `gas_poct_hl7_messages.txt` and match each message to a visit via `sample_id` (`S003940` → `V003940`). Show repeats, aborted runs and unmatched messages before committing. This is the GIM Suite import pattern.
- **Swab-pair view:** a PoCT test plus its culture result (`lab_culture_result`). Flag discordant pairs for review. Don't judge them clinically.
- **Follow-up worklist:**
  - positives with no treatment row;
  - referrals with `follow_up_completed = No`;
  - invalid results with no repeat.
- **Data-quality panel:** the high-blank columns listed in `data_dictionary.blank_pct`. Examples: `number_of_lesions` 32%, `skin_sample_site` 33%, `treatment_date` 54% (mostly untreated visits).
