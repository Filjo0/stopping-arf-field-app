# Data model

Everyone builds on the same few views in [model/model.sql](../model/model.sql), so the dashboard, the read-out, the flags and the review screen all show the same numbers. It's written for [DuckDB](https://duckdb.org), which reads the CSVs in `strep-a-synthetic/data/` directly. There is nothing to import.

## Run it

From the repo root:

```bash
pip install duckdb
python -c "import duckdb; con = duckdb.connect('strep.duckdb'); con.execute(open('model/model.sql').read()); print(con.sql('select * from model_checks'))"
```

Or, with the DuckDB command-line tool: `duckdb strep.duckdb < model/model.sql`.

`strep.duckdb` is a local file. Don't commit it.

## The views

| View | One row per | Used by |
|---|---|---|
| `test_fact` | Strep A test (one per eligible visit) | Everything |
| `community_month` | Community per month, 2023-01 to 2025-12, including months with no tests | Bronze dashboard and map, read-out, going quiet |
| `poct_before_after` | Community × before/after its own point-of-care start | Silver: did it help? |
| `data_flags` | Record someone should look at | Silver trust flags, Gold review screen |
| `flag_status` | Flag, with its latest review action | Gold review screen |
| `model_checks` | Check name | Confirming the model loaded correctly |

The app writes to two tables (the model creates them and never wipes them):

| Table | What goes in it |
|---|---|
| `flag_reviews` | Each fix, explanation or approval of a flag: the field, old and new value, who did it, when. This is the audit log. |
| `readouts` | Each read-out: the computed numbers, the AI draft, the text a person approved, who approved it, when. This is "where a person says yes". |

## Key definitions

- **Final result:** `result_2_if_repeat` if present, otherwise `result_1`. `result_class` is `positive`, `negative` or `no valid result` (invalid, indeterminate or aborted, even after a repeat).
- **Positivity:** positives ÷ tests with a valid result.
- **Days to treatment:** from the treatment table, for positives that were treated.
- **Point-of-care live:** the visit date is on or after the community's `poct_start_date`. Communities with no start date never had it.
- **Wet season:** November to April (northern Australia).
- **Suppress:** fewer than 5 tests in a community-month. Hide those counts anywhere people see them.
- **Going quiet:** a month's tests fall below half the community's own average over the previous 6 months (only where that average is at least 5). A community is never compared with other communities.

## Flags

| Flag | Rule | Expected count |
|---|---|---|
| `POSITIVE_NOT_TREATED` | Positive, no treatment recorded | 503 |
| `FOLLOW_UP_OPEN` | Referred, follow-up not completed | 1,186 |
| `OFF_PROTOCOL` | Sample not collected according to protocol | 649 |
| `NO_VALID_RESULT` | No valid result, even after a repeat | 30 |
| `ANALYSER_MISMATCH` | The analyser's last run disagrees with the recorded result | 0 (the synthetic records match; real clinic data would not) |

Every flag has a stable `flag_id` (`TYPE:visit_id`), so reviews stay attached when the model is re-run.

## Expected values in `model_checks`

These were counted independently from the CSVs. If yours differ, the model or the data has changed.

| Check | Value |
|---|---|
| tests | 11,509 |
| poct tests | 5,922 |
| tests while poct live | 5,925 |
| positives | 4,885 |
| no valid result | 30 |
| communities with tests | 43 |

## Rules the model follows

- Synthetic data only. No real patient, community or personal data goes into these tables.
- No scoring or ranking of communities. Comparisons are a community against its own past.
- The AI never computes numbers. It writes text from the numbers in `readouts.numbers_json`, and a person approves it.
