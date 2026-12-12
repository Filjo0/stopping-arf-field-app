"""Monthly forecasts of detected positives, with intervals, scored against simple baselines.

Validation is rolling-origin: at each origin month the model sees only earlier
months, forecasts 1 to 3 months ahead, and is scored on what happened. No future
data reaches any model.
"""
from __future__ import annotations

import numpy as np
import pandas as pd
import statsmodels.api as sm
from scipy import stats
from sklearn.ensemble import HistGradientBoostingRegressor

from .baseline import design, shrink
from .ingest import Panel

HORIZONS = (1, 2, 3)
FIRST_ORIGIN = 18   # months of history before the first forecast


def monthly(panel: Panel, last_full_month: str = "2025-11"):
    """Positives and valid tests per community-month, from the test-level frame (exact calendar months)."""
    t = panel.tests[panel.tests.valid & panel.tests.community_id.isin(panel.communities.community_id)]
    months = pd.period_range(t.visit_date.min().to_period("M"), last_full_month, freq="M")
    idx = pd.MultiIndex.from_product([panel.communities.community_id, months])
    g = t.groupby(["community_id", t.visit_date.dt.to_period("M")]).agg(n=("valid", "sum"), y=("pos", "sum"))
    g = g.reindex(idx, fill_value=0)
    C, M = len(panel.communities), len(months)
    return months, g.n.to_numpy().reshape(C, M).astype(float), g.y.to_numpy().reshape(C, M).astype(float)


def _basis(months: pd.PeriodIndex) -> np.ndarray:
    ph = 2 * np.pi * (months.month.to_numpy() - 0.5) / 12
    return np.column_stack([np.sin(ph), np.cos(ph), np.sin(2 * ph), np.cos(2 * ph)])


def _glm(y: np.ndarray, pop: np.ndarray, tropical: np.ndarray, X: np.ndarray, train: int,
         pooled_only: np.ndarray | None = None):
    """Seasonal Poisson (one curve per climate zone) with population exposure and a partially pooled community ratio.

    Returns the mean for every month (C, M) and the dispersion of the training fit.
    Communities flagged in pooled_only get no ratio of their own (used to test
    how well the model transfers to a community it has never seen).
    """
    C, M = y.shape
    fit_rows = np.ones(C, bool) if pooled_only is None else ~pooled_only
    off = np.repeat(np.log(pop[fit_rows]), train)
    res = sm.GLM(y[fit_rows, :train].reshape(-1), design(X[:train], tropical[fit_rows]),
                 family=sm.families.Poisson(), offset=off).fit()
    base = pop[:, None] * np.exp(design(X, tropical) @ res.params).reshape(C, M)
    ratio = np.ones(C)
    ratio[fit_rows], _ = shrink(y[fit_rows, :train].sum(axis=1), base[fit_rows, :train].sum(axis=1))
    mean = base * ratio[:, None]
    tr = mean[fit_rows, :train]
    disp = max(float(((y[fit_rows, :train] - tr) ** 2 / tr).sum() / (tr.size - len(res.params) - fit_rows.sum())), 1.0)
    return mean, disp


def _gbm_features(y: np.ndarray, pop: np.ndarray, tropical: np.ndarray, months: pd.PeriodIndex, origin: int, target: int) -> np.ndarray:
    """Features known at `origin` for predicting month `target`."""
    ph = 2 * np.pi * (months.month[target] - 0.5) / 12
    hist = y[:, :origin]
    return np.column_stack([np.log(pop), tropical, np.full(len(pop), np.sin(ph)), np.full(len(pop), np.cos(ph)),
                            hist[:, -1], hist[:, -3:].mean(axis=1), hist[:, -6:].mean(axis=1),
                            hist[:, -12:].mean(axis=1), np.full(len(pop), target - origin + 1)])


def _gbm(y, pop, tropical, months, origin, h):
    Xs, ys = [], []
    for o in range(12, origin - h + 1):       # every earlier origin whose target is already observed
        Xs.append(_gbm_features(y, pop, tropical, months, o, o + h - 1)); ys.append(y[:, o + h - 1])
    model = HistGradientBoostingRegressor(loss="poisson", max_depth=3, max_iter=150, learning_rate=0.05, random_state=0)
    model.fit(np.vstack(Xs), np.concatenate(ys))
    return np.maximum(model.predict(_gbm_features(y, pop, tropical, months, origin, origin + h - 1)), 0.05)


def _nb_interval(mean: np.ndarray, disp: float, level: float):
    a = (1 - level) / 2
    if disp <= 1.001:
        return stats.poisson.ppf(a, mean), stats.poisson.ppf(1 - a, mean)
    size = mean / (disp - 1); p = 1 / disp
    return stats.nbinom.ppf(a, size, p), stats.nbinom.ppf(1 - a, size, p)


def _logscore(obs, mean, disp):
    if disp <= 1.001:
        return -stats.poisson.logpmf(obs, mean)
    return -stats.nbinom.logpmf(obs, mean / (disp - 1), 1 / disp)


def backtest(panel: Panel) -> dict:
    months, n, y = monthly(panel)
    pop = panel.communities.population.to_numpy(float)
    tropical = panel.communities.tropical.to_numpy(float)
    region = panel.communities.region_id.to_numpy()
    X = _basis(months); C, M = y.shape
    names = {"last": "Last month", "ma6": "6-month average", "seasonal_naive": "Same month last year",
             "glm": "Seasonal Poisson, partial pooling", "gbm": "Gradient boosting"}
    rec = {k: {h: {"err": [], "ls": [], "c80": [], "c95": [], "w80": []} for h in HORIZONS} for k in names}
    transfer = {"seen": [], "unseen": []}

    for origin in range(FIRST_ORIGIN, M):
        glm_mean, disp = _glm(y, pop, tropical, X, origin)
        for h in HORIZONS:
            tgt = origin + h - 1
            if tgt >= M:
                continue
            obs = y[:, tgt]
            preds = {
                "last": (np.maximum(y[:, origin - 1], 0.05), 1.0),
                "ma6": (np.maximum(y[:, origin - 6:origin].mean(axis=1), 0.05), 1.0),
                "seasonal_naive": (np.maximum(y[:, tgt - 12], 0.05), 1.0),
                "glm": (glm_mean[:, tgt], disp),
                "gbm": (_gbm(y, pop, tropical, months, origin, h), 1.0),
            }
            for k, (m, d) in preds.items():
                r = rec[k][h]
                lo80, hi80 = _nb_interval(m, d, 0.8); lo95, hi95 = _nb_interval(m, d, 0.95)
                r["err"].append(np.abs(obs - m)); r["ls"].append(_logscore(obs, m, d))
                r["c80"].append((obs >= lo80) & (obs <= hi80)); r["c95"].append((obs >= lo95) & (obs <= hi95))
                r["w80"].append(hi80 - lo80)
        # Transfer: hold out one region at a time and forecast it from population and season alone.
        if origin + 0 < M and origin % 3 == 0:
            for rg in np.unique(region):
                held = region == rg
                m_un, _ = _glm(y, pop, tropical, X, origin, pooled_only=held)
                transfer["unseen"].append(np.abs(y[held, origin] - m_un[held, origin]))
                transfer["seen"].append(np.abs(y[held, origin] - glm_mean[held, origin]))

    table = []
    for k, label in names.items():
        for h in HORIZONS:
            r = rec[k][h]; cat = lambda a: np.concatenate(a)
            table.append({"model": label, "key": k, "horizon": h, "mae": round(float(cat(r["err"]).mean()), 2),
                          "log_score": round(float(cat(r["ls"]).mean()), 3),
                          "cover80": round(float(cat(r["c80"]).mean()), 3), "cover95": round(float(cat(r["c95"]).mean()), 3),
                          "width80": round(float(cat(r["w80"]).mean()), 1), "n": int(cat(r["err"]).size)})
    return {"table": table,
            "origins": [str(months[FIRST_ORIGIN]), str(months[M - 1])],
            "transfer": {k: round(float(np.concatenate(v).mean()), 2) for k, v in transfer.items()},
            "mean_monthly_positives": round(float(y.mean()), 2)}


def ahead(panel: Panel, steps: int = 3) -> dict:
    """Forecast the months after the last complete month, for positives and for tests."""
    months, n, y = monthly(panel)
    pop = panel.communities.population.to_numpy(float)
    tropical = panel.communities.tropical.to_numpy(float)
    future = pd.period_range(months[-1] + 1, periods=steps, freq="M")
    allm = months.append(future); X = _basis(allm)
    pad = lambda a: np.hstack([a, np.zeros((a.shape[0], steps))])
    out = {"months": [str(m) for m in future], "history_months": [str(m) for m in months]}
    for key, series in (("positives", y), ("tests", n)):
        mean, disp = _glm(pad(series), pop, tropical, X, len(months))
        f = mean[:, -steps:]
        lo, hi = _nb_interval(f, disp, 0.8)
        out[key] = {"mean": f, "lo": lo, "hi": hi, "fitted": mean[:, :len(months)], "dispersion": round(disp, 2)}
    recent = out["tests"]["fitted"][:, -3:].sum(axis=1)
    out["seasonal_change"] = out["tests"]["mean"].sum(axis=1) / recent   # next 3 months vs last 3, expected
    return out
