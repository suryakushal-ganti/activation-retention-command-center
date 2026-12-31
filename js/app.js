// app.js — hash-routed separate pages, hand-rolled SVG, live Experiment Lab.
import { DATA } from "./data.js";
import { wilson, sampleSizePerArm, daysToDecision, srmCheck, halfLife, decayPredict, experimentReadout, pct, inr, inrShort, num } from "./analytics.js";

const S = DATA.summary, F = S.forecast, M = S.mix_shift;
const COLORS = ["#8fb8dd", "#7fb8a4", "#b3a6d6", "#d9a05b"];
const leak = DATA.cohorts.find(c => c.week === S.leaking_cohort);
const social = DATA.channels.find(c => c.channel === "Social / Viral");
const organic = DATA.channels.find(c => c.channel === "Organic Search");


// Fictional worked readout preview — invented counts, real formulas (experimentReadout).
const READOUT_INPUT = {
  control: { n: 2100, x: 483 }, treatment: { n: 2087, x: 592 },
  guardrails: [
    { name: "D7 retention (activated users)", control: "61.2%", treatment: "62.0%", delta: "+0.8 pts", limit: "no worse than −1.5 pts", pass: true },
    { name: "Paid conversion ≤ 30d", control: "1.3%", treatment: "1.9%", delta: "+0.6 pts", limit: "no drop beyond −0.3 pts", pass: true },
    { name: "Support tickets / 100 signups", control: "4.1", treatment: "4.4", delta: "+0.3", limit: "at most +1.0", pass: true },
    { name: "Email unsubscribe rate", control: "0.8%", treatment: "0.9%", delta: "+0.1 pts", limit: "at most +0.5 pts", pass: true },
  ],
};
const READOUT = experimentReadout(READOUT_INPUT);

const PAGES = [
  ["overview", "Overview / Verdict"], ["funnel", "Funnel with Friction"], ["cohorts", "Cohorts"],
  ["retention", "Retention Curves"], ["experiments", "Experiment Lab"], ["forecast", "Forecast & Risk"],
  ["actions", "Ranked Actions"], ["method", "Method & Rules"],
];
const nav = document.getElementById("nav"), app = document.getElementById("app");
nav.innerHTML = PAGES.map(([id, label], i) =>
  `<a href="#${id}" data-page="${id}"><span class="n">${String(i+1).padStart(2,"0")}</span>${label}</a>`).join("");

function lineChart(series, { w = 760, h = 300, yFmt = v => v, labels = [] } = {}) {
  const all = series.flatMap(s => s.points), min = Math.min(...all), max = Math.max(...all);
  const pad = (max - min) * 0.12 || 1, lo = min - pad, hi = max + pad;
  const X = i => 56 + (i / (series[0].points.length - 1)) * (w - 84);
  const Y = v => h - 38 - ((v - lo) / (hi - lo)) * (h - 76);
  const grid = [0, .25, .5, .75, 1].map(t => { const v = lo + t * (hi - lo);
    return `<line x1="56" x2="${w-28}" y1="${Y(v)}" y2="${Y(v)}" stroke="#24395c"/><text x="50" y="${Y(v)+4}" fill="#a8b8cc" font-size="11" text-anchor="end">${yFmt(v)}</text>`; }).join("");
  const lines = series.map(s => `<polyline fill="none" stroke="${s.color}" stroke-width="3" stroke-linejoin="round"
    points="${s.points.map((v, i) => X(i) + "," + Y(v)).join(" ")}"/>` +
    s.points.map((v, i) => `<circle cx="${X(i)}" cy="${Y(v)}" r="4" fill="${s.color}"><title>${s.name} ${labels[i]||""}: ${yFmt(v)}</title></circle>`).join("")).join("");
  const xl = labels.map((l, i) => `<text x="${X(i)}" y="${h-12}" fill="#a8b8cc" font-size="11" text-anchor="middle">${l}</text>`).join("");
  return `<svg viewBox="0 0 ${w} ${h}" role="img">${grid}${lines}${xl}</svg>
    <div class="legend">${series.map(s => `<span><i style="background:${s.color}"></i>${s.name}</span>`).join("")}</div>`;
}
const kpi = (label, value, sub) => `<div class="card"><div class="label">${label}</div><div class="kpi">${value}</div><div class="note">${sub}</div></div>`;

function overview() {
  return `<div class="eyebrow">Overview · Verdict first, charts second</div>
  <h1>Signups up <span class="hl">${pct(S.signup_growth_last4_vs_prior4,0)}</span>. Activation down <span class="bad">${Math.abs(M.delta*100).toFixed(1)} pts</span>. Revenue leaks in 6 weeks.</h1>
  <p class="lede">Growth looks healthy until you split it by cohort and channel. The newest users activate at barely half the rate of organic users, so the paid base that funds next quarter is quietly shrinking. This page is the decision; the next seven pages are the evidence.</p>
  <div class="grid g4">
    ${kpi("Signups (12 weeks)", num(S.total_signups), `<span class="delta up">▲ ${pct(S.signup_growth_last4_vs_prior4)} last 4w vs prior 4w</span>`)}
    ${kpi("Activation rate", pct(S.activation_rate), `<span class="delta down">▼ ${pct(M.act_first6)} → ${pct(M.act_last6)} (first 6w vs last 6w)</span>`)}
    ${kpi("D30 retention", pct(S.d30), `D7 ${pct(S.d7)} · pooled, all channels`)}
    ${kpi("Revenue at risk (6w)", inrShort(F.cumulative_gap_6w), `cumulative MRR gap if activation stays flat`)}
  </div>
  <div class="verdict"><h3>⚠ The leaking cohort: ${leak.week} (from ${leak.start})</h3>
    <p>${num(leak.signups)} signups, activation only <b>${pct(leak.activation)}</b> (z = ${leak.activation_z} vs earlier cohorts),
    ${pct(leak.social_share,0)} from Social / Viral — the channel that activates at ${pct(social.activation,0)} vs ${pct(organic.activation,0)} for Organic Search.
    Cohort quality score <b>${leak.quality}/100</b>, the weakest recent cohort. Buying more of this traffic buys churn.</p></div>
  <div class="verdict fix"><h3>✓ The fix is worth ${inrShort(F.cumulative_gap_6w)} in 6 weeks</h3>
    <p>A +6-point activation lift (guided first-value flow for social signups) compounds to
    <b>${inr(F.revenue_at_risk_6w)}</b> extra MRR by week 6. The Experiment Lab page sizes the test that can actually prove that lift;
    Ranked Actions sequences it. <a href="#experiments">Size the experiment →</a></p></div>
  <div class="grid g2">
    <div class="card"><h3>Why activation fell — mix, not product</h3>
      <p class="note">Oaxaca–Blinder decomposition of the ${pct(M.delta)} activation change:
      within-channel effect <b>${pct(M.within_effect)}</b>, mix-shift effect <b>${pct(M.mix_effect)}</b>.
      ${Math.round(100*M.mix_effect/M.delta)}% of the drop is <i>who</i> signed up, not the product getting worse.
      That is a targeting + onboarding problem, not a roadmap emergency. <a href="#funnel">Evidence →</a></p></div>
    <div class="card"><h3>Forecast: flat vs fixed activation</h3>
      ${lineChart([{name:"MRR if flat",color:"#c98a7d",points:F.flat},{name:"MRR with +6pt fix",color:"#7fb8a4",points:F.fixed}],
        {yFmt:v=>inrShort(v),labels:["W+1","W+2","W+3","W+4","W+5","W+6"]})}</div>
  </div>`;
}

function funnel() {
  const rows = DATA.funnel.map((s, i) => {
    const prev = i ? DATA.funnel[i-1].users : s.users;
    const w = wilson(s.users, prev), share = s.users / DATA.funnel[0].users;
    return `<div class="bar-row"><div><b>${s.stage}</b><div class="note">${num(s.users)} users</div></div>
      <div class="track"><div class="fill ${i===1?"alert":""}" style="width:${Math.max(share*100,2)}%"></div>
      <div class="ci" style="left:${w.lo*share/w.p*100||0}%;width:${Math.max((w.hi-w.lo)*share/w.p*100,0)}%"></div></div>
      <div>${i?`<b>${pct(w.p)}</b> <span class="note">95% CI ${pct(w.lo)}–${pct(w.hi)}</span>`:`<span class="note">100% baseline</span>`}</div></div>`;
  }).join("");
  const chRows = DATA.channels.map((c, i) => { const w = wilson(Math.round(c.activation*c.signups), c.signups);
    return `<tr><td><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${COLORS[i]}"></i> ${c.channel}</td>
    <td>${num(c.signups)}</td><td>${pct(c.share,0)}</td><td><b>${pct(c.activation)}</b> <span class="note">[${pct(w.lo)}–${pct(w.hi)}]</span></td>
    <td>${pct(c.habit)}</td><td>${pct(c.paid_rate)}</td><td>${c.tta_median_h}h / ${c.tta_p90_h}h</td><td>${pct(c.d30)}</td></tr>`; }).join("");
  return `<div class="eyebrow">Funnel with friction</div>
  <h1>The biggest leak is <span class="bad">signup → first value</span>, and it is channel-shaped.</h1>
  <p class="lede">Every conversion carries a 95% Wilson interval — no naked percentages. White band = uncertainty. Time-to-activate shows friction: social users take ~3× longer to reach first value, and most never do.</p>
  <div class="card" style="margin-top:20px">${rows}
    <p class="note" style="margin-top:12px">Reading: of every 100 signups, ~${Math.round(S.activation_rate*100)} activate, ~${Math.round(S.habit_rate*100)} form a habit, ~${Math.round(S.paid_rate*100)} pay. The activation step loses the most users <i>and</i> explains the forecast gap.</p></div>
  <h2>By acquisition channel</h2>
  <div class="card" style="overflow-x:auto"><table><tr><th>Channel</th><th>Signups</th><th>Share</th><th>Activation [95% CI]</th><th>Habit</th><th>Paid</th><th>Time-to-activate med/p90</th><th>D30</th></tr>${chRows}</table>
  <p class="note" style="margin-top:10px">Mix-shift bridge: activation ${pct(M.act_first6)} → ${pct(M.act_last6)} = within-channel ${pct(M.within_effect)} + mix ${pct(M.mix_effect)}.
  Simpson's-paradox guard: every channel is roughly stable; the average falls because the low-activation channel grew from ~18% to ~44% of signups.</p></div>`;
}

function cohorts() {
  const heat = v => v == null ? `<td class="dim">·</td>` :
    `<td style="background:rgba(127,184,164,${(0.08 + v*0.85).toFixed(2)})">${Math.round(v*100)}</td>`;
  const rows = DATA.cohorts.map(c => `<tr><td><b>${c.week}</b> <span class="note">${c.start.slice(5)}</span></td>
    <td>${num(c.signups)}</td><td>${pct(c.activation,0)}</td><td>${pct(c.social_share,0)}</td>
    ${Array.from({length:9},(_,k)=>heat(c.retention[k])).join("")}
    <td><b>${c.quality}</b></td><td>${c.activation_z < -1.5 ? `<span class="tagchip alert">leaking z=${c.activation_z}</span>` : c.activation_z < -0.7 ? `<span class="tagchip amber">watch</span>` : `<span class="tagchip accent">healthy</span>`}</td></tr>`).join("");
  return `<div class="eyebrow">Cohorts · retention triangle</div>
  <h1>Newer cohorts are <span class="bad">bigger and weaker</span>. The triangle proves it.</h1>
  <p class="lede">Each row is one signup week; cells are % still active k weeks later. Read down a column to compare cohort quality at the same age — that is the comparison averages hide. Quality = 50% activation + 30% week-4 retention + 20% paid rate (Method page).</p>
  <div class="card" style="margin-top:20px;overflow-x:auto"><table class="heat">
    <tr><th>Cohort</th><th>Signups</th><th>Activ.</th><th>Social %</th>${Array.from({length:9},(_,k)=>`<th>W${k}</th>`).join("")}<th>Quality</th><th>Detector</th></tr>
    ${rows}</table>
    <p class="note" style="margin-top:10px">Bad-cohort detector: activation z-score vs all earlier cohorts; z &lt; −1.5 flags a leak. ${leak.week} is flagged — same week social share peaked. Dots = not yet observable (right-censoring), never treated as churn.</p></div>`;
}

function retention() {
  const series = DATA.channels.map((c, i) => ({ name: c.channel, color: COLORS[i], points: DATA.km.curves[c.channel] }));
  const rows = DATA.channels.map((c, i) => { const hl = halfLife(DATA.km.days, DATA.km.curves[c.channel]);
    return `<tr><td><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${COLORS[i]}"></i> ${c.channel}</td>
    <td>${pct(DATA.km.curves[c.channel][1])}</td><td>${pct(c.d30)}</td><td>${pct(DATA.km.curves[c.channel][6])}</td>
    <td><b>${hl ? Math.round(hl) + " days" : "> 90 days"}</b></td><td>${inr(c.arpu)}</td><td>${inrShort(c.mrr)}</td></tr>`; }).join("");
  return `<div class="eyebrow">Retention curves · Kaplan–Meier survival</div>
  <h1>A social cohort's half-life is <span class="bad">weeks</span>. A partner cohort's is <span class="hl">months</span>.</h1>
  <p class="lede">Kaplan–Meier S(t) = Π(1 − d<sub>i</sub>/n<sub>i</sub>) handles right-censoring correctly: users who simply have not been observed long enough are not counted as churned. Half-life = first day S(t) ≤ 50%.</p>
  <div class="card" style="margin-top:20px">${lineChart(series, { yFmt: v => Math.round(v*100)+"%", labels: DATA.km.days.map(d => "D"+d) })}</div>
  <div class="card" style="margin-top:16px;overflow-x:auto"><table><tr><th>Channel</th><th>D7</th><th>D30</th><th>D90</th><th>Cohort half-life</th><th>ARPU/mo</th><th>Paid MRR (all cohorts)</th></tr>${rows}</table>
  <p class="note" style="margin-top:10px">Decision: cap or re-target social spend until its activation flow is fixed; shift budget toward Partner/Referral, whose users survive longest and pay most. Retention is a channel-selection problem before it is a product problem.</p></div>`;
}

function experiments() {
  return `<div class="eyebrow">Experiment Lab · live power calculator</div>
  <h1>Can this test even <span class="hl">detect</span> the lift? Check before you run it.</h1>
  <p class="lede">Two-proportion sample size (α = 0.05 two-sided, power = 80%), SRM guardrail, and a peeking warning. Move the sliders — everything recomputes live. Baseline = current activation ${pct(S.activation_rate)}.</p>
  <div class="grid g2">
    <div class="card">
      <div class="ctrl"><label for="mde">Minimum detectable lift <b id="mdeV">+6.0 pts</b></label><input type="range" id="mde" min="1" max="12" step="0.5" value="6"></div>
      <div class="ctrl"><label for="traf">Eligible signups / day <b id="trafV">200</b></label><input type="range" id="traf" min="40" max="800" step="10" value="200"></div>
      <div class="ctrl"><label for="srmA">Observed split A / B (SRM check) <b id="srmV">5020 / 4980</b></label>
        <input type="range" id="srmA" min="4000" max="6000" step="20" value="5020"></div>
      <p class="note">⚠ Sequential peeking: checking p &lt; 0.05 daily and stopping early inflates false positives well above 5%. Pre-commit the sample size below, or use an alpha-spending / always-valid method.</p>
    </div>
    <div class="card" id="expOut" aria-live="polite"></div>
  </div>
  <div class="verdict fix"><h3>Recommended test</h3><p>Guided first-value checklist + template for Social / Viral signups only (highest leak, lowest risk to healthy channels).
  Primary metric: activation ≤ 7d. Guardrails: D7 retention, paid conversion, support tickets.
  Pre-committed ship rule: 95% interval for the lift entirely above zero, SRM p ≥ 0.01, and every guardrail inside its limit.
  (The MDE sizes the test; it is not the ship threshold.)</p></div>
  ${readoutSection()}`;
}

function readoutSection() {
  const r = READOUT, c = READOUT_INPUT.control, t = READOUT_INPUT.treatment;
  const pts = x => (x >= 0 ? "+" : "") + (x * 100).toFixed(1) + " pts";
  const guardRows = r.guardrails.map(g => `<tr><td style="white-space:normal">${g.name}</td><td>${g.control}</td><td>${g.treatment}</td>
    <td><b>${g.delta}</b></td><td style="white-space:normal">${g.limit}</td>
    <td>${g.pass ? `<span class="tagchip accent">held</span>` : `<span class="tagchip alert">breached</span>`}</td></tr>`).join("");
  return `<h2>Experiment readout preview — fictional worked example</h2>
  <p class="lede">Invented counts, real formulas. This is exactly how the recommended test will be read when it runs:
  hypothesis first, one primary metric, lift with its uncertainty in plain words, guardrails, then a ship / iterate decision.
  Nothing here is a real experiment result.</p>
  <div class="grid g2">
    <div class="card"><h3>Hypothesis</h3>
      <p class="note">Social / Viral signups activate at only ${pct(social.activation)} and take a median ${social.tta_median_h}h to first value,
      because they arrive with low intent and no guided path. A first-value checklist + ready template at signup will raise
      <b style="color:var(--ink)">activation within 7 days</b> (primary metric) without hurting retention, payment, or support load.
      Ran a pre-committed 14 days (two full weekly cycles, no peeking) on ${num(c.n + t.n)} eligible Social / Viral signups, split 50/50.</p>
      <h3 style="margin-top:16px">Randomisation check (SRM)</h3>
      <p class="note">Split ${num(c.n)} / ${num(t.n)} — χ² = ${r.srm.chi2.toFixed(2)}, p = ${r.srm.p.toFixed(2)}.
      <span class="tagchip accent">split looks random</span> If this had flagged (p &lt; 0.01), the readout would be invalid and unread, however good the lift looked.</p></div>
    <div class="card"><h3>Primary metric: activation ≤ 7d</h3>
      <table><tr><th>Arm</th><th>Signups</th><th>Activated</th><th>Rate</th></tr>
      <tr><td>Control</td><td>${num(c.n)}</td><td>${num(c.x)}</td><td><b>${pct(r.controlRate)}</b></td></tr>
      <tr><td>Treatment</td><td>${num(t.n)}</td><td>${num(t.x)}</td><td><b>${pct(r.treatmentRate)}</b></td></tr></table>
      <div class="label" style="margin-top:16px">Lift (treatment − control)</div>
      <div class="kpi">${pts(r.lift)} <small>(${pts(r.relativeLift).replace(" pts", "%")} relative)</small></div>
      <p class="note">95% interval <b style="color:var(--ink)">${pts(r.ci.lo)} to ${pts(r.ci.hi)}</b> · p ${r.pValue < 0.001 ? "&lt; 0.001" : "= " + r.pValue.toFixed(3)}.
      In plain words: our best estimate is about <b style="color:var(--ink)">5 extra activations per 100 social signups</b>, and the true lift is plausibly
      anywhere from about 3 to 8 per 100. Even the cautious end of that range is a real gain, and a result this large would be very unlikely
      if the checklist did nothing. That range — not the single headline number — is what the decision is based on.</p></div>
  </div>
  <div class="card" style="margin-top:16px;overflow-x:auto"><h3>Guardrails — did anything else break?</h3>
    <table><tr><th>Guardrail</th><th>Control</th><th>Treatment</th><th>Change</th><th>Pre-set limit</th><th>Verdict</th></tr>${guardRows}</table></div>
  <div class="verdict fix"><h3>Decision: SHIP to Social / Viral signups — then iterate on habit</h3>
    <p>${r.decisionReason} Ship the checklist + template to the Social / Viral segment only (healthy channels stay untouched),
    keep watching D30 retention and paid conversion for 4 weeks, and run the next test on the week-2 habit loop for the newly activated users.
    If the interval had included zero, or any guardrail had breached, the call would have been iterate — extend, fix, retest — not ship and hope.</p></div>`;
}
function wireExperiments() {
  const out = document.getElementById("expOut"); if (!out) return;
  const calc = () => {
    const mde = +document.getElementById("mde").value / 100;
    const traf = +document.getElementById("traf").value;
    const a = +document.getElementById("srmA").value, b = 10000 - a;
    document.getElementById("mdeV").textContent = "+" + (mde*100).toFixed(1) + " pts";
    document.getElementById("trafV").textContent = traf;
    document.getElementById("srmV").textContent = `${a} / ${b}`;
    const n = sampleSizePerArm(S.activation_rate, mde);
    const days = daysToDecision(n, traf);
    const srm = srmCheck(a, b);
    out.innerHTML = `<div class="label">Sample size per arm</div><div class="kpi">${num(n)}</div>
      <p class="note">${num(2*n)} total signups · <b style="color:var(--ink)">${days} days</b> at ${traf}/day
      ${days > 28 ? `<span class="tagchip amber">too slow — raise MDE or traffic</span>` : `<span class="tagchip accent">feasible</span>`}</p>
      <h3 style="margin-top:16px">SRM check</h3>
      <p class="note">χ² = ${srm.chi2.toFixed(2)}, p = ${srm.p.toFixed(3)} —
      ${srm.flagged ? `<span class="tagchip alert">SRM flagged (p&lt;0.01): randomisation is broken, do not read results</span>`
                    : `<span class="tagchip accent">split looks random</span>`}</p>
      <h3 style="margin-top:16px">What +${(mde*100).toFixed(1)} pts is worth</h3>
      <p class="note">At current funnel ratios this lift ≈ ${inrShort(F.cumulative_gap_6w * (mde/0.06))} cumulative MRR over 6 weeks (scaled from the +6pt forecast). If the test cannot detect a lift worth having, fix traffic quality first.</p>`;
  };
  ["mde","traf","srmA"].forEach(id => document.getElementById(id).addEventListener("input", calc));
  calc();
}

function forecast() {
  const pooled = DATA.decay.pooled_retention;
  const fit = pooled.map((_, k) => k === 0 ? 1 : decayPredict(DATA.decay.a, DATA.decay.b, k));
  return `<div class="eyebrow">Forecast &amp; Risk · decay model with stated limits</div>
  <h1>Flat activation costs <span class="bad">${inrShort(F.cumulative_gap_6w)}</span> before anyone notices.</h1>
  <p class="lede">Retention decay fit S(t) = a·t<sup>b</sup> with a = ${DATA.decay.a}, b = ${DATA.decay.b}, R² = ${DATA.decay.r2} (log–log OLS).
  Weekly churn on the paid base ≈ ${pct(F.weekly_churn)}; new paid value ≈ ${inrShort(F.weekly_new_paid_value)}/week. Directional, not budget-grade — caveats below.</p>
  <div class="grid g2">
    <div class="card"><h3>Retention decay: actual vs power-law fit</h3>
      ${lineChart([{name:"Pooled retention",color:"#8fb8dd",points:pooled},{name:"Power-law fit",color:"#d9a05b",points:fit}],
        {yFmt:v=>Math.round(v*100)+"%",labels:pooled.map((_,k)=>"W"+k)})}</div>
    <div class="card"><h3>MRR forecast, next 6 weeks</h3>
      ${lineChart([{name:"Flat activation",color:"#c98a7d",points:F.flat},{name:"+6pt activation fix",color:"#7fb8a4",points:F.fixed}],
        {yFmt:v=>inrShort(v),labels:["W+1","W+2","W+3","W+4","W+5","W+6"]})}
      <p class="note">Current MRR ${inr(F.current_mrr)} → flat ${inr(F.flat[5])} vs fixed ${inr(F.fixed[5])} by week 6.</p></div>
  </div>
  <div class="verdict"><h3>Caveats — stated, not hidden</h3>
    <p>Power-law decay over-fits early weeks and ignores seasonality, pricing changes, and win-back. R² = ${DATA.decay.r2} describes the pooled curve, not any single cohort.
    Use this forecast to rank actions and size experiments — never as a finance commitment. Refit weekly as cohorts mature; report forecast error (MAPE) alongside every projection.</p></div>`;
}

function actions() {
  const rows = [
    ["1", "Guided first-value flow for Social / Viral signups", "+6 pts activation on 44% of signups", inrShort(F.cumulative_gap_6w) + " / 6w", "M", "Growth PM", "Test sized in Experiment Lab"],
    ["2", "Cap social spend; shift 20% budget to Partner / Referral", "Mix back toward 60%+ activation channels", "Half-life 3–5× longer cohorts", "S", "Marketing", "Reversible in one budget cycle"],
    ["3", "Time-to-activate nudge: template + checklist at hour 2 / 24", "Cut p90 TTA for social users", "Activation +2–3 pts (est.)", "S", "Lifecycle", "Guardrail: unsubscribe rate"],
    ["4", "Bad-cohort alarm: weekly z-score detector (this page, automated)", "Catch the next W11 in week 1, not week 6", "Prevents silent forecast rot", "S", "Data", "Pipeline job in repo: pipeline/"],
    ["5", "Habit loop: week-2 streak + saved-view for activated non-paid", "Habit rate " + pct(S.habit_rate) + " → +4 pts", "Paid inflow +~10% (est.)", "M", "Product", "Needs Experiment Lab sizing first"],
  ].map(r => `<tr><td><b>${r[0]}</b></td><td style="white-space:normal;min-width:260px"><b>${r[1]}</b><div class="note">${r[6]}</div></td>
    <td style="white-space:normal">${r[2]}</td><td><b>${r[3]}</b></td><td>${r[4]}</td><td>${r[5]}</td></tr>`).join("");
  return `<div class="eyebrow">Ranked Actions · expected value, effort, owner</div>
  <h1>Fix activation where it leaks. <span class="hl">Do not buy more water.</span></h1>
  <p class="lede">Ranked by expected MRR impact per unit effort, using the same funnel ratios as the forecast — estimates labelled as estimates, testable items routed through the Experiment Lab.</p>
  <div class="card" style="margin-top:20px;overflow-x:auto"><table>
    <tr><th>#</th><th>Action</th><th>Expected effect</th><th>Value</th><th>Effort</th><th>Owner</th></tr>${rows}</table></div>
  <div class="verdict fix"><h3>2-minute interview defense</h3>
    <p>“Signups lie. I built activation + cohort retention + a power calculator so a PM knows which cohort is leaking,
    whether a test can even detect the lift, and what fixing activation is worth before spending on acquisition.”</p></div>`;
}

function method() {
  const f = [
    ["Activation", "First-value event within 7 days of signup ÷ signups. Wilson 95% interval on every rate.", "Funnel, Cohorts"],
    ["Wilson interval", "p̂ centre shrunk toward ½; valid for small n and extreme p, unlike ±1.96√(p(1−p)/n).", "Funnel"],
    ["Cohort retention", "% of cohort alive k weeks after signup. Unobservable cells (right-censoring) shown as dots, never zero.", "Cohorts"],
    ["Quality score", "100 × (0.5·activation + 0.3·week-4 retention + 0.2·min(4·paid rate, 1)). Weights published, arguable, consistent.", "Cohorts"],
    ["Bad-cohort detector", "Activation z-score vs all earlier cohorts; flag z < −1.5, watch z < −0.7.", "Cohorts, Actions"],
    ["Kaplan–Meier", "S(t) = Π(1 − dᵢ/nᵢ) over event times; censored users leave the risk set without counting as churn.", "Retention"],
    ["Cohort half-life", "First t where S(t) ≤ 0.5, linearly interpolated between observed days.", "Retention"],
    ["Mix-shift decomposition", "Δactivation = within-channel effect + mix effect (Oaxaca–Blinder style); terms sum exactly to the observed delta.", "Overview, Funnel"],
    ["Sample size", "Two-proportion normal approximation, α = 0.05 two-sided, power = 80%; n per arm from baseline + MDE.", "Experiment Lab"],
    ["Experiment readout", "Lift = treatment − control rate; 95% interval from the unpooled standard error; ship only if the interval is entirely above zero, SRM passes, and every guardrail holds — otherwise iterate. Fictional worked example on the Experiment Lab page.", "Experiment Lab"],
    ["SRM check", "χ² (1 df) of observed vs expected split; p < 0.01 ⇒ randomisation broken, results unreadable.", "Experiment Lab"],
    ["Retention decay", "Power law S(t) = a·tᵇ fit by log–log OLS; R² reported; directional only, refit weekly.", "Forecast"],
    ["Revenue at risk", "6-week MRR projection, flat vs +6pt activation (≈ +14% paid inflow at current funnel ratios); cumulative gap.", "Overview, Forecast"],
  ].map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join("");
  return `<div class="eyebrow">Method &amp; Rules · detailed, structured, defensible</div>
  <h1>Every number here can be <span class="hl">reproduced and defended</span>.</h1>
  <p class="lede">Fictional seeded simulation of a generic SaaS product — the same system applies to any product market with signups, activation, and retention. Difficulty must survive an interview: if a formula cannot be explained in plain words, it does not ship.</p>
  <div class="grid g3">
    <div class="card"><h3>The data</h3><p class="note">${num(S.total_signups)} fictional users, 12 weekly cohorts from ${DATA.meta.start}, 4 channels, seeded RNG (${DATA.meta.seed}). Social share rises 18% → 44% to create the mix-shift story.</p></div>
    <div class="card"><h3>The pipeline</h3><p class="note"><code>generate_data.py</code> simulates users → aggregates → <code>js/data.js</code> + CSV/JSON, with assertions that fail loudly if totals stop reconciling. <code>pipeline/</code> shows the production ETL shape; <code>backend/</code> the Postgres schema + SQL.</p></div>
    <div class="card"><h3>The check</h3><p class="note"><code>python3 verify.py</code> + <code>node --test tests/analytics.test.mjs</code>: formula unit tests, triangle/KM monotonicity, mix-shift sums to delta, clean-room grep.</p></div>
  </div>
  <h2>Formulas — what, how, where</h2>
  <div class="card" style="overflow-x:auto"><table class="method"><tr><th>Metric</th><th>Definition / formula</th><th>Used on</th></tr>${f}</table></div>
  <h2>Assumptions — stated, not hidden</h2>
  <div class="card"><p class="note">
    · Activation window 7 days and habit definition (3+ active days in week 2) are product choices, not laws — change them and every downstream number moves.<br>
    · Channel hazards are constant over time in the simulation; real churn is bursty (billing dates, seasonality).<br>
    · ARPU is fixed per channel; no expansion revenue, discounts, or refunds are modelled.<br>
    · The +6pt fix → +14% paid inflow assumes funnel ratios below activation stay constant — the experiment exists to test exactly that.<br>
    · Forecast is directional. Anyone budgeting on a power-law fit deserves the surprise they get.</p></div>
  <h2>Reproduce it</h2>
  <div class="card"><p class="note"><code>python3 generate_data.py &amp;&amp; python3 verify.py &amp;&amp; node --test tests/analytics.test.mjs</code> — then open <code>index.html</code> via any static server. Same seed, same numbers, every time.</p></div>`;
}

const RENDER = { overview, funnel, cohorts, retention, experiments, forecast, actions, method };
function route() {
  const id = (location.hash || "#overview").slice(1);
  const page = RENDER[id] ? id : "overview";
  document.title = PAGES.find(p => p[0] === page)[1] + " · Activation & Retention Command Center";
  nav.querySelectorAll("a").forEach(a => a.classList.toggle("active", a.dataset.page === page));
  app.innerHTML = RENDER[page]();
  if (page === "experiments") wireExperiments();
  app.focus({ preventScroll: true }); window.scrollTo(0, 0);
}
addEventListener("hashchange", route);
route();
