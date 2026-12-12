"""Run the whole pipeline and build the dashboard.

    python surveillance/run.py [--data strep-a-synthetic/data] [--quick]

Writes surveillance/out/results.json and surveillance/out/dashboard.html (self-contained).
"""
from __future__ import annotations

import argparse
import json
import warnings
from datetime import date
from pathlib import Path

import numpy as np
import pandas as pd

from gas_surveillance import baseline, burden, context, detect, forecast, ingest, pathway, simulate

HERE = Path(__file__).resolve().parent
TRAIN_WEEKS = 104        # two full years to learn the baseline; everything after is monitored prospectively
DEMO_START, DEMO_WEEKS = 20, 12


def r(a, digits=2):
    """Arrays to plain rounded lists for JSON."""
    if isinstance(a, (list, tuple)):
        return [r(v, digits) for v in a]
    a = np.asarray(a)
    if a.ndim == 0:
        v = float(a)
        return None if np.isnan(v) else (int(v) if digits == 0 else round(v, digits))
    return [r(v, digits) for v in a]


def month_table(weeks: pd.DatetimeIndex, arrays: dict) -> dict:
    """Sum weekly series into calendar months (a week belongs to the month of its Monday)."""
    codes, labels = pd.factorize(weeks.to_period("M"))
    out = {"months": [str(m) for m in labels]}
    for k, a in arrays.items():
        out[k] = np.stack([a[..., codes == g].sum(axis=-1) for g in range(len(labels))], axis=-1)
    return out


def unit_records(ids, names, meta, n, y, active, mu, p0, p_bar, h, weeks, mon, power, delay, fc=None):
    """Everything the dashboard needs for each unit (community or region)."""
    sig = detect.run(n[:, :, mon], y[:, :, mon], mu[:, mon], p0, p_bar, h)
    act8 = detect.rolling(active[:, mon])
    mt = month_table(weeks, {"n": n.sum(axis=0), "y": y.sum(axis=0), "mu": mu,
                             "e": (n * p0[..., None]).sum(axis=0)})
    need = [detect.tests_needed(float(p)) for p in p_bar]
    recs = []
    for i, uid in enumerate(ids):
        rec = {"id": uid, "name": names[i], **meta[i],
               "p_bar": r(p_bar[i], 3), "tests_needed": need[i],
               "power": r(power[i], 2), "delay": r(delay[i], 1),
               "h": {k: r(v[i], 2) for k, v in h.items()},
               "weekly": {"n": r(n[:, i, mon].sum(axis=0), 0), "y": r(y[:, i, mon].sum(axis=0), 0),
                          "mu": r(mu[i, mon]), "s_pos": r(sig.s_pos[i]), "s_up": r(sig.s_up[i]),
                          "s_down": r(sig.s_down[i]), "n8": r(sig.n_recent[i], 0), "y8": r(sig.y_recent[i], 0),
                          "e8": r(sig.exp_pos[i]), "mu8": r(sig.mu_recent[i], 1), "p_rise": r(sig.p_rise[i], 3),
                          "active8": r(act8[i], 0), "status": r(sig.status[i], 0)},
               "monthly": {"n": r(mt["n"][i], 0), "y": r(mt["y"][i], 0), "mu": r(mt["mu"][i], 1), "e": r(mt["e"][i], 2)}}
        if fc is not None:
            rec["forecast"] = {k: {s: r(fc[k][s][i], 1) for s in ("mean", "lo", "hi")} for k in ("positives", "tests")}
            rec["seasonal_change"] = r(fc["seasonal_change"][i], 2)
        recs.append(rec)
    return recs, sig, mt["months"]


def demo_for(level, name, uid, i, n, y, mu, p0, p_bar, h, base, mon, pop, power) -> dict:
    """Each scenario applied on top of one unit's real monitored series, scored by every detector.

    n, y: (S, U, T); mu: (U, T); p0: (S, U). One fixed seed for every scenario, chosen before
    looking at any result: this is an example, the rates are in the evaluation.
    """
    mean4, sd4, h_count = simulate._reference(np.random.default_rng(2026), mu[:, -simulate.HORIZON:], p0,
                                              base.share, base.dispersion, reps=400)
    one = lambda a: a[i:i + 1]
    limit = mean4[i] + 2 * sd4[i]
    out = {"level": level, "community": name, "id": uid, "start": DEMO_START, "pop": pop, "power": r(power, 2),
           "tests_needed": detect.tests_needed(float(p_bar[i])), "p_bar": r(p_bar[i], 3),
           "h": {k: r(v[i], 2) for k, v in h.items()}, "count_limit": r(limit, 1), "scenarios": []}
    for key, sc in simulate.scenarios(float(base.p_bar.mean())).items():
        dur = sc.get("duration", DEMO_WEEKS)
        n1, y1 = simulate.inject(np.random.default_rng(41), n[:, i, mon], y[:, i, mon], mu[i, mon], p0[:, i],
                                 base.share, sc["volume"], sc["odds"], DEMO_START, dur)
        sig = detect.run(n1[:, None, :], y1[:, None, :], one(mu)[:, mon], one(p0.T).T, one(p_bar),
                         {k: one(v) for k, v in h.items()})
        posw = y1.sum(axis=0)
        alarms = {"count_threshold": detect.rolling(posw, 4) > limit,
                  "count_cusum": detect.cusum(detect.volume_increments(posw, mu[i, mon] * p_bar[i], detect.VOLUME_UP)) > h_count[i]}
        first = lambda a: int(np.argmax(a)) if a.any() else None
        rec = {"key": key, "label": sc["label"], "note": sc["note"], "truth": sc["truth"], "duration": dur,
               "n": r(n1.sum(axis=0), 0), "y": r(posw, 0), "mu": r(mu[i, mon]),
               "s_pos": r(sig.s_pos[0]), "s_up": r(sig.s_up[0]), "s_down": r(sig.s_down[0]),
               "n8": r(sig.n_recent[0], 0), "y8": r(sig.y_recent[0], 0), "e8": r(sig.exp_pos[0]),
               "mu8": r(sig.mu_recent[0], 1), "p_rise": r(sig.p_rise[0], 3), "status": r(sig.status[0], 0),
               "count_limit": r(limit, 1), "pos4": r(detect.rolling(posw, 4), 0)}
        for k, a in alarms.items():
            rec[k] = first(a)                                               # first alarm in the whole year
            rec[k + "_in_window"] = first(a[DEMO_START:DEMO_START + dur])   # weeks into the window, or None
        out["scenarios"].append(rec)
    return out


def build_html(payload: str) -> None:
    """Embed the results into the template. The dashboard is one self-contained file."""
    report = json.loads(payload)
    report["clinic"] = pathway.for_dashboard(report["clinic"])
    payload = json.dumps(report, separators=(",", ":"))
    html = (HERE / "dashboard_template.html").read_text(encoding="utf-8").replace("/*__DATA__*/null", payload.replace("</", "<\\/"))
    target = HERE / "out" / "dashboard.html"
    target.write_text(html, encoding="utf-8")
    print(f"wrote {target} ({len(html) / 1e6:.1f} MB)")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default=str(HERE.parent / "strep-a-synthetic" / "data"))
    ap.add_argument("--quick", action="store_true", help="fewer simulation runs, for development")
    ap.add_argument("--html-only", action="store_true", help="rebuild the dashboard from the existing results.json")
    args = ap.parse_args()
    if args.html_only:
        payload = (HERE / "out" / "results.json").read_text(encoding="utf-8")
        if "clinic" not in json.loads(payload):
            ap.error("Missing Clinic data. Run without --html-only to regenerate results.json.")
        build_html(payload)
        return
    reps = 300 if args.quick else 1500
    warnings.filterwarnings("ignore")

    print("1/7 ingest and quality checks")
    panel = ingest.load(args.data)
    com = panel.communities
    C, T = panel.n_total.shape
    mon = slice(TRAIN_WEEKS, T)
    weeks = panel.weeks

    print("2/7 baseline (training weeks only)")
    base = baseline.fit(panel, TRAIN_WEEKS)
    homog = baseline.homogeneity(panel, base)
    mu52 = base.mu[:, -simulate.HORIZON:]

    print("3/7 calibrate thresholds and run detection")
    h = detect.calibrate(mu52, base.p0, base.share, base.dispersion)
    # Regions: the same detector on pooled counts, so small communities borrow strength from neighbours.
    regions = sorted(com.region_id.unique())
    member = np.stack([(com.region_id == g).to_numpy() for g in regions])          # (R, C)
    agg = lambda a: np.einsum("rc,...ct->...rt", member.astype(float), a)
    rn, ry, ract = (agg(a).round().astype(int) for a in (panel.n, panel.y, panel.active))
    rmu = agg(base.mu)
    w = member * base.mu.sum(axis=1)[None, :]; w = w / w.sum(axis=1, keepdims=True)
    rp0 = base.p0 @ w.T; rpbar = (base.share[:, None] * rp0).sum(axis=0)
    rh = detect.calibrate(rmu[:, -simulate.HORIZON:], rp0, base.share, base.dispersion)

    print("4/7 stress tests on simulated data")
    ev = simulate.evaluate(mu52, base.p0, base.p_bar, base.share, base.dispersion, h, reps=reps)
    rev = simulate.evaluate(rmu[:, -simulate.HORIZON:], rp0, rpbar, base.share, base.dispersion, rh, reps=reps * 2)
    grid = simulate.power_grid(mu52, base.p0, base.p_bar, base.share, base.dispersion, reps=max(reps // 2, 200))
    pop = com.population.to_numpy()
    bands = {"Under 3,000 people": pop < 3000, "3,000 to 9,999": (pop >= 3000) & (pop < 10000), "10,000 or more": pop >= 10000}
    grid_rows = [{"multiplier": g["multiplier"], "k": g["k"], "delay": g["delay"],
                  "tests_per_1000": round(base.rate_per_1000 * g["multiplier"]),
                  "power": {b: round(float(g["power"][m].mean()), 2) for b, m in bands.items()}} for g in grid]

    print("5/7 forecasts and backtest")
    fc = forecast.ahead(panel)
    bt = forecast.backtest(panel)

    print("6/7 burden, seasonality, ARF link")
    bur = burden.summarise(panel)
    ctx = {"seasonality": context.seasonality(panel), "arf": context.arf_link(panel, args.data)}

    print("7/7 assemble")
    # lat/lon are approximate and invented by the dataset: for drawing a map, not for locating real places.
    cmeta = [{"region": row.region_id, "region_name": row.health_region, "jurisdiction": row.jurisdiction,
              "pop": int(row.population), "tropical": bool(row.tropical),
              "lat": float(row.lat), "lon": float(row.lon)} for row in com.itertuples()]
    crecs, csig, months = unit_records(com.community_id.tolist(), com.community_name.tolist(), cmeta, panel.n, panel.y,
                                       panel.active, base.mu, base.p0, base.p_bar, h, weeks, mon,
                                       ev["per_unit"]["power"], ev["per_unit"]["delay"], fc)
    rnames = [com[com.region_id == g].health_region.iloc[0] for g in regions]
    first = lambda i, col: com[col][member[i]].iloc[0]
    rmeta = [{"pop": int(pop[member[i]].sum()), "members": com.community_id[member[i]].tolist(),
              "tropical": bool(first(i, "tropical")), "jurisdiction": first(i, "jurisdiction"),
              "lat": float(first(i, "region_lat")), "lon": float(first(i, "region_lon"))} for i in range(len(regions))]
    rrecs, rsig, _ = unit_records(regions, rnames, rmeta, rn, ry, ract, rmu, rp0, rpbar, rh, weeks, mon,
                                  rev["per_unit"]["power"], rev["per_unit"]["delay"])

    # Demonstration: one real series with each scenario applied on top of it, for a community and for a region.
    pick = lambda sig, size: int(np.argmax(np.where((sig.status == detect.NORMAL).all(axis=1), size, 0)))   # largest quiet unit
    ci, ri = pick(csig, pop), pick(rsig, member @ pop)
    demo = demo_for("community", com.community_name[ci], com.community_id[ci], ci, panel.n, panel.y, base.mu, base.p0,
                    base.p_bar, h, base, mon, int(pop[ci]), ev["per_unit"]["power"][ci])
    demo_region = demo_for("region", rnames[ri], regions[ri], ri, rn, ry, rmu, rp0, rpbar, rh, base, mon,
                           int(pop[member[ri]].sum()), rev["per_unit"]["power"][ri])

    weeks_mon = weeks[mon]
    ever = lambda sig, code: int((sig.status == code).any(axis=1).sum())
    results = {
        "meta": {
            "generated": date.today().isoformat(),
            "data": {"from": f"{weeks[0]:%Y-%m-%d}", "to": f"{weeks[-1] + pd.Timedelta(days=6):%Y-%m-%d}"},
            "train": [f"{weeks[0]:%Y-%m-%d}", f"{weeks[TRAIN_WEEKS - 1] + pd.Timedelta(days=6):%Y-%m-%d}"],
            "weeks": [f"{w:%Y-%m-%d}" for w in weeks_mon], "months": months,
            "month_first_monitored": str(weeks_mon[0].to_period("M")),
            "forecast_months": fc["months"],
            "status": detect.STATUS,
            "params": {"odds_ratio": detect.ODDS_RATIO, "volume_up": detect.VOLUME_UP, "volume_down": detect.VOLUME_DOWN,
                       "false_alarm": detect.FALSE_ALARM, "watch_alarm": detect.WATCH_ALARM, "window": detect.WINDOW,
                       "rise": detect.RISE},
            "communities": C, "regions": len(regions),
        },
        "qa": panel.qa,
        "baseline": {"rate_per_1000": round(base.rate_per_1000, 1), "dispersion": round(base.dispersion, 2),
                     "rate_sd": round(base.rate_sd, 3), "pos_sd": round(base.pos_sd, 3),
                     "p_network": r(base.p0.mean(axis=1), 3), "share": r(base.share, 3), "homogeneity": homog,
                     "monitor_obs_over_exp": round(float(panel.n_total[:, mon].sum() / base.mu[:, mon].sum()), 3)},
        "communities": crecs, "regions": rrecs,
        "evaluation": {
            "community": {k: v for k, v in ev.items() if k != "per_unit"},
            "region": {k: v for k, v in rev.items() if k != "per_unit"},
            "power_grid": grid_rows, "bands": {b: int(m.sum()) for b, m in bands.items()},
            "real": {"weeks": int(len(weeks_mon)),
                     "expected_false_per_channel": round(C * detect.FALSE_ALARM * len(weeks_mon) / 52, 1),
                     "expected_watch": round(C * detect.WATCH_ALARM * len(weeks_mon) / 52, 1),
                     "outbreak": ever(csig, detect.OUTBREAK), "testing": ever(csig, detect.TESTING),
                     "insufficient": ever(csig, detect.INSUFFICIENT), "increasing": ever(csig, detect.INCREASING)},
        },
        "forecast": bt, "burden": bur, "context": ctx, "demo": demo, "demo_region": demo_region,
    }
    out = HERE / "out"; out.mkdir(exist_ok=True)
    results["clinic"] = pathway.build(args.data)   # visit-level rows for the Clinic view tab
    payload = json.dumps(results, separators=(",", ":"), default=lambda o: o.item() if hasattr(o, "item") else str(o))
    (out / "results.json").write_text(payload, encoding="utf-8")
    print(f"wrote {out / 'results.json'}")
    build_html(payload)


if __name__ == "__main__":
    main()
