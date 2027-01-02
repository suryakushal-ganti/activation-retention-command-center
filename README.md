# Activation & Retention Command Center

![Activation & Retention Command Center — verdict, leaking cohort and fix value (fictional demo data)](assets/thumbnail.png)

**Live demo:** https://suryakushal-ganti.github.io/activation-retention-command-center/
**Repo:** https://github.com/suryakushal-ganti/activation-retention-command-center
**Portfolio:** https://suryakushal.com

**Signups up 16%. Activation down 4.8 points. Revenue leaks in 6 weeks — here is the
cohort that proves it, and the fix worth ₹4.53 lakh cumulatively over 6 weeks.**

A decision system, not a chart gallery. Built for any product market with signups,
activation, and retention (SaaS, fintech, edtech, consumer apps): it finds the
leaking cohort, proves *why* activation fell, prices the fix, and sizes the
experiment that can actually detect the lift.

> Public repo + live demo, published 1 Jan 2027. All data is fictional and
> seeded — no real users, company, or revenue. See
> [docs/method-defence-2min.md](docs/method-defence-2min.md) for the
> 2-minute defence.

## The story in 30 seconds

- 16,849 fictional signups over 12 weekly cohorts; signups **+16.2%** (last 4w vs prior 4w)
- Activation fell **48.2% → 43.4%** — and **~94% of that drop is mix-shift**
  (low-intent Social/Viral traffic grew 18% → 44% of signups), not product decay
- Leaking cohort **W11** flagged by an activation z-score detector
- Flat activation costs **₹4,53,417 in cumulative MRR gap over 6 weeks** vs a +6pt fix
  (the week-6 MRR gap alone is ₹1,20,311)

## Pages (separate views, hash-routed)

Overview/Verdict · Funnel with Friction (Wilson CIs, time-to-activate) ·
Cohorts (retention triangle + bad-cohort detector) · Retention Curves
(Kaplan–Meier + cohort half-life) · Experiment Lab (live power/sample-size,
SRM check, peeking warning, **fictional experiment-readout preview**: hypothesis,
primary metric, lift with uncertainty in plain words, guardrails, ship/iterate
decision) · Forecast & Risk (power-law decay, R², caveats) ·
Ranked Actions (expected value, effort, owner) · Method & Rules (every formula)

## Architecture — frontend, pipeline, backend

```
generate_data.py ──► js/data.js + data/*.csv|json ──► index.html + js/app.js (SVG, no chart lib)
        │                                                    ▲
        └── assertions fail loudly if totals stop reconciling│
backend/schema.sql + analytics.sql   (Postgres/Supabase example: integrity, RLS, audit)
pipeline/etl.py                      (extract → transform checks → load-ready aggregates)
js/analytics.js                      (pure formulas, unit-tested: Wilson, KM, power, SRM, readout)
```

- **Frontend:** vanilla ES modules, hand-rolled SVG, Poppins, deep-navy
  mission-control bento UI (muted teal/sand accents), slim pinned header
  (`position:sticky; top:0`, 60px — never drifts)
- **Pipeline:** seeded simulation → aggregates with reconciliation assertions;
  production ETL shape in `pipeline/etl.py`
- **Backend:** `backend/` — schema with constraints/indexes/RLS + the same
  analytics in SQL (cohort triangle, Wilson CI, detector, SRM)

## Formulas (full table on the Method & Rules page)

Wilson interval · Kaplan–Meier S(t)=Π(1−dᵢ/nᵢ) · cohort half-life ·
Oaxaca–Blinder mix-shift decomposition · two-proportion sample size
(α=0.05, power=80%) · SRM χ² · experiment readout (lift, 95% interval,
guardrails, ship/iterate rule) · power-law retention decay with R² ·
revenue-at-risk projection with stated caveats.

## Reproduce

```bash
python3 generate_data.py && python3 verify.py && node --test tests/analytics.test.mjs
python3 pipeline/etl.py
# then serve statically, e.g. python3 -m http.server
# screenshots (1280x720, needs a usable headless Chrome/Chromium):
CHROME=/path/to/chrome bash scripts/screenshots.sh
```

Same seed (20261228), same numbers, every time. Current checks: 10 unit tests
plus the structural/reconciliation/clean-room checks in `verify.py`.

## Roadmap / Suggestions

1. **Connect a real backend (e.g. Supabase/Postgres or similar) for data
   integrity** — schema and SQL are ready in `backend/`; publish aggregates only,
   keep raw user rows behind RLS with a read-only analytics role.
2. Scheduled weekly ETL + bad-cohort alarm to Slack/email (detector already built).
3. Forecast-accuracy tracking (MAPE/bias) in `forecast_log` once real cohorts mature.
4. Always-valid (sequential) experiment readouts to replace fixed-horizon tests.

## Interview defence (2 minutes)

Full spoken script: [docs/method-defence-2min.md](docs/method-defence-2min.md).
The one-line version: “Signups lie. I built activation + cohort retention + a
power calculator so a PM knows which cohort is leaking, whether a test can even
detect the lift, and what fixing activation is worth before spending on
acquisition.”

*Clean-room portfolio project by Surya Kushal Ganti. Fictional data only.*

## License

Custom Portfolio License — see [LICENSE](LICENSE). You may view and use this
project with clear credit to Surya Kushal Ganti, you must inform him of
upgrades/modified public versions, and you may not sell it or use it
commercially without his prior written permission. All selling rights are
reserved by Surya Kushal Ganti.
