# Method defence — 2-minute spoken script

Plain English, about 280 words. At a normal speaking pace this takes roughly
two minutes. Practise it out loud once; do not read it word for word in the room.

---

"Signups lie, so I built a system that asks a harder question: are the new
users actually becoming customers?

The data is fictional and seeded, so anyone can reproduce every number. There
are about sixteen thousand eight hundred signups over twelve weekly cohorts.
Signups grew sixteen percent, which looks like good news. But activation —
reaching first value within seven days — fell from forty-eight percent to
forty-three percent.

The important part is proving why. I split that drop into two pieces: did each
channel get worse, or did the mix of channels change? About ninety-four
percent of the drop is mix-shift. Low-intent social traffic grew from eighteen
percent to forty-four percent of signups, and it activates at twenty-three
percent, against fifty-nine percent for organic search. So this is not the
product decaying. It is a targeting and onboarding problem.

Then I price the problem. If activation stays flat, the cumulative revenue gap
over six weeks is about four point five lakh rupees, compared with a six-point
activation fix. That number has stated caveats — it is for ranking actions,
not for finance to budget on.

Finally, I do not just recommend a test, I size it. The Experiment Lab
calculates the sample size, checks the split is truly random with an SRM test,
and warns against peeking at results every day. There is also a fictional
readout preview: lift with its uncertainty range in plain words, guardrails,
and a ship-or-iterate decision made by a rule written before the test starts.

Every formula is on the Method page, the analytics are unit-tested, and the
retention curves use Kaplan–Meier so users we simply have not observed yet are
never counted as churned. That is the whole point: a decision a product
manager can defend, not a chart gallery."

---

## If they push further (one line each)

- **Why Wilson intervals?** "They stay honest for small samples and extreme
  percentages, where the simple plus-or-minus formula breaks."
- **Why Kaplan–Meier?** "New cohorts have not lived long enough to churn at
  day ninety. Censoring handles that instead of faking a drop."
- **What would break first with real data?** "Definitions. Activation window,
  channel attribution, and identity stitching decide whether any of this is
  trustworthy — the formulas are the easy part."
- **Why ship if the lift is below the six-point target?** "Six points was the
  minimum effect the test was sized to detect, not the ship bar. The ship rule,
  written in advance, was: interval entirely above zero, random split, and
  every guardrail held."
