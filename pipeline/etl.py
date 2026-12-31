#!/usr/bin/env python3
"""pipeline/etl.py — production ETL shape for the Command Center.

Demo mode (default): validates the generated aggregates end-to-end
(extract -> transform checks -> load-ready summary) with zero credentials.
Production shape: replace extract() with a read-only Postgres/Supabase query
(backend/analytics.sql) or warehouse export; transform/load stay identical.
Fictional data only in this repo.
"""
import json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

def extract():
    """Demo: read generated summary. Prod: SELECT ... FROM users (read-only role)."""
    return json.loads((ROOT / "data" / "summary.json").read_text())

def transform(summary):
    checks = {
        "fictional_flag": summary.get("fictional") is True,
        "activation_in_range": 0 < summary["activation_rate"] < 1,
        "mix_shift_sums": abs(summary["mix_shift"]["within_effect"]
                              + summary["mix_shift"]["mix_effect"]
                              - summary["mix_shift"]["delta"]) < 0.001,
        "forecast_gap_positive": summary["forecast"]["cumulative_gap_6w"] > 0,
        "signup_growth_positive": summary["signup_growth_last4_vs_prior4"] > 0,
    }
    failed = [k for k, v in checks.items() if not v]
    if failed:
        raise SystemExit(f"ETL transform checks FAILED: {failed} — do not publish")
    return {"checks": checks, "leaking_cohort": summary["leaking_cohort"],
            "revenue_at_risk_6w": summary["forecast"]["cumulative_gap_6w"]}

def load(payload):
    """Demo: print load-ready payload. Prod: upsert aggregates + forecast_log audit row."""
    print(json.dumps({"etl": "ok", **payload}, indent=1))

if __name__ == "__main__":
    load(transform(extract()))
    sys.exit(0)
