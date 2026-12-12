# StreapAhead | What each tab does

[Open the temporary test site](https://filjo0.github.io/stopping-arf-field-app/) · [Read the presentation script](STREAPAHEAD_PITCH.md)

Everything here describes invented communities and synthetic records. A signal is a reason for a service to review its data. No screen diagnoses a person or assesses individual risk.

## 1. Explore & plan

**Question** — How busy is the service, and what should we prepare?

Start with Australia. Select a state and then a community on the map, or use search. The period selector changes the totals. **Why am I seeing this?** explains what counts as a result or an open follow-up. **Compare periods** compares two complete months for the same area. For a walkthrough, search for **Emu Flat**, then choose **View clinic report** or **Investigate signal**. Register-only communities do not have a Strep A testing report.

| Control | What to do | How to interpret it |
|---|---|---|
| Seasonal planning | At network level, expand the monthly chart. Compare February at 1.43 times the annual average with August at 0.61. | The model estimates about 2.3 times as many tests in February across 24 tropical communities. The network positivity test found no clear seasonal pattern (p = 0.901). No weather measurements are available. |
| Evaluate an intervention | Select a recorded programme, outcome and time window. Expand the comparison periods. | The service compares available months with the same calendar months one year earlier. Check the eligible comparison group and missing months. This differs from the rollout study in Clinic & impact. |
| Plan Nov 2025 | Adjust the share of point-of-care tests, repeats and buffer. Look at the cartridge total. | A historical planning exercise from the 31 October 2025 cutoff. The assumptions are editable. Sparse data can prevent an estimate. |
| Quiet & quality | Check which areas have less testing than expected and which rules flagged records. | Check reporting or supply interruptions before drawing conclusions about infection. A flag alone cannot establish an error. |
| Counts | Compare test and positive-result volumes. Select a month on the chart. | More testing can produce more positives even if the proportion positive stays stable. |
| Positivity | Check the percentage of valid tests that were positive. | This proportion describes tested samples. It cannot establish prevalence in the whole community. |
| Compare years | Overlay each year for the same area. Switch between tests, positives and positivity. | Missing or suppressed values should never be interpreted as zero. |

## 2. Clinic & impact

**Question** — What happened after a visit, and what changed after rapid testing began?

### Clinic view

Select **NT Region A**, **Last 3 complete months**, **All presentations**. The report covers September–November 2025. Data extend to 15 December, so the last month is partial. The clinic and map calendars differ. Follow the area across screens and check the dates before comparing numbers.

| Display | Meaning in the opening example |
|---|---|
| Visits and people | 202 visits by 200 distinct people. Repeat visits count once per visit. |
| Valid results | 180 visits had valid test results. |
| Positivity | 70 of 180 were positive, about 39%. Use the method split to examine rapid testing and culture separately. |
| Treatment | Treatment was recorded for 63 of 70 positive visits. The other seven have no treatment recorded. |
| Same day | 44 of all 70 positive visits, about 63%, had treatment recorded on the day of the visit. |
| Follow-up | Referrals form a separate branch. A referral can occur without a positive result. |

**Review read-out** jumps to the editable draft. Changing area, period, presentation or masking keeps drafts separate for the current browser tab. **Download PDF** produces an internal report with approval or draft status. **Print one-page summary** opens the print dialog. **Export CSV** exports monthly aggregate figures. These internal documents differ from the approved community file.

### Did rapid testing help?

Start with September 2023. Six early adopters moved from 10/35 to 38/59 same-day treatments among positive visits. The 23 later adopters moved from 68/190 to 69/207 over the same months. Subtracting the two changes gives **+38.3 percentage points**. This analysis pools communities independently of the selected clinic.

Select another rollout month. Twelve of 13 eligible groups had a positive difference in changes. The groups share comparison communities, so these are not independent experiments. The ARF card explains why these data cannot establish an effect on rheumatic fever.

## 3. Early warning

**Question** — Is positivity unusual, has testing changed, or is the evidence too thin?

| Screen | What to try | What to say |
|---|---|---|
| Map | Select a community or region and change the week. Inspect its evidence. | Compare testing activity and positivity with expectations. Low coverage limits what we can conclude. |
| How it works / Does it work? | Play a testing surge and then a scenario with rising positivity. | The simulation lets us see what each detector does when the underlying change is known. |
| Evidence and methods → How well it works | Select the regional testing surge, then switch to a single community. | The regional count alarm fired in 84% of simulated surges versus 2.4% for the two-channel approach. These are false alarm rates for that scenario. They are not general accuracy figures. |
| Burden and limits | Look at observed positivity, the seasonal curves and ARF linkage. | Testing covers a selected population. Only 49 of 7,702 ARF episodes link to a visit. Neither rainfall effects nor ARF prevention can be inferred. |
| Data quality | Inspect ingestion checks and the baseline model. | An unresolved instrument run can have a valid laboratory fallback. Check the definition and reporting window before comparing totals. |

The standalone offline report also includes **Early warning**, **Scenario test**, **How well it works**, **Burden and limits** and **Data quality** after the first two clinic tabs. The integrated app groups these functions in the dedicated warning workspace.

## 4. Approved summaries

**Question** — What exactly has the service reviewed for community use?

1. In **Clinic view**, enable **Hide counts under 5** and choose **Review read-out**.
2. Set the audience to **Community summary**. Check the scope, period, numbers, tone and any potentially identifying text. Masking cannot review free text.
3. Enter a reviewer role and choose **Approve** only if the wording is ready. Approvals are local prototype records.
4. Choose **Preview community summary** to read the approved wording without moving a file. If you edit the text, review and approve the new version.
5. For another device, download the approved community file and open it under **Approved summaries**. Keep the internal audit log within the service. The prototype cannot authenticate an imported file.

## Navigation and troubleshooting

- **Start guided demo** walks through six scenes. Use Back, Next and Exit. It does not approve or transmit anything.
- **Share this view** copies a link to the selected workspace and filters. It excludes typed drafts, local approvals, uploaded files and supply assumptions. Send the public URL to external testers. A localhost link only works on the machine running the server.
- **Reset view** returns to the network overview. Drafts and approvals remain on the device.
- The public site has precomputed interventions. Custom start dates and optional local AI drafting require the local app. Keep real records out of both versions.
