# Hack for Hearts -- Research & Hackathon Preparation Brief

**Location:** Perth, Western Australia\
**Event:** Hack for Hearts (December 2026)\
**Focus:** Preventing acute rheumatic fever (ARF) and rheumatic heart
disease (RHD)\
**Prepared for:** Team discussion and pre-hackathon preparation

------------------------------------------------------------------------

## Executive summary

The strongest interpretation of the published challenge description is
that this is **not primarily a request to build a generic
patient-management system or patient-facing chatbot**.

The organisers say:

> Teams spend the day using AI to build something that helps the people
> working on this problem. You'll work with a synthetic dataset made for
> the day, so no real patient data is used.

That wording points towards tools for people involved in the research
and prevention effort: researchers, trial coordinators, healthcare
workers, public-health teams and potentially Aboriginal Community
Controlled Health Organisations (ACCHOs).

The most useful preparation is therefore to understand:

1.  The underlying Strep A → ARF → RHD prevention problem.
2.  What the SToPPING ARF trial is actually testing.
3.  How that trial fits into broader Strep A research, including
    STARFISH, Check4Strep and environmental prevention work.
4.  What the synthetic dataset might contain (the exact schema has not
    been published in the material reviewed).
5.  Where analysis, research and operational workflows might benefit
    from AI.

**Recommended approach:** Do not commit to a product idea before seeing
the challenge brief and dataset. Arrive ready to investigate the data,
identify a real bottleneck and build a focused tool that helps the
relevant people answer a meaningful question.

------------------------------------------------------------------------

# 1. Understand the underlying health problem

## 1.1 Strep A, ARF and RHD

Group A Streptococcus (GAS, commonly called Strep A) is a bacterium that
can cause several infections, including:

-   **Pharyngitis:** throat infection.
-   **Impetigo:** bacterial skin infection, often called skin sores.
-   Other, less common but potentially serious infections.

Acute rheumatic fever (ARF) can occur after an untreated or inadequately
treated Strep A infection in susceptible people. ARF can cause
inflammation and damage, particularly to the heart valves. Permanent
valve damage is known as rheumatic heart disease (RHD).

In Australia, ARF and RHD disproportionately affect Aboriginal and
Torres Strait Islander communities. The issue is not simply the
existence of Strep A: high infection exposure, social and environmental
conditions, access to timely healthcare, diagnosis and treatment all
contribute to the challenge.

## 1.2 The prevention pathway

A simplified view of the problem:

1.  **Exposure and infection:** A person develops a Strep A infection,
    such as a skin or throat infection.
2.  **Recognition and testing:** The infection needs to be identified.
    In remote settings, sending a specimen to a laboratory can create
    delays.
3.  **Treatment and follow-up:** Timely, appropriate clinical management
    is important.
4.  **Long-term prevention:** Reducing infections and ensuring
    appropriate care can help prevent ARF and, in turn, RHD.

There are wider prevention questions too: where infections are
occurring, how they may be spreading, what environmental factors
contribute, and whether interventions are reducing infection burden.

## 1.3 Why remote settings matter

Relevant challenges can include:

-   Long distances and delays when samples need to be transported to
    laboratories.
-   Limited access to some diagnostic services.
-   High infection burden and repeated exposure.
-   Housing and environmental conditions that can contribute to skin
    infection transmission.
-   Practical barriers to treatment, follow-up and continuity of care.
-   The need for solutions that work with local workflows, connectivity
    and community priorities.

The problem is therefore broader than developing a faster test. Faster
diagnosis is one part of a wider prevention and research effort.

------------------------------------------------------------------------

# 2. What is SToPPING ARF?

The Hack for Hearts event specifically references the **SToPPING ARF
skin trial**, associated with the University of Queensland's Poche
Centre for Indigenous Health.

The central research question is whether the **Roche cobas Liat Strep A
point-of-care test** can be used reliably with **skin swab specimens**.

The distinction matters:

-   The cobas Liat Strep A test is an established rapid molecular test
    for throat specimens.
-   The trial is investigating its use with skin specimens.
-   Laboratory culture can be used as a reference method, but
    transporting specimens to a laboratory can take time.
-   The trial is evaluating diagnostic performance and practical
    implementation, not developing an AI diagnostic model.

The research objectives described in the available trial material
include:

-   Comparing point-of-care results with a laboratory reference method.
-   Assessing how well the test detects GAS in skin specimens.
-   Investigating GAS skin infection rates in participating communities.
-   Examining antibiotic prescribing.
-   Assessing acceptability and practical use of point-of-care testing
    by healthcare staff.

### Why this matters for the hackathon

The trial is a diagnostic validation and implementation project. That
creates opportunities for tools that help researchers:

-   Understand test performance.
-   Investigate discordant results.
-   Identify patterns in invalid or unusable tests.
-   Compare results across specimen types, sites or operational
    circumstances (if the dataset supports those comparisons).
-   Understand implementation issues.
-   Communicate findings.

An AI product should not claim to diagnose patients or replace clinical
judgement. A useful role could be helping the research team explore,
interpret and communicate evidence.

------------------------------------------------------------------------

# 3. Related research: the wider picture

The hackathon focuses on SToPPING ARF, but related work provides
important context. These programmes should not be treated as if they are
all one trial; they address connected parts of the broader Strep A
problem.

## 3.1 STARFISH

STARFISH stands for **STopping Acute Rheumatic Fever Infections to
Strengthen Health**. It is a broader research programme examining
environmental and social drivers of Strep A infection and prevention.

Relevant areas described in the research include:

### Remote laundries

Research is investigating whether access to community laundries and
effective laundering practices can help reduce transmission of Strep A
and other skin pathogens.

Potential areas of study include:

-   Mapping remote community laundry access.
-   Understanding access to household washing machines.
-   Investigating how Strep A may persist on fabrics.
-   Understanding laundering practices and barriers to washing clothes
    and bedding.

### Check4Strep

Check4Strep investigates where Strep A is present and how it may spread.
The described sampling work includes a range of potential sources, such
as:

-   Throat swabs.
-   Skin lesion swabs.
-   Palm swabs.
-   Nasal discharge samples.
-   Clothing samples.
-   Cough and air samples.

Some samples may be tested at the point of care, while others are sent
to laboratories for culture or further investigation. The work also
involves community researchers and social network surveys.

This is interesting because it creates a broader research question: what
can different sample types and observations tell researchers about the
presence and possible transmission pathways of Strep A?

**Important limitation:** Finding the same organism in two places does
not, by itself, prove that transmission occurred between them. Any tool
exploring possible transmission pathways must distinguish observations
from causal conclusions.

### Housing and health data

STARFISH-related work also explores how community-controlled health
services can use their own primary-care data to understand relationships
between housing conditions and infectious diseases.

A challenge identified in this area is the lack of an agreed list of
housing-associated infectious diseases and an established approach for
using routine clinic data to monitor them.

This creates a potential data and research-support opportunity: helping
services generate, interpret and communicate their own data.

## 3.2 SToP -- See, Treat, Prevent

The SToP trial is another related programme, conducted in remote Western
Australian communities. It focused on:

-   **See:** Improving recognition of skin infections through training
    and community dermatology.
-   **Treat:** Improving evidence-based treatment of impetigo and
    scabies.
-   **Prevent:** Integrating culturally informed health promotion and
    environmental health activities.

The programme is a reminder that prevention involves more than testing.
Recognition, treatment, health promotion and environmental conditions
all matter.

------------------------------------------------------------------------

# 4. How the research fits together

A simplified conceptual view:

``` text
                 BROADER STARFISH RESEARCH
        Understand environmental and social drivers
                         |
          +--------------+---------------+
          |                              |
     Check4Strep                    Remote laundries
  Investigate presence,             Investigate possible
  sources and spread                environmental prevention
          |                              |
          +--------------+---------------+
                         |
                  SToPPING ARF
          Validate rapid point-of-care
          testing for skin specimens
                         |
                         v
          Better evidence and implementation
                         |
                         v
             Improved Strep A prevention
                         |
                         v
                Reduced ARF and RHD
```

This is a simplified conceptual relationship, not a formal
organisational structure or a required sequence of clinical
interventions.

The important point is that the diagnostic trial sits within a wider
research ecosystem. A hackathon solution may be most useful when it
helps people understand evidence from one part of that ecosystem or
connect relevant information.

------------------------------------------------------------------------

# 5. What is the actual hackathon problem?

The published description says:

> Teams spend the day using AI to build something that helps the people
> working on this problem. You'll work with a synthetic dataset made for
> the day, so no real patient data is used.

This wording is a strong clue, but it does **not** reveal the exact
challenge brief, target user or dataset schema.

A reasonable interpretation is that the intended users may include:

  -----------------------------------------------------------------------
  Potential user                      Possible needs
  ----------------------------------- -----------------------------------
  Researchers                         Explore test results, diagnostic
                                      accuracy, patterns and research
                                      findings

  Trial coordinators                  Understand sample collection, test
                                      completion, invalid results and
                                      workflow issues

  Healthcare workers                  Understand testing outcomes and
                                      practical implementation
                                      difficulties

  Public-health teams                 Explore infection patterns,
                                      community-level differences and
                                      prevention opportunities

  Community-controlled health         Interpret and communicate locally
  services                            relevant findings
  -----------------------------------------------------------------------

The event may focus on only one of these groups. We should ask the
organisers rather than assume.

## Why the synthetic dataset is a clue

A synthetic dataset lets teams work with realistic-looking data without
exposing real patient information. It may be designed to represent
trial, testing, operational or community-level information.

It could enable teams to demonstrate:

-   Data analysis and quality checks.
-   Diagnostic-performance calculations.
-   Trend and anomaly detection.
-   Comparison between groups or sites.
-   Natural-language exploration of research data.
-   Reporting and communication of findings.

However, **the exact dataset contents are unknown until the organisers
share them**. The possible fields below are hypotheses based on the
trial's stated objectives, not confirmed schema details.

------------------------------------------------------------------------

# 6. What data might be provided?

Potential data categories to prepare for:

  -----------------------------------------------------------------------
  Potential dataset       Possible fields         Confidence / rationale
  ----------------------- ----------------------- -----------------------
  Diagnostic test results Sample ID, test type,   High: central to the
                          result, date            trial

  Laboratory comparison   Point-of-care result,   High: needed to
                          culture/reference       evaluate diagnostic
                          result                  performance

  Testing metadata        Specimen type, sample   Medium: useful for test
                          quality, invalid result evaluation

  Community/site          Community, clinic,      Medium: potentially
  information             location, collection    useful for comparing
                          date                    sites and patterns

  Treatment information   Antibiotic prescribed,  Medium: prescribing is
                          treatment type, dates   a stated research
                                                  interest

  Operational information Turnaround time,        Medium: implementation
                          operator, testing       and acceptability are
                          difficulties            relevant

  Environmental           Housing, laundry        Low for this specific
  information             access, washing         trial dataset; relevant
                          facilities              to wider research

  Longitudinal            Repeat infections,      Medium: depends on the
  information             previous test results   dataset design
  -----------------------------------------------------------------------

## Example: diagnostic data

A simplified synthetic dataset might look like this:

  Sample   Point-of-care skin test   Laboratory culture
  -------- ------------------------- --------------------
  S001     Positive                  Positive
  S002     Positive                  Negative
  S003     Negative                  Negative
  S004     Negative                  Positive
  S005     Positive                  Positive

From this, researchers could investigate:

-   **Sensitivity:** Of the samples positive by the reference method,
    how many did the point-of-care test detect?
-   **Specificity:** Of the samples negative by the reference method,
    how many did the point-of-care test correctly identify as negative?
-   **False positives:** Point-of-care positive, reference negative.
-   **False negatives:** Point-of-care negative, reference positive.
-   **Invalid results:** How often did the test fail to produce a usable
    result, if that field is available?

These calculations are more useful than simply reporting an overall
percentage of positive tests.

## Go beyond overall accuracy

If the dataset supports it, investigate:

-   Does performance differ by specimen type?
-   Are some sites experiencing more invalid tests?
-   Are there recurring circumstances associated with discordant
    results?
-   Are results consistent across operators?
-   Does performance change over the trial period?
-   Are there differences in sample quality or collection conditions?

The most useful tool may help researchers investigate **why** particular
results occur, not just display the headline diagnostic statistics.

------------------------------------------------------------------------

# 7. Research and operational gaps worth exploring

These are potential opportunities identified from the wider research
context. They are not confirmed hackathon tasks. Their usefulness
depends on the actual brief and dataset.

## Gap 1: Diagnostic performance is more than one number

**Potential solution: Diagnostic Intelligence Engine**

The trial needs to establish whether the point-of-care test is
sufficiently reliable for skin specimens. An overall sensitivity and
specificity figure may not explain where the test succeeds or fails.

Possible capabilities:

-   Automatically calculate diagnostic performance.
-   Identify patterns in false positives and false negatives.
-   Compare performance across specimen types, testing locations or
    other supported groups.
-   Highlight meaningful differences and uncertainty.
-   Generate evidence-backed explanations for researchers.
-   Flag small sample sizes or missing data that make comparisons
    unreliable.

**Potential differentiator:** Investigate why particular results are
occurring rather than producing a generic dashboard.

## Gap 2: Data is collected, but translating it into useful knowledge is difficult

**Potential solution: Community Health Research Copilot**

STARFISH-related work identifies challenges in using routine
primary-care data to monitor housing-associated infectious diseases.

Possible capabilities:

-   Ask natural-language questions about an approved dataset.
-   Compare infection trends between communities or time periods.
-   Generate charts from questions.
-   Explore associations between housing-related indicators and clinic
    presentations, if available.
-   Produce summaries for researchers or community-controlled health
    services.
-   Highlight missing data and limitations.

Example question:

> Which communities experienced the largest increase in skin infection
> presentations, and how confident can we be in that comparison?

**Potential differentiator:** A controlled interface to real statistical
analysis, rather than an LLM that guesses answers from raw data.

## Gap 3: Understanding where Strep A is present and how it may spread

**Potential solution: Transmission Pattern Explorer**

Check4Strep's sampling approach raises interesting research questions
about different sources and possible transmission pathways.

Possible capabilities:

-   Analyse positive samples by source.
-   Identify recurring combinations of positive sample types.
-   Explore temporal and geographical patterns.
-   Compare observations against hypotheses researchers want to
    investigate.
-   Highlight where more sampling or research may be useful.

Example question:

> What combinations of positive sample types have been observed, and
> what potential transmission pathways should researchers investigate?

**Important limitation:** Co-occurrence is not proof of transmission or
causation. The tool must label hypotheses as hypotheses and avoid
overstating what the data establishes.

## Gap 4: Evaluating environmental interventions

**Potential solution: Intervention Impact Analyser**

The remote laundry and wider environmental-health research creates an
opportunity to evaluate whether interventions are associated with
changes in infection rates.

Possible capabilities:

-   Compare infection trends before and after an intervention.
-   Compare communities with different intervention exposure, where
    appropriate data exists.
-   Account for population size and testing differences.
-   Identify confounding factors.
-   Generate evaluation reports.

**Important limitation:** A before-and-after change does not necessarily
prove that an intervention caused the change. Stronger evaluation
requires an appropriate study design and careful treatment of
confounders.

## Gap 5: Operational difficulties with point-of-care testing

**Potential solution: Point-of-Care Testing Operations Intelligence**

A diagnostic test can perform well scientifically but still be difficult
to implement in remote clinics.

Possible capabilities:

-   Identify sites with unusually high invalid-test rates.
-   Identify recurring testing bottlenecks.
-   Analyse turnaround times.
-   Investigate differences between operators, if recorded.
-   Highlight potential training, equipment or workflow issues.

**Potential differentiator:** Focus on practical implementation
reliability, not just clinical test performance.

## Gap 6: Research findings may not be accessible to communities

**Potential solution: Community Research Translator**

Research findings need to be communicated in ways that are useful and
appropriate for participating communities and organisations.

Possible capabilities:

-   Produce researcher-facing statistical reports.
-   Create plain-language summaries.
-   Generate accessible visual explanations of trends.
-   Explain uncertainty and limitations.
-   Support community-specific reporting.

**Important consideration:** This should be co-designed with relevant
communities and organisations. An LLM-generated summary should not
simply be distributed without review, governance and approval.

------------------------------------------------------------------------

# 8. Which opportunities look most promising?

A preliminary comparison:

  -----------------------------------------------------------------------
  Opportunity       Research          Potential         One-day
                    relevance         differentiation   feasibility
  ----------------- ----------------- ----------------- -----------------
  Diagnostic        Very high         High              High
  Intelligence                                          
  Engine                                                

  Transmission      Very high         Very high         Medium
  Pattern Explorer                                      

  Community Health  High              Medium            Very high
  Research Copilot                                      

  Point-of-Care     Very high         High              High
  Operations                                            
  Intelligence                                          

  Intervention      High              High              Medium
  Impact Analyser                                       

  Community         High              Medium            High
  Research                                              
  Translator                                            
  -----------------------------------------------------------------------

## My two leading candidates

### 1. Diagnostic Intelligence Engine

Why:

-   Directly connected to the SToPPING ARF trial.
-   Can produce measurable and defensible outputs.
-   Likely to be feasible if the dataset includes paired point-of-care
    and reference results.
-   Offers room to go beyond basic sensitivity and specificity
    calculations.

### 2. Transmission Pattern Explorer

Why:

-   Connects to the wider scientific question of how Strep A is present
    and may spread.
-   Could help researchers investigate relationships across different
    sample sources.
-   Has potential to be more distinctive than a generic healthcare
    dashboard.
-   Could generate useful research questions rather than pretending to
    establish causation.

These are starting hypotheses. The dataset should determine which idea
is actually viable.

------------------------------------------------------------------------

# 9. Questions to ask the research team on the day

Speaking to the research team before choosing an idea could save hours
of building the wrong thing.

1.  **What is the biggest current bottleneck in the SToPPING ARF trial:
    collecting samples, testing, interpreting results, or translating
    findings into action?**
2.  **What does the synthetic dataset represent?** Is it diagnostic
    validation data, longitudinal community data, operational data, or a
    combination?
3.  **Are we expected to build something specifically for SToPPING ARF,
    or can we address the broader STARFISH research programme?**
4.  **What questions do researchers currently struggle to answer using
    their existing data?**
5.  **Are there particular gaps in understanding Strep A transmission
    that you would like to investigate?**
6.  **Who is the intended end user of our solution?**
7.  **What would make a solution useful enough for the research team to
    continue developing after the hackathon?**

The most important questions are probably 2, 3 and 4. They will tell us
what the data supports and where the organisers see the opportunity.

------------------------------------------------------------------------

# 10. Suggested technical preparation

The goal is not to build a complete application before the event. It is
to be able to explore an unfamiliar dataset and build a useful prototype
quickly.

  Tool / library        Purpose
  --------------------- ----------------------------------------
  Python                General-purpose development
  Pandas                Data loading, cleaning and exploration
  Jupyter Notebook      Rapid experimentation
  SciPy / Statsmodels   Statistical analysis
  Scikit-learn          Clustering and anomaly detection
  Plotly                Interactive charts
  Streamlit             Fast dashboard or prototype interface
  GitHub                Collaboration and version control
  AI coding assistant   Accelerate implementation

## A useful practice exercise

Before the event, build a small prototype using a synthetic CSV with
test results.

It should:

1.  Load a CSV.
2.  Validate required columns and identify missing values.
3.  Calculate sensitivity, specificity and confusion-matrix counts from
    paired test results.
4.  Filter by date, site and specimen type.
5.  Plot trends and comparisons.
6.  Highlight unusual patterns without automatically claiming a cause.
7.  Generate a short natural-language summary based on calculated
    results.

This exercise would prepare the team for several of the most plausible
challenge directions.

## Suggested architecture

``` text
Synthetic research dataset
          |
          v
Data validation and cleaning
          |
          v
Statistical analysis
- Diagnostic performance
- Trends and comparisons
- Missing data
- Anomaly detection
          |
          v
AI research assistant
- Explains calculated findings
- Answers questions using controlled tools
- Identifies limitations
- Suggests follow-up investigations
          |
          v
Research insights
- Charts
- Evidence-backed summaries
- Areas requiring investigation
- Exportable reports
```

A useful design principle is to keep calculations deterministic. Python
should calculate the statistics; the LLM should explain the results and
help users explore them. Do not ask an LLM to calculate clinical
performance metrics from unstructured text when code can do it reliably.

------------------------------------------------------------------------

# 11. Responsible AI and Indigenous health considerations

This is not an optional extra. The event is explicitly concerned with
Aboriginal and Torres Strait Islander health.

Important considerations include:

## Indigenous Data Sovereignty and governance

-   Who owns and controls the data?
-   Who is permitted to access insights?
-   Are Aboriginal and Torres Strait Islander communities involved in
    decisions about how the technology is used?
-   Can community-controlled organisations use and communicate their own
    data?

## Practicality

-   Does the tool work with limited connectivity?
-   Can healthcare and research staff use it without extensive technical
    training?
-   Does it fit into existing workflows?
-   Can it handle missing or inconsistent data?

## Bias and interpretation

-   Does the model behave consistently across different communities?
-   Could small sample sizes create misleading conclusions?
-   Are differences in testing rates being mistaken for differences in
    infection prevalence?
-   Are correlations being presented as causes?
-   Does the system communicate uncertainty?

A useful question to keep in mind:

> Are we building something that helps communities make better
> decisions, or something that simply extracts information about them?

Useful resources:

-   [AIATSIS Code of Ethics for Aboriginal and Torres Strait Islander
    Research](https://aiatsis.gov.au/research/ethical-research/code-ethics)
-   [Lowitja Institute](https://www.lowitja.org.au/)
-   [Maiam nayri Wingara Indigenous Data Sovereignty
    Collective](https://www.maiamnayriwingara.org/)

------------------------------------------------------------------------

# 12. Proposed hackathon strategy

Do not spend the day building an idea before understanding the brief and
data.

A suggested one-day workflow:

  ------------------------------------------------------------------------
  Stage                             Approximate time Goal
  --------------------- ---------------------------- ---------------------
  Understand the brief                        30 min Identify the actual
                                                     user, problem and
                                                     success criteria

  Explore the dataset                         30 min Understand schema,
                                                     quality, variables
                                                     and patterns

  Select the problem                          30 min Agree on one
                                                     meaningful,
                                                     achievable use case

  Build the MVP                           2--3 hours Get the core
                                                     functionality working

  Test and improve                            1 hour Check edge cases,
                                                     assumptions and
                                                     usability

  Prepare the pitch                       Final hour Explain problem,
                                                     evidence, solution,
                                                     impact and
                                                     limitations
  ------------------------------------------------------------------------

## Suggested pitch structure

1.  **The problem:** What specific difficulty are researchers or
    healthcare workers facing?
2.  **The insight:** What did we discover in the synthetic dataset?
3.  **The solution:** What did we build using AI?
4.  **The impact:** How could this improve research, prevention or
    healthcare delivery?
5.  **The limitations:** What needs further validation before real-world
    use?

The demo should show why someone would actually use the tool, not merely
that an AI model is running.

------------------------------------------------------------------------

# 13. Final recommendation

The best preparation is to develop the ability to investigate the
research dataset, not to arrive with a pre-selected generic application.

My preferred starting direction is:

**A research intelligence tool that combines reliable statistical
analysis with an AI assistant to help researchers investigate diagnostic
performance, operational patterns and potential areas for further
study.**

However, the final idea should depend on the actual challenge brief and
data.

A good solution should ideally have:

1.  A meaningful data-analysis component.
2.  An AI component that adds genuine value.
3.  An interface designed for the actual end user.
4.  Explainable, evidence-backed outputs.
5.  A clear connection to preventing ARF and RHD.
6.  Appropriate treatment of uncertainty, privacy, community governance
    and limitations.

Do not assume the solution needs a trained machine-learning model. A
carefully designed combination of Python analytics, statistical methods,
an LLM and a practical interface may be more useful and more reliable.

------------------------------------------------------------------------

# 14. Reference links and further reading

## Directly related to Hack for Hearts and SToPPING ARF

-   [Heart Foundation -- SToPPING ARF
    trial](https://www.heartfoundation.org.au/)
-   [University of Queensland -- Poche Centre for Indigenous
    Health](https://poche.centre.uq.edu.au/stopping-arf-skin-trial)

## Related research programmes

-   [The Kids Research Institute Australia -- STARFISH
    research](https://www.kidsresearch.org.au/)\
-   [STARFISH-related research and
    Check4Strep](https://www.kidsresearch.org.au/)
-   [SToP trial -- process evaluation](https://pubmed.ncbi.nlm.nih.gov/)

*Note: The STARFISH and SToP programme descriptions in this document are
contextual research leads. Use the linked research publications and
programme pages to verify specific methods, dates and findings.*

## Indigenous health and data governance

-   [AIATSIS Code of
    Ethics](https://aiatsis.gov.au/research/ethical-research/code-ethics)
-   [Lowitja Institute](https://www.lowitja.org.au/)
-   [Maiam nayri Wingara](https://www.maiamnayriwingara.org/)

## Hackathon context

-   [Perth AI -- Hack for Hearts event
    information](https://perthai.org/)
-   [University of Queensland](https://www.uq.edu.au/)
-   [Heart Foundation](https://www.heartfoundation.org.au/)

------------------------------------------------------------------------

## Important caveats

-   The exact Hack for Hearts challenge brief and synthetic dataset
    schema have not been published in the information reviewed here.
-   Proposed dataset fields and solution concepts are hypotheses, not
    confirmed event requirements.
-   SToPPING ARF, STARFISH, Check4Strep and SToP are related through the
    broader Strep A prevention problem, but they are distinct research
    activities.
-   Diagnostic performance, transmission, intervention effectiveness and
    clinical treatment decisions require appropriate scientific and
    clinical validation.
-   Any real-world implementation involving Aboriginal and Torres Strait
    Islander communities must respect community involvement, governance
    and Indigenous Data Sovereignty.

**The key strategy: understand the research, inspect the data, identify
a genuine bottleneck and build something that helps the people doing the
work.**
