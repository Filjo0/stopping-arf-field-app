# Strep A early warning: the app

A React app that shows the outputs of the surveillance pipeline and nothing else: where the signals are, and for the place you select, the estimated probability of a positivity rise, the confidence, the observed burden and what to consider.

Synthetic data only. It is decision support for public health review. It does not diagnose, and it does not rank communities.

## Run

Run the pipeline first so `surveillance/out/results.json` exists (see [surveillance/README.md](../surveillance/README.md)). Then:

```bash
cd early-warning
npm ci
npm run dev        # development server with live reload
npm run build      # writes out/index.html, one self-contained file that opens offline by double-click
npm test           # unit tests for the output logic and the map layout
```

The app reads `surveillance/out/results.json` directly, so rebuild after re-running the pipeline.

A link can open a place, a week or a theme: `#unit=C013`, `#unit=R01`, `#week=30`, `#level=regions`, `#theme=dark`, joined with `&`.

## What each output is

| Output | What is shown | Where it comes from |
|---|---|---|
| Status on the map | One of five statuses per community or region, as a shape, an icon and a label | The two-channel weekly test in the pipeline |
| Probability of a positivity rise | The chance that the share of tests positive is at least 15% above expected over the last 8 weeks | `weekly.p_rise`. Not shown when coverage is insufficient |
| Confidence | Low, Medium or High | Tests in the last 8 weeks against the number needed to tell a doubling from chance (under half, under all, all) |
| Observed burden | Detected infections per 1,000 people a year and the share of tests positive, over 12 months | Monthly counts. It is a floor: people who were not tested are not counted, which the hatched part of the bar stands for |
| Consider | Short actions for human review; select one for the full sentence | Fixed wording per status |

Counts from 1 to 4 are never shown for a single community. Lists are alphabetical and nothing is shaded by value.

## Layout

| File | What it does |
|---|---|
| `src/outputs.js` | Pure functions: the outputs for one place, small-count hiding, the plain-language reading |
| `src/mapLayout.js` | Map projection, and marker and label placement without overlaps |
| `src/camera.js` | The perspective camera for the 3D map: every point is projected into a plain SVG, so there is no WebGL |
| `src/components/MapView.jsx` | The 3D map: a pin per region or community, all the same height. Drag to turn and tilt; buttons for turn, reset, 3D or Flat |
| `src/components/PlaceEvidence.jsx` | "Details" for a place: the reading in words, monthly charts, accumulated evidence, outlook |
| `src/components/Chart.jsx`, `Plane.jsx`, `pieces.jsx` | The chart, the two-channel plane and small shared parts |
| `src/views/ProofView.jsx` | "Does it work?": two simulated truths on the plane, with a week scrubber, and all 8 scenarios |
| `src/views/MethodsView.jsx` | "Evidence and methods": stress tests, burden and limits, data quality |
| `src/components/OutputCard.jsx` | The output tiles for the selected place, and the network-wide burden before one is selected |
| `src/components/StatusKey.jsx` | Count of places in each status; selecting a row highlights it on the map |
| `src/geo/australia.json` | Outline of Australia. Natural Earth, Admin 1 - States, Provinces, 1:10m, public domain, simplified |

The method, the stress tests and the limits are in [docs/FEASIBILITY.md](../docs/FEASIBILITY.md) and in the app under "How it works". The static page `surveillance/out/dashboard.html` shows the same content without React.
