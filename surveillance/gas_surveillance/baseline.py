"""Expected testing volume and expected positivity, fitted on the training window only.

Volume:     tests ~ Poisson(population x community rate x season)
Positivity: P(positive) depends on what the person presented with (case mix),
            times a community ratio.

Community rate and ratio are partially pooled: a small community is pulled towards
the network value in proportion to how little data it has (gamma-Poisson shrinkage).
"""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd
import statsmodels.api as sm

from .ingest import Panel

WEEKS_PER_YEAR = 365.25 / 7


def season_basis(weeks: pd.DatetimeIndex, harmonics: int = 2) -> np.ndarray:
    """Annual sine and cosine terms, so the seasonal curve is smooth and wraps."""
    phase = 2 * np.pi * (weeks.day_of_year.to_numpy() / 365.25)
    cols = []
    for k in range(1, harmonics + 1):
        cols += [np.sin(k * phase), np.cos(k * phase)]
    return np.column_stack(cols)


def design(X: np.ndarray, tropical: np.ndarray) -> np.ndarray:
    """Design matrix with a separate seasonal curve for each climate zone.

    X: (T, k) seasonal terms. tropical: (C,) 1 or 0. Returns (C*T, 2 + 2k), community-major.
    The data show a strong wet-season pattern in the tropical north and none in the south,
    so one shared curve would be wrong for both.
    """
    C, T = len(tropical), len(X)
    z = np.repeat(tropical, T)[:, None]; Xa = np.tile(X, (C, 1))
    return np.hstack([np.ones((C * T, 1)), z, Xa * z, Xa * (1 - z)])


def shrink(observed: np.ndarray, expected: np.ndarray) -> tuple[np.ndarray, float]:
    """Gamma-Poisson partial pooling of observed/expected ratios.

    Returns the shrunk ratio per unit and the between-unit SD of the true ratio.
    If the data show no spread beyond chance, every ratio shrinks to 1.
    """
    ratio = observed / expected
    # Between-unit variance of the true ratio, by method of moments (Marshall 1991).
    w = expected / expected.sum()
    excess = np.sum(w * (ratio - 1) ** 2) - np.sum(w / expected)
    var = max(float(excess), 0.0)
    if var < 1e-6:
        return np.ones_like(ratio, dtype=float), 0.0
    a = 1 / var
    return (a + observed) / (a + expected), float(np.sqrt(var))


@dataclass
class Baseline:
    mu: np.ndarray            # expected valid tests: (C, T)
    p0: np.ndarray            # expected positivity per stratum: (S, C)
    share: np.ndarray         # share of tests in each stratum: (S,)
    dispersion: float         # variance / mean of weekly test counts
    season: np.ndarray        # seasonal multiplier per community-week, mean 1: (C, T)
    rate_ratio: np.ndarray    # community testing rate vs network: (C,)
    pos_ratio: np.ndarray     # community positivity vs network: (C,)
    rate_sd: float
    pos_sd: float
    rate_per_1000: float      # network valid tests per 1,000 people per year
    train: slice

    @property
    def p_bar(self) -> np.ndarray:
        """Expected positivity at the usual case mix: (C,)."""
        return (self.share[:, None] * self.p0).sum(axis=0)


def fit(panel: Panel, train_weeks: int) -> Baseline:
    tr = slice(0, train_weeks)
    n = panel.n_total
    pop = panel.communities.population.to_numpy(float)
    C, T = n.shape
    X = season_basis(panel.weeks)

    # Volume: a seasonal curve per climate zone, with population as exposure.
    tropical = panel.communities.tropical.to_numpy(float)
    off = np.repeat(np.log(pop), train_weeks)
    res = sm.GLM(n[:, tr].reshape(-1), design(X[tr], tropical), family=sm.families.Poisson(), offset=off).fit()
    log_rate = (design(X, tropical) @ res.params).reshape(C, T)   # log rate per person-week
    base = pop[:, None] * np.exp(log_rate)
    rate_ratio, rate_sd = shrink(n[:, tr].sum(axis=1), base[:, tr].sum(axis=1))
    mu = base * rate_ratio[:, None]
    resid = (n[:, tr] - mu[:, tr]) ** 2 / mu[:, tr]
    dispersion = max(float(resid.sum() / (C * train_weeks - len(res.params) - C)), 1.0)

    # Positivity: network value per presentation type, then a community ratio.
    n_s = panel.n[:, :, tr].sum(axis=(1, 2)); y_s = panel.y[:, :, tr].sum(axis=(1, 2))
    p_net = y_s / n_s
    expected_pos = (panel.n[:, :, tr].sum(axis=2) * p_net[:, None]).sum(axis=0)
    pos_ratio, pos_sd = shrink(panel.y[:, :, tr].sum(axis=(0, 2)), expected_pos)
    p0 = np.clip(p_net[:, None] * pos_ratio[None, :], 0.01, 0.95)

    season = np.exp(log_rate); season = season / season.mean(axis=1, keepdims=True)
    return Baseline(mu=mu, p0=p0, share=n_s / n_s.sum(), dispersion=dispersion, season=season,
                    rate_ratio=rate_ratio, pos_ratio=pos_ratio, rate_sd=rate_sd, pos_sd=pos_sd,
                    rate_per_1000=float(n[:, tr].sum() / (pop.sum() * train_weeks / WEEKS_PER_YEAR) * 1000),
                    train=tr)


def homogeneity(panel: Panel, base: Baseline) -> dict:
    """Is there any structure in positivity beyond case mix and chance?

    A chi-square of observed against expected positives. A ratio near 1 means the
    data look like one constant rate: nothing for an outbreak detector to find.
    """
    from scipy import stats
    p = base.p0[:, :, None]
    obs = panel.y.sum(axis=0)
    exp = (panel.n * p).sum(axis=0)
    var = (panel.n * p * (1 - p)).sum(axis=0)
    month = pd.factorize(panel.weeks.to_period("M"))[0]
    by_month = lambda a: np.stack([a[:, month == g].sum(axis=1) for g in np.unique(month)], axis=1)
    views = {
        "community-month": tuple(by_month(a).reshape(-1) for a in (obs, exp, var)),
        "community": tuple(a.sum(axis=1) for a in (obs, exp, var)),
        "month": tuple(by_month(a).sum(axis=0) for a in (obs, exp, var)),
    }
    out = {}
    for label, (o, e, v) in views.items():
        keep = e >= 2
        chi = float(((o[keep] - e[keep]) ** 2 / v[keep]).sum()); df = int(keep.sum()) - 1
        out[label] = {"chi2_per_df": round(chi / df, 2), "p": round(float(stats.chi2.sf(chi, df)), 3), "units": int(keep.sum())}
    return out
