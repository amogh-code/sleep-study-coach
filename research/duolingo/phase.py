"""Work out when each Duolingo learner was probably asleep.

The public traces carry UTC timestamps and no time zone. Every learner still
leaves a daily rhythm: a stretch of hours in which they hardly ever practise.

Portuguese- and Italian-interface learners give us the shape of that rhythm. In
March 2013 almost all of them lived at UTC-3 or UTC+1, so their clock is known.
For everyone else the script asks which clock shift makes their own practice
times most likely under that shape, and how sure we can be.

The two known groups also check each other: the shape learned from one is used
to recover the clock of the other, and the hit rate is reported.

Usage: python3 phase.py traces.parquet phase.parquet phase.json
"""
import json
import sys

import numpy as np
import polars as pl

BINS = 48  # half-hour bins
PER_DAY = 86400
NIGHT_BINS = 14  # seven hours
KNOWN = {"pt": -6, "it": 2}  # UTC -> local clock, in half-hour bins


def activity(df: pl.DataFrame) -> pl.DataFrame:
    """One row per learner and half-hour in which they practised."""
    now = df.select("user_id", "ui_language", pl.col("timestamp").alias("t"))
    # The start of each interval is an activity time too. Keep recent ones only,
    # so that clock changes and travel months earlier cannot leak in.
    then = df.filter(pl.col("delta") < 10 * PER_DAY).select(
        "user_id", "ui_language", (pl.col("timestamp") - pl.col("delta")).alias("t")
    )
    return (
        pl.concat([now, then])
        .with_columns((pl.col("t") // 1800).alias("slot"))
        .unique(["user_id", "slot"])
        .with_columns((pl.col("slot") % BINS).alias("bin"))
    )


def smooth(p: np.ndarray) -> np.ndarray:
    k = np.array([1, 2, 3, 2, 1], float)
    k /= k.sum()
    q = sum(w * np.roll(p, i - 2) for i, w in enumerate(k))
    return q / q.sum()


def shape(N: np.ndarray, lang: np.ndarray, groups) -> np.ndarray:
    """Average local-time practice rhythm of the groups whose clock is known."""
    prof = np.zeros(BINS)
    for g in groups:
        x = N[lang == g].sum(0)
        prof += np.roll(x, KNOWN[g]) / x.sum()
    return smooth(prof / prof.sum())


def infer(N, prof, li, n_langs, iters=30):
    # A learner who always practises at 8 pm repeats one habit; that is not ten
    # independent clues. Log counts stop repeats from faking certainty.
    W = np.log1p(N) / np.log(2)
    logf = np.log(prof + 2e-4)
    F = np.stack([np.roll(logf, -s) for s in range(BINS)], 1)  # F[b, s] = logf[b + s]
    base = W @ F
    prior = np.full((n_langs, BINS), 1 / BINS)
    fit = (N > 0).sum(1) >= 6
    for _ in range(iters):
        L = base + np.log(prior[li] + 1e-6)
        P = np.exp(L - L.max(1, keepdims=True))
        P /= P.sum(1, keepdims=True)
        prior = np.stack([smooth(P[(li == i) & fit].mean(0)) for i in range(n_langs)])
    return P, prior


def circ_err(best, s):
    return np.abs(((best - s + BINS // 2) % BINS) - BINS // 2) / 2


def main(src: str, out_parquet: str, out_json: str) -> None:
    df = pl.read_parquet(src, columns=["user_id", "ui_language", "timestamp", "delta"])
    counts = activity(df).group_by("user_id", "ui_language", "bin").len()
    users = counts.group_by("user_id").agg(pl.col("ui_language").first()).sort("user_id").with_row_index("u")
    counts = counts.join(users.select("user_id", "u"), on="user_id")
    N = np.zeros((users.height, BINS))
    np.add.at(N, (counts["u"].to_numpy(), counts["bin"].to_numpy()), counts["len"].to_numpy())
    lang = users["ui_language"].cast(pl.String).to_numpy()
    langs = ["en", "es", "pt", "it"]
    li = np.array([langs.index(x) for x in lang])
    distinct = (N > 0).sum(1)

    prof = shape(N, lang, KNOWN)
    quiet = np.array([np.roll(prof, -i)[:NIGHT_BINS].sum() for i in range(BINS)])
    start = int(quiet.argmin())
    night = (start + np.arange(NIGHT_BINS)) % BINS
    report = {"users": int(users.height), "night_start_local": start / 2, "night_hours": NIGHT_BINS / 2,
              "share_of_practice_in_night": round(float(prof[night].sum()), 4),
              "profile_half_hours": [round(float(x), 5) for x in prof], "check": {}}

    def summarise(P, best):
        conf = np.take_along_axis(P, (best[:, None] + np.arange(-4, 5)) % BINS, 1).sum(1)
        local = np.stack([np.roll(N[i], best[i]) for i in range(len(N))])
        return conf, local[:, night].sum(1) / N.sum(1)

    # Cross-check: hide the answer for one known group, learn the shape from the
    # other, and use a flat prior so the interface language gives nothing away.
    for test, train in (("pt", "it"), ("it", "pt")):
        P, _ = infer(N, shape(N, lang, [train]), np.zeros(len(N), int), 1, iters=1)
        best = P.argmax(1)
        conf, in_night = summarise(P, best)
        for c0 in (0.0, 0.8, 0.9, 0.95):
            m = (lang == test) & (conf >= c0) & (distinct >= 8) & (in_night <= 0.05)
            e = circ_err(best[m], KNOWN[test])
            report["check"][f"{test}_from_{train}_conf{c0}"] = {
                "n": int(m.sum()), "within_2h": round(float((e <= 2).mean()), 3),
                "within_3h": round(float((e <= 3).mean()), 3), "wrong_by_6h": round(float((e >= 6).mean()), 3)}

    P, prior = infer(N, prof, li, len(langs))
    best = P.argmax(1)
    conf, in_night = summarise(P, best)
    shift = np.where(best > BINS // 2, best - BINS, best) / 2.0
    report["prior_top_shifts"] = {l: sorted(((round((s if s <= BINS // 2 else s - BINS) / 2, 1), round(float(prior[i, s]), 3))
                                             for s in range(BINS)), key=lambda x: -x[1])[:5] for i, l in enumerate(langs)}
    report["usable"] = int(((conf >= 0.9) & (distinct >= 8) & (in_night <= 0.05)).sum())
    json.dump(report, open(out_json, "w"), indent=1)
    print(json.dumps({k: v for k, v in report.items() if k != "profile_half_hours"}, indent=1))
    users.with_columns(pl.Series("shift_h", shift), pl.Series("conf", conf), pl.Series("distinct_bins", distinct),
                       pl.Series("in_night", in_night)).drop("u").write_parquet(out_parquet)


if __name__ == "__main__":
    main(*sys.argv[1:4])
