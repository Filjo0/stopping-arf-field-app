-- DuckDB surveillance model. Run from the repository root.
-- Preferred loader (migrates legacy audit tables): python model/workflow.py --database strep.duckdb
-- Fresh databases: duckdb strep.duckdb < model/model.sql
-- Definitions, disclosure policy, and limitations: docs/DATA_MODEL.md.
SET TimeZone='UTC';

CREATE OR REPLACE VIEW raw_regions AS SELECT * FROM read_csv('strep-a-synthetic/data/regions.csv', all_varchar=true);
CREATE OR REPLACE VIEW raw_communities AS SELECT * FROM read_csv('strep-a-synthetic/data/communities.csv', all_varchar=true);
CREATE OR REPLACE VIEW raw_visits AS SELECT * FROM read_csv('strep-a-synthetic/data/gas_visits.csv', all_varchar=true);
CREATE OR REPLACE VIEW raw_tests AS SELECT * FROM read_csv('strep-a-synthetic/data/gas_tests.csv', all_varchar=true);
CREATE OR REPLACE VIEW raw_treatment AS SELECT * FROM read_csv('strep-a-synthetic/data/gas_treatment.csv', all_varchar=true);
CREATE OR REPLACE VIEW raw_outcomes AS SELECT * FROM read_csv('strep-a-synthetic/data/gas_outcomes.csv', all_varchar=true);
CREATE OR REPLACE VIEW raw_poct_runs AS SELECT * FROM read_csv('strep-a-synthetic/data/gas_poct_runs.csv', all_varchar=true);
CREATE OR REPLACE VIEW raw_arf_episodes AS SELECT * FROM read_csv('strep-a-synthetic/data/arf_episodes.csv', all_varchar=true);
CREATE OR REPLACE VIEW raw_participants AS SELECT * FROM read_csv('strep-a-synthetic/data/gas_participants.csv', all_varchar=true);
CREATE OR REPLACE VIEW raw_patients AS SELECT * FROM read_csv('strep-a-synthetic/data/patients.csv', all_varchar=true);
CREATE OR REPLACE VIEW raw_prophylaxis AS SELECT * FROM read_csv('strep-a-synthetic/data/prophylaxis_doses.csv', all_varchar=true);

-- Persistent records are never replaced on reload. IDs break timestamp ties.
CREATE SEQUENCE IF NOT EXISTS correction_ids;
CREATE SEQUENCE IF NOT EXISTS decision_ids;
CREATE SEQUENCE IF NOT EXISTS review_ids;
CREATE TABLE IF NOT EXISTS record_corrections (
    correction_id BIGINT PRIMARY KEY DEFAULT nextval('correction_ids'),
    flag_id VARCHAR NOT NULL CHECK (length(trim(flag_id)) > 0),
    record_type VARCHAR NOT NULL CHECK (record_type IN ('test','treatment','outcome','visit')),
    record_id VARCHAR NOT NULL CHECK (length(trim(record_id)) > 0),
    field_name VARCHAR NOT NULL,
    old_value VARCHAR,
    new_value VARCHAR,
    reason VARCHAR NOT NULL CHECK (length(trim(reason)) > 0),
    proposed_by VARCHAR NOT NULL CHECK (length(trim(proposed_by)) > 0),
    proposed_at TIMESTAMPTZ NOT NULL DEFAULT current_timestamp,
    UNIQUE (correction_id, proposed_by),
    CHECK (old_value IS DISTINCT FROM new_value),
    CHECK ((record_type='test' AND field_name IN ('result_1','result_2_if_repeat','lab_culture_result','result_turnaround_hours','collected_according_to_protocol','protocol_deviation_detail'))
        OR (record_type='treatment' AND field_name IN ('treated_for_gas_skin_infection','treatment_date','treatment_administered','referred_for_follow_up'))
        OR (record_type='outcome' AND field_name IN ('follow_up_completed','adverse_event_log_completed'))
        OR (record_type='visit' AND field_name IN ('eligible_for_poct_trial','poct_available')))
);
CREATE TABLE IF NOT EXISTS correction_decisions (
    decision_id BIGINT PRIMARY KEY DEFAULT nextval('decision_ids'),
    correction_id BIGINT NOT NULL UNIQUE,
    proposed_by VARCHAR NOT NULL,
    decision VARCHAR NOT NULL CHECK (decision IN ('approved','rejected')),
    reviewed_by VARCHAR NOT NULL CHECK (length(trim(reviewed_by)) > 0),
    note VARCHAR NOT NULL CHECK (length(trim(note)) > 0),
    reviewed_at TIMESTAMPTZ NOT NULL DEFAULT current_timestamp,
    CHECK (reviewed_by <> proposed_by),
    FOREIGN KEY (correction_id, proposed_by) REFERENCES record_corrections(correction_id, proposed_by)
);
CREATE TABLE IF NOT EXISTS flag_reviews (
    review_id BIGINT PRIMARY KEY DEFAULT nextval('review_ids'),
    flag_id VARCHAR NOT NULL CHECK (length(trim(flag_id)) > 0),
    action VARCHAR NOT NULL CHECK (action IN ('explained','reopened')),
    note VARCHAR NOT NULL CHECK (length(trim(note)) > 0),
    done_by VARCHAR NOT NULL CHECK (length(trim(done_by)) > 0),
    done_at TIMESTAMPTZ NOT NULL DEFAULT current_timestamp
);
CREATE TABLE IF NOT EXISTS readouts (
    readout_id VARCHAR PRIMARY KEY CHECK (length(trim(readout_id)) > 0),
    scope VARCHAR NOT NULL CHECK (length(trim(scope)) > 0),
    period VARCHAR NOT NULL CHECK (regexp_full_match(period, '[0-9]{4}-(0[1-9]|1[0-2])')),
    numbers_json JSON NOT NULL CHECK (json_type(numbers_json)='OBJECT'),
    draft_text VARCHAR NOT NULL CHECK (length(trim(draft_text)) > 0),
    final_text VARCHAR,
    status VARCHAR NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved','rejected')),
    approved_by VARCHAR,
    approved_at TIMESTAMPTZ,
    source_snapshot VARCHAR NOT NULL CHECK (length(trim(source_snapshot)) > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT current_timestamp,
    CHECK (status <> 'approved' OR (final_text IS NOT NULL AND length(trim(final_text)) > 0
        AND approved_by IS NOT NULL AND length(trim(approved_by)) > 0 AND approved_at IS NOT NULL))
);

CREATE OR REPLACE VIEW approved_corrections AS
SELECT c.*, d.decision_id, d.reviewed_by, d.reviewed_at
FROM record_corrections c JOIN correction_decisions d USING (correction_id)
WHERE d.decision='approved'
QUALIFY row_number() OVER (PARTITION BY record_type, record_id, field_name ORDER BY decision_id DESC)=1;

-- One patch map per source row avoids repeating correlated audit joins for every field.
CREATE OR REPLACE VIEW correction_patches AS
SELECT record_type,record_id,map(list(field_name),list(new_value)) AS fields
FROM approved_corrections GROUP BY record_type,record_id;
CREATE OR REPLACE MACRO patched(fields,field,original) AS
    CASE WHEN map_contains(fields,field) THEN map_extract_value(fields,field) ELSE original END;
CREATE OR REPLACE VIEW effective_tests AS SELECT r.* REPLACE (
    patched(p.fields,'result_1',r.result_1) AS result_1,
    patched(p.fields,'result_2_if_repeat',r.result_2_if_repeat) AS result_2_if_repeat,
    patched(p.fields,'lab_culture_result',r.lab_culture_result) AS lab_culture_result,
    patched(p.fields,'result_turnaround_hours',r.result_turnaround_hours) AS result_turnaround_hours,
    patched(p.fields,'collected_according_to_protocol',r.collected_according_to_protocol) AS collected_according_to_protocol,
    patched(p.fields,'protocol_deviation_detail',r.protocol_deviation_detail) AS protocol_deviation_detail
) FROM raw_tests r LEFT JOIN correction_patches p ON p.record_type='test' AND p.record_id=r.test_id;
CREATE OR REPLACE VIEW effective_treatment AS SELECT r.* REPLACE (
    patched(p.fields,'treated_for_gas_skin_infection',r.treated_for_gas_skin_infection) AS treated_for_gas_skin_infection,
    patched(p.fields,'treatment_date',r.treatment_date) AS treatment_date,
    patched(p.fields,'treatment_administered',r.treatment_administered) AS treatment_administered,
    patched(p.fields,'referred_for_follow_up',r.referred_for_follow_up) AS referred_for_follow_up
) FROM raw_treatment r LEFT JOIN correction_patches p ON p.record_type='treatment' AND p.record_id=r.visit_id;
CREATE OR REPLACE VIEW effective_outcomes AS SELECT r.* REPLACE (
    patched(p.fields,'follow_up_completed',r.follow_up_completed) AS follow_up_completed,
    patched(p.fields,'adverse_event_log_completed',r.adverse_event_log_completed) AS adverse_event_log_completed
) FROM raw_outcomes r LEFT JOIN correction_patches p ON p.record_type='outcome' AND p.record_id=r.visit_id;
CREATE OR REPLACE VIEW effective_visits AS SELECT r.* REPLACE (
    patched(p.fields,'eligible_for_poct_trial',r.eligible_for_poct_trial) AS eligible_for_poct_trial,
    patched(p.fields,'poct_available',r.poct_available) AS poct_available
) FROM raw_visits r LEFT JOIN correction_patches p ON p.record_type='visit' AND p.record_id=r.visit_id;

CREATE OR REPLACE VIEW visit_fact AS
SELECT v.*, try_cast(v.visit_date AS DATE) AS visit_day,
    cast(date_trunc('month', try_cast(v.visit_date AS DATE)) AS DATE) AS month,
    c.community_name, c.region_id, c.clinic_name, c.remoteness,
    try_cast(c.lat AS DOUBLE) AS lat, try_cast(c.lon AS DOUBLE) AS lon,
    r.health_region, r.jurisdiction,
    try_cast(c.poct_start_date AS DATE) AS poct_start_date,
    v.eligible_for_poct_trial='Yes' AS eligible,
    v.poct_available='Yes' AS poct_available_recorded,
    coalesce(try_cast(v.visit_date AS DATE)>=try_cast(c.poct_start_date AS DATE),false) AS poct_live,
    c.community_id IS NULL OR r.region_id IS NULL OR p.participant_id IS NULL AS missing_link
FROM effective_visits v
LEFT JOIN raw_communities c USING (community_id)
LEFT JOIN raw_regions r ON r.region_id=c.region_id
LEFT JOIN raw_participants p USING (participant_id);

CREATE OR REPLACE VIEW test_run_summary AS
WITH last_run AS (
    SELECT * FROM raw_poct_runs
    QUALIFY row_number() OVER (PARTITION BY test_id ORDER BY try_cast(run_sequence AS INTEGER) DESC,
        try_cast(analysis_datetime_utc AS TIMESTAMPTZ) DESC, run_id DESC)=1
), counts AS (
    SELECT test_id, count(*) AS run_count, count(DISTINCT run_sequence) AS sequence_count,
        count(*) FILTER (WHERE run_sequence='1' AND interpretation NOT IN ('Detected','Not Detected')) AS first_run_failures
    FROM raw_poct_runs GROUP BY test_id
)
SELECT c.*, l.run_id AS final_run_id, l.interpretation, try_cast(l.ct_value AS DOUBLE) AS ct_value,
    l.device_serial, l.operator, l.tube_lot, l.software_version, l.abort_reason,
    try_cast(l.analysis_datetime_utc AS TIMESTAMPTZ) AS analysis_datetime_utc,
    c.run_count<>c.sequence_count AS duplicate_run_sequence
FROM counts c JOIN last_run l USING(test_id);

CREATE OR REPLACE VIEW test_fact AS
WITH base AS (
    SELECT t.test_id, t.visit_id, v.participant_id, v.community_id, v.community_name,
        v.region_id, v.health_region, v.jurisdiction, v.visit_day AS visit_date, v.month,
        month(v.visit_day) IN (11,12,1,2,3,4) AS nov_apr_period,
        v.diagnosis, v.recruitment_source, v.poct_start_date, v.poct_live,
        v.poct_available_recorded, v.eligible, t.test_type, t.test_type='PoCT' AS is_poct,
        t.result_1, t.result_2_if_repeat,
        coalesce(nullif(trim(t.result_2_if_repeat),''),nullif(trim(t.result_1),'')) AS final_result,
        nullif(trim(t.result_2_if_repeat),'') IS NOT NULL AS was_repeated,
        t.lab_culture_result, t.sample_sent_to_lab='Yes' AS sample_sent_to_lab,
        t.skin_sample_site, try_cast(t.sample_collection_date AS DATE) AS sample_collection_date,
        t.sample_collection_time,
        try_cast(t.result_turnaround_hours AS DOUBLE) AS turnaround_hours,
        t.collected_according_to_protocol='Yes' AS collected_to_protocol, t.protocol_deviation_detail,
        tr.treated_for_gas_skin_infection='Yes' AS treated, tr.treatment_administered,
        try_cast(tr.treatment_date AS DATE) AS treatment_date,
        date_diff('day',v.visit_day,try_cast(tr.treatment_date AS DATE)) AS days_to_treatment,
        try_cast(tr.days_to_treatment AS INTEGER) AS source_days_to_treatment,
        tr.referred_for_follow_up='Yes' AS referred, o.follow_up_completed='Yes' AS follow_up_completed,
        o.adverse_event_reported='Yes' AS adverse_event_reported,
        o.adverse_event_log_completed='Yes' AS adverse_event_log_completed,
        tr.visit_id IS NOT NULL AS has_treatment_record, o.visit_id IS NOT NULL AS has_outcome_record,
        v.visit_id IS NULL OR coalesce(v.missing_link,true) AS missing_link,
        lr.interpretation AS analyser_result, lr.ct_value AS analyser_ct, lr.device_serial, lr.operator,
        lr.analysis_datetime_utc, coalesce(lr.run_count,0) AS run_count,
        coalesce(lr.duplicate_run_sequence,false) AS duplicate_run_sequence
    FROM effective_tests t
    LEFT JOIN visit_fact v USING (visit_id)
    LEFT JOIN effective_treatment tr ON tr.visit_id=t.visit_id
    LEFT JOIN effective_outcomes o ON o.visit_id=t.visit_id
    LEFT JOIN test_run_summary lr USING (test_id)
), classified AS (
    SELECT *, CASE final_result WHEN 'Strep A detected' THEN 'positive'
        WHEN 'Strep A not detected' THEN 'negative' ELSE 'no valid result' END AS result_class,
        CASE lab_culture_result WHEN 'Strep A detected' THEN 'positive'
        WHEN 'Strep A not detected' THEN 'negative' ELSE NULL END AS reference_result_class
    FROM base
)
SELECT *, CASE WHEN result_class<>'no valid result' THEN 'valid test result'
    WHEN reference_result_class IS NOT NULL THEN 'resolved by laboratory'
    ELSE 'unresolved' END AS result_resolution_status
FROM classified;
CREATE OR REPLACE VIEW effective_test_fact AS SELECT * FROM test_fact;

-- Raw message arrivals are distinct from distinct runs and distinct tests.
CREATE OR REPLACE VIEW hl7_messages AS
WITH source AS MATERIALIZED (
    SELECT string_split(trim(regexp_replace(replace(content,chr(13),''),'(?m)^#[^\n]*\n','','g')),
        chr(10)||chr(10)) AS messages
    FROM read_text('strep-a-synthetic/data/gas_poct_hl7_messages.txt')
), bodies AS (
    SELECT generate_subscripts(messages,1) AS arrival_sequence, trim(unnest(messages),chr(10)||' ') AS message
    FROM source
)
SELECT *, nullif(split_part(split_part(message,chr(10),1),'|',10),'') AS message_control_id,
    nullif(split_part(split_part(message,chr(10),2),'|',4),'') AS sample_id,
    nullif(split_part(regexp_extract(message,'(?m)^OBX\|\|ST\|[^\n]*'),'|',6),'') AS interpretation
FROM bodies WHERE message<>'';
CREATE OR REPLACE VIEW hl7_message_fact AS
SELECT message_control_id, min(arrival_sequence) AS first_arrival, count(*) AS arrivals,
    count(DISTINCT message)>1 AS conflicting_payloads,
    CASE WHEN count(DISTINCT message)=1 THEN min(sample_id) END AS sample_id,
    CASE WHEN count(DISTINCT message)=1 THEN min(interpretation) END AS interpretation
FROM hl7_messages GROUP BY message_control_id;
CREATE OR REPLACE VIEW hl7_ingestion_summary AS
SELECT sum(arrivals) AS messages, count(*) AS message_ids, sum(arrivals-1) AS repeated_transmissions,
    count(*) FILTER (WHERE conflicting_payloads) AS conflicting_message_ids,
    count(*) FILTER (WHERE message_control_id IS NULL) AS missing_message_ids
FROM hl7_message_fact;
CREATE OR REPLACE VIEW hl7_ingestion_flags AS
SELECT h.message_control_id, h.arrivals, h.conflicting_payloads,
    CASE WHEN h.message_control_id IS NULL THEN 'MISSING_MESSAGE_ID'
        WHEN h.conflicting_payloads THEN 'CONFLICTING_MESSAGE'
        WHEN r.run_id IS NULL THEN 'UNMATCHED_MESSAGE'
        WHEN h.sample_id IS DISTINCT FROM r.sample_id OR lower(h.interpretation) IS DISTINCT FROM lower(r.interpretation)
            THEN 'MESSAGE_RUN_MISMATCH'
        ELSE 'REPEATED_TRANSMISSION' END AS flag_type
FROM hl7_message_fact h LEFT JOIN raw_poct_runs r USING(message_control_id)
WHERE h.message_control_id IS NULL OR h.conflicting_payloads OR r.run_id IS NULL
    OR h.sample_id IS DISTINCT FROM r.sample_id OR lower(h.interpretation) IS DISTINCT FROM lower(r.interpretation) OR h.arrivals>1;

CREATE OR REPLACE VIEW paired_test_comparison AS
SELECT test_id, visit_id, community_id, month, result_class, reference_result_class,
    collected_to_protocol, protocol_deviation_detail,
    CASE WHEN result_class='no valid result' THEN 'unresolved instrument'
        WHEN result_class=reference_result_class THEN 'agreement' ELSE 'discordance' END AS comparison,
    result_class<>'no valid result' AS included_in_accuracy_denominator
FROM test_fact WHERE is_poct AND reference_result_class IS NOT NULL;

-- The last source visit is not evidence that its entire month was observed.
CREATE OR REPLACE VIEW dataset_coverage AS
SELECT min(try_cast(visit_date AS DATE)) AS observation_start, max(try_cast(visit_date AS DATE)) AS observation_end
FROM raw_visits;
CREATE OR REPLACE MACRO small_cell(values_list) AS
    coalesce(list_min(list_filter(values_list, lambda x: x>0))<5,false);
CREATE OR REPLACE VIEW community_month AS
WITH months AS (
    SELECT cast(m AS DATE) AS month FROM dataset_coverage,
    range(date_trunc('month',observation_start),date_trunc('month',observation_end)+INTERVAL 1 MONTH,INTERVAL 1 MONTH) t(m)
), spine AS (
    SELECT c.community_id,c.community_name,c.region_id,r.health_region,r.jurisdiction,
        try_cast(c.lat AS DOUBLE) AS lat,try_cast(c.lon AS DOUBLE) AS lon,
        try_cast(c.poct_start_date AS DATE) AS poct_start_date,m.month,
        m.month>=d.observation_start AND last_day(m.month)<=d.observation_end AS is_complete_month
    FROM raw_communities c JOIN raw_regions r USING(region_id) CROSS JOIN months m CROSS JOIN dataset_coverage d
    WHERE c.in_gas_trial='Yes'
), visits AS (
    SELECT community_id,month,count(*) AS visits,count(*) FILTER(WHERE eligible) AS eligible_visits
    FROM visit_fact GROUP BY community_id,month
), tests AS (
    SELECT community_id,month,count(*) AS tests,count(*) FILTER(WHERE result_class='positive') AS positives,
        count(*) FILTER(WHERE result_class<>'no valid result') AS valid_tests,
        count(*) FILTER(WHERE result_class='positive' AND treated=false) AS untreated_positives,
        count(*) FILTER(WHERE result_class='positive' AND treated IS NULL) AS treatment_unknown_positives,
        count(*) FILTER(WHERE result_class='positive' AND treated AND days_to_treatment IS NOT NULL) AS treatment_delay_observations,
        median(days_to_treatment) FILTER(WHERE result_class='positive' AND treated) AS median_days_to_treatment,
        count(*) FILTER(WHERE is_poct) AS poct_tests,count(*) FILTER(WHERE referred) AS referred_visits,
        count(*) FILTER(WHERE referred AND follow_up_completed) AS followups_completed,
        count(*) FILTER(WHERE referred AND follow_up_completed=false) AS followups_open,
        count(*) FILTER(WHERE referred AND follow_up_completed IS NULL) AS followups_unknown
    FROM test_fact GROUP BY community_id,month
), joined AS (
    SELECT s.*,coalesce(v.visits,0) AS visits,coalesce(v.eligible_visits,0) AS eligible_visits,
        coalesce(t.tests,0) AS tests,coalesce(t.positives,0) AS positives,coalesce(t.valid_tests,0) AS valid_tests,
        coalesce(t.untreated_positives,0) AS untreated_positives,
        coalesce(t.treatment_unknown_positives,0) AS treatment_unknown_positives,
        coalesce(t.treatment_delay_observations,0) AS treatment_delay_observations,t.median_days_to_treatment,
        coalesce(t.poct_tests,0) AS poct_tests,coalesce(t.referred_visits,0) AS referred_visits,
        coalesce(t.followups_completed,0) AS followups_completed,coalesce(t.followups_open,0) AS followups_open,
        coalesce(t.followups_unknown,0) AS followups_unknown
    FROM spine s LEFT JOIN visits v USING(community_id,month) LEFT JOIN tests t USING(community_id,month)
), baseline AS (
    SELECT *,avg(tests) FILTER(WHERE is_complete_month) OVER w AS usual_tests,
        count(*) FILTER(WHERE is_complete_month) OVER w AS baseline_months,
        lag(tests,12) OVER(PARTITION BY community_id ORDER BY month) AS same_month_last_year_tests
    FROM joined WINDOW w AS(PARTITION BY community_id ORDER BY month ROWS BETWEEN 6 PRECEDING AND 1 PRECEDING)
)
SELECT *,positives/nullif(valid_tests,0) AS positivity,
    poct_start_date IS NOT NULL AND month>=date_trunc('month',poct_start_date) AS poct_live,
    month(month) IN(11,12,1,2,3,4) AS nov_apr_period,
    baseline_months=6 AS baseline_ready,
    coalesce(is_complete_month AND baseline_months=6 AND usual_tests>=5 AND tests<0.5*usual_tests,false) AS below_recent_baseline,
    coalesce(is_complete_month AND baseline_months=6 AND usual_tests>=5 AND tests<0.5*usual_tests
        AND same_month_last_year_tests>=5 AND tests<0.5*same_month_last_year_tests,false) AS going_quiet,
    -- Suppress the entire numeric row, including rates, when any released cell or complement is small.
    tests<5 OR small_cell([visits,eligible_visits,visits-eligible_visits,eligible_visits-tests,tests,positives,valid_tests,
        valid_tests-positives,tests-valid_tests,untreated_positives,treatment_unknown_positives,
        positives-untreated_positives-treatment_unknown_positives,treatment_delay_observations,poct_tests,tests-poct_tests,
        referred_visits,followups_completed,followups_open,followups_unknown]) AS suppress
FROM baseline;
CREATE OR REPLACE VIEW community_month_public AS
SELECT community_id,community_name,region_id,health_region,jurisdiction,lat,lon,month,is_complete_month,suppress,
    CASE WHEN NOT suppress THEN visits END AS visits,
    CASE WHEN NOT suppress THEN eligible_visits END AS eligible_visits,
    CASE WHEN NOT suppress THEN tests END AS tests,
    CASE WHEN NOT suppress THEN positives END AS positives,
    CASE WHEN NOT suppress THEN valid_tests END AS valid_tests,
    CASE WHEN NOT suppress THEN untreated_positives END AS untreated_positives,
    CASE WHEN NOT suppress THEN positivity END AS positivity,
    CASE WHEN NOT suppress THEN median_days_to_treatment END AS median_days_to_treatment,
    CASE WHEN NOT suppress THEN poct_tests END AS poct_tests,
    poct_live,nov_apr_period
FROM community_month;
CREATE OR REPLACE VIEW followup_summary AS
SELECT community_id,month,referred_visits,followups_completed,followups_open,followups_unknown,
    followups_completed/nullif(referred_visits,0) AS completion_fraction
FROM community_month;

-- Descriptive, fixed-window within-community comparison; not a causal effect estimate.
CREATE OR REPLACE VIEW rollout_month AS
SELECT *,date_diff('month',date_trunc('month',poct_start_date),month) AS relative_month
FROM community_month WHERE poct_start_date IS NOT NULL;
CREATE OR REPLACE VIEW poct_before_after AS
WITH aggregated AS (
    SELECT community_id,community_name,region_id,poct_start_date,relative_month>=0 AS poct_live,
        min(month) AS period_start,max(last_day(month)) AS period_end,count(*) AS observed_months,
        sum(tests) AS tests,sum(positives) AS positives,sum(valid_tests) AS valid_tests,
        sum(untreated_positives) AS untreated_positives,sum(treatment_unknown_positives) AS treatment_unknown_positives,
        sum(poct_tests) AS poct_tests
    FROM rollout_month WHERE relative_month BETWEEN -12 AND 11 AND is_complete_month
    GROUP BY community_id,community_name,region_id,poct_start_date,relative_month>=0
), delays AS (
    SELECT t.community_id,t.poct_live,
        median(t.days_to_treatment) FILTER(WHERE t.result_class='positive' AND t.treated) AS median_days_to_treatment,
        count(*) FILTER(WHERE t.result_class='positive' AND t.treated AND t.days_to_treatment IS NOT NULL) AS delay_n
    FROM test_fact t JOIN rollout_month m USING(community_id,month)
    WHERE m.relative_month BETWEEN -12 AND 11 AND m.is_complete_month GROUP BY t.community_id,t.poct_live
)
SELECT a.*,d.median_days_to_treatment,d.delay_n,
    untreated_positives/nullif(positives,0) AS share_positives_untreated,
    count(*) OVER(PARTITION BY a.community_id)=2 AS has_both_periods,
    min(observed_months) OVER(PARTITION BY a.community_id)=12 AND count(*) OVER(PARTITION BY a.community_id)=2 AS complete_pair,
    tests<5 OR small_cell([tests,positives,valid_tests,valid_tests-positives,tests-valid_tests,untreated_positives,
        treatment_unknown_positives,positives-untreated_positives-treatment_unknown_positives,poct_tests,tests-poct_tests,coalesce(delay_n,0)]) AS suppress
FROM aggregated a LEFT JOIN delays d USING(community_id,poct_live);
CREATE OR REPLACE VIEW poct_before_after_public AS
SELECT community_id,community_name,region_id,poct_start_date,poct_live,period_start,period_end,observed_months,
    has_both_periods,complete_pair,suppress,
    CASE WHEN NOT suppress THEN tests END AS tests,
    CASE WHEN NOT suppress THEN positives END AS positives,
    CASE WHEN NOT suppress THEN median_days_to_treatment END AS median_days_to_treatment,
    CASE WHEN NOT suppress THEN share_positives_untreated END AS share_positives_untreated
FROM poct_before_after;

CREATE OR REPLACE VIEW arf_event_fact AS
SELECT a.episode_id,a.patient_id,try_cast(a.onset_date AS DATE) AS onset_date,
    cast(date_trunc('month',try_cast(a.onset_date AS DATE)) AS DATE) AS month,
    a.episode_type,a.diagnosis_certainty,p.community_id,p.region_id,a.preceding_gas_visit_id,
    v.visit_day AS preceding_visit_date,
    date_diff('day',v.visit_day,try_cast(a.onset_date AS DATE)) AS days_since_linked_visit
FROM raw_arf_episodes a LEFT JOIN raw_patients p USING(patient_id)
LEFT JOIN visit_fact v ON v.visit_id=a.preceding_gas_visit_id;
CREATE OR REPLACE VIEW arf_rollout_month AS
SELECT r.community_id,r.month,r.relative_month,r.is_complete_month,
    count(a.episode_id) AS recorded_arf_episodes,
    count(a.episode_id) FILTER(WHERE a.episode_type='Recurrent') AS recurrent_episodes,
    count(a.episode_id) FILTER(WHERE a.diagnosis_certainty='Definite') AS definite_episodes
FROM rollout_month r LEFT JOIN arf_event_fact a USING(community_id,month)
GROUP BY r.community_id,r.month,r.relative_month,r.is_complete_month;

CREATE OR REPLACE VIEW prophylaxis_worklist AS
SELECT d.dose_id,d.patient_id,p.community_id,p.region_id,try_cast(d.scheduled_date AS DATE) AS scheduled_date,
    try_cast(d.given_date AS DATE) AS given_date,d.status,try_cast(d.interval_days AS INTEGER) AS interval_days
FROM raw_prophylaxis d LEFT JOIN raw_patients p USING(patient_id)
WHERE d.status='Missed';

CREATE OR REPLACE VIEW data_flags AS
WITH test_flags AS (
    SELECT t.*, f.flag_type,f.detail
    FROM test_fact t CROSS JOIN LATERAL (VALUES
        ('POSITIVE_NOT_TREATED',result_class='positive' AND treated=false,'Positive result with treatment explicitly recorded as No'),
        ('FOLLOW_UP_OPEN',referred AND follow_up_completed=false,'Referred; follow-up recorded as not completed (no due date available)'),
        ('INSTRUMENT_NO_VALID_RESULT',is_poct AND result_class='no valid result','Instrument result unresolved; episode status: '||result_resolution_status),
        ('NO_VALID_RESULT',result_resolution_status='unresolved','Neither a valid test result nor laboratory fallback recorded'),
        ('FAILED_NOT_REPEATED',is_poct AND result_1 NOT IN ('Strep A detected','Strep A not detected') AND NOT was_repeated,'Unsuccessful first result without a recorded repeat'),
        ('OFF_PROTOCOL',collected_to_protocol=false,'Protocol deviation: '||coalesce(protocol_deviation_detail,'detail missing')),
        ('MISSING_REQUIRED_RECORD',missing_link OR NOT has_treatment_record OR NOT has_outcome_record,'Visit, participant, location, treatment, or outcome record missing'),
        ('MISSING_REQUIRED_FIELD',final_result IS NULL OR visit_date IS NULL OR turnaround_hours IS NULL OR treated IS NULL OR referred IS NULL OR follow_up_completed IS NULL,'Required value missing or invalid; do not interpret as No'),
        ('MISSING_ANALYSER_RUN',is_poct AND run_count=0,'PoCT test has no instrument run'),
        ('RUN_COUNT_MISMATCH',is_poct AND (run_count<>CASE WHEN was_repeated THEN 2 ELSE 1 END OR duplicate_run_sequence),'Run count or sequence disagrees with test history'),
        ('ANALYSER_MISMATCH',is_poct AND analyser_result IS NOT NULL AND analyser_result IS DISTINCT FROM CASE final_result
            WHEN 'Strep A detected' THEN 'Detected' WHEN 'Strep A not detected' THEN 'Not Detected'
            WHEN 'Assay Invalid. Repeat Assay.' THEN 'Invalid' WHEN 'Strep A Indeterminate. Repeat Assay.' THEN 'Indeterminate'
            WHEN 'Error Assay Aborted.' THEN 'Aborted' ELSE NULL END,'Final instrument interpretation differs from recorded result'),
        ('TURNAROUND_CONFLICT',turnaround_hours<0 OR (protocol_deviation_detail='Sample delayed more than 2 hours before testing' AND turnaround_hours<2),'Recorded collection delay conflicts with total turnaround'),
        ('TREATMENT_RECORD_CONFLICT',(treated AND (treatment_date IS NULL OR treatment_administered IS NULL)) OR (treated=false AND treatment_date IS NOT NULL) OR days_to_treatment<0,'Treatment status, date, or treatment details conflict'),
        ('ADVERSE_EVENT_LOG_OPEN',adverse_event_reported AND NOT coalesce(adverse_event_log_completed,false),'Adverse event recorded without a completed event log')
    ) f(flag_type,applies,detail) WHERE f.applies
)
SELECT flag_type||':'||visit_id AS flag_id,flag_type,visit_id,test_id,community_id,visit_date,
    'test' AS record_type,test_id AS record_id,detail FROM test_flags
UNION ALL
SELECT 'ROLLOUT_CONFLICT:'||visit_id,'ROLLOUT_CONFLICT',visit_id,NULL,community_id,visit_day,
    'visit',visit_id,'Recorded PoCT availability disagrees with clinic rollout date'
FROM visit_fact WHERE poct_available_recorded IS DISTINCT FROM poct_live
UNION ALL
SELECT 'ELIGIBILITY_TEST_CONFLICT:'||v.visit_id,'ELIGIBILITY_TEST_CONFLICT',v.visit_id,NULL,v.community_id,v.visit_day,
    'visit',v.visit_id,'Eligibility and presence of a test disagree'
FROM visit_fact v WHERE coalesce(v.eligible,false) IS DISTINCT FROM EXISTS(SELECT 1 FROM test_fact t WHERE t.visit_id=v.visit_id)
UNION ALL
SELECT 'MISSED_BPG:'||dose_id,'MISSED_BPG',NULL,NULL,community_id,scheduled_date,
    'prophylaxis',dose_id,'Historical scheduled dose recorded as missed; not a current clinical instruction'
FROM prophylaxis_worklist;

CREATE OR REPLACE VIEW flag_status AS
SELECT f.*,CASE WHEN pending.flag_id IS NOT NULL THEN 'pending_review'
    WHEN last.action='explained' THEN 'explained' ELSE 'open' END AS status,last.done_by,last.done_at
FROM data_flags f
LEFT JOIN (SELECT * FROM flag_reviews QUALIFY row_number() OVER(PARTITION BY flag_id ORDER BY review_id DESC)=1) last USING(flag_id)
LEFT JOIN (SELECT DISTINCT c.flag_id FROM record_corrections c LEFT JOIN correction_decisions d USING(correction_id)
    WHERE d.correction_id IS NULL) pending USING(flag_id);

CREATE OR REPLACE VIEW flag_counts AS
WITH types(flag_type) AS (VALUES
    ('POSITIVE_NOT_TREATED'),('FOLLOW_UP_OPEN'),('INSTRUMENT_NO_VALID_RESULT'),('NO_VALID_RESULT'),
    ('FAILED_NOT_REPEATED'),('OFF_PROTOCOL'),('MISSING_REQUIRED_RECORD'),('MISSING_REQUIRED_FIELD'),
    ('MISSING_ANALYSER_RUN'),('RUN_COUNT_MISMATCH'),('ANALYSER_MISMATCH'),('TURNAROUND_CONFLICT'),
    ('TREATMENT_RECORD_CONFLICT'),('ADVERSE_EVENT_LOG_OPEN'),('ROLLOUT_CONFLICT'),
    ('ELIGIBILITY_TEST_CONFLICT'),('MISSED_BPG')),
counts AS (SELECT flag_type,count(*) AS value FROM data_flags GROUP BY flag_type)
SELECT t.flag_type,coalesce(c.value,0) AS value FROM types t LEFT JOIN counts c USING(flag_type);

CREATE OR REPLACE VIEW model_checks AS
SELECT 'tests' AS check_name,count(*) AS value FROM test_fact
UNION ALL SELECT 'distinct tests',count(DISTINCT test_id) FROM test_fact
UNION ALL SELECT 'visits',count(*) FROM visit_fact
UNION ALL SELECT 'poct tests',count(*) FROM test_fact WHERE is_poct
UNION ALL SELECT 'tests while poct live',count(*) FROM test_fact WHERE poct_live
UNION ALL SELECT 'positives',count(*) FROM test_fact WHERE result_class='positive'
UNION ALL SELECT 'instrument no valid result',count(*) FROM test_fact WHERE is_poct AND result_class='no valid result'
UNION ALL SELECT 'unresolved episodes',count(*) FROM test_fact WHERE result_resolution_status='unresolved'
UNION ALL SELECT 'communities with tests',count(DISTINCT community_id) FROM test_fact
UNION ALL SELECT 'paired valid tests',count(*) FROM paired_test_comparison WHERE included_in_accuracy_denominator
UNION ALL SELECT 'hl7 repeated transmissions',repeated_transmissions FROM hl7_ingestion_summary;
