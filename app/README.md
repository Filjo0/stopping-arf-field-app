# Fieldwork — Strep A observatory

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

## Role demonstration

Public health sees masked aggregates. Choose **Clinic nurse / AHP** and a clinic marked **replay** for the roster and inbox. Map navigation does not reassign the selected clinic. Reset simulated imports for the selected clinic from the information panel. **Coordinator** shows flagged test IDs and reasons only. **Community** opens a community release exported after approval in the offline dashboard. Use **Download community summaries**, never the internal audit log.

The role headers are selected by the user. They demonstrate a workflow and provide no authentication. See [Who can see what](../docs/PLAYBOOK.md#who-can-see-what).

## What is included

- Local ABS state outlines, all eight states/territories selectable; explicit no-coverage states.
- Synthetic community markers sized by recorded testing activity, not disease risk.
- State/community summary, monthly tests/positives, positivity with its denominator, and year-over-year seasonal comparison.
- A separate testing pathway and referral/completion pathway.
- Programme-event markers, a descriptive PoCT rollout comparison, and explicit lack of laundry/weather measurements.
- Clinic-scoped pseudonymous roster with result, recorded ARF/RHD and follow-up filters. Sort by ID or latest test. Only the detail view shows an age band.
- Linked synthetic person timeline, test/treatment details, and historical register and injection records.
- Simulated instrument inbox: sample matching, first and repeat runs, duplicate-message handling, and persistent local replay state.
- Responsive layout, keyboard-operable state/community markers, native modal focus handling, loading/error/empty states.

## Historical baseline and replay

The historical baseline is **31 October 2025**. Later records are withheld. Laboratory results whose calculated availability falls after the cutoff are pending at baseline; later treatment dates are withheld too. The source has no completion timestamps for follow-up, so historical completion is a source snapshot, not an exact event replay.

The inbox selects six later PoCT samples belonging to already-observed participants. Receiving a result adds only that selected visit/run. It does not expose every other event up to the new simulated date. Imported treatment, laboratory comparisons, and follow-up remain unknown: source outcomes are not automatically copied into the demonstration.

Repeats update one testing episode. Re-sending a message is idempotent and does not increment the test count. Replay state is stored in gitignored `app/.local/replay.json`. The workspace information panel can reset simulated imports without changing the source data.

## Boundaries

This is a **synthetic staff demo**, not an authenticated clinical product. It binds only to loopback. Do not put real patient data into it or expose it as a multiuser service. No diagnosis, risk score, triage, or treatment recommendation is generated.

Only explicit participant-to-register links are joined. Missing links do not imply absent disease history. Person tables display the latest observed history, independently of the chart's period selector, as stated beside the table. Seasonal comparisons use all complete observed months. Imported months are partial replay months, not complete surveillance periods.

Aggregate counts of 1–4 are masked in the UI; positivity is hidden when its numerator/complement is small. This internal synthetic interface is not a disclosure-certified export surface; source-shaped API responses and individual records are available locally. Shareable outputs must use the stricter `*_public` views in the SQL model and an approved access/aggregation policy.

No laundering, rainfall, temperature, household, or strain data is available. Programme comparisons are descriptive and observation periods differ. Geographic positions and communities are invented/approximate. Region membership, not polygon containment of jittered coordinates, determines state assignment.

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
