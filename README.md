# SToPPING ARF field app

A partner app for field teams doing point-of-care Strep A testing in remote communities. Built at the Hack for Hearts hackathon (AI Disrupt Summit, Perth, 12 December 2026).

The app links each skin-sore swab's rapid Roche cobas Liat result to its lab culture result. It flags missing and disagreeing pairs, and turns results into follow-up tasks. It works offline.

## Status

The map-first **Fieldwork** prototype is available in [app/](app/README.md). It includes state/community drill-down, testing trends, person histories, and simulated result import.

From the repo root, build with `npm.cmd --prefix app install` and `npm.cmd --prefix app run build`, then run `uv run --with-requirements app/requirements.txt python app/server.py`. Open **http://127.0.0.1:8765**. Use `npm` instead of `npm.cmd` outside Windows.

This is a local synthetic-data demonstration, not an authenticated clinical system. It does not diagnose, triage, or predict individual disease risk.

## Team plan

- [docs/PLAYBOOK.md](docs/PLAYBOOK.md): challenge, product, feature plan, demo script, AI guidance, day plan. This is a snapshot; the live, editable version is https://claude.ai/artifact/4DYqrXTGNSbAjNWs4Lw9JN.
- [docs/RESEARCH_REPORT.md](docs/RESEARCH_REPORT.md): full research report with citations.
- [docs/NEW_CALEDONIA_ANALYSIS.md](docs/NEW_CALEDONIA_ANALYSIS.md): analysis of New Caledonia's open school RHD screening data.
- [docs/SYNTHETIC_DATA_NOTES.md](docs/SYNTHETIC_DATA_NOTES.md): first look at the hackathon synthetic dataset in [strep-a-synthetic/](strep-a-synthetic/).
- [docs/DATA_MODEL.md](docs/DATA_MODEL.md): the shared data model ([model/model.sql](model/model.sql)) every feature builds on, with expected counts.

AI coding tools (Claude Code, Codex) should read `docs/PLAYBOOK.md` first for context.

## Data

Only the synthetic dataset provided by the organisers is used. No real patient data. Keep data files out of git (see `.gitignore`) unless the organisers say otherwise.
