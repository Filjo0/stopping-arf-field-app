# StreapAhead — Strep A observatory

A local map-first prototype: Australia → state → community → person. Built with React, TypeScript, D3 Geo, and the shared DuckDB model. It needs no map tiles, external fonts, hosted APIs, or AI inference to operate.

## Run

From the repository root:

```powershell
npm.cmd --prefix app install
npm.cmd --prefix app run build
uv run --with-requirements app/requirements.txt python app/server.py
```

Open **http://127.0.0.1:8765**. On macOS/Linux use `npm` instead of `npm.cmd`. If using pip, install `app/requirements.txt` and run `python app/server.py` from the root. Windows needs `tzdata` for DuckDB's timezone-aware timestamps.

For frontend development, leave the API running and execute `npm.cmd --prefix app run dev`; Vite uses port 5173 and proxies `/api` to 8765. The production Python server serves the compiled app on one port. Use `--port` to change its production port (the development proxy defaults to 8765).

## Workspace access

Area-level analysis and the approved community-summary viewer are available. Individual records, coordinator test-ID queues and instrument inbox routes are disabled for all request headers. This supersedes earlier role previews. The community viewer remains local and cannot authenticate approval. Summary masking from main is retained.

## What is included

- Local ABS state outlines, all eight states/territories selectable; explicit no-coverage states.
- Synthetic community markers sized by recorded testing activity, not disease risk.
- State/community summary, monthly tests/positives, positivity with its denominator, and year-over-year seasonal comparison.
- A separate testing pathway and referral/completion pathway.
- Programme-event markers, a descriptive PoCT rollout comparison, and explicit lack of laundry/weather measurements.
- Selection-specific treatment recording, unresolved results, and turnaround aggregates.
- Seasonal tests, positives, and positivity by year, plus complete calendar-season totals.
- No individual records, identifiers, or instrument inbox are exposed through the UI or HTTP API.
- Responsive layout, keyboard-operable state/community markers, native modal focus handling, loading/error/empty states.

## Historical baseline and internal replay

The historical baseline is **31 October 2025**. Later records are withheld. Laboratory results whose calculated availability falls after the cutoff are pending at baseline; later treatment dates are withheld too. The source has no completion timestamps for follow-up, so historical completion is a source snapshot, not an exact event replay.

The internal replay fixture selects six later PoCT samples belonging to already-observed participants. Receiving a result adds only that selected visit/run. It does not expose every other event up to the new simulated date. Imported treatment, laboratory comparisons, and follow-up remain unknown: source outcomes are not automatically copied into the demonstration.

Repeats update one testing episode. Re-sending a message is idempotent and does not increment the test count. Replay state is stored in gitignored `app/.local/replay.json`. Replay is retained for internal tests; individual import and record routes return 404.

## Boundaries

This is a **synthetic staff demo**, not an authenticated clinical product. It binds only to loopback. Do not put real patient data into it or expose it as a multiuser service. No diagnosis, risk score, triage, or treatment recommendation is generated.

Only explicit participant-to-register links are joined. Missing links do not imply absent disease history. Seasonal comparisons use all complete observed months. Imported months are partial replay months, not complete surveillance periods.

Aggregate counts of 1–4 are masked in the UI; positivity is hidden when its numerator/complement is small. This internal synthetic interface is not a disclosure-certified export surface; only area-level summaries are exposed by the HTTP API. Shareable outputs must use the stricter `*_public` views in the SQL model and an approved access/aggregation policy.

No laundering, rainfall, temperature, household, or strain data is available. Geographic positions and communities are invented/approximate. Region membership, not polygon containment of jittered coordinates, determines state assignment.

## Evaluate, prepare, and review

The selected area's **Evaluate & prepare** panel has three tabs. These use the fixed historical cutoff, independently of the chart period and replay events.

- **Evaluate an intervention:** select a recorded programme, community PoCT rollout, or custom start date and a 3/6/12-month window. The transition month is excluded. Complete post-start months are matched to the same months one year earlier. Outcomes include turnaround, time to treatment, treatment recording, positivity, scheduled doses given, and ARF episodes per 1,000 fixed community residents. This ARF measure is not a year-specific person-time incidence estimate and does not connect individual infections to later ARF. Treatment delay only includes treated positives with valid recorded dates; it excludes untreated episodes.
- **Comparison communities:** same jurisdiction and remoteness, outside the selected intervention group. For PoCT, their recorded rollout must be later than the entire analysed post-window. Programme controls are outside the programme's recorded regions, which is absence of recorded exposure rather than verified non-exposure. Custom dates have no invented controls. A difference in changes is shown only with at least two controls, three matched months, and sufficient values in all four cells. Pre-trend equivalence, causal identification and confidence intervals are not established. Concurrent programmes and changing testing mix can explain differences; estimates are explicitly descriptive.
- **Plan next month:** forecasts all testing episodes for November 2025 from complete data through October 2025. A same-month-last-year baseline is compared with recent-volume-adjusted seasonality in expanding-window, one-step backtests. The adjusted model is selected only for at least 10% lower mean absolute error. Model selection and reported error use the same backtest, not an independent final validation. The planning range uses the 80th percentile of absolute historical errors; it is not a calibrated interval. Editable PoCT share, extra runs and supply buffer yield cartridge scenarios; stock, wastage and lead times are not known. Real weather is not joined to fictional communities.
- **Quiet & quality:** alphabetical community checks compare the latest three complete months with the same months a year earlier. Fewer than half as many tests with at least 20 baseline tests triggers review, not an outbreak or access diagnosis. Sparse baselines are marked insufficient. Aggregate quality checks identify duration/treatment contradictions, missing fields, unresolved results, protocol deviations, unknown treatment and missing/duplicate PoCT sequences. Flags can overlap and are not exhaustive. Quiet signals require checking feed completeness and service availability before interpreting disease change.

Early PoCT introductions may have no comparable pre-period because GAS data begins in 2023. The app withholds unsupported comparisons instead of manufacturing history. Longer register history supports earlier programme evaluations. All results remain synthetic demonstrations, not evidence that a real programme worked.

## Checks

```powershell
npm.cmd --prefix app run build
npm.cmd --prefix app test
uv run --with-requirements app/requirements.txt python app/test_server.py
```

The tests cover map-ring orientation, source cutoffs, state totals, withheld future outcomes, repeat runs, duplicate/out-of-order messages, linked histories, filters, and replay reset. The shared SQL model has its own suite in `model/test_model.py`.

## Attribution

- Hack for Hearts synthetic dataset, Interfuze — CC BY-NC 4.0.
- Map boundaries: Source: ABS, ASGS Edition 3 — CC BY 4.0. Local rendering normalizes ring orientation and omits degenerate/remote island polygons outside the mainland/Tasmania display extent; original GeoJSON is unchanged.
