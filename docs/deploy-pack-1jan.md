# 1 Jan 2027 deploy pack — local, publish-ready, NOT published

Prepared 31 Dec 2026. This folder is the complete local pack. Nothing in it
has been published, deployed, uploaded, or submitted anywhere. Publishing is
Surya's decision and Surya's action (or his explicit go-ahead).

## What is in the pack

- `index.html` + `css/` + `js/` — the 8-page static app (Overview/Verdict,
  Funnel, Cohorts, Retention Curves, Experiment Lab incl. the fictional
  experiment-readout preview, Forecast & Risk, Ranked Actions, Method & Rules).
  No build step; any static host can serve it as-is.
- `assets/thumbnail.png` — README top image, overview screenshot at 1280×720.
  NOTE: it predates the 31 Dec navy recolour, so its colours are stale.
  Refresh it before publishing (see screenshot blocker below).
- `scripts/screenshots.sh` — regenerates 1280×720 screenshots (overview,
  funnel, cohorts, experiment lab) plus the thumbnail, using a local headless
  Chrome/Chromium (`CHROME=/path/to/chrome bash scripts/screenshots.sh`).
- `README.md` — story, numbers, architecture, reproduce steps, licence summary.
  It truthfully says the demo is not yet published; add the live link only
  after publishing.
- `LICENSE` — Custom Portfolio License (credit required, inform author of
  upgrades, no selling/commercial use without prior written permission).
- `docs/method-defence-2min.md` — 2-minute spoken defence script + pushback lines.
- `docs/code-visibility-options.md` — public repo vs demo-only vs
  private + marketplace, with a recommendation. Decision stays Surya's.
- `generate_data.py`, `pipeline/etl.py`, `backend/` — seeded fictional data
  generator with reconciliation assertions, ETL shape, Postgres schema + SQL.
- `tests/analytics.test.mjs` + `verify.py` — unit tests and structural /
  reconciliation / clean-room checks. Both must be green before publishing.

## Pre-publish checklist (in order)

1. Surya picks visibility (see `docs/code-visibility-options.md`).
2. Run `python3 generate_data.py && python3 verify.py && node --test tests/analytics.test.mjs`
   and confirm all green on the exact copy being published.
3. Refresh screenshots with `scripts/screenshots.sh` on a machine with a usable
   headless Chrome/Chromium, and confirm each is 1280×720 and shows the navy UI.
   (Blocker on 31 Dec: the only local Chromium build would not start headless,
   and downloading another browser was not approved — so the thumbnail is stale
   until this step runs.)
4. Open the demo locally (`python3 -m http.server`) and click all 8 pages once.
5. Publish repo and/or demo per the chosen option; confirm the licence file
   and credit line are visible.
6. Only then replace the "not yet published" line in `README.md` with the real
   live link, and add the link to the repo About / profile if wanted.
7. Announce only if Surya decides to (post copy is a separate approval).

## Explicitly not done / not decided

- No marketplace (Agensi) listing for this project: not submitted, no price
  set, no model chosen. That needs Surya's exact price + model confirmation.
- No live URL exists yet; any link must be added after publishing, never before.
- All data remains fictional and seeded; no real users, company, or revenue.
