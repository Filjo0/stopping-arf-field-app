"""What can and cannot be said about underlying burden.

Identifiable from the data:
  - positivity among people tested, corrected for PoCT error against culture
  - detected infections per 1,000 people per year (a floor, not the burden)
Not identifiable:
  - infections in people who never presented or were not tested. The data hold no
    denominator for them, so this module reports a range under stated assumptions
    instead of a point estimate.
"""
from __future__ import annotations

import numpy as np
import pandas as pd
from scipy import stats

from .ingest import NEGATIVE, POSITIVE, Panel

DRAWS = 20000


def _interval(x: np.ndarray, level: float = 0.9) -> list:
    lo, hi = np.quantile(x, [(1 - level) / 2, 1 - (1 - level) / 2])
    return [round(float(np.median(x)), 4), round(float(lo), 4), round(float(hi), 4)]


def accuracy(tests: pd.DataFrame) -> dict:
    """PoCT against culture on the samples that had both. Culture is the reference, not the truth."""
    pair = tests[(tests.test_type == "PoCT") & tests.valid & tests.lab_culture_result.notna()]
    poct = pair.final.eq(POSITIVE); cult = pair.lab_culture_result.eq(POSITIVE)
    tp, fp = int((poct & cult).sum()), int((poct & ~cult).sum())
    fn, tn = int((~poct & cult).sum()), int((~poct & ~cult).sum())
    rng = np.random.default_rng(3)
    se = rng.beta(tp + 1, fn + 1, DRAWS); sp = rng.beta(tn + 1, fp + 1, DRAWS)
    return {"pairs": len(pair), "tp": tp, "fp": fp, "fn": fn, "tn": tn,
            "sensitivity": _interval(se), "specificity": _interval(sp), "_se": se, "_sp": sp}


def adjusted_positivity(tests: pd.DataFrame, acc: dict) -> list:
    """Rogan-Gladen correction of PoCT positivity, carrying the uncertainty in accuracy through."""
    rng = np.random.default_rng(5)
    rows = []
    valid = tests[tests.valid]
    for label, sub in [("All presentations", valid)] + [(k, g) for k, g in valid.groupby("diagnosis")]:
        p = sub[sub.test_type == "PoCT"]
        y, n = int(p.pos.sum()), len(p)
        obs = rng.beta(y + 0.5, n - y + 0.5, DRAWS)
        adj = np.clip((obs + acc["_sp"] - 1) / (acc["_se"] + acc["_sp"] - 1), 0, 1)
        c = sub[sub.test_type == "Laboratory culture"]
        rows.append({"group": label, "poct_tests": n, "poct_observed": _interval(obs), "poct_adjusted": _interval(adj),
                     "culture_tests": len(c), "culture_observed": _interval(rng.beta(c.pos.sum() + 0.5, len(c) - c.pos.sum() + 0.5, DRAWS))})
    return rows


def detection_rate(panel: Panel) -> dict:
    """Confirmed infections per 1,000 people per year, with the share of infections reached left open."""
    years = len(panel.weeks) * 7 / 365.25
    pop = float(panel.communities.population.sum())
    y = int(panel.y_total.sum())
    lo, hi = stats.gamma.ppf([0.05, 0.95], [y, y + 1])
    rate = lambda v: round(float(v / (pop * years) * 1000), 2)
    floor = [rate(y), rate(lo), rate(hi)]
    scenarios = [{"reached": f, "implied": [round(v / f, 1) for v in floor]} for f in (1.0, 0.75, 0.5, 0.25, 0.1)]
    return {"positives": y, "person_years": round(pop * years), "detected_per_1000": floor, "scenarios": scenarios}


def summarise(panel: Panel) -> dict:
    acc = accuracy(panel.tests)
    out = {"accuracy": {k: v for k, v in acc.items() if not k.startswith("_")},
           "positivity": adjusted_positivity(panel.tests, acc),
           "detection": detection_rate(panel)}
    return out
