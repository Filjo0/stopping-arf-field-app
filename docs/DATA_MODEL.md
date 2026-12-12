# Surveillance data model

The shared [DuckDB SQL model](../model/model.sql) keeps dashboard calculations, record review, and read-outs consistent. Everything is synthetic. Counts describe this dataset, not real communities or clinical effectiveness.

## Run and verify

Run from the repository root:

```bash
uv run --with-requirements model/requirements.txt python model/workflow.py --database strep.duckdb
uv run --with-requirements model/requirements.txt python model/test_model.py
```

Alternatively install `model/requirements.txt` with pip and run the same Python files. The tested DuckDB version is pinned. Fresh databases can execute `model/model.sql` directly. Use `workflow.load_model(connection)` for existing databases: it wraps loading and migration in a transaction.

Source CSVs remain unchanged. Local `.duckdb` files are gitignored. Raw fields are read as strings, then explicitly converted with `try_cast`; missing or malformed values remain distinguishable from a recorded No. Audit timestamps use UTC. Source collection times remain clinic-local; instrument analysis timestamps are UTC and are not subtracted from local times without conversion.

## Views and grain

| View | Grain / purpose |
|---|---|
| `raw_*` | Read-only source records, including visits, tests, runs, register patients, ARF, and prophylaxis |
| `approved_corrections`, `correction_patches` | Latest approved change for each record field; deterministic decision order |
| `effective_*` | Sources with approved field corrections applied, including intentional nulls |
| `visit_fact` | Every visit, including visits ineligible for testing; eligibility and recorded versus date-derived PoCT availability |
| `test_run_summary` | One test's run count, first-run failures, final interpretation, and device metadata |
| `test_fact` / `effective_test_fact` | One test, with clinical-record context, treatment, follow-up, and separate instrument/laboratory resolution |
| `hl7_messages` | Every raw message arrival, including retransmissions |
| `hl7_message_fact` | One message ID; identical retransmissions collapse, conflicting payloads have no selected result |
| `hl7_ingestion_summary`, `hl7_ingestion_flags` | Duplicate, conflicting, missing-ID, unmatched, and result-mismatch checks |
| `paired_test_comparison` | PoCT tests with a valid laboratory comparator, explicitly separating unresolved instrument results |
| `dataset_coverage` | First and last observed source visit |
| `community_month` | Programme community × month, including zero recorded activity, visits, tests, and follow-up denominators |
| `community_month_public` | Suppressed presentation data for exports, read-outs, and the dashboard |
| `followup_summary` | Referred visits, completion, explicit non-completion, and unknown follow-up |
| `rollout_month` | Monthly data aligned to each community's rollout date |
| `poct_before_after` | Descriptive pre/post summaries within 12 months on either side; never-started communities excluded |
| `poct_before_after_public` | Suppressed rollout summaries |
| `arf_event_fact`, `arf_rollout_month` | Recorded ARF episodes and explicit preceding-visit links; descriptive counts, not attributed effects |
| `prophylaxis_worklist` | Historical scheduled doses marked missed; not a current treatment instruction |
| `data_flags`, `flag_status` | Reviewable inconsistencies and current assessment/pending-correction state |
| `flag_counts`, `model_checks` | Reconciliation checks; flag counts include zero-count types |

All non-`public` views are internal analysis/worklist views. A database view is not an access-control boundary: the eventual application must authorize community access and restrict raw/internal queries. Do not send raw worklists to public read-outs.

## Definitions and analytical limits

- **Final test result:** nonblank repeat result, otherwise first result. Positive, negative, and no valid result remain distinct.
- **Laboratory fallback:** all 30 tests with an unresolved final instrument result have a recorded laboratory result. They remain instrument failures, but their episode status is `resolved by laboratory`, not `unresolved`.
- **Positivity:** positives divided by valid test results. Laboratory fallback is not silently substituted into the instrument accuracy denominator.
- **Treatment delay:** recomputed from visit and treatment dates after approved corrections. The source delay is retained separately. This is visit-to-treatment, not result-to-treatment.
- **Unknown versus No:** absent treatment/outcome records generate missing-record flags, not assertions that care did not occur.
- **Follow-up:** completed referred visits divided by referred visits. No follow-up due date exists, so open referrals are not automatically overdue.
- **Season:** `nov_apr_period` is a calendar grouping, not an assertion that all states have a northern wet season. The former `wet_season` column was intentionally removed.
- **Coverage:** the final observed source visit is 2025-12-15. December is incomplete and excluded from alerts and before/after summaries. A zero means no recorded tests; there is no independent feed-completeness log proving that no tests occurred.
- **Going quiet:** requires a complete current month, six complete preceding months with a mean of at least five tests, and testing below half both that mean and the same month last year (also at least five tests). `below_recent_baseline` exposes the simpler descriptive comparison separately. The annual comparator is conservative, not a validated anomaly model.
- **Rollout:** use relative months -12 through 11, excluding incomplete months. `observed_months`, `has_both_periods`, and `complete_pair` expose unequal observation. All supplied rollout dates are month starts; a future mid-month rollout requires splitting or excluding its transition month before interpreting the comparison.
- **No causal estimates or rankings.** The SQL model compares a community with its own past. The separate rollout analysis compares pooled groups of communities starting in a given month with later adopters over the same months. These groups can differ in other ways. ARF counts have no causal attribution to PoCT.
- **Historical register:** ARF location comes from the supplied patient's community, not a verified historical residence trajectory. Missed BPG doses are historical records requiring context, not clinical recommendations.

## Disclosure policy

The previous documentation suppressed only months with fewer than five tests, while the playbook requested protection of small counts. The model now suppresses the entire numeric presentation row when tests are below five or any relevant positive cell/complement is 1–4. Complements include negative results, non-PoCT tests, and positive records with treatment recorded. Structural zero cells are allowed when the overall test count is at least five.

Suppressed rows have null counts, rates, and medians in the public views. Rolling baselines and alert flags are not exposed in the public view because they can reveal hidden history. This intentionally reduces available detail. Do not reconstruct missing cells from internal views, publish overlapping totals that reveal them, average community positivity rates, or sum suppressed rows as if they represented complete regional totals. Additional regional reporting needs its own aggregate disclosure review.

## Corrections and approval

Use the functions in [workflow.py](../model/workflow.py), rather than inserting decisions directly:

```python
from model.workflow import load_model, propose_correction, decide_correction

load_model(con)
proposal = propose_correction(
    con, flag_id="FOLLOW_UP_OPEN:V...", record_type="outcome", record_id="V...",
    field_name="follow_up_completed", new_value="Yes",
    reason="Verified against the source record", proposed_by="nurse-login",
)
decide_correction(con, proposal, decision="approved",
                  reviewed_by="supervisor-login", note="Evidence checked")
```

1. The proposal captures the currently effective old value, field, new value, reason, and author.
2. The supervisor approves or rejects that exact proposal. Self-approval is rejected.
3. Approval checks that the effective old value has not changed. Stale proposals must be rejected and resubmitted.
4. Only approved changes enter the effective views. Summaries recompute; resolved flags disappear while the proposal/decision audit remains.
5. A rejected proposal changes no data. `flag_reviews` supports explanations and reopening, not unapproved fixes.

The supported correction fields are explicitly allowlisted in SQL and Python: test results/reference results, turnaround, collection protocol, treatment status/date/details/referral, follow-up completion, adverse-event logging, eligibility, and recorded PoCT availability. Dates and categorical values are validated. The helper only edits existing records belonging to the flagged visit/test; creating missing source rows or changing historical BPG records is outside this correction interface. Raw imports and arbitrary SQL writes are trusted administrative operations, not an application API.

Review IDs and decision IDs break timestamp ties. Tables have primary keys, required fields, allowed actions, and approval constraints. Authentication, actual supervisor roles, and permissions still belong in the application; a login string alone does not establish authority.

## Read-outs and provenance

`create_readout` obtains numbers exclusively from `community_month_public`, stores the draft, and hashes the source files, SQL definitions, and approved corrections. `approve_readout` requires an existing draft and an unchanged source snapshot. Approved read-outs need final text, reviewer, and approval time. The human checks that the text respects suppression and accurately reflects the stored numbers; the model does not validate arbitrary prose or generate medical advice.

Historical approved read-outs retain their snapshot. They are not silently refreshed after data changes. Generate a new draft when a correction changes the evidence.

## Legacy migration

On first use of the Python loader with the original schema:

- Original `flag_reviews` is renamed to `flag_reviews_legacy_v1`.
- Original `readouts` is renamed to `readouts_legacy_v1`.
- Every original value is retained, including duplicate IDs, malformed JSON, and old timestamps.
- New constrained tables are created. Legacy labels such as `fixed`/`approved` are not automatically promoted into approved corrections because they lack a specific proposal and approval linkage.

Review the archived tables and re-enter any still-relevant decisions through the new workflow. Reloading is transactional and preserves both archives and new audit records. Direct SQL loading is intended for fresh databases; use the loader for migration.

## Expected baseline checks

| Check | Count |
|---|---:|
| Visits | 12,567 |
| Tests / distinct test IDs | 11,509 |
| PoCT tests | 5,922 |
| Tests on/after recorded rollout | 5,925 |
| Positive final test results | 4,885 |
| Unresolved final instrument results | 30 |
| Unresolved episodes after laboratory fallback | 0 |
| Valid PoCT/reference pairs | 1,803 |
| Discordant valid pairs | 57 |
| HL7 arrivals / unique message IDs | 6,239 / 6,200 |
| Identical retransmissions | 39 |
| Programme communities / community-months | 43 / 1,548 |
| Follow-up referrals / completed / open | 3,885 / 2,699 / 1,186 |
| Explicit preceding-visit ARF links | 49 |
| Historical missed BPG doses | 244,766 |

Baseline flags include 503 explicitly untreated positives, 1,186 open referrals, 649 protocol deviations, 30 unresolved instrument results, four rollout conflicts, 52 turnaround conflicts, and 17 incomplete adverse-event logs. `NO_VALID_RESULT` now means no valid result from either route, so its baseline count changes from 30 to zero. Approved corrections can legitimately change these counts.

The integration suite checks supplied-data totals, denominators, disclosure, complete-month alerts, duplicate/conflicting messages, missing records, same-timestamp reviews, schema constraints, rejected/self/stale approvals, effective corrections, idempotent reload, provenance, and legacy preservation.
