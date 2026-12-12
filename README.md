# SToPPING ARF field app

Strep A surveillance and care-pathway dashboard for community-controlled health services, built on synthetic point-of-care testing data at the Hack for Hearts hackathon (AI Disrupt Summit, Perth, 12 December 2026).

It answers: what are we seeing, can we trust the numbers, are people getting timely care, is point-of-care testing making a difference, and what needs a person's attention. It separates more testing from more infection, runs offline, and every shared read-out is approved by a person.

## Status

The map-first **Fieldwork** prototype is available in [app/](app/README.md). It includes state/community drill-down, testing trends, seasonal comparisons, and area-level care aggregates.

From the repo root, build with `npm.cmd --prefix app install` and `npm.cmd --prefix app run build`, then run `uv run --with-requirements app/requirements.txt python app/server.py`. Open **http://127.0.0.1:8765**. Use `npm` instead of `npm.cmd` outside Windows.

This is a local synthetic-data demonstration, not an authenticated clinical system. It does not diagnose, triage, or predict individual disease risk.

- **Run the demo:** open [surveillance/out/dashboard.html](surveillance/out/dashboard.html) in a browser. It is one self-contained file and works offline. It opens on the **Clinic view** (care pathway, time to treatment, approved read-out); the other tabs are Matthew's early-warning engine (testing surge vs rising positivity), scenario tests, evaluation, burden limits and data quality. To rebuild it: see [surveillance/README.md](surveillance/README.md).
- **Clinic view:** built from [briefs/CLINIC_VIEW.md](briefs/CLINIC_VIEW.md); data from `surveillance/gas_surveillance/pathway.py`, checked by `surveillance/tests/test_pathway.py`.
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
