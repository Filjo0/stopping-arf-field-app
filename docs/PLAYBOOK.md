# Hack for Hearts – Team Playbook

> Snapshot of the team doc as of 10 Dec 2026. The live, editable version is https://claude.ai/artifact/4DYqrXTGNSbAjNWs4Lw9JN. Edit there, then re-export here.

## At a glance

We build a partner app for field teams doing Strep A testing in remote communities, live in about 5 hours on Saturday 12 December 2026.

| Item | Detail |
| --- | --- |
| Event | Hack for Hearts / SToPPING ARF Hackathon, AI Disrupt Summit 2026 |
| Where | Curtin Bentley, Library Building 105, Room 105.434A |
| When | Teams form 10:05 · build through lunch · demos from 15:20 · awards 16:45 |
| Challenge | Field teams test for Strep A in remote communities. "Your challenge: build the partner app to that work" (challenge video). Full brief on the day. |
| Given on the day | Synthetic dataset (no real patient data; in our repo under strep-a-synthetic/), a problem framing, AI tools |
| Must bring | Laptop + paid AI subscription (mandatory), charger, water bottle |
| Prizes | People's Choice (audience vote) · Judges' Choice: entrepreneurship coaching, grant help, "the app, for real" |
| Judges | Prof Ray Mahoney (CSIRO and UQ, trial lead, also mentors in the room) · Mario D'Orazio (Chair, Heart Foundation) · Alex Jenkins (WA Data Science Innovation Hub) · Lindsey Duncan (Interfuze) |
| Partners | Heart Foundation, UQ Poche Centre for Indigenous Health, CSIRO |

**Rules:** none are published on pre-building. Prepare knowledge, sketches and tooling, but build the product on the day. Email hello@perthai.org to check whether a blank starter template is allowed.

**Our one-line pitch:** New Caledonia's 15-year screening programme still runs on paper forms, an Access database and a USB key. We bring mining-grade field data management to Strep A testing.

## The problem

Untreated Strep A skin sores in remote Aboriginal and Torres Strait Islander children drive acute rheumatic fever (ARF) and rheumatic heart disease (RHD), and testing in the field is slow.

- **The disease chain:** Strep A infection (skin sore or sore throat) → ARF (an inflammatory reaction weeks later) → repeated ARF damages heart valves = RHD.
- **Australia:** ARF and RHD occur almost only in First Nations communities. Remote children have the world's highest documented skin-sore rates (median prevalence about 45%).
- **Registers at the end of 2024:** 11,794 people living with ARF or RHD on state registers, about 81% First Nations. There were 506 new ARF diagnoses in 2024.

**SToPPING ARF trial** (ACTRN12625000383460, led by Prof Ray Mahoney, CSIRO and UQ Poche Centre):

- Tests whether the Roche cobas Liat rapid PCR test (15 minutes, approved for throat swabs) detects Strep A on **impetigo skin swabs**.
- The comparison is against lab culture, the reference standard.
- Secondary aims: infection rates, antibiotic prescribing, and how acceptable the test is to staff.
- Partners: Apunipima Cape York Health Council, Mulungu Aboriginal Corporation, Roche Diagnostics, Aboriginal Investment Group. Funded by a Heart Foundation grant. The sites are probably in far north Queensland (inferred, not confirmed).
- The skin use is off-label until validated. The app must not let the Liat skin result drive treatment unless the protocol says so.

**Users:** field teams (Aboriginal Health Practitioners, remote area nurses, trial staff), trial coordinators, and community-controlled health services (ACCHOs). Not patients.

## Recommended product: swab-pair and follow-up tracker

An offline-first field app that links each sore's Liat result to its later culture result, flags gaps and disagreements, and turns results into follow-up tasks.

**Why this one:** no public tool covers this loop.

- RHD registers are still updated by email, phone, fax and paper recall lists.
- REDCap research databases fail as real-time clinical tools (the Uganda experience).
- The SToPPING ARF project page names no digital tools.
- The closest precedent is the Flinders/Kirby remote point-of-care network (GeneXpert, not Liat). Sites that skipped creating the electronic order first got patient-ID errors.

**Core loop:**

1. **Prepare:** load the clinic or school list. Each child gets a record before testing (an "order-first" record).
2. **Consent:** record individual or guardian consent, and community approval.
3. **Swab:** scan a pre-printed barcode **pair** (PoC swab + culture swab) and record the lesion details using SAVAC terms.
4. **Rapid result:** Positive / Negative / Invalid → retest once. Coded values only, with a camera read of the Liat screen.
5. **Ship:** the culture swab goes into a courier manifest with timestamps (chain of custody).
6. **Match:** import the analyser's HL7 messages and the lab culture results with a dry run and error report. Each pair becomes agree+, agree−, disagree, invalid or culture missing.
7. **Act:** a follow-up worklist (positive and not yet treated, culture overdue, did not attend), a QA panel, and a community summary.
8. **Release:** a supervisor approves the pairs, then they go to the trial dataset (export file for the demo; REDCap API later) and the clinic record. Audit log throughout.

## Feature plan and demo

Build in this order. Stop adding features at about 14:00 and polish the demo.

| # | Feature | People's Choice | Judges' Choice | Effort |
| --- | --- | --- | --- | --- |
| 1 | Pair-integrity dashboard: matched, disagreeing, missing, invalid, by site | High (visual) | High (trial's core question) | Medium |
| 2 | Offline capture from a scanned swab pair, shown in airplane mode | High | High (remote reality) | Medium |
| 3 | Culture CSV import: dry run, error report, match summary | Low | High (GIM pattern) | Low |
| 4 | Follow-up worklist: positive not treated, culture overdue, did not attend | Medium | High (prevention link) | Low |
| 5 | Community view owned by the ACCHO: own data, small counts hidden, strengths-based wording | Medium | High (data sovereignty) | Low |
| 6 | QA panel: invalid rate and disagreement by site, operator, kit lot, with confidence intervals | Low | High | Medium |
| 7 | Camera reads the Liat screen; the user confirms the value | High (wow moment) | Medium | Medium |
| 8 | Plain-language community summary from computed numbers, reviewed before it's shared | Medium | Medium | Low |

**Demo script (3–4 minutes):**

1. **Problem (30 s):** one child, one sore. Today the culture result arrives days later and on paper. New Caledonia still runs on Access and a USB key.
2. **Field (60 s):** airplane mode on, scan the swab pair, photograph the Liat screen, AI fills in the result, confirm, record treatment.
3. **Back at base (60 s):** sync, import the culture CSV, show the pair dashboard flagging 2 disagreements and 3 overdue follow-ups.
4. **Coordinator (45 s):** QA panel shows Site B with twice the invalid rate, then the community summary.
5. **Close (30 s):** what we deliberately did not automate (diagnosis), and why. The acQuire pedigree. How it runs after the hackathon.

## Where AI helps

Use AI to support the workflow, not to diagnose. Workflow uses are useful and low-risk; diagnosis is weak on dark skin and regulated.

| Use | AI idea | Evidence | Verdict |
| --- | --- | --- | --- |
| Log | Camera reads the Liat screen or swab label | Offline OCR (Google ML Kit) is mature; phone rapid-test readers agreed with experts 96–97.5%. No Liat-specific study. | Build, with user confirmation |
| Log | Smart validation that explains contradictions | New Caledonia data: 157 abnormal results never recalled, 13 self-contradicting records | Build |
| Log | Voice notes to fields | Speech recognition often fails on Aboriginal English (UWA, 2025) | Skip, or optional and always reviewed |
| Help | QA and anomaly flags: invalid spikes, operator or kit-lot drift, disagreement | The national STI point-of-care program already monitors operators this way | Build |
| Help | Follow-up worklist and reminders | SMS raises attendance (Cochrane RR 1.14). SMS alone did not lift penicillin adherence in 10 remote clinics. | Build as staff support |
| Help | Hotspot maps | Small numbers cause false clusters and a re-identification risk | Community level, hide small counts, show uncertainty |
| Help | Plain-language summaries and questions in plain English | 18 of 100 AI patient summaries were flagged for safety issues in one study | Only from computed numbers, human review, fixed queries |
| Identify | Photo diagnosis of impetigo | 17% accuracy on very dark skin in Uganda; models lose 27–36% AUC on dark skin; no Aboriginal dataset | Avoid; would likely be a regulated medical device |
| Identify | Consented photo + Liat + culture dataset for future AI | Nothing like it exists for Aboriginal children | "Take it further" idea, with ethics and community approval |

**TGA boundary:**

- **Outside regulation:** recording data, reminders, QA, population summaries.
- **A regulated medical device:** diagnosing from images, "treat or don't treat" advice, predicting one person's risk.
- **Every function counts:** one diagnostic feature can pull the whole app into regulation. The exact wording of the TGA rules was not verified; check before quoting.

**Offline AI options:** Google ML Kit (OCR), whisper.cpp on Android (speech), Gemma 3n or 4 on-device (summaries, needs about 4 GB RAM). None is validated on Aboriginal English or clinical data.

## Local AI: Qwen4 on the laptop

We run the app's AI on the laptop with Qwen4 35B-A3B through llama.cpp, so it works in airplane mode and no data leaves the community.

**Evidence:** in an earlier project, the model extracted 25 full-text USGS volcano bulletins into 5 coded fields each, at temperature zero. It got **123 of 125** fields exactly right (Gemma 4 e4b: 119/125). This was our own test on volcano bulletins, not clinical data: present it that way.

**Setup:**

- A llama.cpp `llama-server` serving an OpenAI-compatible API on `http://127.0.0.1:18089/v1/chat/completions`.
- The app calls one AI interface. Changing the base URL switches between local Qwen, the lighter Gemma 4 e4b, and a cloud model.
- Temperature 0 and a fixed JSON output schema for every extraction call.

**Uses in the app:**

| Use | Input | Output | Human step |
| --- | --- | --- | --- |
| Field extraction | Free-text notes or a lab report | Coded fields (result, lesion type, dates) | Confirm before saving |
| Validation explainer | A record that fails a rule | A plain-language reason and a fix | Edit the record |
| Community summary | Computed counts only | A short strengths-based paragraph | Review before sharing |
| Coordinator questions | A plain-English question | A call to a fixed query, then the answer with its query shown | Read-only |

**Limits:**

- Probably text-only: read the Liat screen with a vision model or ML Kit instead.
- A 35B model needs a lot of memory. Test speed on the demo laptop; Gemma 4 e4b is the fallback.
- Never let it produce the statistics or a diagnosis. Python computes the numbers.

**Pitch line:** "This AI runs on the clinic laptop. In airplane mode, no patient data leaves the community."

## The acQuire edge: GIM Suite patterns

Most of the GIM Suite pattern transfers directly: offline capture with validation, lab import with a dry run, QC pass/fail, and approval before release.

| Geoscience | SToPPING ARF equivalent | Note |
| --- | --- | --- |
| Sample ID, barcode tickets | Participant → visit → lesion → linked swab pair IDs | Pre-printed pairs avoid swap errors |
| Offline capture, central validation rules | Tablet capture; consent and both IDs required before saving | |
| Dispatch to lab, chain of custody | Culture swab courier manifest with timestamps | |
| Lab certificate import and merge | Culture CSV matched on swab ID, then a status per pair | Dry run + error report first |
| Field duplicates, umpire lab | Paired swabs; culture as the reference | Culture is less sensitive than PCR, so a disagreement does not mean the Liat was wrong |
| CRMs and blanks | Liat positive and negative external controls | Pass/fail only, no ±SD bands |
| Lab internal checks | Liat built-in cartridge control; "Invalid" is its own result | Repeat once, then stop |
| QAQC control charts | Invalid, disagreement and QC-failure rates by site, operator, kit lot | Use confidence intervals or funnel plots: small yes/no counts |
| QAQC approval before release | Supervisor sign-off before pairs enter the analysis dataset | Clinical result goes to the patient immediately |

**Where the analogy breaks:** the sample is a child who must consent. Results trigger time-critical treatment. Communities own the data. Swab technique adds biological variation that isn't instrument error. Ethics and trial audit rules apply.

**Comparable products to look at:**

- **Mining:** Seequent MX Deposit (offline mode, assay and QAQC; sample types Original / FieldDup / Control; controls marked Passed / Warning / Failed at import), Micromine Geobank Mobile (real-time validation), Hexagon GeoSlate (rugged Android, validation), Datamine Fusion (inserts standards at set intervals).
- **Health:** CommCare (Zambia RHD eRegister), REDCap Mobile (most Australian trials), ODK / KoboToolbox, DHIS2 Android Capture (offline + SMS fallback), OpenSpecimen (open-source specimen tracking, barcodes, REST API; used at Flinders).

**UI patterns to borrow:**

- **Session list:** a row per child or swab, with status chips (consented, swabbed, rapid result, culture result, paired, follow-up due), like a drillhole list.
- **Capture screen:** scan, then big coded buttons, inline validation, no free text.
- **Import wizard:** dry run → error report → match summary (matched, unmatched, disagreeing, duplicate).
- **QAQC screen:** control pass/fail and rates with confidence intervals.
- **Per-record sync badge:** local, syncing, synced or conflict, plus an emergency CSV export.
- **Approval step and an append-only audit log.**

## Evidence: New Caledonia screening data

New Caledonia's open dataset of 63,136 children (2008–2021) shows the same screen-then-confirm pattern as SToPPING ARF, and the data problems a field app would fix. Full analysis: [NEW_CALEDONIA_ANALYSIS.md](NEW_CALEDONIA_ANALYSIS.md).

The data is the ASSNC school echo-screening programme for RHD. It's on data.gouv.nc (dataset `depistage_crc`, Licence Ouverte v2.0) with a data dictionary and the data-entry procedure.

**The workflow:** school lists pre-fill the records → paper parental consent → echo 1 at school, coded 1–6, entered into a laptop Access database or on paper → abnormal results flagged for recall → cardiologist echo 2 on a paper form, posted back and re-typed → confirmed cases go to the RAA follow-up platform.

**Results:**

- 90% of children listed were screened (57,131). 5% were absent and 3.5% didn't return a consent form.
- 346 confirmed RHD and 356 borderline: 1.2–1.5% of screened children each year (2.2% in 2019), about 4 times what the register knew beforehand.
- By province: Loyalty Islands 2.2%, North 1.3%, South 1.2%. Highest communes: Bouloupari, Ouvéa, Thio, Pouébo, Lifou (small numbers).
- **Screen vs confirm:** 43% of recalled children with isolated mitral regurgitation were confirmed, 36% with aortic regurgitation, 7% with "other anomaly" (mostly congenital). The first screen is deliberately sensitive, the same trade-off as Liat vs culture.
- Missed confirmation scans fell from 82, 57 and 56 (2009–2011) to 0 from 2018 onwards, once the process tightened.

**Problems a field app fixes:**

- No wifi in the field: a weekly sync plus a nightly USB-key copy.
- Paper confirmation forms posted back and re-typed.
- No log of who changed what, and no written integrity procedure.
- 157 abnormal echo-1 results never flagged for recall; 13 records contradict themselves.
- Mixed coding (1 vs 1.0) from two entry paths.
- The confirmation date is recorded for only 99 children, so turnaround can't be tracked (median 26 days).

## Evidence: hackathon synthetic dataset

The organisers' dataset (Interfuze, CC BY-NC 4.0) is in our repo under [strep-a-synthetic/](../strep-a-synthetic/). Notes: [SYNTHETIC_DATA_NOTES.md](SYNTHETIC_DATA_NOTES.md). Fallback download: [ZIP](https://hackathon.perthai.org/data/strep-a-synthetic.zip). Everything is made up; never use it to describe real places.

- **Strep A program (2023–2025):** 12,567 visits, 11,509 tests (5,922 point-of-care, 5,587 culture), 6,200 analyser runs, also given as raw HL7 v2.5 messages.
- **ARF/RHD register:** 10,394 patients, 7,702 ARF episodes, 7,441 RHD diagnoses, 568,433 scheduled BPG doses.
- **Pairing:** each point-of-care test row carries its `lab_culture_result`. HL7 messages join to visits by `sample_id` (`S003940` → `V003940`). Final result = `result_2_if_repeat` if present, else `result_1`.

| Finding | Number |
| --- | --- |
| Result turnaround, point-of-care vs culture | median 0.7 h vs 84 h |
| Days from positive result to treatment | same day (median) vs 4 days |
| Positive but never treated | 503 (187 point-of-care, 316 culture) |
| Referred but follow-up not completed | 1,186 of 3,885 (31%) |
| Point-of-care swabs also cultured | 1,833, with 57 disagreeing pairs |
| Tests with no valid result even after a repeat | 30 |
| Scheduled BPG doses missed | 43% (14% more given late) |

**What to demo with it:**

- **HL7 import with a dry run:** parse the analyser messages, match them to visits, and show repeats, aborted runs and unmatched messages before committing.
- **Swab-pair review:** point-of-care result next to culture, with disagreeing pairs flagged for a person to review.
- **Follow-up worklist:** untreated positives, open referrals and failed tests with no repeat.

**Organisers' resources:** [Prompt pack](https://hackathon.perthai.org/prompts.html) · [AIHW ARF and RHD figures](https://www.aihw.gov.au/reports/indigenous-australians/arf-rhd) · [Australian ARF and RHD guideline (Menzies)](https://www.menzies.edu.au/page/Resources/The_Australian_guideline_for_prevention_diagnosis_and_management_of_acute_rheumatic_fever_and_rheumatic_heart_disease)

## Precedents by country

Registers and screening programmes exist in several countries, but none pairs a rapid skin-swab result with its culture result. That pairing is our gap.

| Country | Tool or programme | Lesson for us |
| --- | --- | --- |
| Australia | State RHD registers (Qld monthly penicillin recall lists; NT register; Communicare has RHD protocol items) | Recall still runs on email, fax and paper; no live link to clinic systems |
| Australia | Flinders/Kirby point-of-care network: GeneXpert → middleware → HL7 via HealthLink → de-identified dashboards; median 2.3 h to result | Create the electronic order first, or patient-ID errors follow |
| Australia | RHDAustralia "ARF RHD Guidelines" app (diagnosis calculator) | Clinician reference only; no field logging |
| New Zealand | School sore-throat clinics; every swab linked to the national patient number (NHI) | A unique ID made evaluation possible. No single national register yet; young people drop off recall lists. |
| France (New Caledonia) | Territory-wide school echo screening since 2008; open data | See the evidence section |
| France (French Polynesia) | 2024 rheumatic fever tools and recommendations (French PDFs) | Pacific practice reference |
| Uganda | National RHD registry in REDCap (about 3,000 patients), then the "ACT" cloud app; SMS reminder pilot; AI-guided handheld echo by nurses | A research database is not a real-time clinical tool. Task-shifting with AI guidance works. |
| Zambia | RHD eRegister built on CommCare to the World Heart Federation register framework | Closest real example of a mobile, synced RHD register |
| Fiji | National RHD register in Microsoft Access | Desktop databases don't scale to the field |
| Russia | Research papers on falling rates only; no digital tools found | Leave out of the pitch |

## Standards for identifying, logging and preventing

Use existing international definitions for every field so trial data is comparable. Skin sores are the one stage nobody records today.

| Stage | How it's identified | Standard |
| --- | --- | --- |
| Strep A skin sore (impetigo) | Clinical, by trained staff; confirmed by culture (reference) or PCR (Liat) | SAVAC impetigo surveillance protocol (Miller et al., OFID 2022): non-bullous = at least one round papular, pustular or ulcerative sore 1–2 cm; bullous = a blister 1–2 cm; **active** vs **resolving**; **new** vs **existing** |
| Acute rheumatic fever | Clinical diagnosis using the Jones criteria (Australian high-risk version) | Australian ARF/RHD guideline, revised mid-2025 |
| Rheumatic heart disease | Heart ultrasound (echo) | World Heart Federation 2023: **screening** criteria for non-experts and **confirmatory** criteria for experts; stages **A–D** replace "borderline" and "definite" |

**Logging:**

- ARF and RHD are notifiable in NSW, Victoria, Queensland, WA, SA and NT. NSW reports RHD only for people under 35.
- The AIHW compiles the national figures from state registers.
- Impetigo and Strep A skin infections are **not** reportable anywhere.
- Codes for the data model: ICD-10 I00–I02 for ARF, I05–I09 for chronic RHD, L01 for impetigo.

**Prevention levels** (RHD Endgame Strategy, target: eliminate RHD by 2031):

1. **Root causes:** housing, crowding, laundry and washing facilities (STARFISH research, Queensland's Healthy Housing pilot).
2. **Primary prevention:** find and treat Strep A skin sores and sore throats early. **This is where our app sits.**
3. **Secondary prevention:** penicillin (BPG) injections every 21–28 days after ARF. Each 10% gain in adherence means about 17% lower odds of ARF recurrence.
4. **Tertiary care:** heart care up to valve surgery.

**Vaccines:** none is licensed. Of about 20 candidates, 4 have been tested in humans and none has finished an efficacy trial (GSK Phase 1; UQ and Moderna mRNA hoped for trials around 2027). Testing and treatment are what matter in the meantime.

**Our pitch line:** "Skin sores drive ARF here, but nobody records them. This app does."

## Governance, remote realities and pitfalls

**Organisers' ground rules:** synthetic data only, so no real patient, community or personal data in any tool. No diagnosing or triaging patients, and no scoring or ranking communities. Community summaries describe one community's workload; they never compare communities.

Indigenous data sovereignty and offline use are design requirements, not a closing slide.

**Indigenous data sovereignty:**

- **Maiam nayri Wingara principles:** control; contextual and disaggregated; relevant; accountable; protective and respectful.
- **CARE principles:** Collective benefit, Authority to control, Responsibility, Ethics. Local principles such as Maiam nayri Wingara take priority.
- **In the app:** each ACCHO controls its own community's view. Record individual or guardian consent and community approval. Keep data in Australia. Collect only what the protocol needs. No photos of children without ethics approval. Use strengths-based wording, not deficit framing.

**Remote realities:**

- About 670 of over 1,500 remote First Nations communities and homelands have no mobile coverage, so the app must work fully offline.
- Only about 20% of remote nurses and Aboriginal Health Practitioners are still at the same clinic after 12 months, so the app must be learnable in minutes.
- Avoid double entry: export to the clinic's own record system (Queensland sites likely use Qld systems; NT uses PCIS and the CARPA manual).
- Use community-approved imagery, and include a cultural warning about images of deceased persons.

**Pitfalls:**

- Presenting the Liat skin result as a diagnosis or a "treat" instruction. It's off-label and would be a medical device.
- Treating every disagreement as a Liat error: culture is the less sensitive test.
- Mining-style ±SD control charts on tiny yes/no counts.
- Hotspot maps that can identify a family in a small community.
- AI summaries with invented numbers, or voice input that fails on Aboriginal English.
- Arriving with a pre-built product before the brief is out.

## Plan for the day

Spend the first hour understanding the brief and data, build for about 4 hours, and lock the demo by 14:30.

| Time | Activity |
| --- | --- |
| 10:05–10:35 | Read the brief; talk to Prof Mahoney (questions below) |
| 10:35–11:05 | Explore the synthetic dataset: schema, quality, the pairing key |
| 11:05–11:15 | Lock scope: features 1–4 must ship, 5–8 are stretch |
| 11:15–14:00 | Build (one person on capture and offline, one on import, dashboard and AI) |
| 14:00–14:30 | Test edge cases and run the airplane-mode demo end to end |
| 14:30–15:20 | Polish, record a backup demo video, rehearse the 3–4 minute pitch |
| 15:20 | Demos and judging |

**Before Saturday:**

- [ ] Email hello@perthai.org about pre-build rules and early dataset access
- [x] Open the synthetic dataset as soon as it's released and note its columns
- [ ] Agree the stack, repo and hosting, and check AI subscriptions on both laptops
- [ ] Sketch the screens: session list, capture, import wizard, pair dashboard, QA, community view
- [ ] Print or prepare sample barcode swab-pair labels as a demo prop
- [ ] Draft the pitch: problem, New Caledonia evidence, acQuire pedigree, what we didn't automate

**Questions for the organisers:**

- **Protocol:** one or two swabs per lesion? Which lab and culture method for the reference? Can the Liat skin result guide treatment during the trial? Is it a teletrial?
- **Systems:** is REDCap the system of record? Which clinic record systems do Apunipima and Mulungu use? How are Liat results exported today (HL7, printout, manual)?
- **Governance:** who owns the data? What community-level reporting do the ACCHOs want?
- **Dataset:** answered. It's synthetic program and register data; each point-of-care test row carries its `lab_culture_result`, and HL7 messages join to visits by `sample_id`. See [Evidence: hackathon synthetic dataset](#evidence-hackathon-synthetic-dataset).
- **Judging:** what would make an app worth taking further?

## Sources

Some figures came from search summaries rather than full papers. Check before quoting them on stage. The full research report with every citation is in [RESEARCH_REPORT.md](RESEARCH_REPORT.md).

**Event and trial**

- [Hack for Hearts hackathon page](https://perthai.org/summit-2026/hackathon/)
- [Summit agenda](https://perthai.org/summit-2026/agenda/)
- [Challenge video](https://www.youtube.com/watch?v=iBrKc7bHzg0)
- [UQ Poche: SToPPING ARF skin trial](https://poche.centre.uq.edu.au/stopping-arf-skin-trial)

**Data and standards**

- [New Caledonia dataset depistage_crc](https://data.gouv.nc/explore/dataset/depistage_crc/)
- [SAVAC impetigo surveillance protocol](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9474945/)
- [WHF 2023 echo guidelines](https://www.nature.com/articles/s41569-023-00940-9.pdf)
- [AIHW ARF and RHD report](https://www.aihw.gov.au/reports/first-nations-people/arf-rhd/notes)
- [NSW ARF and RHD surveillance 2024](https://www.health.nsw.gov.au/Infectious/Reports/rheumatic/2024/Pages/overview.aspx)

**Tools and precedents**

- [Zambia eRegister on CommCare](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC4780020/)
- [Uganda ACT app](https://thieme-connect.com/products/ejournals/html/10.1055/s-0043-1774812)
- [MX Deposit tour](https://www.seequent.com/take-a-tour-of-mx-deposit/)
- [OpenSpecimen](https://github.com/krishagni/openspecimen)

**Prevention**

- [Queensland Health: eliminating RHD](https://www.health.qld.gov.au/clinical-practice/guidelines-procedures/diseases-infection/diseases/acute-rheumatic-heart-disease/elimination-of-rheumatic-heart-disease)
- [END RHD Endgame snapshot](https://endrhd.thekids.org.au/siteassets/media-docs---end-rhd/end-rhd-cre---endgame-snapshot.pdf)
- [Housing and Strep A review](https://pmc.ncbi.nlm.nih.gov/articles/PMC11431237)
- [Strep A vaccine landscape](https://coefficientgiving.org/?p=38736)

**Skin and AI**

- [MJA: skin infections in Aboriginal children](https://www.mja.com.au/journal/2020/212/5/skin-infections-australian-aboriginal-children-narrative-review)
- [PASSION dark-skin dermatology dataset](https://arxiv.org/html/2411.04584)
