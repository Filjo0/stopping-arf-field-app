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

The static report opens on Clinic view. The [Early warning React app](../early-warning/README.md) provides the interactive map and simulation. Both are available through [Fieldwork](../README.md).

The pipeline stores synthetic visit rows in results.json for reproducible calculations. The HTML build uses pathway.py to compute period totals, distinct people, medians, monthly test methods and pooled rollout comparisons before embedding aggregate results.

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
