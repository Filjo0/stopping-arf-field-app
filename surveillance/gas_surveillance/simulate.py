"""Stress tests on simulated data.

The provided dataset contains no outbreaks (positivity is statistically constant),
so sensitivity and lead time cannot be measured on it. Here we simulate weekly data
from the fitted baseline, change testing and/or infection in a known window, and
score each detector. Everything this module reports is SIMULATED.

How an outbreak is represented: if Strep A infections among people presenting rise
k-fold, the odds that a tested person is positive rise k-fold. If every extra case
also gets tested, test volume rises by (1 + p(k-1)).
"""
from __future__ import annotations

import numpy as np

from . import detect

ONSET, DURATION, HORIZON = 20, 12, 52
K = 2.0  # outbreak size: infections among presenters double


def scenarios(p_bar: float) -> dict:
    more = 1 + p_bar * (K - 1)
    return {
        "null": dict(label="No change", volume=1.0, odds=1.0, truth="none",
                     note="Measures false signals."),
        "testing_surge": dict(label="Testing doubles, infection unchanged", volume=2.0, odds=1.0, truth="testing",
                              note="A screening push or new device. Detected positives double."),
        "outbreak_flat": dict(label="Outbreak, testing unchanged", volume=1.0, odds=K, truth="outbreak",
                              note="Infections double but the clinic tests the same number of people."),
        "outbreak_more": dict(label="Outbreak, extra cases get tested", volume=more, odds=K, truth="outbreak",
                              note="Infections double and each extra case presents and is tested."),
        "both": dict(label="Outbreak and testing doubles", volume=2.0, odds=K, truth="outbreak",
                     note="A real rise during a testing push."),
        "seeking_drop": dict(label="Care seeking halves, infection unchanged", volume=0.5, odds=1.0, truth="coverage",
                             note="Fewer positives detected, but not because there is less infection."),
        "gap": dict(label="Community stops reporting for 8 weeks", volume=0.0, odds=1.0, truth="coverage",
                    duration=8, note="Device down, staff away or data not sent."),
        "masked": dict(label="Outbreak while care seeking halves", volume=0.5, odds=K, truth="outbreak",
                       note="Detected positives stay near normal. Only positivity shows it."),
    }


def _reference(rng, mu, p0, share, dispersion, reps=1000):
    """What simpler detectors need: spread of 4-week positive counts, and a count-CUSUM threshold."""
    U, T = mu.shape
    n, y = detect.draw(rng, mu, p0, share, dispersion, reps)
    pos = y.sum(axis=0)
    four = detect.rolling(pos, 4)[:, 3:].reshape(reps, U, -1)
    mean4 = four.mean(axis=(0, 2)); sd4 = four.std(axis=(0, 2))
    exp_pos = np.tile(mu * (share[:, None] * p0).sum(axis=0)[:, None], (reps, 1))
    peak = detect.cusum(detect.volume_increments(pos, exp_pos, detect.VOLUME_UP)).max(axis=-1).reshape(reps, U)
    return mean4, sd4, np.quantile(peak, 1 - detect.FALSE_ALARM, axis=0)


def _first(alarm: np.ndarray, start: int, stop: int):
    """Detected within [start, stop), and weeks from start to first alarm."""
    win = alarm[:, start:stop]
    hit = win.any(axis=1)
    delay = np.where(hit, win.argmax(axis=1), np.nan)
    return hit, delay


def evaluate(mu: np.ndarray, p0: np.ndarray, p_bar: np.ndarray, share: np.ndarray, dispersion: float,
             h: dict, reps: int = 1500, seed: int = 11) -> dict:
    """Score every detector on every scenario. mu: (U, HORIZON); p0: (S, U)."""
    rng = np.random.default_rng(seed)
    U = mu.shape[0]
    mean4, sd4, h_count = _reference(rng, mu, p0, share, dispersion)
    tile = lambda a: np.tile(a, reps)
    hh = {k: tile(v) for k, v in h.items()}
    mu_r = np.tile(mu, (reps, 1)); p_r = np.tile(p0, (1, reps)); pb_r = tile(p_bar)
    exp_pos = mu_r * pb_r[:, None]
    rows, per_unit = [], None

    for key, sc in scenarios(float(p_bar.mean())).items():
        dur = sc.get("duration", DURATION)
        vol = np.ones(HORIZON); odds = np.ones(HORIZON)
        vol[ONSET:ONSET + dur] = sc["volume"]; odds[ONSET:ONSET + dur] = sc["odds"]
        n, y = detect.draw(rng, mu, p0, share, dispersion, reps, volume=vol, odds=odds)
        sig = detect.run(n, y, mu_r, p_r, pb_r, hh)
        pos = y.sum(axis=0)

        alarms = {
            "count_threshold": detect.rolling(pos, 4) > tile(mean4 + 2 * sd4)[:, None],
            "count_cusum": detect.cusum(detect.volume_increments(pos, exp_pos, detect.VOLUME_UP)) > tile(h_count)[:, None],
            "two_channel": sig.status == detect.OUTBREAK,
        }
        row = {"scenario": key, "label": sc["label"], "note": sc["note"], "truth": sc["truth"]}
        whole = key == "null"
        for name, a in alarms.items():
            hit, delay = _first(a, 0 if whole else ONSET, HORIZON if whole else ONSET + dur)
            row[name] = {"signal": round(float(hit.mean()), 3),
                         "median_delay_weeks": None if whole or not hit.any() else float(np.nanmedian(delay))}
        win = sig.status[:, ONSET:ONSET + dur] if not whole else sig.status
        row["labels"] = {detect.STATUS[c]: round(float((win == c).any(axis=1).mean()), 3) for c in detect.STATUS}
        row["end_state"] = {detect.STATUS[c]: round(float((win[:, -1] == c).mean()), 3) for c in detect.STATUS}
        rows.append(row)

        if key == "outbreak_flat":
            hit, delay = _first(alarms["two_channel"], ONSET, ONSET + dur)
            per_unit = {"power": hit.reshape(reps, U).mean(axis=0),
                        "delay": np.nanmedian(np.where(hit, delay, np.nan).reshape(reps, U), axis=0)}
    return {"rows": rows, "per_unit": per_unit, "reps": reps, "onset": ONSET, "duration": DURATION, "k": K,
            "odds_ratio": detect.ODDS_RATIO}


def power_grid(mu: np.ndarray, p0: np.ndarray, p_bar: np.ndarray, share: np.ndarray, dispersion: float,
               multipliers=(1, 2, 4, 8), sizes=(2.0, 3.0, 4.0), reps: int = 800, seed: int = 23) -> list:
    """Chance of a 'potential outbreak' signal within DURATION weeks, by testing rate and outbreak size.

    Answers "how much testing would it take?". Thresholds are recalibrated at each
    testing rate so the false-signal rate stays the same.
    """
    rng = np.random.default_rng(seed)
    U = mu.shape[0]; out = []
    for m in multipliers:
        mm = mu * m
        h = detect.calibrate(mm, p0, share, dispersion, reps=2000, seed=seed + int(m))
        hh = {k: np.tile(v, reps) for k, v in h.items()}
        for k in sizes:
            odds = np.ones(HORIZON); odds[ONSET:ONSET + DURATION] = k
            n, y = detect.draw(rng, mm, p0, share, dispersion, reps, odds=odds)
            sig = detect.run(n, y, np.tile(mm, (reps, 1)), np.tile(p0, (1, reps)), np.tile(p_bar, reps), hh)
            hit, delay = _first(sig.status == detect.OUTBREAK, ONSET, ONSET + DURATION)
            out.append({"multiplier": m, "k": k, "power": hit.reshape(reps, U).mean(axis=0),
                        "delay": float(np.nanmedian(delay)) if hit.any() else None})
    return out


def inject(rng: np.random.Generator, n: np.ndarray, y: np.ndarray, mu: np.ndarray, p0: np.ndarray,
           share: np.ndarray, volume: float, odds: float, start: int, duration: int):
    """Apply a scenario on top of one community's real weekly series. n, y: (S, T).

    More testing adds tests at the expected positivity; less testing removes tests at
    random; an outbreak turns negatives into positives at the rate that gives the
    target odds. Real observations outside the window are untouched.
    """
    n, y = n.copy(), y.copy()
    w = slice(start, start + duration)
    if volume < 1:
        keep_y = rng.binomial(y[:, w], volume)
        keep_neg = rng.binomial(n[:, w] - y[:, w], volume)
        n[:, w], y[:, w] = keep_y + keep_neg, keep_y
    elif volume > 1:
        extra = rng.poisson(mu[w] * (volume - 1))
        e0 = rng.binomial(extra, share[0]); extra_s = np.stack([e0, extra - e0])
        n[:, w] += extra_s
        y[:, w] += rng.binomial(extra_s, p0[:, None])
    if odds != 1:
        p1 = odds * p0 / (1 - p0 + odds * p0)
        flip = ((p1 - p0) / (1 - p0))[:, None]
        y[:, w] += rng.binomial(n[:, w] - y[:, w], flip)
    return n, y
