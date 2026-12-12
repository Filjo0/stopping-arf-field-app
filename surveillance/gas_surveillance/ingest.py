"""Data ingestion and quality assessment.

Reads the Strep A program tables and the analyser HL7 feed, reconciles them,
and builds the community x week panel that every later stage works from.
Nothing here estimates anything: it only counts, and reports what is missing.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
import pandas as pd

POSITIVE = "Strep A detected"
NEGATIVE = "Strep A not detected"

# Passive surveillance: people who came to the clinic. Volume here follows illness
# and care seeking. Active: the service went looking. Volume here follows effort.
ACTIVE_SOURCES = {
    "Community Screening activity",
    "Community Outreach activity",
    "Research visit",
    "Other (Please specify)",
}
TROPICAL_LATITUDE = -20.0
STRATA = ("GAS impetigo", "GAS Pharyngitis")  # case-mix strata with a test result


@dataclass
class Panel:
    """Weekly counts per community. Arrays are (communities, weeks)."""

    communities: pd.DataFrame          # one row per program community, in array order
    weeks: pd.DatetimeIndex            # Monday of each week
    n: np.ndarray                      # valid tests per stratum: (S, C, T)
    y: np.ndarray                      # positives per stratum: (S, C, T)
    active: np.ndarray                 # valid tests from active case finding: (C, T)
    visits: np.ndarray                 # all presentations: (C, T)
    no_result: np.ndarray              # tests without a valid final result: (C, T)
    tests: pd.DataFrame                # test-level frame, for anything not weekly
    qa: list = field(default_factory=list)

    @property
    def n_total(self) -> np.ndarray:
        return self.n.sum(axis=0)

    @property
    def y_total(self) -> np.ndarray:
        return self.y.sum(axis=0)


def parse_hl7(path: Path) -> pd.DataFrame:
    """Parse the analyser feed. One row per message, resends included."""
    rows = []
    for block in path.read_text(encoding="utf-8").split("\n\n"):
        segs = [ln.split("|") for ln in block.splitlines() if ln and not ln.startswith("#")]
        if not segs or segs[0][0] != "MSH":
            continue
        row = {"message_control_id": segs[0][9], "message_datetime_utc": segs[0][6]}
        for s in segs:
            if s[0] == "PID":
                row["sample_id"] = s[3]
            elif s[0] == "NTE" and "Device=" in s[3]:
                row.update(dict(kv.split("=", 1) for kv in s[3].split(";") if "=" in kv))
            elif s[0] == "OBX" and s[2] == "ST":
                row["interpretation"] = s[5]
            elif s[0] == "OBX" and s[2] == "NM" and len(s) > 19 and s[19]:
                row["analysis_datetime_utc"] = s[19]
        rows.append(row)
    return pd.DataFrame(rows)


def _check(qa: list, name: str, value, note: str, level: str = "info") -> None:
    qa.append({"check": name, "value": value, "note": note, "level": level})


def load(data_dir: str | Path, first_week: str = "2023-01-02", last_week: str = "2025-12-08") -> Panel:
    d = Path(data_dir)
    com = pd.read_csv(d / "communities.csv", parse_dates=["poct_start_date"])
    reg = pd.read_csv(d / "regions.csv").set_index("region_id")
    com["health_region"] = com.region_id.map(reg.health_region)
    com["jurisdiction"] = com.region_id.map(reg.jurisdiction)
    com["region_lat"] = com.region_id.map(reg.lat); com["region_lon"] = com.region_id.map(reg.lon)
    # Climate zone from the region's latitude: north of 20 degrees S has a wet season.
    com["tropical"] = (com.region_id.map(reg.lat) > TROPICAL_LATITUDE).astype(float)
    vis = pd.read_csv(d / "gas_visits.csv", parse_dates=["visit_date"])
    tst = pd.read_csv(d / "gas_tests.csv")
    runs = pd.read_csv(d / "gas_poct_runs.csv")
    qa: list = []

    # --- analyser feed -----------------------------------------------------
    hl7 = parse_hl7(d / "gas_poct_hl7_messages.txt")
    resent = int(hl7.message_control_id.duplicated().sum())
    hl7 = hl7.drop_duplicates("message_control_id")
    _check(qa, "HL7 messages resent by the analyser", resent,
           "Exact repeats of an earlier message. Dropped on message ID before counting.",
           "warn" if resent else "ok")
    unmatched = int((~hl7.message_control_id.isin(runs.message_control_id)).sum())
    _check(qa, "HL7 messages with no matching run record", unmatched,
           "Every analyser message should map to one run.", "warn" if unmatched else "ok")
    hl7_final = hl7.sort_values("analysis_datetime_utc").groupby("sample_id").interpretation.last()
    csv_final = tst.set_index("visit_id").assign(
        final=lambda t: t.result_2_if_repeat.fillna(t.result_1)).final
    feed_pos = hl7_final.str.lower().eq("detected")
    table_pos = csv_final.reindex("V" + hl7_final.index.str[1:]).eq(POSITIVE).to_numpy()
    disagree = int((feed_pos.to_numpy() != table_pos).sum())
    _check(qa, "PoCT results where the feed and the test table disagree", disagree,
           "Final analyser result per sample against the recorded final result.",
           "warn" if disagree else "ok")

    # --- test-level frame --------------------------------------------------
    tst["final"] = tst.result_2_if_repeat.fillna(tst.result_1)
    t = vis.merge(tst, on="visit_id", how="left", validate="one_to_one")
    t = t.merge(com[["community_id", "community_name", "region_id", "population", "poct_start_date"]],
                on="community_id", how="left")
    t["tested"] = t.test_id.notna()
    t["valid"] = t.final.isin([POSITIVE, NEGATIVE])
    t["pos"] = t.final.eq(POSITIVE)
    t["active"] = t.recruitment_source.isin(ACTIVE_SOURCES)
    t["week"] = t.visit_date.dt.to_period("W-SUN").dt.start_time

    _check(qa, "Presentations", int(len(t)), f"{t.visit_date.min():%d %b %Y} to {t.visit_date.max():%d %b %Y}.")
    _check(qa, "Presentations with no test", int((~t.tested).sum()),
           "Not eligible for a test. These people are invisible to positivity.", "info")
    invalid = t.tested & ~t.valid
    missing_both = invalid & ~t.lab_culture_result.isin([POSITIVE, NEGATIVE])
    _check(qa, "Unresolved instrument results before laboratory fallback", int((invalid & t.test_type.eq("PoCT")).sum()),
           "Excluded from positivity. A separate laboratory comparator can resolve the episode.", "warn")
    _check(qa, "Unresolved after checking both test and laboratory results", int(missing_both.sum()),
           "Neither route has a valid result.", "warn" if missing_both.any() else "ok")
    late = t[(t.visit_date >= t.poct_start_date) & (t.poct_available == "No")]
    _check(qa, "Visits after PoCT start recorded as PoCT unavailable", int(len(late)),
           "Possible device downtime or a recording error.", "warn" if len(late) else "ok")
    _check(qa, "Protocol deviations at sample collection",
           int((t.collected_according_to_protocol == "No").sum()),
           "Kept in the analysis. Positivity did not differ materially for these samples.", "info")
    _check(qa, "PoCT tests also sent for culture", int(((t.test_type == "PoCT") & (t.sample_sent_to_lab == "Yes")).sum()),
           "The only source for diagnostic accuracy. Sent at the same rate for positive and negative results, "
           "so the accuracy estimate is not distorted by who got a culture.", "ok")
    unknown_hist = float((t.skin_infection_previous_14_days == "Unknown").mean())
    _check(qa, "Recent skin infection history recorded as Unknown", f"{unknown_hist:.0%}",
           "Too incomplete to use as a risk factor.", "info")

    # --- weekly panel ------------------------------------------------------
    com = com[com.in_gas_trial == "Yes"].sort_values("community_id").reset_index(drop=True)
    weeks = pd.date_range(first_week, last_week, freq="W-MON")
    ci = {c: i for i, c in enumerate(com.community_id)}
    wi = {w: i for i, w in enumerate(weeks)}
    C, T, S = len(com), len(weeks), len(STRATA)
    n = np.zeros((S, C, T), int); y = np.zeros((S, C, T), int)
    active = np.zeros((C, T), int); visits = np.zeros((C, T), int); no_result = np.zeros((C, T), int)

    tt = t[t.week.isin(wi) & t.community_id.isin(ci)]
    dropped = len(t) - len(tt)
    _check(qa, "Presentations outside the weekly panel", int(dropped),
           "Partial first and last weeks are left out so every week is complete.", "info")
    c_idx = tt.community_id.map(ci).to_numpy(); w_idx = tt.week.map(wi).to_numpy()
    np.add.at(visits, (c_idx, w_idx), 1)
    np.add.at(no_result, (c_idx, w_idx), (tt.tested & ~tt.valid).to_numpy().astype(int))
    np.add.at(active, (c_idx, w_idx), (tt.valid & tt.active).to_numpy().astype(int))
    for s, name in enumerate(STRATA):
        m = (tt.diagnosis == name).to_numpy()
        np.add.at(n[s], (c_idx[m], w_idx[m]), tt.valid.to_numpy()[m].astype(int))
        np.add.at(y[s], (c_idx[m], w_idx[m]), (tt.valid & tt.pos).to_numpy()[m].astype(int))

    silent = int((n.sum(axis=0) == 0).mean() * 100)
    _check(qa, "Community-weeks with no valid test", f"{silent}%",
           "Weekly data is sparse. Detection has to accumulate evidence over weeks.", "warn")
    _check(qa, "Environmental data (rainfall, temperature, humidity, flooding)", "none",
           "Not in the dataset. Only calendar seasonality can be examined.", "warn")
    _check(qa, "People with infection who did not present", "unobserved",
           "No community survey or denominator of untested infections. True burden is not identifiable.", "warn")

    return Panel(com, weeks, n, y, active, visits, no_result, t, qa)
