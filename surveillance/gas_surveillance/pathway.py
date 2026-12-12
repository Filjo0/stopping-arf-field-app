"""Visit-level care-pathway data for the Clinic view tab.

One compact row per visit, so the browser can compute any period correctly:
people are de-duplicated across the whole period and medians come from the
individual observations, never from monthly medians.

Columns (parallel lists, one entry per visit):
  c   community index (into "communities", alphabetical by name)
  m   month index (into "months")
  p   participant index (distinct people)
  dg  presentation: 0 skin (GAS impetigo), 1 throat (GAS Pharyngitis), 2 other
  t   test: 0 not tested, 1 point-of-care, 2 culture
  r   final result: 0 not tested, 1 no valid result, 2 negative, 3 positive
  tr  1 if treatment recorded (treated_for_gas_skin_infection = Yes)
  dt  days from visit to treatment (-1 if none)
  h   result turnaround hours (-1 if none)
  rf  1 if referred for follow-up
  fu  1 if follow-up completed
"""
from __future__ import annotations

from pathlib import Path

import pandas as pd


def build(data_dir: str | Path) -> dict:
    d = Path(data_dir)
    v = pd.read_csv(d / "gas_visits.csv", dtype=str)
    t = pd.read_csv(d / "gas_tests.csv", dtype=str)
    tr = pd.read_csv(d / "gas_treatment.csv", dtype=str)
    o = pd.read_csv(d / "gas_outcomes.csv", dtype=str)
    c = pd.read_csv(d / "communities.csv", dtype=str)
    r = pd.read_csv(d / "regions.csv", dtype=str)

    c = c[c.in_gas_trial == "Yes"].merge(r[["region_id", "health_region"]], on="region_id")
    c = c.sort_values("community_name").reset_index(drop=True)
    cidx = {cid: i for i, cid in enumerate(c.community_id)}

    x = (v.merge(t, on="visit_id", how="left")
          .merge(tr, on="visit_id", how="left")
          .merge(o, on="visit_id", how="left"))
    x = x[x.community_id.isin(cidx)].copy()
    x["visit_date"] = pd.to_datetime(x.visit_date)
    months = pd.period_range("2023-01", "2025-12", freq="M")
    midx = {str(p): i for i, p in enumerate(months)}
    people = {pid: i for i, pid in enumerate(sorted(x.participant_id.unique()))}

    final = x.result_2_if_repeat.fillna(x.result_1)
    res = pd.Series(1, index=x.index)
    res[final == "Strep A not detected"] = 2
    res[final == "Strep A detected"] = 3
    res[x.test_type.isna()] = 0

    def num(s, cast=float):
        return pd.to_numeric(s, errors="coerce").fillna(-1).map(cast)

    return {
        "months": [str(p) for p in months],
        "data_to": x.visit_date.max().strftime("%Y-%m-%d"),
        "communities": [{"id": row.community_id, "name": row.community_name, "region": row.region_id,
                         "region_name": row.health_region,
                         "poct_start": row.poct_start_date if isinstance(row.poct_start_date, str) else None}
                        for row in c.itertuples()],
        "visits": {
            "c": x.community_id.map(cidx).tolist(),
            "m": x.visit_date.dt.to_period("M").astype(str).map(midx).tolist(),
            "p": x.participant_id.map(people).tolist(),
            "dg": x.diagnosis.map({"GAS impetigo": 0, "GAS Pharyngitis": 1}).fillna(2).astype(int).tolist(),
            "t": x.test_type.map({"PoCT": 1, "Laboratory culture": 2}).fillna(0).astype(int).tolist(),
            "r": res.astype(int).tolist(),
            "tr": (x.treated_for_gas_skin_infection == "Yes").astype(int).tolist(),
            "dt": num(x.days_to_treatment, int).tolist(),
            "h": num(x.result_turnaround_hours, lambda f: round(f, 1)).tolist(),
            "rf": (x.referred_for_follow_up == "Yes").astype(int).tolist(),
            "fu": (x.follow_up_completed == "Yes").astype(int).tolist(),
        },
    }
