# SToPPING ARF field app

Strep A surveillance and care-pathway dashboard for community-controlled health services, built on synthetic point-of-care testing data at the Hack for Hearts hackathon (AI Disrupt Summit, Perth, 12 December 2026).

It answers: what are we seeing, can we trust the numbers, are people getting timely care, is point-of-care testing making a difference, and what needs a person's attention. It separates more testing from more infection, runs offline, and every shared read-out is approved by a person.

## Status

- **Surveillance dashboard (Matthew):** two-channel early warning that tells a testing surge from rising positivity, with forecasts, burden limits and data-quality checks. Currently on branch `GAS-Early-Warning-&-Disease-Intelligence`, folder `surveillance/`; see its README to run it.
- **Clinic view (in progress):** care-pathway funnel, time to treatment and an approved plain-English read-out. Brief: [briefs/CLINIC_VIEW.md](briefs/CLINIC_VIEW.md).
- **Shared data model:** [model/model.sql](model/model.sql), documented in [docs/DATA_MODEL.md](docs/DATA_MODEL.md).

## Team plan

- [docs/PLAYBOOK.md](docs/PLAYBOOK.md): challenge, product, feature plan, demo script, AI guidance, day plan. This is a snapshot; the live, editable version is https://claude.ai/artifact/4DYqrXTGNSbAjNWs4Lw9JN.
- [docs/RESEARCH_REPORT.md](docs/RESEARCH_REPORT.md): full research report with citations.
- [docs/NEW_CALEDONIA_ANALYSIS.md](docs/NEW_CALEDONIA_ANALYSIS.md): analysis of New Caledonia's open school RHD screening data.
- [docs/SYNTHETIC_DATA_NOTES.md](docs/SYNTHETIC_DATA_NOTES.md): first look at the hackathon synthetic dataset in [strep-a-synthetic/](strep-a-synthetic/).
- [docs/DATA_MODEL.md](docs/DATA_MODEL.md): the shared data model ([model/model.sql](model/model.sql)) every feature builds on, with expected counts.

AI coding tools (Claude Code, Codex) should read `docs/PLAYBOOK.md` first for context.

## Data

Only the synthetic dataset provided by the organisers is used. No real patient data. The organisers' synthetic dataset (Interfuze, CC BY-NC 4.0) is in [strep-a-synthetic/](strep-a-synthetic/). Map outlines: ABS ASGS 2021, CC BY 4.0.
