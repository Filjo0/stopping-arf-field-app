# StreapAhead

Strep A surveillance and care-pathway dashboard for community-controlled health services, built on synthetic point-of-care testing data at the Hack for Hearts hackathon (AI Disrupt Summit, Perth, 12 December 2026).

## Start here

[Two-minute presentation and judge questions](docs/STREAPAHEAD_PITCH.md) · [Guide to every tab](docs/TAB_GUIDE.md)

Choose **Start guided demo** for a six-step tour. **Share this view** copies area filters and the current workspace. A report draft stays in its browser tab. The public test closes on 13 December 2026 at 2:59 pm Perth time.

**[Open the 24-hour public demo](https://filjo0.github.io/stopping-arf-field-app/)** · [Clinic & impact](https://filjo0.github.io/stopping-arf-field-app/#clinic) · [Early warning](https://filjo0.github.io/stopping-arf-field-app/#warning)

Under Explore & plan, expand **See monthly demand and climate limits**. Across 24 synthetic tropical communities the model estimates 2.3 times as many tests in February as in August. The network shows no detectable seasonal change in positivity (p = 0.901). The data have no weather measurements. Use this pattern to discuss staffing and supplies, without attributing changes to rainfall.

The public site serves precomputed synthetic aggregates. Custom intervention dates and local AI drafting require the local version. Approvals stay in the browser. Use synthetic examples only.

To rebuild the static demo from the repository root after installing dependencies and refreshing both reports, run the following commands. Publish only the contents of app/pages-build on the gh-pages branch.

```sh
python app/export_demo.py
npm --prefix app run build -- --mode pages --outDir pages-build
python -c "import shutil; shutil.copytree('app/pages-data','app/pages-build/data',dirs_exist_ok=True); shutil.copy('surveillance/out/dashboard.html','app/pages-build/clinic.html'); shutil.copy('early-warning/out/index.html','app/pages-build/early-warning.html')"
```


**Integrated demo** — Launch StreapAhead below and open [the local app](http://127.0.0.1:8765/). Explore & plan shows the map and service trends. Clinic & impact opens the care pathway and rollout comparison. Early warning separates changes in testing volume from changes in positivity. Approved summaries opens a reviewed community export. There is no individual inbox or roster.

**Offline fallback** — Download the raw [Clinic & impact HTML](surveillance/out/dashboard.html) and [Early warning HTML](early-warning/out/index.html) and open each saved file in a browser. No build is required. Only optional AI drafting needs a running local model.

Start with NT Region A, September–November 2025. Of 70 positive visits, 44 had same-day treatment recorded. Under **Did rapid testing help?**, compare September 2023 starters with later adopters. The difference in changes was +38.3 percentage points, an association in synthetic data. Under **How well it works**, the regional alarm figures are simulated.

The two demos use different cutoffs. StreapAhead replays from 31 October 2025. Clinic view covers visits through 15 December and weekly monitoring through 14 December. Thirty unresolved instrument results have valid laboratory fallbacks, leaving zero unresolved across both routes in the full synthetic dataset.

## StreapAhead setup

The map-first **StreapAhead** prototype is available in [app/](app/README.md). It includes state/community drill-down, testing trends, seasonal comparisons, and area-level care aggregates.

Run these commands from the repository root with Node.js, npm and uv installed. Use npm.cmd on Windows if PowerShell blocks npm.

```sh
npm --prefix app ci
npm --prefix app run build
uv run --with-requirements app/requirements.txt python app/server.py
```

The two HTML reports are prebuilt. To refresh them, run the [surveillance pipeline](surveillance/README.md) and rebuild [Early warning](early-warning/README.md). The HTML reports use aggregates. The source dataset and intermediate results.json contain synthetic individual records. Share only reviewed community exports.

This is a local synthetic-data demonstration, not an authenticated clinical system. It does not diagnose, triage, or predict individual disease risk.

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
