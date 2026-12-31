// analytics.js — pure, unit-tested formulas. No DOM, no data imports.
// Every number on screen traces to a function here or to generate_data.py.

export const Z95 = 1.959964;

/** Wilson score interval for a binomial proportion (never show naked %). */
export function wilson(successes, n, z = Z95) {
  if (n <= 0) return { p: 0, lo: 0, hi: 0 };
  const p = successes / n, z2 = z * z;
  const denom = 1 + z2 / n;
  const centre = (p + z2 / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / denom;
  return { p, lo: Math.max(0, centre - half), hi: Math.min(1, centre + half) };
}

/** Inverse normal CDF (Acklam approximation), |error| < 1.15e-9 in central range. */
export function normInv(p) {
  if (p <= 0 || p >= 1) throw new RangeError("p must be in (0,1)");
  const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.383577518672690e2, -3.066479806614716e1, 2.506628277459239];
  const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
  const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
  const plow = 0.02425, phigh = 1 - plow;
  let q, r;
  if (p < plow) { q = Math.sqrt(-2 * Math.log(p)); return (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1); }
  if (p > phigh) { q = Math.sqrt(-2 * Math.log(1-p)); return -(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1); }
  q = p - 0.5; r = q * q;
  return (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5]) * q / (((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1);
}

/**
 * Sample size per arm for a two-proportion test (normal approximation).
 * baseline p1, minimum detectable effect mde (absolute), alpha two-sided, power.
 */
export function sampleSizePerArm(p1, mde, alpha = 0.05, power = 0.8) {
  const p2 = p1 + mde;
  if (p1 <= 0 || p2 >= 1 || mde <= 0) throw new RangeError("invalid p1/mde");
  const za = normInv(1 - alpha / 2), zb = normInv(power);
  const pbar = (p1 + p2) / 2;
  const num = (za * Math.sqrt(2 * pbar * (1 - pbar)) + zb * Math.sqrt(p1*(1-p1) + p2*(1-p2))) ** 2;
  return Math.ceil(num / (mde * mde));
}

/** Days to decision given daily eligible traffic split across 2 arms. */
export function daysToDecision(nPerArm, dailyTraffic) {
  if (dailyTraffic <= 0) return Infinity;
  return Math.ceil((2 * nPerArm) / dailyTraffic);
}

/** SRM check: chi-square (1 df) for observed vs expected split; p via erfc approx. */
export function srmCheck(observedA, observedB, expectedShareA = 0.5) {
  const n = observedA + observedB;
  const ea = n * expectedShareA, eb = n - ea;
  const chi2 = ((observedA - ea) ** 2) / ea + ((observedB - eb) ** 2) / eb;
  // p = erfc(sqrt(chi2/2)) for 1 df; Abramowitz-Stegun erfc approximation
  const x = Math.sqrt(chi2 / 2);
  const t = 1 / (1 + 0.3275911 * x);
  const erfc = t * Math.exp(-x*x - 1.26551223 + t*(1.00002368 + t*(0.37409196 + t*(0.09678418 + t*(-0.18628806 + t*(0.27886807 + t*(-1.13520398 + t*(1.48851587 + t*(-0.82215223 + t*0.17087277)))))))));
  return { chi2, p: Math.min(1, erfc), flagged: erfc < 0.01 };
}

/** Kaplan-Meier survival from event/censor times: S(t)=prod(1 - d_i/n_i). */
export function kaplanMeier(times, events, evalDays) {
  // times[i]: observed time; events[i]: 1 = churned, 0 = censored
  const order = times.map((t, i) => [t, events[i]]).sort((x, y) => x[0] - y[0]);
  return evalDays.map((day) => {
    let atRisk = order.length, surv = 1, i = 0;
    while (i < order.length && order[i][0] <= day) {
      const t = order[i][0];
      let died = 0, censored = 0;
      while (i < order.length && order[i][0] === t) { order[i][1] ? died++ : censored++; i++; }
      if (atRisk > 0 && died > 0) surv *= (1 - died / atRisk);
      atRisk -= died + censored;
    }
    return surv;
  });
}

/** Cohort half-life: first t where S(t) <= 0.5 (linear interpolation), else null. */
export function halfLife(days, survival) {
  for (let i = 0; i < survival.length; i++) {
    if (survival[i] <= 0.5) {
      if (i === 0) return days[0];
      const [x0, x1, y0, y1] = [days[i-1], days[i], survival[i-1], survival[i]];
      return x0 + ((0.5 - y0) / (y1 - y0)) * (x1 - x0);
    }
  }
  return null;
}

/** Power-law retention decay S(t) = a * t^b (t in weeks, t>=1). */
export const decayPredict = (a, b, t) => a * Math.pow(Math.max(t, 1), b);


/** Standard normal CDF (Abramowitz-Stegun erf approximation). */
export function normCdf(z) {
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z / 2);
  return z >= 0 ? 0.5 * (1 + y) : 0.5 * (1 - y);
}

/**
 * Experiment readout for a two-proportion primary metric.
 * Returns absolute/relative lift, 95% CI for the difference (unpooled SE),
 * two-sided p-value, SRM check, guardrail verdicts and a ship/iterate call.
 * Decision rule (pre-committed, stated on the page):
 *  - SRM flagged            -> "invalid"  (do not read results)
 *  - any guardrail breached -> "iterate"  (fix harm before shipping)
 *  - CI entirely above 0    -> "ship"
 *  - otherwise              -> "iterate"  (inconclusive: extend or redesign)
 */
export function experimentReadout({ control, treatment, guardrails = [] }) {
  for (const arm of [control, treatment]) {
    if (!arm || arm.n <= 0 || arm.x < 0 || arm.x > arm.n) throw new RangeError("invalid arm counts");
  }
  const pC = control.x / control.n, pT = treatment.x / treatment.n;
  const lift = pT - pC;
  const se = Math.sqrt(pC * (1 - pC) / control.n + pT * (1 - pT) / treatment.n);
  const ci = { lo: lift - Z95 * se, hi: lift + Z95 * se };
  const z = se > 0 ? lift / se : 0;
  const pValue = 2 * (1 - normCdf(Math.abs(z)));
  const srm = srmCheck(control.n, treatment.n);
  const guardrailResults = guardrails.map(g => ({ ...g, pass: g.pass === true }));
  const guardrailsPass = guardrailResults.every(g => g.pass);
  let decision, decisionReason;
  if (srm.flagged) {
    decision = "invalid";
    decisionReason = "SRM flagged: the split does not look random, so the readout cannot be trusted.";
  } else if (!guardrailsPass) {
    decision = "iterate";
    decisionReason = "A guardrail was breached: fix the harm before shipping, even if the primary metric moved.";
  } else if (ci.lo > 0) {
    decision = "ship";
    decisionReason = "The whole 95% interval for the lift sits above zero and every guardrail held.";
  } else {
    decision = "iterate";
    decisionReason = "The interval includes zero: the test cannot yet tell lift from noise. Extend it or redesign.";
  }
  return {
    controlRate: pC, treatmentRate: pT, lift,
    relativeLift: pC > 0 ? lift / pC : null,
    se, ci, z, pValue, srm, guardrails: guardrailResults, guardrailsPass,
    decision, decisionReason,
  };
}

/** Expected value of an activation fix: extra activated users -> paid -> MRR. */
export function activationFixValue({ weeklySignups, upliftPts, habitRate, paidRate, arpu, weeks = 6 }) {
  const extraActivatedPerWeek = weeklySignups * upliftPts;
  const extraPaidPerWeek = extraActivatedPerWeek * habitRate * paidRate;
  return { extraActivatedPerWeek, extraPaidPerWeek, mrrByWeek6: extraPaidPerWeek * arpu * weeks };
}

export const pct = (x, dp = 1) => (x * 100).toFixed(dp) + "%";
export const inr = (x) => "₹" + Math.round(x).toLocaleString("en-IN");
export const inrShort = (x) => x >= 1e7 ? "₹" + (x/1e7).toFixed(2) + " Cr"
  : x >= 1e5 ? "₹" + (x/1e5).toFixed(2) + " L" : inr(x);
export const num = (x) => Math.round(x).toLocaleString("en-IN");
