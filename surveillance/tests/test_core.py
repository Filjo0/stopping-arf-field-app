"""Checks on the parts everything else rests on. Run: pytest surveillance/tests"""
import sys
from pathlib import Path

import numpy as np
import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from gas_surveillance import baseline, detect, ingest, simulate  # noqa: E402

DATA = ROOT.parent / "strep-a-synthetic" / "data"


def test_cusum_resets_at_zero_and_holds_at_cap():
    s = detect.cusum(np.array([[1.0, 1.0, -5.0, 2.0, 2.0, 2.0]]), cap=np.array([3.0]))
    assert s.tolist() == [[1.0, 2.0, 0.0, 2.0, 3.0, 3.0]]


def test_more_tests_at_usual_positivity_is_not_burden_evidence():
    p0 = np.array([[0.5], [0.3]])
    few = detect.burden_increments(np.array([[[10]], [[10]]]), np.array([[[5]], [[3]]]), p0)
    many = detect.burden_increments(np.array([[[100]], [[100]]]), np.array([[[50]], [[30]]]), p0)
    assert few[0, 0] < 0 and many[0, 0] < few[0, 0]   # doubling tests never pushes the burden channel up


def test_inject_leaves_weeks_outside_the_window_untouched():
    rng = np.random.default_rng(0)
    n = np.full((2, 30), 6); y = np.full((2, 30), 2)
    n2, y2 = simulate.inject(rng, n, y, np.full(30, 12.0), np.array([0.5, 0.3]), np.array([0.67, 0.33]), 2.0, 2.0, 10, 5)
    out = np.r_[0:10, 15:30]
    assert (n2[:, out] == n[:, out]).all() and (y2[:, out] == y[:, out]).all()
    assert n2[:, 10:15].sum() > n[:, 10:15].sum() and (y2 <= n2).all()


@pytest.fixture(scope="module")
def fitted():
    if not DATA.exists():
        pytest.skip("dataset not present")
    panel = ingest.load(DATA)
    return panel, baseline.fit(panel, 104)


def test_resent_hl7_messages_are_dropped(fitted):
    panel, _ = fitted
    resent = next(q for q in panel.qa if q["check"].startswith("HL7 messages resent"))
    assert resent["value"] == 39
    assert panel.n_total.sum() == 11454 and (panel.y <= panel.n).all()


def test_baseline_never_sees_monitored_weeks(fitted):
    panel, base = fitted
    changed = ingest.load(DATA)
    changed.n[:, :, 104:] *= 3; changed.y[:, :, 104:] *= 3
    again = baseline.fit(changed, 104)
    assert np.allclose(again.mu, base.mu) and np.allclose(again.p0, base.p0)


def test_false_signal_rate_matches_design(fitted):
    _, base = fitted
    mu = base.mu[:, -52:]
    h = detect.calibrate(mu, base.p0, base.share, base.dispersion, reps=2000, seed=1)
    reps = 1000
    n, y = detect.draw(np.random.default_rng(99), mu, base.p0, base.share, base.dispersion, reps)
    sig = detect.run(n, y, np.tile(mu, (reps, 1)), np.tile(base.p0, (1, reps)), np.tile(base.p_bar, reps),
                     {k: np.tile(v, reps) for k, v in h.items()})
    rate = (sig.status == detect.OUTBREAK).any(axis=1).mean()
    assert 0.03 < rate < 0.07
