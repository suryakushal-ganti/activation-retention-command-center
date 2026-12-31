-- backend/schema.sql — production shape for the Activation & Retention Command Center.
-- Example backend: Supabase (Postgres) or any Postgres. Fictional/demo design only;
-- no real credentials, users, or company data. Database = single source of truth:
-- referential integrity, constraints, RLS, audit — the demo frontend uses generated
-- aggregates (js/data.js) so recruiters can open it with zero setup.

create table if not exists users (
  user_id        bigint generated always as identity primary key,
  signup_at      timestamptz not null,
  signup_week    date not null,               -- Monday of signup week (cohort key)
  channel        text not null check (channel in
                   ('Organic Search','Paid Search','Partner / Referral','Social / Viral')),
  plan           text not null default 'free' check (plan in ('free','pro','team')),
  activated_at   timestamptz,                 -- first-value event; null = never activated
  first_value_at timestamptz,
  churned_at     timestamptz,
  mrr_inr        integer not null default 0 check (mrr_inr >= 0),
  constraint activation_after_signup check (activated_at is null or activated_at >= signup_at),
  constraint churn_after_signup      check (churned_at  is null or churned_at  >= signup_at),
  constraint paid_has_mrr            check (plan = 'free' or mrr_inr > 0)
);
create index if not exists idx_users_cohort  on users (signup_week, channel);
create index if not exists idx_users_signup  on users (signup_at);

create table if not exists events (
  event_id   bigint generated always as identity primary key,
  user_id    bigint not null references users(user_id) on delete cascade,
  event      text not null,                   -- signup | first_value | active_day | paid | churned
  ts         timestamptz not null,
  properties jsonb not null default '{}'::jsonb
);
create index if not exists idx_events_user_ts on events (user_id, ts);
create index if not exists idx_events_name_ts on events (event, ts);

create table if not exists subscriptions (
  subscription_id bigint generated always as identity primary key,
  user_id    bigint not null references users(user_id) on delete cascade,
  started_at timestamptz not null,
  churned_at timestamptz,
  mrr_inr    integer not null check (mrr_inr > 0),
  constraint sub_churn_after_start check (churned_at is null or churned_at >= started_at)
);

create table if not exists experiments (
  experiment_id text not null,
  variant       text not null check (variant in ('A','B')),
  user_id       bigint not null references users(user_id) on delete cascade,
  assigned_at   timestamptz not null default now(),
  converted     boolean not null default false,
  primary key (experiment_id, user_id)        -- one assignment per user per experiment
);

create table if not exists forecast_log (      -- audit trail: every forecast change, who/when/why
  logged_at   timestamptz not null default now(),
  horizon_w   integer not null,
  mrr_flat    integer not null,
  mrr_fixed   integer not null,
  changed_by  text not null,
  reason      text not null
);

-- Row Level Security (Supabase example): analytics reads via service role / read-only
-- role only; no anon access to user-level rows. Aggregates are published, not raw users.
alter table users enable row level security;
alter table events enable row level security;
-- create policy "analytics read" on users for select to analytics_ro using (true);
