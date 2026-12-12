"""Two-channel sequential detection and the status rule.

Detected positives = tests done x positivity. The two factors answer different
questions, so each is monitored on its own:

  coverage channel  - is the number of tests above or below what population and
                      season predict? (Poisson CUSUM, both directions)
  burden channel    - given who was tested, are more of them positive than
                      expected? (risk-adjusted Bernoulli CUSUM, Steiner et al. 2000)

A CUSUM adds up evidence week by week, so a community with two tests a week can
still raise a signal; it just takes longer. Thresholds are set by simulation so
that each channel gives a false signal in a given community about once in
1/FALSE_ALARM years. A lower "watch" tier on the burden channel trades more false
signals (WATCH_ALARM a year) for earlier notice.

Every function works on arrays shaped (units, weeks) so the same code runs on the
real panel, on region totals and on thousands of simulated panels at once.
"""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np
from scipy import stats

ODDS_RATIO = 2.0      # burden channel is tuned to a doubling of the odds of a positive test
VOLUME_UP = 1.5       # coverage channel: tests at 1.5x expected
VOLUME_DOWN = 0.5     # coverage channel: tests at half expected
FALSE_ALARM = 0.05    # per channel, per unit, per year
WATCH_ALARM = 0.25    # false-signal rate accepted for the lower "watch" tier
CAP = 1.5             # CUSUMs are held at CAP x threshold so a signal can clear
WINDOW = 8            # weeks of recent data used for the confidence statement
RISE = 1.15           # "positivity is up" means at least 15% above expected
PRIOR_TESTS = 2.0     # weight of the expected value in the confidence statement

NORMAL, TESTING, INSUFFICIENT, INCREASING, OUTBREAK = range(5)
STATUS = {
    NORMAL: "Normal activity",
    TESTING: "More testing, positivity stable",
    INSUFFICIENT: "Insufficient surveillance coverage",
    INCREASING: "Increasing observed burden",
    OUTBREAK: "Unusual positivity, review",
}


def cusum(increments: np.ndarray, cap: np.ndarray | None = None) -> np.ndarray:
    """One-sided CUSUM along the last axis: S_t = max(0, S_{t-1} + w_t).

    With a cap, S never exceeds it. A capped CUSUM signals at the same moment but
    clears within weeks once things return to normal, instead of carrying a long
    episode's evidence for months.
    """
    out = np.empty_like(increments, dtype=float)
    s = np.zeros(increments.shape[:-1])
    for t in range(increments.shape[-1]):
        s = np.maximum(0.0, s + increments[..., t])
        if cap is not None:
            s = np.minimum(s, cap)
        out[..., t] = s
    return out


def burden_increments(n: np.ndarray, y: np.ndarray, p0: np.ndarray, odds_ratio: float = ODDS_RATIO) -> np.ndarray:
    """Log likelihood ratio per week for 'odds of a positive are odds_ratio times expected'.

    n, y: (S, U, T). p0: (S, U). Each test is scored against the positivity expected
    for its presentation type, so a shift in case mix does not look like a rise.
    """
    p0 = p0[..., None]
    p1 = odds_ratio * p0 / (1 - p0 + odds_ratio * p0)
    return (y * np.log(p1 / p0) + (n - y) * np.log((1 - p1) / (1 - p0))).sum(axis=0)


def volume_increments(n: np.ndarray, mu: np.ndarray, ratio: float) -> np.ndarray:
    """Log likelihood ratio per week for 'tests are ratio times expected'. (U, T)."""
    return n * np.log(ratio) - mu * (ratio - 1)


def rolling(a: np.ndarray, window: int = WINDOW) -> np.ndarray:
    """Trailing sum over the last `window` weeks, along the last axis."""
    c = np.cumsum(a, axis=-1)
    out = c.copy()
    out[..., window:] = c[..., window:] - c[..., :-window]
    return out


@dataclass
class Signals:
    s_pos: np.ndarray       # burden CUSUM
    s_up: np.ndarray        # volume-up CUSUM
    s_down: np.ndarray      # volume-down CUSUM
    n_recent: np.ndarray    # valid tests in the window
    y_recent: np.ndarray    # positives in the window
    exp_pos: np.ndarray     # positives expected in the window, given who was tested
    mu_recent: np.ndarray   # tests expected in the window
    p_rise: np.ndarray      # P(positivity >= RISE x expected | window data)
    status: np.ndarray      # status code per unit-week


def run(n: np.ndarray, y: np.ndarray, mu: np.ndarray, p0: np.ndarray, p_bar: np.ndarray, h: dict) -> Signals:
    """n, y: (S, U, T); mu: (U, T); p0: (S, U); p_bar: usual positivity (U,); h: thresholds, each (U,)."""
    n_tot = n.sum(axis=0)
    s_pos = cusum(burden_increments(n, y, p0), CAP * h["pos"])
    s_up = cusum(volume_increments(n_tot, mu, VOLUME_UP), CAP * h["up"])
    s_down = cusum(volume_increments(n_tot, mu, VOLUME_DOWN), CAP * h["down"])

    n_r = rolling(n_tot); y_r = rolling(y.sum(axis=0)); mu_r = rolling(mu)
    e_r = rolling((n * p0[..., None]).sum(axis=0))
    # Confidence: Beta posterior for recent positivity, centred on the expected value
    # for the case mix actually tested, with the weight of PRIOR_TESTS tests.
    p_exp = np.where(n_r > 0, e_r / np.maximum(n_r, 1), p_bar[:, None])
    p_rise = stats.beta.sf(np.minimum(RISE * p_exp, 0.99),
                           y_r + PRIOR_TESTS * p_exp, n_r - y_r + PRIOR_TESTS * (1 - p_exp))

    a_pos = s_pos > h["pos"][:, None]
    watch = s_pos > h["watch"][:, None]
    a_up = s_up > h["up"][:, None]
    a_down = s_down > h["down"][:, None]

    status = np.full(n_tot.shape, NORMAL)
    status[watch] = INCREASING
    status[a_up & (p_rise < 0.25)] = TESTING
    status[a_up & (p_rise >= 0.25)] = INCREASING
    status[a_down] = INSUFFICIENT
    status[a_pos] = OUTBREAK
    return Signals(s_pos, s_up, s_down, n_r, y_r, e_r, mu_r, p_rise, status)


def draw(rng: np.random.Generator, mu: np.ndarray, p0: np.ndarray, share: np.ndarray, dispersion: float,
         reps: int, volume: np.ndarray | float = 1.0, odds: np.ndarray | float = 1.0):
    """Simulate weekly tests and positives. Returns n, y shaped (S, reps*U, T).

    volume and odds are multipliers on testing and on the odds of a positive test;
    scalars or arrays that broadcast against (reps, U, T).
    """
    U, T = mu.shape
    m = np.broadcast_to(mu[None] * volume, (reps, U, T))
    if dispersion > 1.001:      # negative binomial with variance = dispersion x mean
        size = m / (dispersion - 1)
        tests = rng.poisson(rng.gamma(np.maximum(size, 1e-9), dispersion - 1))
    else:
        tests = rng.poisson(m)
    n0 = rng.binomial(tests, share[0])
    n = np.stack([n0, tests - n0])
    p = np.broadcast_to(p0[:, None, :, None], (2, reps, U, T))
    p = odds * p / (1 - p + odds * p)
    y = rng.binomial(n, p)
    return n.reshape(2, reps * U, T), y.reshape(2, reps * U, T)


def calibrate(mu: np.ndarray, p0: np.ndarray, share: np.ndarray, dispersion: float,
              reps: int = 4000, seed: int = 7) -> dict:
    """Thresholds per unit so each channel signals falsely with probability FALSE_ALARM a year."""
    rng = np.random.default_rng(seed)
    U = mu.shape[0]
    mu52 = mu[:, :52] if mu.shape[1] >= 52 else mu
    n, y = draw(rng, mu52, p0, share, dispersion, reps)
    mu_r = np.tile(mu52, (reps, 1)); p_r = np.tile(p0, (1, reps))
    n_tot = n.sum(axis=0)
    peak = lambda inc: cusum(inc).max(axis=-1).reshape(reps, U)
    q = 1 - FALSE_ALARM
    pos_peak = peak(burden_increments(n, y, p_r))
    return {
        "pos": np.quantile(pos_peak, q, axis=0),
        "watch": np.quantile(pos_peak, 1 - WATCH_ALARM, axis=0),
        "up": np.quantile(peak(volume_increments(n_tot, mu_r, VOLUME_UP)), q, axis=0),
        "down": np.quantile(peak(volume_increments(n_tot, mu_r, VOLUME_DOWN)), q, axis=0),
    }


def tests_needed(p_expected: float, p_alt: float = None, power: float = 0.8, alpha: float = 0.05) -> int:
    """Valid tests needed in the window to tell positivity p_alt from p_expected.

    One-sided normal approximation. Default alternative: a doubling of the odds.
    """
    if p_alt is None:
        p_alt = ODDS_RATIO * p_expected / (1 - p_expected + ODDS_RATIO * p_expected)
    za, zb = stats.norm.isf(alpha), stats.norm.isf(1 - power)
    num = za * np.sqrt(p_expected * (1 - p_expected)) + zb * np.sqrt(p_alt * (1 - p_alt))
    return int(np.ceil((num / (p_alt - p_expected)) ** 2))
