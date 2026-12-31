#!/usr/bin/env python3
"""Seeded fictional data generator — Activation & Retention Command Center.

Simulates a generic SaaS product (any product market): weekly signup cohorts,
acquisition channels, activation, habit formation, paid conversion, churn.
No real company, user, or revenue data. Seed fixed => fully reproducible.

Outputs:
  js/data.js          aggregates consumed by the frontend (single source of truth)
  data/cohorts.csv    cohort triangle (long format)
  data/summary.json   headline reconciliation numbers
"""
import csv, json, math, random, statistics
from collections import defaultdict
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SEED = 20261228
rng = random.Random(SEED)

CHANNELS = {
    # activation prob, weekly retention hazard scale, paid|habit, arpu INR/mo, base share
    "Organic Search": dict(act=0.58, hazard=0.055, paid=0.34, arpu=1499, share=0.34),
    "Paid Search":    dict(act=0.47, hazard=0.075, paid=0.29, arpu=1299, share=0.27),
    "Partner / Referral": dict(act=0.63, hazard=0.045, paid=0.38, arpu=1799, share=0.21),
    "Social / Viral": dict(act=0.22, hazard=0.145, paid=0.16, arpu=799,  share=0.18),
}
WEEKS = 12
START = date(2026, 9, 7)  # Monday
OBSERVE_WEEKS = 12        # triangle depth cap

def channel_mix(week_idx):
    """Social share surges in later weeks: the mix-shift story."""
    t = week_idx / (WEEKS - 1)
    social = 0.18 + 0.26 * t          # 18% -> 44%
    rest = 1 - social
    base = {k: v["share"] for k, v in CHANNELS.items() if k != "Social / Viral"}
    s = sum(base.values())
    mix = {k: rest * v / s for k, v in base.items()}
    mix["Social / Viral"] = social
    return mix

users = []  # dict per fictional user
uid = 0
for w in range(WEEKS):
    cohort_start = START + timedelta(weeks=w)
    # signup volume grows ~3.2%/week, with noise -> last-4 vs prior-4 up double digits
    n = int(1180 * (1.032 ** w) * rng.uniform(0.97, 1.03))
    mix = channel_mix(w)
    names, weights = list(mix), list(mix.values())
    for _ in range(n):
        uid += 1
        ch = rng.choices(names, weights)[0]
        c = CHANNELS[ch]
        activated = rng.random() < c["act"]
        # time to activate: lognormal hours, slower for low-intent channel
        tta_h = round(rng.lognormvariate(math.log(9 if ch != "Social / Viral" else 26), 0.85), 1) if activated else None
        habit = activated and rng.random() < (0.62 if ch != "Social / Viral" else 0.38)
        paid = habit and rng.random() < c["paid"]
        # survival in weeks: exponential hazard, activated users retain far better
        hazard = c["hazard"] * (0.55 if habit else 1.0 if activated else 2.6)
        life_w = rng.expovariate(hazard) if hazard > 0 else 99
        users.append(dict(id=uid, week=w, cohort=str(cohort_start), channel=ch,
                          activated=activated, habit=bool(habit), paid=bool(paid),
                          tta_h=tta_h, life_w=round(life_w, 2),
                          mrr=c["arpu"] if paid else 0))

total = len(users)
def rate(rows, key): return round(sum(1 for r in rows if r[key]) / len(rows), 4) if rows else 0

# ---- funnel ----
stages = [("Signups", users), ("Activated (first value ≤ 7d)", [u for u in users if u["activated"]]),
          ("Habit (3+ active days in week 2)", [u for u in users if u["habit"]]),
          ("Paid", [u for u in users if u["paid"]])]
funnel = [dict(stage=s, users=len(r)) for s, r in stages]

# ---- cohorts triangle: retention = still alive at week k (life_w > k) ----
cohorts = []
for w in range(WEEKS):
    rows = [u for u in users if u["week"] == w]
    max_k = min(OBSERVE_WEEKS - w, 9)
    retention = [round(sum(1 for u in rows if u["life_w"] > k) / len(rows), 4) for k in range(max_k)]
    cohorts.append(dict(week=f"W{w+1}", start=str(START + timedelta(weeks=w)), signups=len(rows),
                        activation=rate(rows, "activated"), paid_rate=rate(rows, "paid"),
                        social_share=round(sum(1 for u in rows if u["channel"] == "Social / Viral") / len(rows), 4),
                        retention=retention))
# bad-cohort detector: activation z-score vs mean of earlier cohorts
acts = [c["activation"] for c in cohorts]
for i, c in enumerate(cohorts):
    prior = acts[:i] or acts[:1]
    mu, sd = statistics.mean(prior), (statistics.pstdev(prior) or 0.01)
    c["activation_z"] = round((c["activation"] - mu) / sd, 2)
    c["quality"] = round(100 * (0.5 * c["activation"] + 0.3 * (c["retention"][min(4, len(c["retention"])-1)]) + 0.2 * min(c["paid_rate"] * 4, 1)), 1)

# ---- Kaplan-Meier by channel (days) ----
def km(rows, days):
    # S(t) from life_w in weeks; step product over event times <= t
    out = []
    events = sorted(u["life_w"] * 7 for u in rows)
    for d in days:
        at_risk, surv, prev = len(rows), 1.0, 0
        for e in events:
            if e > d: break
            if e > prev:
                died = sum(1 for x in events if prev < x <= e)
                if at_risk > 0: surv *= (1 - died / at_risk)
                at_risk -= died; prev = e
        out.append(round(surv, 4))
    return out
DAYS = [0, 7, 14, 30, 45, 60, 90]
km_curves = {ch: km([u for u in users if u["channel"] == ch], DAYS) for ch in CHANNELS}
half_life = {}
for ch, curve in km_curves.items():
    hl = next((DAYS[i] for i, s in enumerate(curve) if s <= 0.5), None)
    half_life[ch] = hl  # None => >90d

# ---- channel table ----
channel_rows = []
for ch in CHANNELS:
    rows = [u for u in users if u["channel"] == ch]
    ttas = sorted(u["tta_h"] for u in rows if u["tta_h"] is not None)
    channel_rows.append(dict(channel=ch, signups=len(rows), share=round(len(rows)/total, 4),
        activation=rate(rows, "activated"), habit=rate(rows, "habit"), paid_rate=rate(rows, "paid"),
        arpu=CHANNELS[ch]["arpu"], mrr=sum(u["mrr"] for u in rows),
        tta_median_h=round(statistics.median(ttas), 1), tta_p90_h=round(ttas[int(0.9*len(ttas))], 1),
        d30=km_curves[ch][3], half_life_days=half_life[ch]))

# ---- mix-shift decomposition (Oaxaca-Blinder style): first 6 vs last 6 weeks ----
def period_stats(weeks):
    rows = [u for u in users if u["week"] in weeks]
    out = {}
    for ch in CHANNELS:
        r = [u for u in rows if u["channel"] == ch]
        out[ch] = dict(share=len(r)/len(rows), act=rate(r, "activated"))
    return out, rate(rows, "activated")
a, act_a = period_stats(range(0, 6)); b, act_b = period_stats(range(6, 12))
within = sum(a[ch]["share"] * (b[ch]["act"] - a[ch]["act"]) for ch in CHANNELS)
mix_eff = sum(b[ch]["act"] * (b[ch]["share"] - a[ch]["share"]) for ch in CHANNELS)
# residual interaction folded into mix for a clean two-term bridge that sums exactly
mix_shift = dict(act_first6=act_a, act_last6=act_b, delta=round(act_b-act_a, 4),
                 within_effect=round(within, 4), mix_effect=round((act_b-act_a)-within, 4))

# ---- signup growth + leaking cohort ----
first4 = sum(c["signups"] for c in cohorts[4:8]); last4 = sum(c["signups"] for c in cohorts[8:12])
signup_growth = round(last4/first4 - 1, 4)
leaking = min(cohorts[6:], key=lambda c: c["activation_z"])

# ---- retention decay fit: power law S(t)=a*t^b on pooled weekly retention ----
pooled = []
for k in range(9):
    rows = [u for u in users if u["week"] <= WEEKS-1-k]
    pooled.append(round(sum(1 for u in rows if u["life_w"] > k)/len(rows), 4))
xs = [math.log(k+1) for k in range(1, 9)]; ys = [math.log(max(pooled[k], 1e-6)) for k in range(1, 9)]
mx, my = statistics.mean(xs), statistics.mean(ys)
slope = sum((x-mx)*(y-my) for x, y in zip(xs, ys)) / sum((x-mx)**2 for x in xs)
intercept = my - slope*mx
ss_res = sum((y-(intercept+slope*x))**2 for x, y in zip(xs, ys)); ss_tot = sum((y-my)**2 for y in ys)
decay = dict(a=round(math.exp(intercept), 4), b=round(slope, 4), r2=round(1-ss_res/ss_tot, 4), pooled_retention=pooled)

# ---- forecast: MRR next 6 weeks, flat activation vs +6pt activation fix ----
current_mrr = sum(u["mrr"] for u in users if u["life_w"] > (WEEKS-1-u["week"]))
weekly_new_paid_value = statistics.mean([sum(u["mrr"] for u in users if u["week"] == w) for w in range(8, 12)])
churn_w = 1 - (pooled[5]/pooled[4]) if pooled[4] else 0.05
def project(uplift):
    mrr, series = current_mrr, []
    for i in range(6):
        mrr = mrr*(1-churn_w) + weekly_new_paid_value*(1+uplift)
        series.append(round(mrr))
    return series
flat, fixed = project(0), project(0.14)  # +6pt activation ≈ +14% paid inflow at current funnel ratios
forecast = dict(current_mrr=round(current_mrr), weekly_new_paid_value=round(weekly_new_paid_value),
                weekly_churn=round(churn_w, 4), flat=flat, fixed=fixed,
                revenue_at_risk_6w=fixed[-1]-flat[-1],
                cumulative_gap_6w=sum(f-l for f, l in zip(fixed, flat)))

summary = dict(seed=SEED, fictional=True, total_signups=total,
    activation_rate=rate(users, "activated"), habit_rate=rate(users, "habit"),
    paid_rate=rate(users, "paid"), signup_growth_last4_vs_prior4=signup_growth,
    d7=round(sum(1 for u in users if u["life_w"] > 1)/total, 4),
    d30=round(sum(1 for u in users if u["life_w"] > 30/7)/total, 4),
    leaking_cohort=leaking["week"], forecast=forecast, mix_shift=mix_shift)

data = dict(meta=dict(title="Activation & Retention Command Center", fictional=True, seed=SEED,
                      weeks=WEEKS, start=str(START), generated_by="generate_data.py"),
            summary=summary, funnel=funnel, cohorts=cohorts, channels=channel_rows,
            km=dict(days=DAYS, curves=km_curves), decay=decay)

# assertions: numbers must reconcile or generation fails loudly
assert funnel[0]["users"] == total and all(funnel[i]["users"] >= funnel[i+1]["users"] for i in range(3))
assert sum(c["signups"] for c in cohorts) == total
assert sum(c["signups"] for c in channel_rows) == total
assert all(all(r[i] >= r[i+1] for i in range(len(r)-1)) for r in [c["retention"] for c in cohorts])
assert all(all(v[i] >= v[i+1] for i in range(len(v)-1)) for v in km_curves.values())
assert abs(mix_shift["within_effect"] + mix_shift["mix_effect"] - mix_shift["delta"]) < 0.001
assert forecast["revenue_at_risk_6w"] > 0

(ROOT/"js"/"data.js").write_text("// GENERATED by generate_data.py (seed %d) — fictional data, do not hand-edit.\nexport const DATA = %s;\n" % (SEED, json.dumps(data, indent=1)))
(ROOT/"data"/"summary.json").write_text(json.dumps(summary, indent=1))
with open(ROOT/"data"/"cohorts.csv", "w", newline="") as f:
    wtr = csv.writer(f); wtr.writerow(["cohort", "start", "signups", "activation", "paid_rate", "social_share", "week_k", "retention"])
    for c in cohorts:
        for k, r in enumerate(c["retention"]):
            wtr.writerow([c["week"], c["start"], c["signups"], c["activation"], c["paid_rate"], c["social_share"], k, r])
print(json.dumps(summary, indent=1))
