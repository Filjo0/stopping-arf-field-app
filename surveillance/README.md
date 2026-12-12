# Strep A surveillance and early warning

Tracks test volume and observed positivity separately. Clinic view uses visits through 15 December 2025. Weekly analysis uses complete weeks through 14 December. Read [docs/FEASIBILITY.md](../docs/FEASIBILITY.md) for what the data supports, the method and the results.

## Run

Open `out/dashboard.html` directly for the offline demo. To regenerate the committed data use a full run. Use `--html-only` after template changes. Quick runs are development samples and change the evaluation estimates.

The evidence label compares recent valid tests with the estimated sample size for detecting a doubling in positivity odds. It describes sample size only. It does not establish an outbreak.

```bash
uv venv .venv && uv pip install --python .venv/bin/python -r surveillance/requirements.txt
.venv/bin/python surveillance/run.py          # about 1 minute; add --quick while developing
open surveillance/out/dashboard.html          # self-contained, works offline
.venv/bin/python -m pytest surveillance/tests
```

The React app in [early-warning/](../early-warning/README.md) shows the outputs only (map, outbreak probability, confidence, observed burden, what to consider) and reads `surveillance/out/results.json`:

```bash
cd early-warning && npm install && npm run dev
```

`dashboard.html` is the static page built by the pipeline. It opens on the same output view; "How it works" at the top right leads to the other views: Clinic view, the rollout comparison and the method pages. Each view has a URL so a presenter can jump straight to it:

| URL | View |
|---|---|
| `dashboard.html#situation` | The map of Australia with this week's statuses, and the outputs for the place selected |
| `dashboard.html#clinic` | Clinic view: care pathway, time to treatment and the read-out a person approves |
| `dashboard.html#impact` | Did rapid testing help? Rollout communities against communities still waiting |
| `dashboard.html#proof` | Does it work? The same place under two scenarios, played week by week, with the headline figures |
| `dashboard.html#methods` | Evidence and methods: `#methods:evaluation`, `#methods:burden`, `#methods:quality` |

Options follow the view, separated by colons, in any order. This week: `regions`, `unit=C013` (open a community or region), `zoom=R04` (zoom the map to a region), `week=30`, `filter=3` (highlight one status), `list` (the list in place of the map), `evidence` (open the evidence for the selected unit), `counts` (show counts under 5). Does it work: `community` (the single-community example), `explore` and `scenario=outbreak_more` (the one-at-a-time scenario explorer). Evidence and methods: `evalcommunity` (the single-community table; whole region is the default). Any view: `theme=light` or `theme=dark`. Example: `dashboard.html#situation:unit=C013:evidence:theme=light`. Earlier links still open: `#scenario:testing_surge`, `#evaluation`, `#burden`, `#quality`, `#situation:regions`.

## Map

The outline of Australia and its state and territory borders is embedded in `dashboard_template.html`, so the page needs no network. Source: Natural Earth, Admin 1 - States, Provinces, 1:10m ([naturalearthdata.com](https://www.naturalearthdata.com/)), which is in the public domain. It was cut down to the Australian features, simplified to a tolerance of 0.006 degrees and projected (equirectangular, longitude scaled by the cosine of 26°S); it adds about 29 KB. Community and region locations come from the synthetic dataset: they are approximate and invented, and the map says so. No real place names are drawn.

## Layout

| File | What it does |
|---|---|
| `gas_surveillance/ingest.py` | Reads the tables and the HL7 feed, runs quality checks, builds weekly counts |
| `gas_surveillance/baseline.py` | Expected tests and expected positivity, fitted on the training weeks only |
| `gas_surveillance/detect.py` | The two CUSUM channels, threshold calibration and the status rule |
| `gas_surveillance/simulate.py` | Stress-test scenarios, comparison detectors, testing-rate power table |
| `gas_surveillance/forecast.py` | Monthly forecasts and the rolling-origin backtest against baselines |
| `gas_surveillance/burden.py` | PoCT accuracy, corrected positivity, detection floor and scenario range |
| `gas_surveillance/context.py` | Seasonality tests and the region-month ARF association |
| `run.py` | Runs everything, writes `out/results.json` and `out/dashboard.html` |
| `dashboard_template.html` | The interface. `run.py` embeds the results into it |

## Settings worth knowing

All in `gas_surveillance/detect.py`: the outbreak size the burden channel is tuned to (`ODDS_RATIO = 2`), the false-signal rate per unit per year (`FALSE_ALARM = 0.05`, watch level `WATCH_ALARM = 0.25`), and the evidence window for the confidence statement (`WINDOW = 8` weeks). `TRAIN_WEEKS = 104` in `run.py` sets how much history the baseline learns from.

## Ground rules kept

Synthetic data only. No diagnosis, triage or treatment advice. No scoring or ranking of communities: lists are alphabetical and each unit gets a status with its evidence. Counts under 5 are hidden by default.
