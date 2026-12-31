-- backend/analytics.sql — the same analytics as the frontend, expressed in SQL.
-- Works on the schema in schema.sql (Postgres / Supabase example). Any product market:
-- rename channels/events and the cohort, funnel, and detector logic carries over.

-- 1) Weekly cohorts: signups, activation, paid rate, channel mix
select signup_week,
       count(*)                                                        as signups,
       avg((activated_at is not null
            and activated_at <= signup_at + interval '7 days')::int)  as activation_rate,
       avg((plan <> 'free')::int)                                      as paid_rate,
       avg((channel = 'Social / Viral')::int)                          as social_share
from users
group by signup_week
order by signup_week;

-- 2) Cohort retention triangle: % alive k weeks after signup (right-censoring aware:
--    only cohorts old enough to observe week k are included for that k)
select u.signup_week,
       k.week_k,
       count(*) filter (where u.churned_at is null
                           or u.churned_at > u.signup_week + (k.week_k * interval '7 days'))
         ::numeric / count(*)                                          as retention
from users u
cross join generate_series(0, 8) as k(week_k)
where u.signup_week + (k.week_k * interval '7 days') <= current_date
group by u.signup_week, k.week_k
order by u.signup_week, k.week_k;

-- 3) Funnel with Wilson interval bounds (activation step shown; repeat per step)
with f as (
  select count(*) as n,
         count(*) filter (where activated_at is not null
                            and activated_at <= signup_at + interval '7 days') as x
  from users
)
select n, x, x::numeric / n as p,
       -- Wilson centre/half-width, z = 1.959964 (mirrors js/analytics.js wilson())
       ((x::numeric/n + 3.841459/(2*n)) / (1 + 3.841459/n))
         - 1.959964 * sqrt((x::numeric/n)*(1-x::numeric/n)/n + 3.841459/(4*n*n)) / (1 + 3.841459/n) as ci_lo,
       ((x::numeric/n + 3.841459/(2*n)) / (1 + 3.841459/n))
         + 1.959964 * sqrt((x::numeric/n)*(1-x::numeric/n)/n + 3.841459/(4*n*n)) / (1 + 3.841459/n) as ci_hi
from f;

-- 4) Bad-cohort detector: activation z-score vs all earlier cohorts
with cohort_act as (
  select signup_week,
         avg((activated_at is not null
              and activated_at <= signup_at + interval '7 days')::int) as act
  from users group by signup_week
)
select c.signup_week, c.act,
       (c.act - avg(p.act)) / nullif(stddev_pop(p.act), 0) as activation_z
from cohort_act c
join cohort_act p on p.signup_week < c.signup_week
group by c.signup_week, c.act
having (c.act - avg(p.act)) / nullif(stddev_pop(p.act), 0) < -1.5   -- leaking cohort alarm
order by c.signup_week;

-- 5) Experiment SRM check: chi-square (1 df) of observed vs 50/50 split
select experiment_id,
       count(*) filter (where variant = 'A') as n_a,
       count(*) filter (where variant = 'B') as n_b,
       power(count(*) filter (where variant='A') - count(*)/2.0, 2) / (count(*)/2.0)
       + power(count(*) filter (where variant='B') - count(*)/2.0, 2) / (count(*)/2.0) as chi2
from experiments
group by experiment_id;
-- Flag for investigation when chi2 > 6.63 (p < 0.01): randomisation is broken.
