#!/usr/bin/env python3
"""verify.py — structural + reconciliation + clean-room checks. Exit 1 on any failure."""
import json, re, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent
fails = []
def check(name, ok):
    print(("PASS " if ok else "FAIL ") + name)
    if not ok: fails.append(name)

for p in ["index.html","css/styles.css","js/app.js","js/analytics.js","js/data.js",
          "generate_data.py","backend/schema.sql","backend/analytics.sql","backend/README.md",
          "pipeline/etl.py","tests/analytics.test.mjs","README.md","data/summary.json","data/cohorts.csv",
          "LICENSE","assets/thumbnail.png","scripts/screenshots.sh",
          "docs/method-defence-2min.md","docs/code-visibility-options.md","docs/deploy-pack-1jan.md"]:
    check(f"exists {p}", (ROOT/p).exists())

css = (ROOT/"css/styles.css").read_text()
check("slim pinned header sticky top:0 min-height:60px",
      "position:sticky" in css and "top:0" in css and "min-height:60px" in css)
check("Poppins everywhere", "Poppins" in css)
check("navy brand palette, no old red/vibrant hex",
      "--bg:#0a1628" in css and "#ff6b5e" not in css and "#c6f24e" not in css)
licence = (ROOT/"LICENSE").read_text()
check("custom licence: credit + inform + no selling",
      "Custom Portfolio License" in licence and "No selling" in licence
      and "Surya Kushal Ganti" in licence)
app = (ROOT/"js/app.js").read_text()
for page in ["overview","funnel","cohorts","retention","experiments","forecast","actions","method"]:
    check(f"separate page route #{page}", f'"{page}"' in app)
for term in ["Wilson","Kaplan","mix","SRM","half-life","Method &amp; Rules",
             "readout preview","Hypothesis","Guardrails","Decision: SHIP","fictional worked example"]:
    check(f"app covers {term}", term.lower() in app.lower())

readme = (ROOT/"README.md").read_text()
check("README top image is local screenshot", "](assets/thumbnail.png)" in readme)
check("README has live demo + repo links", "https://suryakushal-ganti.github.io/activation-retention-command-center/" in readme and "https://github.com/suryakushal-ganti/activation-retention-command-center" in readme and "not yet published" not in readme)
import struct
png = (ROOT/"assets/thumbnail.png").read_bytes()[:24]
check("thumbnail is 1280x720 PNG", png[:8] == b"\x89PNG\r\n\x1a\n" and struct.unpack(">II", png[16:24]) == (1280, 720))

summary = json.loads((ROOT/"data/summary.json").read_text())
check("fictional flag", summary["fictional"] is True)
check("signup growth story (>10%)", summary["signup_growth_last4_vs_prior4"] > 0.10)
check("activation fell (mix-shift delta < 0)", summary["mix_shift"]["delta"] < 0)
check("mix effect dominates (>70% of delta)",
      summary["mix_shift"]["mix_effect"] / summary["mix_shift"]["delta"] > 0.7)
check("revenue at risk > 0", summary["forecast"]["cumulative_gap_6w"] > 0)

banned = ["recykal","lead flow","sarvam","netlify","suryaganti-","@recykal","20 lakh","30 lakh"]
blob = ""
for p in ROOT.rglob("*"):
    if p.name == "verify.py":
        continue  # this file contains the banned-word list itself
    if p.is_file() and p.suffix in {".html",".js",".css",".py",".md",".sql",".json",".csv",".mjs",".sh"}:
        blob += p.read_text(errors="ignore").lower()
for b in banned:
    check(f"clean-room: no '{b}'", b not in blob)
check("no secret-looking tokens", not re.search(r"(sk-|api[_-]?key\s*[:=]\s*['\"][^'\"]{8,})", blob))

print(f"\n{'ALL CHECKS PASSED' if not fails else 'FAILURES: ' + str(fails)}")
sys.exit(1 if fails else 0)
