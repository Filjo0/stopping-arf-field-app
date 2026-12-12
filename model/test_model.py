"""Integration checks against supplied synthetic data and isolated edge-case fixtures.

Run: uv run --with-requirements model/requirements.txt python model/test_model.py
"""
import datetime as dt
import json
import unittest

import duckdb

from workflow import (load_model, propose_correction, decide_correction, create_readout, approve_readout)


class ModelTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.con = duckdb.connect()
        cls.con.execute("SET threads=4")
        load_model(cls.con)

    @classmethod
    def tearDownClass(cls):
        cls.con.close()

    def scalar(self, sql, params=None):
        return self.con.execute(sql, params or []).fetchone()[0]

    def test_01_dataset_totals_and_denominators(self):
        checks = dict(self.con.execute("SELECT * FROM model_checks").fetchall())
        self.assertEqual(checks, {
            'tests': 11509, 'distinct tests': 11509, 'visits': 12567, 'poct tests': 5922,
            'tests while poct live': 5925, 'positives': 4885, 'instrument no valid result': 30,
            'unresolved episodes': 0, 'communities with tests': 43, 'paired valid tests': 1803,
            'hl7 repeated transmissions': 39})
        self.assertEqual(self.con.execute("SELECT sum(referred_visits),sum(followups_completed),sum(followups_open) FROM followup_summary").fetchone(), (3885,2699,1186))
        self.assertEqual(self.scalar("SELECT count(*) FROM paired_test_comparison WHERE comparison='discordance'"),57)
        self.assertEqual(self.scalar("SELECT count(*) FROM test_fact WHERE result_resolution_status='resolved by laboratory'"),30)
        self.assertEqual(self.scalar("SELECT count(*) FROM visit_fact WHERE NOT eligible"),1058)
        self.assertEqual(self.scalar("SELECT count(*) FROM arf_event_fact WHERE preceding_gas_visit_id IS NOT NULL"),49)
        self.assertEqual(self.scalar("SELECT count(*) FROM prophylaxis_worklist"),244766)

    def test_02_calendar_and_disclosure(self):
        self.assertEqual(self.scalar("SELECT count(*) FROM community_month"),43*36)
        self.assertEqual(self.scalar("SELECT count(*) FROM community_month WHERE month='2025-12-01' AND is_complete_month"),0)
        self.assertEqual(self.scalar("SELECT count(*) FROM community_month WHERE going_quiet AND (NOT is_complete_month OR NOT baseline_ready OR same_month_last_year_tests IS NULL)"),0)
        self.assertEqual(self.scalar("SELECT count(*) FROM community_month_public WHERE suppress AND (tests IS NOT NULL OR positivity IS NOT NULL OR median_days_to_treatment IS NOT NULL)"),0)
        self.assertEqual(self.scalar("SELECT count(*) FROM community_month_public WHERE NOT suppress AND positives BETWEEN 1 AND 4"),0)
        self.assertEqual(self.scalar("SELECT count(*) FROM poct_before_after WHERE poct_start_date IS NULL OR observed_months>12"),0)
        self.assertEqual(self.scalar("SELECT count(*) FROM poct_before_after_public WHERE suppress AND tests IS NOT NULL"),0)
        self.assertTrue(self.scalar("SELECT small_cell([20,2,18])"))
        self.assertTrue(self.scalar("SELECT small_cell([20,18,2])"))
        self.assertFalse(self.scalar("SELECT small_cell([20,0,20])"))

    def test_03_hl7_retransmissions(self):
        self.assertEqual(self.con.execute("SELECT messages,message_ids,repeated_transmissions,conflicting_message_ids FROM hl7_ingestion_summary").fetchone(),(6239,6200,39,0))
        self.assertEqual(self.scalar("SELECT count(*) FROM hl7_ingestion_flags WHERE flag_type<>'REPEATED_TRANSMISSION'"),0)
        # Replace only the message source, then restore it. Conflicting retransmissions are quarantined.
        self.con.execute("CREATE TEMP TABLE saved_messages AS SELECT * FROM hl7_messages LIMIT 1")
        original = self.con.execute("SELECT sql FROM duckdb_views() WHERE view_name='hl7_messages'").fetchone()[0]
        try:
            self.con.execute("""CREATE OR REPLACE VIEW hl7_messages AS SELECT * FROM saved_messages
                UNION ALL SELECT arrival_sequence+1,message||'changed',message_control_id,sample_id,interpretation FROM saved_messages""")
            self.assertTrue(self.scalar("SELECT conflicting_payloads FROM hl7_message_fact"))
            self.assertIsNone(self.scalar("SELECT interpretation FROM hl7_message_fact"))
        finally:
            self.con.execute(original.replace('CREATE VIEW','CREATE OR REPLACE VIEW',1))

    def test_04_flags_and_missing_records(self):
        counts=dict(self.con.execute("SELECT flag_type,count(*) FROM data_flags GROUP BY flag_type").fetchall())
        for key, value in {'POSITIVE_NOT_TREATED':503,'FOLLOW_UP_OPEN':1186,'INSTRUMENT_NO_VALID_RESULT':30,
                           'OFF_PROTOCOL':649,'ROLLOUT_CONFLICT':4,'TURNAROUND_CONFLICT':52,'ADVERSE_EVENT_LOG_OPEN':17}.items():
            self.assertEqual(counts[key],value,key)
        self.assertNotIn('NO_VALID_RESULT',counts)
        original = self.con.execute("SELECT sql FROM duckdb_views() WHERE view_name='raw_treatment'").fetchone()[0]
        try:
            self.con.execute("CREATE OR REPLACE VIEW raw_treatment AS SELECT * FROM read_csv('strep-a-synthetic/data/gas_treatment.csv',all_varchar=true) WHERE visit_id<>'V000001'")
            self.assertEqual(self.scalar("SELECT count(*) FROM data_flags WHERE visit_id='V000001' AND flag_type='MISSING_REQUIRED_RECORD'"),1)
            self.assertEqual(self.scalar("SELECT count(*) FROM data_flags WHERE visit_id='V000001' AND flag_type='POSITIVE_NOT_TREATED'"),0)
        finally:
            self.con.execute(original.replace('CREATE VIEW','CREATE OR REPLACE VIEW',1))

    def test_05_review_order_and_constraints(self):
        self.con.execute("BEGIN")
        try:
            self.con.execute("""INSERT INTO flag_reviews(flag_id,action,note,done_by) VALUES
                ('FOLLOW_UP_OPEN:V000024','explained','reviewed','staff'),
                ('FOLLOW_UP_OPEN:V000024','reopened','new evidence','staff')""")
            self.assertEqual(self.scalar("SELECT count(DISTINCT done_at) FROM flag_reviews"),1)
            self.assertEqual(self.scalar("SELECT action FROM flag_reviews ORDER BY review_id DESC LIMIT 1"),'reopened')
        finally:
            self.con.execute("ROLLBACK")
        with self.assertRaises(duckdb.ConstraintException):
            self.con.execute("INSERT INTO readouts(readout_id,scope,period,numbers_json,draft_text,source_snapshot,status) VALUES ('bad','community:C001','2025-11','{}','draft','hash','approved')")
        with self.assertRaises(duckdb.Error):
            self.con.execute("INSERT INTO readouts(readout_id,scope,period,numbers_json,draft_text,source_snapshot) VALUES ('bad','community:C001','2025-11','not json','draft','hash')")

    def test_06_approved_overlay_and_stale_edit(self):
        target = self.con.execute("SELECT flag_id,visit_id FROM data_flags WHERE flag_type='FOLLOW_UP_OPEN' ORDER BY visit_id LIMIT 1").fetchone()
        flag, visit = target
        options=dict(flag_id=flag,record_type='outcome',record_id=visit,field_name='follow_up_completed',
                     new_value='Yes',reason='Verified source record',proposed_by='nurse')
        first=propose_correction(self.con,**options)
        second=propose_correction(self.con,**options)
        self.assertFalse(self.scalar('SELECT follow_up_completed FROM test_fact WHERE visit_id=?',[visit]))
        self.assertEqual(self.scalar('SELECT status FROM flag_status WHERE flag_id=?',[flag]),'pending_review')
        with self.assertRaises(duckdb.ConstraintException):
            decide_correction(self.con,first,decision='approved',reviewed_by='nurse',note='self approval')
        decide_correction(self.con,first,decision='approved',reviewed_by='supervisor',note='Checked evidence')
        self.assertTrue(self.scalar('SELECT follow_up_completed FROM test_fact WHERE visit_id=?',[visit]))
        self.assertEqual(self.scalar('SELECT count(*) FROM data_flags WHERE flag_id=?',[flag]),0)
        self.assertEqual(self.scalar('SELECT follow_up_completed FROM raw_outcomes WHERE visit_id=?',[visit]),'No')
        with self.assertRaisesRegex(ValueError,'Stale'):
            decide_correction(self.con,second,decision='approved',reviewed_by='supervisor',note='Late decision')
        decide_correction(self.con,second,decision='rejected',reviewed_by='supervisor',note='Superseded')
        before=self.scalar('SELECT count(*) FROM correction_decisions')
        load_model(self.con)
        self.assertEqual(self.scalar('SELECT count(*) FROM correction_decisions'),before)
        self.assertTrue(self.scalar('SELECT follow_up_completed FROM test_fact WHERE visit_id=?',[visit]))

    def test_07_readout_provenance(self):
        create_readout(self.con,readout_id='test-readout',community_id='C001',period='2025-11',draft_text='Review this synthetic summary.')
        payload=json.loads(self.scalar("SELECT numbers_json FROM readouts WHERE readout_id='test-readout'"))
        if payload['suppress']:
            self.assertIsNone(payload['tests'])
            self.assertIsNone(payload['positivity'])
        approve_readout(self.con,'test-readout',final_text='Approved synthetic summary.',approved_by='manager')
        self.assertEqual(self.scalar("SELECT status FROM readouts WHERE readout_id='test-readout'"),'approved')
        with self.assertRaises(ValueError):
            approve_readout(self.con,'test-readout',final_text='Overwrite approval',approved_by='manager')

    def test_08_legacy_migration(self):
        with duckdb.connect() as old:
            old.execute('SET threads=4')
            old.execute('CREATE TABLE flag_reviews(flag_id VARCHAR,action VARCHAR,note VARCHAR,changed_field VARCHAR,old_value VARCHAR,new_value VARCHAR,done_by VARCHAR,done_at TIMESTAMP)')
            old.execute("INSERT INTO flag_reviews VALUES ('old','fixed','historic note','result','x','y','staff','2025-01-01')")
            old.execute('CREATE TABLE readouts(readout_id VARCHAR,scope VARCHAR,period VARCHAR,numbers_json VARCHAR,draft_text VARCHAR,final_text VARCHAR,status VARCHAR,approved_by VARCHAR,approved_at TIMESTAMP)')
            old.execute("INSERT INTO readouts VALUES ('duplicate',NULL,NULL,'bad json',NULL,NULL,'approved',NULL,NULL),('duplicate',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL)")
            load_model(old)
            self.assertEqual(old.execute('SELECT count(*) FROM flag_reviews_legacy_v1').fetchone()[0],1)
            self.assertEqual(old.execute('SELECT count(*) FROM readouts_legacy_v1').fetchone()[0],2)
            self.assertEqual(old.execute('SELECT count(*) FROM record_corrections').fetchone()[0],0)
            self.assertEqual(old.execute('SELECT count(*) FROM readouts').fetchone()[0],0)


if __name__ == '__main__':
    unittest.main(verbosity=2)
