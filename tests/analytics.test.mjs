import { test } from "node:test";
import assert from "node:assert/strict";
import { wilson, normInv, sampleSizePerArm, daysToDecision, srmCheck,
         kaplanMeier, halfLife, decayPredict, experimentReadout, normCdf } from "../js/analytics.js";
import { DATA } from "../js/data.js";

test("wilson: interval brackets p and shrinks with n", () => {
  const a = wilson(45, 100), b = wilson(4500, 10000);
  assert.ok(a.lo < a.p && a.p < a.hi);
  assert.ok((b.hi - b.lo) < (a.hi - a.lo));
  assert.ok(Math.abs(a.p - 0.45) < 1e-9);
});
test("normInv: known quantiles", () => {
  assert.ok(Math.abs(normInv(0.975) - 1.959964) < 1e-4);
  assert.ok(Math.abs(normInv(0.5)) < 1e-9);
  assert.ok(Math.abs(normInv(0.8) - 0.841621) < 1e-4);
});
test("sampleSize: smaller MDE needs more users; +6pts at 45.6% is feasible", () => {
  const n6 = sampleSizePerArm(0.4556, 0.06), n3 = sampleSizePerArm(0.4556, 0.03);
  assert.ok(n3 > 3 * n6);
  assert.ok(n6 > 800 && n6 < 1400, `n6=${n6}`);
  assert.equal(daysToDecision(n6, 200), Math.ceil(2 * n6 / 200));
});
test("srm: balanced split passes, skewed split flags", () => {
  assert.equal(srmCheck(5020, 4980).flagged, false);
  assert.equal(srmCheck(5600, 4400).flagged, true);
  assert.ok(srmCheck(5000, 5000).p > 0.99);
});
test("kaplanMeier: censoring is not churn; survival is monotone", () => {
  // 4 users: churn at 5, censored at 6, churn at 10, censored at 20
  const s = kaplanMeier([5, 6, 10, 20], [1, 0, 1, 0], [0, 5, 10, 30]);
  assert.equal(s[0], 1);
  assert.ok(Math.abs(s[1] - 0.75) < 1e-9);          // 1 - 1/4
  assert.ok(Math.abs(s[2] - 0.75 * 0.5) < 1e-9);    // risk set now 2, one churns
  assert.ok(s.every((v, i) => i === 0 || v <= s[i - 1]));
});
test("halfLife + decay", () => {
  assert.ok(Math.abs(halfLife([0, 10, 20], [1, 0.6, 0.4]) - 15) < 1e-9);
  assert.equal(halfLife([0, 10], [1, 0.9]), null);
  assert.ok(decayPredict(0.9, -0.3, 4) < decayPredict(0.9, -0.3, 2));
});
test("data reconciles: funnel nested, cohorts sum, KM monotone, mix sums", () => {
  const f = DATA.funnel;
  assert.ok(f.every((s, i) => i === 0 || s.users <= f[i - 1].users));
  assert.equal(DATA.cohorts.reduce((a, c) => a + c.signups, 0), DATA.summary.total_signups);
  assert.equal(DATA.channels.reduce((a, c) => a + c.signups, 0), DATA.summary.total_signups);
  for (const curve of Object.values(DATA.km.curves))
    assert.ok(curve.every((v, i) => i === 0 || v <= curve[i - 1] + 1e-9));
  const m = DATA.summary.mix_shift;
  assert.ok(Math.abs(m.within_effect + m.mix_effect - m.delta) < 0.001);
  assert.ok(DATA.summary.signup_growth_last4_vs_prior4 > 0.1);
  assert.ok(DATA.summary.forecast.cumulative_gap_6w > 0);
});

test("readout: fictional preview ships — lift, CI, p, SRM, guardrails", () => {
  const r = experimentReadout({
    control: { n: 2100, x: 483 }, treatment: { n: 2087, x: 592 },
    guardrails: [{ name: "D7", pass: true }, { name: "paid", pass: true }],
  });
  assert.ok(Math.abs(r.controlRate - 0.23) < 1e-9);
  assert.ok(Math.abs(r.lift - 0.0537) < 0.001, `lift=${r.lift}`);
  assert.ok(r.ci.lo > 0.02 && r.ci.hi < 0.09 && r.ci.lo < r.lift && r.lift < r.ci.hi);
  assert.ok(r.pValue < 0.001);
  assert.equal(r.srm.flagged, false);
  assert.equal(r.guardrailsPass, true);
  assert.equal(r.decision, "ship");
  assert.ok(Math.abs(normCdf(0) - 0.5) < 1e-6);
  assert.ok(Math.abs(normCdf(1.959964) - 0.975) < 1e-4);
});
test("readout: guardrail breach or inconclusive CI means iterate, never ship", () => {
  const breached = experimentReadout({
    control: { n: 2100, x: 483 }, treatment: { n: 2087, x: 592 },
    guardrails: [{ name: "support", pass: false }],
  });
  assert.equal(breached.decision, "iterate");
  assert.equal(breached.guardrailsPass, false);
  const noise = experimentReadout({
    control: { n: 400, x: 92 }, treatment: { n: 400, x: 100 },
    guardrails: [{ name: "D7", pass: true }],
  });
  assert.ok(noise.ci.lo < 0 && noise.ci.hi > 0);
  assert.equal(noise.decision, "iterate");
});
test("readout: SRM-flagged split is invalid however large the lift", () => {
  const r = experimentReadout({
    control: { n: 3000, x: 690 }, treatment: { n: 1200, x: 420 },
    guardrails: [{ name: "D7", pass: true }],
  });
  assert.equal(r.srm.flagged, true);
  assert.equal(r.decision, "invalid");
  assert.throws(() => experimentReadout({ control: { n: 0, x: 0 }, treatment: { n: 10, x: 1 } }), RangeError);
});
