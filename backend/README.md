# Backend & Pipeline

The demo frontend runs on generated aggregates (`js/data.js`) so anyone can open it
with zero setup. This folder is the production shape behind it — **example backend:
Supabase (Postgres) or similar**, for data integrity: one source of truth, foreign
keys, constraints, row-level security, and an audit log. Any product market with
signups → activation → retention can adopt it by renaming channels/events.

| File | What it proves |
|---|---|
| `schema.sql` | users / events / subscriptions / experiments / forecast_log, constraints, indexes, RLS |
| `analytics.sql` | cohort triangle, Wilson CI, bad-cohort detector, SRM check — in SQL, mirroring the JS |
| `../pipeline/etl.py` | extract → transform checks (fail loudly) → load-ready aggregates + audit |
| `../generate_data.py` | seeded fictional simulation with reconciliation assertions |

Production flow: product events → Postgres (RLS, read-only analytics role) →
scheduled ETL (`pipeline/etl.py` shape) → published aggregates → static frontend.
Raw user rows never reach the browser; only aggregates are published.
