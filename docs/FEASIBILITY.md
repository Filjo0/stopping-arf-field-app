# Strep A surveillance and early warning: feasibility assessment and results

Written 12 December 2026 from the Hack for Hearts synthetic dataset. Every number describes that synthetic data, not a real place.

## The question

When more positive Strep A results come in from a community, is there more infection, or just more testing? The system answers that for each community and region each week, says how sure it is, and says what a person should consider doing. It does not diagnose, triage or rank.

## What the data can support

| Finding from the data | What it means for the build |
|---|---|
| 43 program communities, 3 years, 11,454 valid tests in complete weeks. A community averages 1.7 valid tests a week, and 30% of community-weeks have none. | Weekly counts are too sparse to judge one week at a time. Detection has to add up evidence over weeks. |
| Positivity is statistically constant across communities and months (chi-square per degree of freedom 1.01, p = 0.43). Test counts are close to Poisson (dispersion 1.04). | **The dataset contains no outbreaks.** Real data can measure false signals only. Sensitivity and lead time have to come from simulation, and are labelled as simulated. |
| Positivity depends on the presentation: 48% for skin sores, 30% for sore throat. | Expected positivity must follow the case mix, or a change in who is tested looks like a change in infection. |
| Testing volume follows population (15.3 valid tests per 1,000 people per year) and season. The seasonal swing exists only in tropical regions, north of 20°S (about 1.4x in January to March, 0.6x in July to September). | The expected number of tests is population × a seasonal curve per climate zone. |
| No rainfall, temperature, humidity or flooding data. | Environmental modelling is limited to the calendar. Nothing was invented or bolted on. |
| No record of people with infection who did not present or were not tested. | True burden is **not identifiable**. The system reports positivity among people tested, a floor on detected infections, and a range under stated assumptions. |
| 1,803 samples have both a PoCT and a culture result, sent for culture at the same rate whether PoCT was positive or negative. | PoCT sensitivity (97.7%) and specificity (96.1%) against culture can be estimated without verification bias. |
| Only 49 of 7,702 ARF episodes link to a Strep A visit. | The Strep A to ARF relationship can only be examined by region and month, and is marked experimental. |
| Dataset rule: no scoring or ranking of communities, no diagnosing or triaging patients. | Each unit gets a status with its evidence. Lists are alphabetical. Counts under 5 are hidden by default. |

## Options considered

| Option | Verdict |
|---|---|
| Alarm on the count of positives (threshold or CUSUM) | Rejected as the main method. It cannot tell a testing surge from an outbreak (see results). Kept as the comparison. |
| Monitor positivity only | Robust to testing changes, but silent when testing collapses. |
| Full Bayesian state-space model of latent infection | Rejected. The latent burden is not identifiable from this data, so the extra machinery would produce confident-looking numbers the data cannot support. |
| **Two channels: testing volume and positivity, monitored separately and read together** | **Chosen.** It maps directly onto the question, each part is explainable, and it runs in seconds. |

## How it works

1. **Ingest and check.** Read the tables and the analyser HL7 feed, drop resent messages, reconcile the feed with the test table, and build weekly counts per community by presentation type.
2. **Baseline, from the first two years only.** Expected tests = population × seasonal curve for the climate zone × community rate. Expected positivity = network value for the presentation type × community ratio. Community rates are partially pooled, so a small community is pulled toward the network value.
3. **Two channels, weekly.** A Poisson CUSUM watches testing volume in both directions. A risk-adjusted Bernoulli CUSUM watches whether more tests are positive than the case mix predicts. Thresholds are set by simulation so each channel signals falsely in a given unit about once in 20 years.
4. **Status.** Normal activity; more testing with stable positivity; insufficient surveillance coverage; increasing observed burden (watch level); potential outbreak. Each comes with the probability that positivity is at least 15% above expected, the number of tests needed to settle it, and actions to consider.
5. **Regions.** The same detector runs on pooled regional counts, where there is enough data to detect a doubling.
6. **Forecast.** A seasonal Poisson model gives expected tests and positives for the next three months with 80% ranges.

## Results

### Stress tests (simulated, 12-week scenarios)

Share of simulated runs in which each method raised an outbreak alarm. A single community, 1,500 simulated years each:

| Scenario | Count rule (4-week count > mean + 2 SD) | Count CUSUM | Two-channel: potential outbreak | Two-channel: other label |
|---|---|---|---|---|
| No change (false signals per year) | 60% | 5% | 5% | |
| Testing doubles, infection unchanged | 66% | 38% | **3%** | 48% labelled "more testing" |
| Infection doubles, testing unchanged | 33% | 9% | 14% | 39% reach watch level |
| Infection doubles, extra cases tested | 66% | 37% | 23% | 56% reach watch level |
| Care seeking halves, infection unchanged | 4% | 1% | 1% | 31% labelled "insufficient coverage" |
| Community stops reporting for 8 weeks | 1% | 0% | 1% | 68% labelled "insufficient coverage" |

Whole region:

| Scenario | Count CUSUM | Two-channel: potential outbreak | Median weeks to signal | Two-channel: other label |
|---|---|---|---|---|
| Testing doubles, infection unchanged | 84% | **2%** | | 89% labelled "more testing" |
| Infection doubles, testing unchanged | 28% | 47% | 6 | |
| Infection doubles, extra cases tested | 83% | 64% | 6 | |
| Infection doubles and testing doubles | 98% | 79% | 5 | |
| Infection doubles while care seeking halves | 1% | 18% | 7 | 80% labelled "insufficient coverage" |
| Region stops reporting for 8 weeks | 0% | 1% | | 99% labelled "insufficient coverage" |

What this shows:

- A count-based alarm fires at almost the same rate for a testing surge as for a real outbreak (84% and 83% at region level). It cannot separate them. The two-channel method calls the surge an outbreak 2% of the time.
- When testing falls, count methods go quiet. The two-channel method says coverage is insufficient instead of reporting normal activity.
- The count CUSUM detects more real outbreaks when extra cases get tested, because the rise in volume is itself evidence. The two-channel method gives up that sensitivity to stay robust to testing changes. Its watch level recovers some of it.

### The limit that matters

At the current testing rate, a single community is too small to detect a doubling of infection in 12 weeks: 5% for communities under 3,000 people, 13% for 3,000 to 9,999, 30% for 10,000 or more. No method fixes this, because the information is not in the data.

The system turns this into a planning number. With four times the current testing (about 61 valid tests per 1,000 people per year), the same figures are 18%, 56% and 89%. With eight times, 41%, 86% and 99%. Until then, small communities should be read at region level, and a quiet status in a small community is weak reassurance. The dashboard says so on each community.

### False signals on the real data

The baseline was fitted on 2023 and 2024, then run forward over 50 weeks of 2025 that it had never seen. 3 of 43 communities reached "potential outbreak" (2.1 expected by chance), 2 reached "more testing" and 1 "insufficient coverage". This matches the designed false-signal rate.

### Forecast accuracy on the real data

Rolling-origin backtest, July 2024 to November 2025, one month ahead, monthly positives per community (mean 3.2):

| Model | Mean absolute error | Log score | 80% range covered |
|---|---|---|---|
| Last month | 1.82 | 2.59 | 68% |
| 6-month average | 1.72 | 2.07 | 80% |
| Same month last year | 1.79 | 2.66 | 69% |
| **Seasonal Poisson, partial pooling (used)** | **1.30** | **1.81** | 89% |
| Gradient boosting | 1.46 | 1.89 | 86% |

The simple seasonal model wins, so it is the one used. Its 80% range is slightly wide (89% covered). Forecasting a community the model has never seen, with its whole region held out, gives an error of 1.21 against 1.20.

### Burden

- PoCT positivity corrected for test error: 41.5% (90% interval 40.2 to 42.8), against 42.8% as observed.
- Detected infections: 6.5 per 1,000 people per year. This is a floor. If half of infections are tested the burden is 13; if a tenth, 65. The data does not favour any of these.

### Season and ARF (associations only)

- Testing volume is seasonal in tropical regions only. Positivity is not seasonal (p = 0.90). This is a calendar pattern in synthetic data, not evidence about rainfall.
- By region and month, ARF counts track the number of tests done about as well as the number positive, and do not track positivity. This points to shared drivers of volume, not to a measurable infection-to-ARF effect.
- When ARF notification started in five regions in 2015, recorded ARF there doubled over three years (145 to 288) against 1.19x elsewhere. This is the same ascertainment trap in a different dataset.

## Not done, and why

- **Rainfall, temperature, humidity, flooding:** not in the data.
- **Spatial spread between communities:** no outbreaks in the data to learn it from. Region pooling is the only spatial element.
- **Compartmental (SIR-type) model:** needs transmission parameters the data cannot identify.
- **Real-world validation:** impossible with synthetic data. The simulation assumes an outbreak raises the odds of a positive test; a real outbreak may look different.
- **Stream-specific monitoring** (clinic presentations against screening and outreach): the data has the field, and it would recover sensitivity when extra cases present. Next step.
