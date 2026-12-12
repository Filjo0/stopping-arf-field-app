# International Research: ARF, RHD and Related Programmes

**Research focus:** Uganda, Aotearoa New Zealand and New Caledonia  
**Prepared:** 10 December 2026  
**Purpose:** Shareable research reference for Hack for Hearts and its focus on preventing acute rheumatic fever (ARF) and rheumatic heart disease (RHD).

---

## Executive summary

The teammate's finding is well-founded: Uganda, Aotearoa New Zealand and New Caledonia all have relevant ARF/RHD burdens and have undertaken research or prevention programmes that offer useful lessons. Their projects do not all address the same stage of the disease pathway.

- **Uganda:** community-level primary prevention, healthcare-worker education, RHD screening, and emerging AI-assisted detection of Group A Streptococcus (Strep A) pharyngitis.
- **New Zealand:** national and school-based sore-throat prevention programmes, household approaches, and evaluations showing that coverage, geography and community partnership matter.
- **New Caledonia:** research into skin infections and ARF/RHD, long-running school echocardiography screening, and a new project investigating bacterial circulation, geographic patterns and family clustering.

The strongest cross-country opportunity is not necessarily another patient-management application. The research points towards tools that help researchers and public-health teams **integrate fragmented data, identify spatial and temporal patterns, evaluate interventions, investigate household/community clusters, and understand point-of-care test performance**.

Keep three levels distinct:

1. **Primary prevention:** preventing Strep A infections from progressing to ARF, including timely identification and treatment.
2. **Secondary prevention:** detecting ARF/RHD early and preventing progression or recurrence, including screening and prophylaxis.
3. **Tertiary care:** managing established heart disease and its complications.

A screening programme for existing RHD is not the same as a point-of-care test for current Strep A infection.

---

# 1. Uganda 🇺🇬

## 1.1 RESET: Rheumatic Heart Disease Community Streptococcal Treatment Program

**RESET** was a prospective, pragmatic public-health programme implemented over two years in Tororo District, eastern Uganda. It targeted children aged 5–15 and aimed to improve primary prevention of RHD through better recognition and treatment of Strep A infections.

It addressed limited provider expertise in diagnosing and treating Group A Streptococcal (GAS) pharyngitis, poor uptake of guideline-based treatment, low community awareness of the sore-throat/RHD relationship, and the difficulty of translating knowledge into timely healthcare-seeking.

A paper published in *BMJ Global Health* on 9 April 2026 reported:

- RHD prevalence changed from **0.66% at baseline to 0.61% after two years**; this was not statistically significant.
- **101 healthcare workers** received primary training; knowledge scores rose from 55% to 75%.
- Secondary training reached **470 providers across 81 facilities**.
- More than **2,000 community education events** were held, with an estimated reach of 380,000 people.
- Only around one-third of assessed facilities met nearly all readiness metrics.
- Health-centre logs did not show an increase in sore-throat presentations over 22 months.

### Why it matters

RESET demonstrates that education and training can improve knowledge and be delivered at scale, but do not automatically translate into more people seeking care or measurable reductions in RHD.

For a hackathon solution, this is a warning against treating awareness or information distribution as the whole problem. A useful tool may help identify where access, service readiness, diagnostic availability or follow-up breaks down.

**Potential data questions:**

- Are communities with high Strep A burden also communities with limited access to testing or treatment?
- Do facilities with more training or better readiness achieve better testing and treatment coverage?
- How do knowledge, service availability, actual presentations and completed treatment differ?
- Can programmes distinguish low awareness from poor access or service delivery?

**Source:** [BMJ Global Health — RESET programme (2026)](https://gh.bmj.com/content/11/4/e018791)

## 1.2 Smartphone-based AI detection of Strep A pharyngitis in Ugandan children

A 2026 pilot study, **“Smartphone-based Detection of Group A Streptococcal Pharyngitis in Ugandan Children,”** investigated whether AI image recognition could identify Strep A pharyngitis from smartphone videos of children's throats.

Researchers recorded videos of children's oropharynxes and analysed them with an AI model, comparing results with microbiological culture. The model was trained and validated using combined Ugandan and US cohorts.

The study evaluated **82 children**, of whom **12 (15%)** were culture-positive.

| Measure | Reported result |
|---|---:|
| Sensitivity | 100% |
| Sensitivity 95% confidence interval | 73.5–100% |
| Specificity | 95.7% |
| Specificity 95% confidence interval | 88.0–99.1% |
| Accuracy | 96.6% |
| Accuracy 95% confidence interval | 90.0–99.3% |
| AUC | 0.93 |

The study was accepted on 21 April 2026.

### Limitations and distinction from SToPPING ARF

This is a **small pilot**, not evidence that smartphone image recognition is ready for routine clinical use. Only 12 participants were culture-positive, contributing to the wide sensitivity confidence interval.

Do not conflate it with SToPPING ARF:

- The Ugandan pilot uses AI analysis of **throat images** to identify pharyngitis.
- SToPPING ARF investigates **point-of-care testing of skin specimens** in the context of Strep A and ARF prevention.

They are in the same broader disease ecosystem, but a model trained on throat images cannot be assumed to detect Strep A in skin infections.

### Why it matters

This is a concrete example of AI being investigated in the Strep A field. It is useful as an example of emerging diagnostic research, not as a directly reusable solution for skin-specimen testing.

**Source:** 2026 study, *Smartphone-based Detection of Group A Streptococcal Pharyngitis in Ugandan Children*.

## 1.3 ADUNU: RHD screening scale-up in Northern Uganda

ADUNU investigated task-shifted echocardiographic screening for RHD in Northern Uganda. Non-expert healthcare workers were trained to screen and the work was integrated into the local health system.

Reported programme figures:

- **11,793** people screened.
- **806** positive screening results.
- **544** confirmatory tests.
- **126** new RHD diagnoses.

Among screenings performed by fully trained healthcare workers:

| Measure | Result |
|---|---:|
| Sensitivity | 55% |
| Specificity | 97% |
| Positive predictive value (PPV) | 52% |
| Negative predictive value (NPV) | 98% |
| Accuracy | 95% |

Accuracy varied by age, sex and individual worker screening volume; higher volume was associated with improved accuracy.

### Why it matters

ADUNU concerns **secondary prevention and early detection of existing RHD**, not primary prevention of Strep A infection. It nevertheless offers operational lessons:

- Screening quality can vary between operators.
- Training and experience matter.
- High overall accuracy can hide important differences in sensitivity and false-negative rates.
- Confirmatory testing is a necessary part of a screening pathway.
- Monitoring operator, site and workflow performance may identify where quality support is needed.

This could inform a diagnostic-quality dashboard or operational analysis tool if the synthetic dataset has suitable fields.

**Sources:** ADUNU research on task-shifted echocardiographic screening and RHD screening scale-up in Northern Uganda.

---

# 2. Aotearoa New Zealand 🇳🇿

## 2.1 National Rheumatic Fever Prevention Programme

New Zealand has historically experienced high ARF rates among Māori and Pacific communities. In 2011 it launched an intensive **Rheumatic Fever Prevention Programme (RFPP)**, including school-based sore-throat swabbing and treatment, as well as broader primary-care, community-awareness and housing-related activities.

A 2018 evaluation reported:

- National ARF incidence declined **28%**, from 4.0 per 100,000 during the 2009–2011 baseline period to 2.9 per 100,000 by 2016.
- Estimated overall effectiveness of school-based sore-throat services was **23%** (95% CI: -6% to 44%; relative risk 0.77).
- In one high-risk region with high programme coverage, the estimated reduction was **46%** (95% CI: 16–66%).

### Important interpretation

The national decline followed programme introduction, but it is not proof that school-based services alone caused the entire 28% reduction. The overall estimated effect of those services was uncertain.

The evaluation suggested that population-based sore-throat management may work better where high-risk populations are geographically concentrated and coverage is high. Where high-risk populations are dispersed, a school-based model may be less effective or more expensive to deliver.

### Why it matters

This highlights **geography, coverage and delivery model**. A prevention programme may perform differently depending on where people live, service accessibility and the proportion of the target population reached.

A hackathon tool could analyse:

- Testing and treatment coverage by community or region.
- Geographic concentration of positive tests and ARF cases.
- Differences between programme sites.
- Whether changes in disease rates coincide with changes in service coverage.
- Whether population denominators and testing intensity are accounted for.

**Source:** 2018 evaluation of the New Zealand Rheumatic Fever Prevention Programme, indexed in PubMed.

## 2.2 2024 Aotearoa New Zealand ARF/RHD guidelines

The 2024 guidelines describe prevention and management across school, primary-care, community and household settings.

One relevant aspect is **household management** for people at higher risk. Household throat-swabbing approaches are recommended in specified circumstances, including where:

- Someone has a personal, whānau or household history of ARF; or
- There have been three or more consecutive household cases of Strep A pharyngitis within three months.

Depending on the circumstances, household members—including asymptomatic people—may be offered throat swabbing. Positive results are treated according to the guidance.

The guidelines also address skin-infection assessment and treatment, health literacy, treatment-adherence support, family context, and housing warmth and dryness (including the Healthy Homes Initiative).

### Why it matters

This broadens the view beyond an individual patient or isolated test. Household history, repeated infections and environmental conditions can be relevant to prevention.

Potentially useful synthetic dataset fields include:

- Household/family grouping identifiers (appropriately de-identified).
- Repeat positive tests over time.
- Specimen type and infection site.
- Time between household cases.
- Community and facility information.
- Treatment and follow-up outcomes.

Do not infer who infected whom. Household co-occurrence can identify a pattern for investigation, but does not establish transmission direction or causation.

**Source:** 2024 Aotearoa New Zealand guidelines for the prevention, diagnosis and management of ARF/RHD.

## 2.3 Evaluation limitations and community-led approaches

A 2023 scoping review examined New Zealand prevention initiatives, including school sore-throat services, awareness and education, housing initiatives, secondary prophylaxis, and primary-care diagnosis and management of sore throats and skin infections.

The review found:

- Some interventions achieved short-term improvements.
- Sustained long-term reductions in ARF had not been consistently demonstrated.
- Many initiatives lacked robust evaluation.
- Māori and Pacific people were often involved in advisory or delivery roles rather than co-design and leadership from the beginning.
- More community-led and co-designed approaches were needed.

More recent Health New Zealand guidance also notes that sustained ARF reductions have not been achieved despite primary-prevention measures. The COVID-19 period complicates trend interpretation; post-COVID increases in Strep A and access barriers are among the issues discussed.

### Why it matters

A technically sophisticated tool will not solve the problem if it is disconnected from the communities and services it is intended to support.

The research supports these principles:

1. Build with communities and frontline services, not merely for them.
2. Evaluate whether interventions work in practice, not just whether they were deployed.
3. Distinguish low service uptake from lack of service availability.
4. Treat social and environmental context as relevant to prevention.
5. Ensure data governance and interpretation are appropriate to the communities represented.

**Sources:** New Zealand prevention-programme scoping review and Health New Zealand ARF/RHD guidance.

---

# 3. New Caledonia 🇳🇨

New Caledonia is especially relevant to Hack for Hearts because research there has examined the possible contribution of **skin infections** to ARF/RHD, alongside longstanding screening and newer work on geographic and family patterns.

## 3.1 School-based echocardiographic screening

New Caledonia has operated a school-based echocardiographic RHD screening programme since 2007 in Province Sud. It was expanded across the territory from 2008.

The programme targets primary-school children, generally around 8–10 years old. Children receive an initial focused echocardiographic examination at school; suspected abnormalities are referred for confirmatory echocardiography by a cardiologist.

A study covering 2008–2010 reported:

- **12,728** children screened.
- **114** RHD cases identified.
- Prevalence of **8.9 per 1,000** children.
- Higher prevalence outside Greater Nouméa and in outlying islands.
- Differences in prevalence between Melanesian and European children.

Official New Caledonian sources describe the ongoing school-screening programme and its expansion.

### Why it matters

This is an established example of **secondary prevention through early detection of existing heart disease**. It can inform school-based delivery models, geographic variation in disease burden, screening coverage and referral pathways, differences between initial screening and confirmatory diagnosis, and longitudinal programme monitoring.

Echocardiographic screening detects possible existing RHD. It is not a test for current Strep A infection and does not replace primary prevention.

**Sources:** New Caledonia school echocardiographic screening study (2008–2010); New Caledonia Open Data dataset on school screening for subclinical chronic rheumatic heart disease.

## 3.2 Skin infection and ARF/RHD: Loyalty Islands case-control study

A 2022 American College of Rheumatology meeting abstract reported **“Rheumatic Fever and Streptococcal Cutaneous Infection: A Case-control Study in the Loyalty Islands, New Caledonia.”**

The study examined medical records for people aged 6–26 over 1998–2018.

### Study design

- 311 ARF/RHD cases, including 206 definite cases.
- Each case matched with three controls by age, sex and place of residence.
- Skin-infection and sore-throat episodes identified from records using an algorithm based on medical terminology and ICD-10 codes.
- The algorithm was validated against 3,000 events by an experienced clinician.

### Reported findings

- Skin-infection episodes were recorded approximately **three to four times as frequently as sore-throat episodes** in the studied intervals.
- In the year preceding ARF/RHD diagnosis, increased exposure to skin infections was associated with case status: **OR 2.18** (95% CI: 1.46–3.26).
- Increased exposure to sore throats was also associated with case status: **OR 1.54** (95% CI: 1.01–2.36).
- The abstract also reported associations between skin infections and subsets of definite or probable ARF cases.
- ARF and skin-infection patterns showed rainy-season correlation and geographic overlap in higher-incidence areas.

### Important limitations

This was an observational, retrospective case-control study. It supports the hypothesis that skin infections may play a role in ARF/RHD in this setting, but does **not** prove causation.

- A coded skin infection is not necessarily a confirmed Strep A skin infection.
- Association does not establish that a skin infection caused a later ARF episode.
- Retrospective medical records can contain missing or inconsistent information.
- Findings should not automatically be generalised to every population or setting.

### Why it matters for SToPPING ARF

This is one of the most directly relevant pieces of international research for the challenge. It provides a rationale for investigating skin infections alongside throat infections and collecting better information about specimen type, infection site, timing and location.

A research tool could explore:

- Whether positive skin specimens cluster geographically or seasonally.
- Whether skin and throat test positivity have different patterns.
- Whether repeat skin infections are associated with later outcomes in the synthetic dataset.
- Whether patterns vary between communities or age groups.
- Whether point-of-care results align with reference-laboratory results.

The tool must describe associations accurately and avoid turning observational patterns into causal claims.

**Sources:** 2022 ACR meeting abstract, *Rheumatic Fever and Streptococcal Cutaneous Infection: A Case-control Study in the Loyalty Islands, New Caledonia*; related abstract record in *Annals of the Rheumatic Diseases* / BMJ.

## 3.3 IMPACT-RAA: a new New Caledonia research project (2026)

The French National Research Agency (ANR) lists a project titled **“Rhumatisme articulaire aigu et cardiopathies rhumatismales en Nouvelle-Calédonie : co-construction de stratégies de prévention et de dépistage pour l’action publique territoriale”**, known as **IMPACT-RAA**.

The project began in September 2026, is scheduled to run for 30 months and received **€238,350** in ANR funding. It is coordinated by Anne Loarec at the Institut Pasteur de Nouvelle-Calédonie.

### Participating organisations

- Institut Pasteur de Nouvelle-Calédonie.
- Agence Sanitaire et Sociale de Nouvelle-Calédonie (ASS-NC).
- Centre Hospitalier Territorial Gaston Bourret (CHT).

### Four research streams

1. **Characterise Strep A circulation:** investigate strains of Group A Streptococcus circulating among children.
2. **Analyse spatial and temporal patterns:** examine ARF cases over time and across locations, including care pathways.
3. **Investigate family clustering:** study familial patterns and the feasibility of targeted family screening.
4. **Co-develop practical strategies:** develop prevention and screening scenarios with stakeholders and produce operational recommendations for public policy.

### Why it matters

IMPACT-RAA is arguably the closest parallel to the research-intelligence direction relevant to Hack for Hearts.

The project explicitly identifies insufficiently integrated data across public institutions as a barrier to targeting interventions effectively.

Its research questions align with potential capabilities for a data-analysis tool: combining information from multiple sources, mapping geographic and temporal patterns, identifying high-risk populations and possible clusters, examining family-level patterns, and translating analysis into practical recommendations.

**Important distinction:** IMPACT-RAA is a public-health research project, not an AI project. Its relevance is in the research questions and data-integration challenges it addresses.

**Source:** French National Research Agency (ANR), IMPACT-RAA project record.

---

# 4. Cross-country comparison

| Country | Main examples | Main prevention/research focus | Particularly useful lesson |
|---|---|---|---|
| Uganda | RESET; smartphone AI pilot; ADUNU | Community primary prevention, emerging diagnostic research, RHD screening | Education alone may not change care-seeking; diagnostic and screening quality needs operational support. |
| Aotearoa New Zealand | RFPP; 2024 guidelines; prevention reviews | School, primary-care and household prevention | Coverage, geography, household context and community-led design matter. |
| New Caledonia | School echo screening; Loyalty Islands case-control study; IMPACT-RAA | RHD screening, skin infection research, spatial/temporal and family analysis | Skin infections deserve investigation; fragmented data can limit effective targeting. |

### The most relevant distinctions

**Uganda — implementation and diagnostic innovation.** Uganda provides examples of how interventions work—or fail to work—in real-world health systems. RESET shows the limits of education without corresponding changes in service uptake. The smartphone study is an early example of AI-assisted Strep A research, while ADUNU shows the importance of training and quality monitoring in screening.

**New Zealand — prevention delivery and evaluation.** New Zealand's experience shows that prevention programmes need to be evaluated against actual outcomes and coverage. Household context and repeated infections can matter, and approaches may perform differently depending on geographic concentration and service accessibility.

**New Caledonia — skin infection evidence and integrated research.** New Caledonia has the most direct connection to the skin-infection aspect of SToPPING ARF. The Loyalty Islands study supports further investigation of skin infections, while IMPACT-RAA is examining spatial, temporal and family patterns and explicitly recognises data integration as a challenge.

---

# 5. Potential hackathon directions

The international research suggests directions that help researchers and public-health teams rather than building a generic patient-management system.

## 5.1 Geographic and temporal research intelligence

**Concept:** A tool that helps researchers explore where and when Strep A infections, positive tests or ARF cases occur.

Potential capabilities:

- Map positive tests by community, region or facility.
- Compare skin and throat specimen patterns.
- Identify seasonal trends.
- Explore changes over time.
- Highlight areas with high positivity and low testing coverage.
- Compare patterns between locations without treating raw counts as population-level risk.

**Research connection:** IMPACT-RAA's spatial-temporal analysis, the Loyalty Islands study's geographic and rainy-season findings, and New Zealand's experience with geographically concentrated high-risk populations.

**Caveat:** Maps of test counts can mislead if testing coverage differs. A location with more positive results may simply be testing more people. Where possible, use appropriate denominators and display testing volume alongside positivity or case rates.

## 5.2 Research data integration and record classification

**Concept:** Convert inconsistent or fragmented research and clinical records into a structured, analysable dataset.

Potential capabilities:

- Standardise specimen types, infection sites, dates and locations.
- Extract relevant information from synthetic free-text notes.
- Classify records using transparent, reviewable rules.
- Identify missing or inconsistent fields.
- Link repeat events using synthetic, de-identified person or household identifiers.
- Produce a research-ready dataset and data-quality report.

**Research connection:** The Loyalty Islands case-control study used a terminology/ICD-10-based algorithm to identify skin infections and sore throats in records. IMPACT-RAA explicitly highlights the difficulty of working with insufficiently integrated data.

**Caveat:** AI-extracted classifications should be reviewable. Preserve source text and uncertainty rather than silently converting ambiguous notes into definitive diagnoses.

## 5.3 Intervention effectiveness analysis

**Concept:** Compare prevention programme activity with outcomes.

Potential capabilities:

- Compare intervention coverage across sites or communities.
- Analyse before-and-after trends.
- Compare sites with different coverage levels.
- Display uncertainty intervals and sample sizes.
- Identify changes in testing volume that may affect observed rates.
- Generate clear, reproducible summaries.

**Research connection:** The New Zealand RFPP evaluation and Uganda's RESET programme show why programme delivery, service readiness and measurable outcomes need to be considered separately.

**Caveat:** A before-and-after change does not by itself prove an intervention caused the change. Distinguish descriptive trends from causal estimates and flag confounding factors.

## 5.4 Household and community pattern analysis

**Concept:** Explore repeated infections and possible clustering within households or communities.

Potential capabilities:

- Identify repeat positive tests over time.
- Show multiple cases associated with a synthetic household identifier.
- Explore intervals between recorded infections.
- Compare household patterns with broader community trends.
- Flag clusters for further research review.

**Research connection:** New Zealand's household-management guidance and IMPACT-RAA's planned research into familial forms and targeted family screening.

**Caveat:** A cluster is a signal for investigation, not proof of direct transmission. Do not infer who infected whom or claim a transmission chain from co-occurrence alone.

## 5.5 Point-of-care diagnostic performance and operational monitoring

**Concept:** Help researchers understand how point-of-care results compare with reference-laboratory results and how performance varies across operational settings.

Potential capabilities:

- Compare point-of-care and reference-test results.
- Calculate sensitivity, specificity, PPV and NPV where the dataset supports a valid reference standard.
- Track invalid, inconclusive or missing results.
- Compare results by site, operator, specimen type or time period.
- Display discordant cases for research review.
- Monitor turnaround time and completion of follow-up steps.

**Research connection:** SToPPING ARF's point-of-care testing focus, Uganda's AI diagnostic pilot and ADUNU's findings about screening quality variation.

**Caveat:** Metrics depend on study design, reference standard and population. PPV and NPV are affected by prevalence. A synthetic dataset may not support clinically meaningful estimates if its sampling process is artificial or unrepresentative.

---

# 6. A practical AI architecture for a research tool

A useful design principle is to let **deterministic code calculate the evidence and let AI help people explore and interpret it**.

1. **Data ingestion:** load the synthetic dataset and validate its schema.
2. **Data preparation:** standardise dates, locations, specimen types and categorical values.
3. **Analysis layer:** use tested statistical code to calculate rates, confidence intervals, diagnostic metrics, trends and cluster summaries.
4. **Visualisation layer:** show maps, timelines, comparisons and data-quality indicators.
5. **AI assistant:** allow a researcher to ask questions in natural language, explain calculated results, suggest follow-up analyses and draft evidence-linked summaries.
6. **Traceability:** show which records, filters, assumptions and calculations support each result.

The AI assistant should not invent calculations, diagnose patients or turn correlations into causal conclusions. It should explain limitations and make the underlying evidence easy to inspect.

---

# 7. Questions worth clarifying about the hackathon dataset

Before committing to a solution, establish what the synthetic dataset contains:

1. **Geography:** Does it include community, region, clinic or facility identifiers?
2. **Time:** Are there specimen collection dates, test dates, diagnosis dates or follow-up dates?
3. **Specimen type:** Are skin and throat specimens both represented?
4. **Paired testing:** Are point-of-care results paired with laboratory/reference results?
5. **Repeat events:** Can multiple tests or infections be linked to the same synthetic person?
6. **Household/community grouping:** Are there safe, synthetic household or community identifiers?
7. **Intervention information:** Does the dataset include treatment, referral, programme coverage or follow-up?
8. **Population denominators:** Is there information about the population at risk or number of people tested at each site?
9. **Data provenance:** Are records generated to mimic a particular study design, or intended for general exploration?
10. **Scope:** Is the challenge specifically focused on SToPPING ARF and skin-specimen point-of-care testing, or broader ARF/RHD prevention research?

These questions determine whether the team can validly calculate rates, compare diagnostic performance, investigate clusters or evaluate interventions.

---

# 8. Overall assessment and recommended direction

The international examples support a tool focused on **research intelligence and public-health decision support** rather than another generic patient-management system.

A strong direction would be a **Strep A Research Intelligence** tool with a small number of connected capabilities:

- **Explore:** filter and visualise synthetic Strep A data by time, location, specimen type and site.
- **Compare:** examine skin versus throat patterns and point-of-care versus reference-test results, where the data supports it.
- **Investigate:** explore repeat events and household/community clustering without claiming causation.
- **Evaluate:** assess programme coverage, operational performance and changes over time.
- **Explain:** use AI to turn reproducible analyses into understandable, evidence-linked research summaries.

If the dataset is primarily about SToPPING ARF, prioritise specimen-level and point-of-care diagnostic analysis first. If it includes location, dates and repeat events, add spatial/temporal exploration and clustering. If it includes intervention and population data, intervention evaluation becomes more realistic.

## Most important takeaways

1. **New Caledonia is a particularly relevant international comparison** because of its research into skin infections and ARF/RHD, and current work on spatial, temporal and familial patterns.
2. **Uganda demonstrates the implementation gap:** training and awareness can improve without producing a corresponding increase in healthcare-seeking or a measurable reduction in RHD.
3. **New Zealand demonstrates the importance of coverage and context:** prevention approaches can perform differently depending on geography, access, household circumstances and community partnership.
4. **AI is already being explored in Strep A research**, including a small Ugandan smartphone-based throat-image pilot, but it should not be confused with skin-specimen testing.
5. **Data integration is a genuine research problem**, not merely a software convenience. IMPACT-RAA explicitly identifies insufficiently integrated data as a barrier to targeting interventions.
6. **A research tool should make uncertainty visible.** It should distinguish counts from rates, screening from diagnosis, association from causation, and descriptive analysis from evidence of intervention effectiveness.
7. **Community governance and co-design are essential.** A technically impressive tool must be shaped around the needs, priorities and data-governance expectations of the communities and health workers it is intended to support.

---

## Research source guide

The following sources were identified during the research. Some are journal articles or official project pages; others are meeting abstracts or programme records and should be interpreted according to their publication type.

### Uganda

- [RESET — BMJ Global Health (2026)](https://gh.bmj.com/content/11/4/e018791)
- *Smartphone-based Detection of Group A Streptococcal Pharyngitis in Ugandan Children* (2026 pilot study).
- ADUNU research on task-shifted echocardiographic screening and RHD screening scale-up in Northern Uganda.

### Aotearoa New Zealand

- 2018 evaluation of the National Rheumatic Fever Prevention Programme (RFPP), indexed in PubMed.
- 2024 Aotearoa New Zealand guidelines for the prevention, diagnosis and management of ARF/RHD.
- 2023 scoping review of rheumatic fever prevention initiatives in New Zealand.
- Health New Zealand ARF/RHD prevention and guidance material.

### New Caledonia

- 2008–2010 study of school-based echocardiographic screening for RHD.
- [New Caledonia Open Data](https://data.gouv.nc/) — school screening for subclinical chronic rheumatic heart disease.
- 2022 ACR meeting abstract: *Rheumatic Fever and Streptococcal Cutaneous Infection: A Case-control Study in the Loyalty Islands, New Caledonia*.
- [French National Research Agency (ANR)](https://anr.fr/) — IMPACT-RAA project record.

---

*This document is a research synthesis for hackathon preparation, not clinical guidance. Findings from different countries, study designs and populations should not be treated as directly interchangeable. Pilot studies, meeting abstracts and observational associations have important limitations; consult original publications and relevant local guidance before relying on them.*
