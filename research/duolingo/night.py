"""Does a night between two practice sessions help, at the same gap length?

Design. Take every word practised twice with 7 to 17 hours between the two
sessions. Some of those gaps held a night, some did not. Compare recall at the
second session, and hold still everything we can:

  * the learner and the word (fixed effects: each is compared with itself)
  * the length of the gap, hour by hour
  * how often the word had been seen before, and how often it was right
  * the clock time of both sessions, learned from gaps of one to five days,
    where every gap holds at least one night

Placebo. Give each learner somebody else's body clock and run it all again. If
the method invents a night effect, it will show up there too.

Usage: python3 night.py traces.parquet phase.parquet night.json
"""
import json
import sys

import numpy as np
import polars as pl

NIGHT0, NIGHT_LEN = 1.0, 7.0  # local clock, from phase.py


def night_overlap(start, dur):
    """Hours of [start, start+dur) that fall inside the nightly window."""
    out = np.zeros_like(dur)
    s = start - NIGHT0
    k0 = np.floor(s / 24).astype(int)
    for k in range(-1, 7):
        a = (k0 + k) * 24.0
        out += np.clip(np.minimum(s + dur, a + NIGHT_LEN) - np.maximum(s, a), 0, None)
    return out


def demean(cols, groups, iters=60, tol=1e-7):
    """Remove several sets of fixed effects by alternating projections."""
    X = cols.copy()
    sizes = [np.bincount(g) for g in groups]
    for _ in range(iters):
        prev = X[:, 0].copy()
        for g, n in zip(groups, sizes):
            for j in range(X.shape[1]):
                X[:, j] -= (np.bincount(g, X[:, j], minlength=len(n)) / np.maximum(n, 1))[g]
        if np.abs(X[:, 0] - prev).max() < tol:
            break
    return X


def ols(y, X, names, cluster, fe):
    M = demean(np.column_stack([y, X]), fe)
    y, X = M[:, 0], M[:, 1:]
    XtX = np.linalg.pinv(X.T @ X)
    b = XtX @ (X.T @ y)
    e = y - X @ b
    nc = cluster.max() + 1
    S = np.column_stack([np.bincount(cluster, X[:, j] * e, minlength=nc) for j in range(X.shape[1])])
    V = XtX @ (S.T @ S) @ XtX * nc / (nc - 1)
    return {n: (float(b[i]), float(np.sqrt(V[i, i]))) for i, n in enumerate(names)}


def design(d, treat):
    """Build the regression rows. `treat` maps short-gap rows to columns."""
    h, a, b = d["h"], d["study"] % 24, d["test"] % 24
    cols, names = [], []

    def add(name, v):
        cols.append(v.astype(float)); names.append(name)

    for name, v in treat.items():
        add(name, v)
    for lab, t in (("study", a), ("test", b)):
        for k in (1, 2, 3):
            add(f"{lab}_sin{k}", np.sin(2 * np.pi * k * t / 24)); add(f"{lab}_cos{k}", np.cos(2 * np.pi * k * t / 24))
    add("log_seen", np.log(d["seen"])); add("log_seen2", np.log(d["seen"]) ** 2)
    acc = (d["right"] + 0.9 * 2) / (d["seen"] + 2)
    add("past_acc", acc); add("past_acc_x_seen", acc * np.log(d["seen"]))
    add("log_reps", np.log(d["reps"]))
    # one dummy per hour of gap below 20 h, wider steps above
    edges = np.concatenate([np.arange(7, 18), [20, 22, 24, 26, 30, 36, 42, 48, 60, 72, 96, 121]])
    gb = np.digitize(h, edges)
    for g in np.unique(gb)[1:]:
        add(f"gap{g}", gb == g)
    return np.column_stack(cols), names


def load(traces, phase, conf=0.9, only=None, known=False):
    t = pl.scan_parquet(traces).with_columns((pl.col("delta") / 3600).alias("h")).filter(
        ((pl.col("h") >= 7) & (pl.col("h") <= 17)) | ((pl.col("h") >= 20) & (pl.col("h") <= 120)))
    p = pl.scan_parquet(phase)
    if known:  # Portuguese and Italian interfaces only, with their real clocks
        p = p.filter(pl.col("ui_language").cast(pl.String).is_in(["pt", "it"])).with_columns(
            pl.when(pl.col("ui_language").cast(pl.String) == "pt").then(-3.0).otherwise(1.0).alias("shift_h"))
    else:
        p = p.filter((pl.col("conf") >= conf) & (pl.col("distinct_bins") >= 8) & (pl.col("in_night") <= 0.05))
    t = t.join(p.select("user_id", "shift_h"), on="user_id").collect()
    if only is not None:
        t = t.filter(only)
    d = {
        "h": t["h"].to_numpy(), "shift": t["shift_h"].to_numpy(),
        "utc": (t["timestamp"].to_numpy() / 3600.0) % 24,
        "seen": t["history_seen"].to_numpy().astype(float), "right": t["history_correct"].to_numpy().astype(float),
        "reps": t["session_seen"].to_numpy().astype(float),
        "y": (t["session_correct"] / t["session_seen"]).to_numpy(),
        "user": t["user_id"].to_physical().rank("dense").to_numpy().astype(np.int64) - 1,
        "word": t["lexeme_id"].to_physical().rank("dense").to_numpy().astype(np.int64) - 1,
    }
    return d


def set_clock(d, shift):
    d = dict(d)
    d["test"] = d["utc"] + shift
    d["study"] = d["test"] - d["h"]
    d["night"] = night_overlap(d["study"], d["h"])
    return d


def take(d, m):
    out = {k: v[m] for k, v in d.items()}
    for k in ("user", "word"):
        out[k] = np.unique(out[k], return_inverse=True)[1]
    return out


def main_effect(d):
    short = d["h"] <= 17
    keep = ~short | (d["night"] >= 5) | (d["night"] <= 1)
    d = take(d, keep)
    short = d["h"] <= 17
    n1, n0 = short & (d["night"] >= 5), short & (d["night"] <= 1)
    X, names = design(d, {"night": n1})
    r = ols(d["y"], X, names, d["user"], [d["user"], d["word"]])
    b, se = r["night"]
    return {"points": round(100 * b, 3), "se": round(100 * se, 3), "z": round(b / se, 2),
            "lo": round(100 * (b - 1.96 * se), 3), "hi": round(100 * (b + 1.96 * se), 3),
            "rows_night": int(n1.sum()), "rows_day": int(n0.sum()), "rows_total": int(len(short)),
            "learners": int(d["user"].max() + 1),
            "raw_night": round(100 * float(d["y"][n1].mean()), 2), "raw_day": round(100 * float(d["y"][n0].mean()), 2)}


def main(traces, phase, out):
    res = {}
    d = load(traces, phase)
    base = set_clock(d, d["shift"])
    res["main"] = main_effect(base)
    print("main", res["main"], flush=True)
    for name, m in {"seen_1_2": d["seen"] <= 2, "seen_3_5": (d["seen"] >= 3) & (d["seen"] <= 5), "seen_6_up": d["seen"] >= 6}.items():
        res[name] = main_effect(take(base, m)); print(name, res[name], flush=True)
    wrong = d["seen"] > d["right"]
    for name, m in {"ever_missed": wrong, "never_missed": ~wrong}.items():
        res[name] = main_effect(take(base, m)); print(name, res[name], flush=True)
    k = load(traces, phase, known=True)
    res["known_clock"] = main_effect(set_clock(k, k["shift"])); print("known clock (pt, it)", res["known_clock"], flush=True)
    s = load(traces, phase, conf=0.95)
    res["strict_conf"] = main_effect(set_clock(s, s["shift"])); print("conf .95", res["strict_conf"], flush=True)

    rng = np.random.default_rng(20261223)
    first = np.unique(d["user"], return_index=True)[1]
    per_user = d["shift"][first]
    plc = []
    for i in range(8):
        fake = rng.permutation(per_user)[d["user"]]
        # move only by the difference that matters: a different person's clock
        r = main_effect(set_clock(d, fake + rng.choice([-8, -6, 6, 8, 12], len(per_user))[d["user"]]))
        plc.append(r["points"]); print("placebo", i, r["points"], r["se"], flush=True)
    res["placebo"] = {"runs": len(plc), "mean": round(float(np.mean(plc)), 3), "sd": round(float(np.std(plc, ddof=1)), 3),
                      "values": plc}
    json.dump(res, open(out, "w"), indent=1)


if __name__ == "__main__":
    main(*sys.argv[1:4])
