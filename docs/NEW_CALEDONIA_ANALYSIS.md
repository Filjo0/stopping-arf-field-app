# New Caledonia RHD school screening: data analysis

**Source:** data.gouv.nc, dataset `depistage_crc`, published by ASSNC (Agence Sanitaire et Sociale de la Nouvelle-Calédonie), Licence Ouverte v2.0. It holds 63,136 child records, one row per child screened, from 2008 to 2021. The metadata was last modified on 2025-11-25.

**Files:** `data/nc/depistage_crc.csv`, plus three PDFs: the variable dictionary, the data-recording procedure and the programme specification.

## How the programme works
1. **School lists.** Lists from the education department pre-fill the admin part of each report: name, date of birth, sex and class.
2. **Parental consent.** Forms go home with the children, teachers collect them, and the screening team picks them up on the day.
3. **Echo 1 at school.** A cardiologist or sonographer does the scan, and an assistant records the result as a coded value from 1 to 6. Entry is either into a Microsoft Access database on a laptop or on paper.
4. **Recall.** Abnormal results are flagged `a_revoir`, meaning "to be seen again".
5. **Echo 2.** A cardiologist does the confirmation scan and fills in a paper form, which is posted or hand-carried back to ASSNC and re-keyed by a dedicated staff member.
6. **Routing.** Confirmed RHD goes to the RAA follow-up platform, and borderline cases go to a separate borderline database.

**Pain points stated in the procedure document itself (PRC-001):**
- No wifi during screening campaigns. Data syncs to ASSNC once a week, with a nightly copy to a password-protected USB key.
- Confirmation results are written on paper and re-entered by hand.
- No log of who logged in or changed what ("Il n'y a pas de journalisation").
- Data integrity checks are done by the programme lead with no written procedure.
- QC is a daily check at the end of each screening day, a check at year end, and random spot checks in between.
- All coded values, no free text ("aucun champ libre"). That is a good practice worth copying.

## Funnel (all years)
| Step | n |
|---|---|
| Children listed | 63,136 |
| Screened (echo 1 result recorded) | 57,131 (90%) |
| Absent on the day | about 3,180 (5.0%) |
| Consent form not returned | about 2,190 (3.5%) |
| Parent refused | about 750 |
| Child refused | about 120 |
| Flagged for recall (2012 onwards; not recorded 2008–11) | 1,825 |
| Confirmed RHD (`CRC avérée`) | 346 |
| Borderline RHD (`CRC limite`) | 356 |
| Did not attend the confirmation scan | 247 |

- **Detection:** 1.2–1.5% of screened children each year were confirmed or borderline (2.2% in 2019). This is roughly 4 times what the register knew about before screening started (0.3% in 2012).
- **Missed confirmation scans:** 82, 57 and 56 children missed the scan in 2009, 2010 and 2011, then 0 from 2018 onwards. Once the process tightened, follow-up loss fell to zero.
- **2021:** only 3,173 children were screened and there are no confirmation results yet, so 2021 is incomplete.

## Where cases are
Confirmed or borderline cases as a share of children screened, all years:
- **Loyalty Islands:** 2.2%
- **North:** 1.3%
- **South:** 1.2%

Communes with at least 300 children screened and the highest rates:

| Commune | Province | Rate |
|---|---|---|
| Bouloupari | South | 4.0% |
| Ouvéa | Loyalty Islands | 2.8% |
| Thio | South | 2.8% |
| Pouébo | North | 2.5% |
| Lifou | Loyalty Islands | 2.5% |
| Hienghène | North | 2.3% |
| Canala | North | 2.0% |

Small numbers apply here. Bouloupari's rate rests on 13 cases, so treat these as signals rather than rankings.

## Screening vs confirmation
This pairing is the same structure as point-of-care test vs lab culture in SToPPING ARF. "Share confirmed" means confirmed or borderline RHD on echo 2.

| Echo 1 class | Recalled and confirmed | Share confirmed |
|---|---|---|
| 2: isolated pathological mitral regurgitation | about 950 | **43%** |
| 3: aortic regurgitation, with or without other findings | about 314 | **36%** |
| 4: other anomaly | about 473 | **7%** (mostly congenital, 319 cases) |

- So the first screen is deliberately sensitive, and most children recalled are not confirmed. That is the same trade-off the Liat-vs-culture trial is measuring.
- 52 recalled children never attended the confirmation scan.
- 26 recalled children have no confirmation result recorded at all.

## Time between echo 1 and echo 2
Both dates are recorded for only 99 children. For those, the median gap is 26 days (25th–75th percentile 17–60 days; 90th percentile 80 days; longest 152 days). The confirmation date is mostly missing, so turnaround time can't be monitored from this data, which is itself a finding.

## Data-quality issues found
- **Mixed coding:** `cl_echo2` holds both `1` and `1.0` style values (98 records). This suggests two entry paths or a database migration.
- **Possible missed recalls:** 157 children had an abnormal echo 1 (class 2, 3 or 4) but were not flagged for recall. Each one is either a missed recall or an undocumented clinical decision.
- **Contradictions:**
  - 13 records have a confirmation result without a recall flag.
  - 13 records have a screening result even though the child is also marked absent or as having refused.
- **Missing province:** 19,018 rows have province `NR` ("not recorded", mainly the early years) and 3,173 have a blank province label.
- **Missing age:** 133 rows have age 0, meaning age was not recorded, as documented for 2008–2012.

Every one of these is a rule an app could enforce at the point of entry.

## Lessons for the SToPPING ARF partner app
1. Pre-fill each child's record from a list before testing, the same "electronic order first" lesson as the Flinders program.
2. Use coded values only, with the meaning of each code shown in the interface (copy ASSNC's "no free text" rule).
3. Capture the second test (lab culture) electronically. Paper forms that are posted back and re-typed are where data gets lost.
4. Recall worklist: anyone with an abnormal or positive result and no follow-up gets a row, plus a "did not attend" status. This is the 157 + 52 problem.
5. Keep an audit log and validate on entry, which removes the contradictions above.
6. Record dates at every step so turnaround time can be measured.
7. Offline sync built in, instead of copying to a USB key every night.
