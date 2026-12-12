"""Load the DuckDB model and perform audited, optimistic correction workflows.

Run from the repository root. No source CSV is ever modified. Application callers
must authenticate staff and authorize community access before calling this module.
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import math
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parents[1]
SOURCES = {
    "test": ("effective_tests", "test_id", {
        "result_1", "result_2_if_repeat", "lab_culture_result", "result_turnaround_hours",
        "collected_according_to_protocol", "protocol_deviation_detail"}),
    "treatment": ("effective_treatment", "visit_id", {
        "treated_for_gas_skin_infection", "treatment_date", "treatment_administered", "referred_for_follow_up"}),
    "outcome": ("effective_outcomes", "visit_id", {"follow_up_completed", "adverse_event_log_completed"}),
    "visit": ("effective_visits", "visit_id", {"eligible_for_poct_trial", "poct_available"}),
}
YES_NO = {
    "collected_according_to_protocol", "treated_for_gas_skin_infection", "referred_for_follow_up",
    "follow_up_completed", "adverse_event_log_completed", "eligible_for_poct_trial", "poct_available",
}
RESULTS = {"Strep A detected", "Strep A not detected", "Assay Invalid. Repeat Assay.",
           "Strep A Indeterminate. Repeat Assay.", "Error Assay Aborted."}


def _source(kind, field):
    if kind not in SOURCES or field not in SOURCES[kind][2]:
        raise ValueError("Unsupported record type or correction field")
    return SOURCES[kind][:2]


def _validate(field, value):
    if value is None:
        if field not in {"result_2_if_repeat", "lab_culture_result", "protocol_deviation_detail",
                         "treatment_date", "treatment_administered", "adverse_event_log_completed"}:
            raise ValueError("This field cannot be cleared")
        return
    if not isinstance(value, str) or not value.strip() or value != value.strip():
        raise ValueError("Use a nonblank canonical string, or None to clear an optional field")
    if field in YES_NO and value not in {"Yes", "No"}:
        raise ValueError("Expected Yes or No")
    if field in {"result_1", "result_2_if_repeat"} and value not in RESULTS:
        raise ValueError("Unrecognized test result")
    if field == "lab_culture_result" and value not in {"Strep A detected", "Strep A not detected"}:
        raise ValueError("Unrecognized laboratory result")
    if field == "result_turnaround_hours":
        if not math.isfinite(float(value)) or float(value) < 0:
            raise ValueError("Turnaround must be finite and nonnegative")
    if field == "treatment_date" and dt.date.fromisoformat(value).isoformat() != value:
        raise ValueError("Expected YYYY-MM-DD")


def _current(con, kind, record_id, field):
    table, key = _source(kind, field)  # Identifiers come only from the allowlist.
    rows = con.execute(f'SELECT "{field}" FROM {table} WHERE {key}=?', [record_id]).fetchall()
    if len(rows) != 1:
        raise ValueError("Correction must target exactly one existing record")
    return rows[0][0]


def load_model(con):
    """Transactional, idempotent load; preserve legacy records without granting new approvals.

    Legacy tables are retained verbatim as *_legacy_v1. Legacy approval/fix labels
    lacked a specific correction and cannot safely become effective corrections.
    """
    if Path.cwd().resolve() != ROOT:
        raise ValueError(f"Run from repository root: {ROOT}")
    con.execute("BEGIN")
    try:
        for table, marker in [("flag_reviews", "review_id"), ("readouts", "source_snapshot")]:
            columns = {r[0] for r in con.execute(
                "SELECT column_name FROM information_schema.columns WHERE table_schema='main' AND table_name=?", [table]
            ).fetchall()}
            if columns and marker not in columns:
                # Renaming, not rewriting, preserves even invalid or duplicate legacy rows.
                con.execute(f"ALTER TABLE {table} RENAME TO {table}_legacy_v1")
        con.execute((ROOT / "model/model.sql").read_text(encoding="utf-8"))
        con.execute("COMMIT")
    except Exception:
        con.execute("ROLLBACK")
        raise


def propose_correction(con, *, flag_id, record_type, record_id, field_name, new_value, reason, proposed_by):
    """Capture the currently effective old value. Does not change dashboard numbers."""
    _source(record_type, field_name)
    _validate(field_name, new_value)
    con.execute("BEGIN")
    try:
        flag = con.execute("SELECT visit_id,test_id,record_id FROM data_flags WHERE flag_id=?", [flag_id]).fetchone()
        if not flag:
            raise ValueError("Flag does not exist")
        target = flag[1] if record_type == "test" else flag[0]
        if record_id != target:
            raise ValueError("Correction does not belong to this flagged visit/test")
        old_value = _current(con, record_type, record_id, field_name)
        correction_id = con.execute("""
            INSERT INTO record_corrections(flag_id,record_type,record_id,field_name,old_value,new_value,reason,proposed_by)
            VALUES (?,?,?,?,?,?,?,?) RETURNING correction_id
        """, [flag_id, record_type, record_id, field_name, old_value, new_value, reason, proposed_by]).fetchone()[0]
        con.execute("COMMIT")
        return correction_id
    except Exception:
        con.execute("ROLLBACK")
        raise


def decide_correction(con, correction_id, *, decision, reviewed_by, note):
    """Approve/reject one immutable proposal. Reject stale approvals and self-approval."""
    con.execute("BEGIN")
    try:
        row = con.execute("""SELECT record_type,record_id,field_name,old_value,new_value,proposed_by
            FROM record_corrections WHERE correction_id=?""", [correction_id]).fetchone()
        if row is None:
            raise ValueError("Correction does not exist")
        kind, record_id, field, old, new, proposer = row
        if decision == "approved":
            _validate(field, new)
            if _current(con, kind, record_id, field) != old:
                raise ValueError("Stale correction: the effective value has changed; submit a new proposal")
        con.execute("""INSERT INTO correction_decisions(correction_id,proposed_by,decision,reviewed_by,note)
            VALUES (?,?,?,?,?)""", [correction_id, proposer, decision, reviewed_by, note])
        con.execute("COMMIT")
    except Exception:
        con.execute("ROLLBACK")
        raise


def snapshot_id(con):
    """Hash source files, model definitions, and approved changes for read-out provenance."""
    digest = hashlib.sha256()
    files = sorted((ROOT / "strep-a-synthetic/data").glob("*.csv"))
    files += [ROOT / "model/model.sql", ROOT / "strep-a-synthetic/data/gas_poct_hl7_messages.txt"]
    for file in files:
        digest.update(str(file.relative_to(ROOT)).encode())
        with file.open("rb") as stream:
            for chunk in iter(lambda: stream.read(1024 * 1024), b""):
                digest.update(chunk)
    rows = con.execute("""SELECT correction_id,record_type,record_id,field_name,old_value,new_value,
        reason,proposed_by,proposed_at::VARCHAR,decision_id,reviewed_by,reviewed_at::VARCHAR
        FROM approved_corrections ORDER BY correction_id""").fetchall()
    digest.update(json.dumps(rows, default=str).encode())
    return digest.hexdigest()


def create_readout(con, *, readout_id, community_id, period, draft_text):
    """Only pass suppressed presentation data to the AI/shareable read-out workflow."""
    cursor = con.execute("SELECT * FROM community_month_public WHERE community_id=? AND month=try_cast(? AS DATE)",
                         [community_id, period + "-01"])
    row = cursor.fetchone()
    if row is None:
        raise ValueError("Unknown community-month")
    numbers = dict(zip([column[0] for column in cursor.description], row))
    con.execute("""INSERT INTO readouts(readout_id,scope,period,numbers_json,draft_text,source_snapshot)
        VALUES (?,?,?,?,?,?)""", [readout_id, "community:" + community_id, period,
                                  json.dumps(numbers, default=str), draft_text, snapshot_id(con)])


def approve_readout(con, readout_id, *, final_text, approved_by):
    row = con.execute("SELECT source_snapshot,status FROM readouts WHERE readout_id=?", [readout_id]).fetchone()
    if row is None or row[1] != "draft":
        raise ValueError("Only an existing draft can be approved")
    if row[0] != snapshot_id(con):
        raise ValueError("Source data changed; generate and review a new read-out")
    con.execute("""UPDATE readouts SET status='approved',final_text=?,approved_by=?,approved_at=current_timestamp
        WHERE readout_id=? AND status='draft'""", [final_text, approved_by, readout_id])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database", default="strep.duckdb")
    args = parser.parse_args()
    with duckdb.connect(args.database) as connection:
        connection.execute("SET threads=4")
        load_model(connection)
        for name, value in connection.execute("SELECT * FROM model_checks").fetchall():
            print(f"{name}: {value}")
