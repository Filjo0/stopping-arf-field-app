"""Seasonal patterns and the link to ARF. Associations only.

The dataset has no rainfall, temperature, humidity or flooding, so the only
"environmental" signal that can be examined is the calendar. Each result below is
a statistical association in synthetic data and says nothing about cause.
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd
import statsmodels.api as sm
import statsmodels.formula.api as smf
from scipy import stats

from .baseline import design, season_basis
from .ingest import Panel


def _lrt(full, reduced) -> dict:
    lr = 2 * (full.llf - reduced.llf); df = int(full.df_model - reduced.df_model)
    return {"lr": round(float(lr), 1), "df": df, "p": float(f"{stats.chi2.sf(lr, df):.3g}")}


def seasonality(panel: Panel) -> dict:
    """Does the calendar explain testing volume? Positivity? Does the pattern differ north to south?"""
    C, T = panel.n_total.shape
    X = season_basis(panel.weeks)
    pop = panel.communities.population.to_numpy(float)
    north = panel.communities.tropical.to_numpy(float)   # region north of 20 degrees S: a stand-in for "has a wet season"
    Xall = np.tile(X, (C, 1)); off = np.repeat(np.log(pop), T)
    nrep = np.repeat(north, T)[:, None]
    n = panel.n_total.reshape(-1); y = panel.y_total.reshape(-1)
    one = np.ones((C * T, 1))
    pois = lambda M: sm.GLM(n, M, family=sm.families.Poisson(), offset=off).fit()
    v0, v1 = pois(one), pois(np.hstack([one, Xall]))
    v2a, v2 = pois(np.hstack([one, Xall, nrep])), pois(np.hstack([one, Xall, nrep, Xall * nrep]))
    keep = n > 0
    binom = lambda M: sm.GLM(np.column_stack([y[keep], (n - y)[keep]]), M[keep], family=sm.families.Binomial()).fit()
    imp_share = (panel.n[0].reshape(-1) / np.maximum(n, 1))[:, None]
    p0, p1 = binom(np.hstack([one, imp_share])), binom(np.hstack([one, imp_share, Xall]))

    def index_by_month(zone: float) -> list:
        k = X.shape[1]   # v2 columns: constant, k seasonal terms, zone, k seasonal x zone terms
        curve = np.exp(X @ (v2.params[1:1 + k] + zone * v2.params[2 + k:2 + 2 * k]))
        s = pd.Series(curve / curve.mean(), index=panel.weeks.month).groupby(level=0).mean()
        return [round(float(v), 2) for v in s]
    return {
        "volume": _lrt(v1, v0),
        "volume_north_south": _lrt(v2, v2a),
        "positivity": _lrt(p1, p0),
        "volume_index_tropical": index_by_month(1.0), "volume_index_south": index_by_month(0.0),
        "communities_north": int(north.sum()), "communities_south": int(C - north.sum()),
    }


def arf_link(panel: Panel, data_dir: str | Path) -> dict:
    """Region-month ARF counts against Strep A testing results in the same and earlier months.

    Region and month-of-year (separately for each climate zone) are held fixed, so shared
    seasonality and region size do not create the association. Three exposures are compared: positives (confounded by
    testing volume), tests (pure testing volume) and positivity (testing held fixed).
    """
    d = Path(data_dir)
    arf = pd.read_csv(d / "monthly_counts.csv")
    t = panel.tests[panel.tests.valid].copy()
    t["year_month"] = t.visit_date.dt.strftime("%Y-%m")
    g = t.groupby(["region_id", "year_month"]).agg(tests=("valid", "sum"), positives=("pos", "sum")).reset_index()
    x = arf.merge(g, on=["region_id", "year_month"], how="inner").sort_values(["region_id", "year_month"])
    x["moy"] = x.year_month.str[5:]
    trop = panel.communities.drop_duplicates("region_id").set_index("region_id").tropical
    x["zone"] = x.region_id.map(trop)
    x["positivity"] = x.positives / x.tests
    rows = []
    for lag in (0, 1, 2):
        for name, expr in (("positives", "np.log1p(v)"), ("tests", "np.log1p(v)"), ("positivity", "v")):
            xx = x.assign(v=x.groupby("region_id")[name].shift(lag)).dropna(subset=["v"])
            r = smf.glm(f"arf_cases ~ C(region_id) + C(moy) * zone + {expr}", xx, family=sm.families.Poisson()).fit()
            rows.append({"exposure": name, "lag_months": lag, "coef": round(float(r.params[expr]), 3),
                         "p": float(f"{r.pvalues[expr]:.3g}"), "n": int(len(xx))})

    ep = pd.read_csv(d / "arf_episodes.csv")
    linked = int(ep.preceding_gas_visit_id.notna().sum())

    # A reporting change that looks like a rise: notification began in some regions in 2015.
    ini = pd.read_csv(d / "initiatives.csv")
    rep = ini[ini.effect_on == "reporting"].iloc[0]
    regs = rep.region_ids.split(";"); year = int(rep.start_date[:4])
    arf["year"] = arf.year_month.str[:4].astype(int)
    span = lambda a, b, inside: int(arf[arf.year.between(a, b) & (arf.region_id.isin(regs) == inside)].arf_cases.sum())
    before, after = (year - 3, year - 1), (year, year + 2)
    change = {"regions": regs, "year": year, "name": rep["name"],
              "affected": [span(*before, True), span(*after, True)],
              "other": [span(*before, False), span(*after, False)]}
    change["affected_ratio"] = round(change["affected"][1] / change["affected"][0], 2)
    change["other_ratio"] = round(change["other"][1] / change["other"][0], 2)
    return {"regression": rows, "arf_episodes": int(len(ep)), "linked_to_gas_visit": linked,
            "region_months": int(len(x)), "reporting_change": change}
