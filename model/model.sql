-- Shared data model for the Strep A surveillance dashboard (DuckDB).
-- Run from the repo root:   duckdb strep.duckdb < model/model.sql
-- or in Python:             import duckdb; con = duckdb.connect("strep.duckdb"); con.execute(open("model/model.sql").read())
-- See docs/DATA_MODEL.md for what each view means and the expected counts.

------------------------------------------------------------------------
-- 0. Raw tables: the organisers' CSVs, loaded as they are
------------------------------------------------------------------------
CREATE OR REPLACE VIEW raw_regions       AS SELECT * FROM read_csv('strep-a-synthetic/data/regions.csv',       header = true);
CREATE OR REPLACE VIEW raw_communities   AS SELECT * FROM read_csv('strep-a-synthetic/data/communities.csv',   header = true);
CREATE OR REPLACE VIEW raw_visits        AS SELECT * FROM read_csv('strep-a-synthetic/data/gas_visits.csv',    header = true);
CREATE OR REPLACE VIEW raw_tests         AS SELECT * FROM read_csv('strep-a-synthetic/data/gas_tests.csv',     header = true);
CREATE OR REPLACE VIEW raw_treatment     AS SELECT * FROM read_csv('strep-a-synthetic/data/gas_treatment.csv', header = true);
CREATE OR REPLACE VIEW raw_outcomes      AS SELECT * FROM read_csv('strep-a-synthetic/data/gas_outcomes.csv',  header = true);
CREATE OR REPLACE VIEW raw_poct_runs     AS SELECT * FROM read_csv('strep-a-synthetic/data/gas_poct_runs.csv', header = true);
CREATE OR REPLACE VIEW raw_arf_episodes  AS SELECT * FROM read_csv('strep-a-synthetic/data/arf_episodes.csv',  header = true);
CREATE OR REPLACE VIEW raw_participants  AS SELECT * FROM read_csv('strep-a-synthetic/data/gas_participants.csv', header = true);

------------------------------------------------------------------------
-- 1. test_fact: one row per Strep A test (one test per eligible visit)
------------------------------------------------------------------------
CREATE OR REPLACE VIEW test_fact AS
WITH last_run AS (
    -- the analyser's final run for each point-of-care test (a repeat is run 2)
    SELECT test_id, interpretation, ct_value, device_serial, operator, analysis_datetime_utc
    FROM raw_poct_runs
    QUALIFY row_number() OVER (PARTITION BY test_id ORDER BY run_sequence DESC) = 1
)
SELECT
    t.test_id,
    t.visit_id,
    v.participant_id,
    v.community_id,
    c.community_name,
    c.region_id,
    r.health_region,
    r.jurisdiction,
    CAST(v.visit_date AS DATE)                                   AS visit_date,
    date_trunc('month', CAST(v.visit_date AS DATE))              AS month,
    -- northern Australian wet season, roughly November to April
    month(CAST(v.visit_date AS DATE)) IN (11, 12, 1, 2, 3, 4)    AS wet_season,
    v.diagnosis,
    v.recruitment_source,
    t.test_type,                                                 -- 'PoCT' or 'Laboratory culture'
    t.test_type = 'PoCT'                                         AS is_poct,
    -- point-of-care testing was running in this community on the visit date
    c.poct_start_date IS NOT NULL
        AND CAST(v.visit_date AS DATE) >= CAST(c.poct_start_date AS DATE) AS poct_live,
    -- final result: the repeat if there was one, otherwise the first result
    coalesce(t.result_2_if_repeat, t.result_1)                   AS final_result,
    CASE coalesce(t.result_2_if_repeat, t.result_1)
        WHEN 'Strep A detected'     THEN 'positive'
        WHEN 'Strep A not detected' THEN 'negative'
        ELSE 'no valid result'
    END                                                          AS result_class,
    t.result_2_if_repeat IS NOT NULL                             AS was_repeated,
    t.lab_culture_result,                                        -- culture check on a PoCT swab, if sent
    CAST(t.result_turnaround_hours AS DOUBLE)                    AS turnaround_hours,
    t.collected_according_to_protocol = 'Yes'                    AS collected_to_protocol,
    tr.treated_for_gas_skin_infection = 'Yes'                    AS treated,
    tr.treatment_administered,
    CAST(tr.treatment_date AS DATE)                              AS treatment_date,
    CAST(tr.days_to_treatment AS INTEGER)                        AS days_to_treatment,
    tr.referred_for_follow_up = 'Yes'                            AS referred,
    o.follow_up_completed = 'Yes'                                AS follow_up_completed,
    lr.interpretation                                            AS analyser_result,
    lr.ct_value                                                  AS analyser_ct,
    lr.device_serial,
    lr.operator
FROM raw_tests t
JOIN raw_visits       v  ON v.visit_id = t.visit_id
JOIN raw_communities  c  ON c.community_id = v.community_id
JOIN raw_regions      r  ON r.region_id = c.region_id
LEFT JOIN raw_treatment tr ON tr.visit_id = t.visit_id
LEFT JOIN raw_outcomes  o  ON o.visit_id = t.visit_id
LEFT JOIN last_run      lr ON lr.test_id = t.test_id;

------------------------------------------------------------------------
-- 2. community_month: one row per community per month, including empty months
------------------------------------------------------------------------
CREATE OR REPLACE VIEW community_month AS
WITH months AS (
    SELECT CAST(m AS DATE) AS month
    FROM range(DATE '2023-01-01', DATE '2026-01-01', INTERVAL 1 MONTH) AS t(m)
),
spine AS (
    SELECT c.community_id, c.community_name, c.region_id, r.health_region,
           CAST(c.poct_start_date AS DATE) AS poct_start_date, m.month
    FROM raw_communities c
    JOIN raw_regions r ON r.region_id = c.region_id
    CROSS JOIN months m
    WHERE c.in_gas_trial = 'Yes'
),
agg AS (
    SELECT community_id, month,
           count(*)                                              AS tests,
           count(*) FILTER (WHERE result_class = 'positive')     AS positives,
           count(*) FILTER (WHERE result_class <> 'no valid result') AS valid_tests,
           count(*) FILTER (WHERE result_class = 'positive' AND NOT coalesce(treated, false)) AS untreated_positives,
           median(days_to_treatment) FILTER (WHERE result_class = 'positive' AND treated)    AS median_days_to_treatment,
           count(*) FILTER (WHERE is_poct)                       AS poct_tests
    FROM test_fact
    GROUP BY ALL
),
joined AS (
    SELECT s.*,
           coalesce(a.tests, 0)               AS tests,
           coalesce(a.positives, 0)           AS positives,
           coalesce(a.valid_tests, 0)         AS valid_tests,
           coalesce(a.untreated_positives, 0) AS untreated_positives,
           a.median_days_to_treatment,
           coalesce(a.poct_tests, 0)          AS poct_tests
    FROM spine s
    LEFT JOIN agg a USING (community_id, month)
)
SELECT *,
    positives / nullif(valid_tests, 0)                           AS positivity,
    poct_start_date IS NOT NULL AND month >= date_trunc('month', poct_start_date) AS poct_live,
    month(month) IN (11, 12, 1, 2, 3, 4)                         AS wet_season,
    -- small numbers: hide counts under 5 on anything shown to people
    tests < 5                                                    AS suppress,
    -- the community's own usual level: average tests over the previous 6 months
    avg(tests) OVER (PARTITION BY community_id ORDER BY month
                     ROWS BETWEEN 6 PRECEDING AND 1 PRECEDING)   AS usual_tests,
    -- going quiet: testing falls below half its own usual level (never compared with other communities)
    coalesce(avg(tests) OVER (PARTITION BY community_id ORDER BY month
                     ROWS BETWEEN 6 PRECEDING AND 1 PRECEDING), 0) >= 5
        AND tests < 0.5 * avg(tests) OVER (PARTITION BY community_id ORDER BY month
                     ROWS BETWEEN 6 PRECEDING AND 1 PRECEDING)   AS going_quiet
FROM joined;

------------------------------------------------------------------------
-- 3. data_flags: one row per record a person should look at
------------------------------------------------------------------------
CREATE OR REPLACE VIEW data_flags AS
SELECT 'POSITIVE_NOT_TREATED:' || visit_id AS flag_id, 'POSITIVE_NOT_TREATED' AS flag_type, visit_id, test_id, community_id, visit_date,
       'Positive result with no treatment recorded' AS detail
FROM test_fact WHERE result_class = 'positive' AND NOT coalesce(treated, false)
UNION ALL
SELECT 'FOLLOW_UP_OPEN:' || visit_id, 'FOLLOW_UP_OPEN', visit_id, test_id, community_id, visit_date,
       'Referred for follow-up, follow-up not completed'
FROM test_fact WHERE referred AND NOT coalesce(follow_up_completed, false)
UNION ALL
SELECT 'NO_VALID_RESULT:' || visit_id, 'NO_VALID_RESULT', visit_id, test_id, community_id, visit_date,
       'No valid result, even after a repeat: ' || final_result
FROM test_fact WHERE result_class = 'no valid result'
UNION ALL
SELECT 'OFF_PROTOCOL:' || visit_id, 'OFF_PROTOCOL', visit_id, test_id, community_id, visit_date,
       'Sample not collected according to protocol'
FROM test_fact WHERE NOT collected_to_protocol
UNION ALL
SELECT 'ANALYSER_MISMATCH:' || visit_id, 'ANALYSER_MISMATCH', visit_id, test_id, community_id, visit_date,
       'Analyser said ' || analyser_result || ', record says ' || final_result
FROM test_fact
WHERE is_poct AND analyser_result IS NOT NULL
  AND CASE analyser_result WHEN 'Detected' THEN 'positive' WHEN 'Not Detected' THEN 'negative' ELSE 'no valid result' END
      <> result_class;

------------------------------------------------------------------------
-- 4. Tables the app writes to: review decisions and approved read-outs
--    (CREATE IF NOT EXISTS so re-running the model never wipes them)
------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS flag_reviews (
    flag_id       VARCHAR,                     -- matches data_flags.flag_id
    action        VARCHAR,                     -- 'fixed', 'explained', 'approved', 'rejected'
    note          VARCHAR,
    changed_field VARCHAR,
    old_value     VARCHAR,
    new_value     VARCHAR,
    done_by       VARCHAR,                     -- staff role or login, never a patient name
    done_at       TIMESTAMP DEFAULT current_timestamp
);

CREATE TABLE IF NOT EXISTS readouts (
    readout_id    VARCHAR,
    scope         VARCHAR,                     -- e.g. 'region:R01' or 'community:C001'
    period        VARCHAR,                     -- e.g. '2025-11'
    numbers_json  VARCHAR,                     -- the computed numbers the text was written from
    draft_text    VARCHAR,                     -- what the AI drafted
    final_text    VARCHAR,                     -- what a person approved (may be edited)
    status        VARCHAR,                     -- 'draft', 'approved', 'rejected'
    approved_by   VARCHAR,
    approved_at   TIMESTAMP
);

-- Current status of each flag: open until someone acts on it
CREATE OR REPLACE VIEW flag_status AS
SELECT f.*,
       coalesce(last.action, 'open') AS status,
       last.done_by,
       last.done_at
FROM data_flags f
LEFT JOIN (
    SELECT * FROM flag_reviews
    QUALIFY row_number() OVER (PARTITION BY flag_id ORDER BY done_at DESC) = 1
) last USING (flag_id);

------------------------------------------------------------------------
-- 5. Silver: did point-of-care testing help? (each community before vs after its own start)
------------------------------------------------------------------------
CREATE OR REPLACE VIEW poct_before_after AS
SELECT
    community_id, community_name, region_id,
    poct_live,
    count(*)                                                     AS tests,
    count(*) FILTER (WHERE result_class = 'positive')            AS positives,
    median(days_to_treatment) FILTER (WHERE result_class = 'positive' AND treated) AS median_days_to_treatment,
    count(*) FILTER (WHERE result_class = 'positive' AND NOT coalesce(treated, false))
        / nullif(count(*) FILTER (WHERE result_class = 'positive'), 0) AS share_positives_untreated
FROM test_fact
GROUP BY ALL;

------------------------------------------------------------------------
-- 6. Sanity checks: compare with docs/DATA_MODEL.md
------------------------------------------------------------------------
CREATE OR REPLACE VIEW model_checks AS
SELECT 'tests'                 AS check_name, count(*) AS value FROM test_fact
UNION ALL SELECT 'poct tests',            count(*) FROM test_fact WHERE is_poct
UNION ALL SELECT 'tests while poct live', count(*) FROM test_fact WHERE poct_live
UNION ALL SELECT 'positives',             count(*) FROM test_fact WHERE result_class = 'positive'
UNION ALL SELECT 'no valid result',       count(*) FROM test_fact WHERE result_class = 'no valid result'
UNION ALL SELECT 'communities with tests', count(DISTINCT community_id) FROM test_fact
UNION ALL SELECT 'flag ' || flag_type,    count(*) FROM data_flags GROUP BY flag_type;
