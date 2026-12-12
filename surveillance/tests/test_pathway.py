"""Totals for the Clinic view data, counted independently from the CSVs."""
from pathlib import Path

from gas_surveillance import pathway

DATA = Path(__file__).resolve().parents[2] / "strep-a-synthetic" / "data"


def test_network_totals():
    v = pathway.build(DATA)["visits"]
    pos = [i for i, r in enumerate(v["r"]) if r == 3]
    ref = [i for i, x in enumerate(v["rf"]) if x == 1]
    assert len(v["c"]) == 12567
    assert len(set(v["p"])) == 8133
    assert sum(t > 0 for t in v["t"]) == 11509
    assert sum(r >= 2 for r in v["r"]) == 11479
    assert len(pos) == 4885
    assert sum(v["tr"][i] for i in pos) == 4382
    assert len(ref) == 3885
    assert sum(v["fu"][i] for i in ref) == 2699


def test_nt_region_a_sep_to_nov_2025():
    d = pathway.build(DATA)
    v, months = d["visits"], d["months"]
    comms = {i for i, c in enumerate(d["communities"]) if c["region"] == "R01"}
    lo, hi = months.index("2025-09"), months.index("2025-11")
    ix = [i for i in range(len(v["c"])) if v["c"][i] in comms and lo <= v["m"][i] <= hi]
    pos = [i for i in ix if v["r"][i] == 3]
    treated = [i for i in pos if v["tr"][i] == 1]
    assert len(ix) == 202
    assert len({v["p"][i] for i in ix}) == 200
    assert sum(v["r"][i] >= 2 for i in ix) == 180
    assert len(pos) == 70
    assert len(treated) == 63
    assert sum(v["dt"][i] == 0 for i in treated) == 44


def test_aggregate_release_and_rollout():
    report = pathway.for_dashboard(pathway.build(DATA))
    assert "visits" not in report
    def summary(key):
        return dict(zip(report["fields"], report["table"][key]))
    r = summary("r:R01/all/32/34")
    assert (r["visits"], r["people"], r["valid"], r["pos"], r["treated"], r["sameDay"]) == (202,200,180,70,63,44)
    assert (r["pocP"], r["pocN"], r["pos"]-r["pocP"], r["valid"]-r["pocN"]) == (57,146,13,34)
    assert summary("all/all/0/35")["people"] == 8133
    months = report["months"]
    starts = [(i,months.index(c["poct_start"][:7])) for i,c in enumerate(report["communities"]) if c["poct_start"]]
    def change(group, k):
        prefix = ",".join(map(str,group))
        before = report["cohorts"][f"{prefix}/{k-3}/{k-1}"]
        after = report["cohorts"][f"{prefix}/{k+1}/{k+3}"]
        return after["rate"]-before["rate"]
    effects = {}
    for k in {s for _,s in starts}:
        waiting = [i for i,s in starts if s>k+3]
        if waiting:
            effects[months[k]] = change([i for i,s in starts if s==k],k)-change(waiting,k)
    assert len(effects)==13 and sum(v>0 for v in effects.values())==12
    assert round(100*effects["2023-09"],1)==38.3
