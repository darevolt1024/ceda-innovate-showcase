-- CEDA Innovate: core schema
-- All business rules live in the database (RLS, transition_idea(), receipts, pathway engine, audit).
-- See docs/build-spec-v2.md sections 1-4.

-- CEDA Innovate lives in its own schema, `ceda`, so it can share a Supabase project
-- with other apps without touching their tables, policies or functions.
create schema if not exists ceda;
grant usage on schema ceda to anon, authenticated, service_role;
alter default privileges in schema ceda grant all on tables to anon, authenticated, service_role;
alter default privileges in schema ceda grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema ceda grant execute on functions to authenticated, service_role;

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------------
-- Settings
-- ---------------------------------------------------------------------------
create table ceda.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
comment on table ceda.app_settings is 'Admin-editable switches: require_staff_mfa, chat_always_open, theme.';

-- ---------------------------------------------------------------------------
-- People and roles
-- ---------------------------------------------------------------------------
create table ceda.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  process_owner_id uuid,
  is_sample boolean not null default true
);

create table ceda.branches (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  is_sample boolean not null default true
);

create table ceda.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text,
  phone text,
  is_staff boolean not null default false,
  staff_verified_at timestamptz,
  department_id uuid references ceda.departments(id),
  branch_id uuid references ceda.branches(id),
  ai_opt_in boolean not null default true,
  locale text not null default 'en' check (locale in ('en','tn')),
  created_at timestamptz not null default now()
);
alter table ceda.departments
  add constraint departments_process_owner_fk foreign key (process_owner_id) references ceda.profiles(id) on delete set null;

create table ceda.roles (
  key text primary key,
  label text not null,
  is_staff_role boolean not null default true,
  description text
);

create table ceda.user_roles (
  user_id uuid not null references ceda.profiles(id) on delete cascade,
  role_key text not null references ceda.roles(key),
  granted_by uuid references ceda.profiles(id),
  granted_at timestamptz not null default now(),
  primary key (user_id, role_key)
);

-- ---------------------------------------------------------------------------
-- Tracks, challenges, CEDA reference data
-- ---------------------------------------------------------------------------
create table ceda.tracks (
  key text primary key,
  label text not null,
  tagline text not null,
  measures jsonb not null default '[]'
);

create table ceda.challenges (
  id uuid primary key default gen_random_uuid(),
  track_key text not null references ceda.tracks(key),
  title text not null,
  problem text not null,
  priority_link text,
  owner_department_id uuid references ceda.departments(id),
  success_measure text,
  opens_at timestamptz not null default now(),
  closes_at timestamptz not null,
  status text not null default 'draft' check (status in ('draft','published','closed')),
  criteria_weights jsonb,
  created_at timestamptz not null default now()
);

create table ceda.ceda_products (
  key text primary key,
  name text not null,
  description text not null,
  size_band_min numeric,
  size_band_max numeric,
  source_url text not null,
  verified_on date not null
);

-- ---------------------------------------------------------------------------
-- Workflow configuration
-- ---------------------------------------------------------------------------
create table ceda.stages (
  key text primary key,
  label text not null,
  public_label text not null,
  position int not null,
  is_terminal boolean not null default false
);

create table ceda.stage_transitions (
  id serial primary key,
  track_key text references ceda.tracks(key), -- null = both tracks
  from_stage text not null references ceda.stages(key),
  to_stage text not null references ceda.stages(key),
  actor text not null check (actor in ('owner','admin','committee','process_owner','system')),
  unique (track_key, from_stage, to_stage, actor)
);

-- ---------------------------------------------------------------------------
-- Admin content
-- ---------------------------------------------------------------------------
create table ceda.form_fields (
  id uuid primary key default gen_random_uuid(),
  track_key text not null references ceda.tracks(key),
  step int not null check (step between 1 and 6),
  key text not null,
  label text not null,
  help text,
  kind text not null check (kind in ('text','textarea','number','select','boolean','money','percent')),
  options jsonb,
  required boolean not null default true,
  position int not null default 0,
  active boolean not null default true,
  unique (track_key, key)
);

create table ceda.required_documents (
  id uuid primary key default gen_random_uuid(),
  track_key text not null references ceda.tracks(key),
  label text not null,
  help text,
  required boolean not null default false,
  position int not null default 0,
  active boolean not null default true
);

create table ceda.cms_pages (
  slug text primary key,
  title text not null,
  body_md text not null default '',
  published boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid references ceda.profiles(id)
);

create table ceda.faqs (
  id uuid primary key default gen_random_uuid(),
  category text not null default 'General',
  question text not null,
  answer_md text not null,
  position int not null default 0,
  published boolean not null default true
);

create table ceda.regulators (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  abbreviation text,
  remit text not null,
  phone text,
  email text,
  website text,
  position int not null default 0
);

create table ceda.support_sla (
  id uuid primary key default gen_random_uuid(),
  severity text not null,
  example text not null,
  first_response text not null,
  resolution_target text not null,
  position int not null default 0
);

-- ---------------------------------------------------------------------------
-- Ideas
-- ---------------------------------------------------------------------------
create sequence ceda.idea_ref_seq start 101;

create table ceda.ideas (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique default ('CEDA-IN-2026-' || lpad(nextval('ceda.idea_ref_seq')::text, 4, '0')),
  track_key text not null references ceda.tracks(key),
  challenge_id uuid references ceda.challenges(id),
  owner_id uuid references ceda.profiles(id), -- null while an assisted idea is unclaimed
  submitted_by uuid not null references ceda.profiles(id),
  is_assisted boolean not null default false,
  department_id uuid references ceda.departments(id),
  title text not null default '',
  summary text not null default '',
  answers jsonb not null default '{}',
  is_business boolean,
  business_stage text check (business_stage in ('idea','startup','existing')),
  citizen_ownership_pct numeric check (citizen_ownership_pct between 0 and 100),
  funding_needed numeric check (funding_needed >= 0),
  collateral_shortfall boolean not null default false,
  wants_equity boolean not null default false,
  ai_opt_in boolean not null default true,
  stage_key text not null default 'draft' references ceda.stages(key),
  current_version int not null default 0,
  info_loops int not null default 0,
  stage_entered_at timestamptz not null default now(),
  submitted_at timestamptz,
  published_award boolean not null default false,
  award_consent boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index ideas_owner_idx on ceda.ideas(owner_id);
create index ideas_stage_idx on ceda.ideas(stage_key);
create index ideas_trgm_idx on ceda.ideas using gin ((title || ' ' || summary) extensions.gin_trgm_ops);

create table ceda.idea_versions (
  idea_id uuid not null references ceda.ideas(id) on delete cascade,
  version_no int not null,
  title text not null,
  summary text not null,
  answers jsonb not null,
  facts jsonb not null,
  created_by uuid references ceda.profiles(id),
  created_at timestamptz not null default now(),
  primary key (idea_id, version_no)
);

create table ceda.idea_receipts (
  id text primary key,
  idea_id uuid not null references ceda.ideas(id) on delete cascade,
  version_no int not null,
  owner_id uuid references ceda.profiles(id),
  sha256 text not null,
  canonical_payload jsonb not null,
  issued_at timestamptz not null,
  unique (idea_id, version_no)
);
create sequence ceda.receipt_seq start 101;

create table ceda.attachments (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references ceda.ideas(id) on delete cascade,
  uploaded_by uuid not null references ceda.profiles(id),
  required_document_id uuid references ceda.required_documents(id),
  filename text not null,
  mime text not null,
  size_bytes int not null check (size_bytes <= 10485760),
  storage_path text not null,
  sha256 text,
  scan_status text not null default 'pending' check (scan_status in ('pending','clean','rejected')),
  scan_reason text,
  created_at timestamptz not null default now()
);

create table ceda.stage_history (
  id bigserial primary key,
  idea_id uuid not null references ceda.ideas(id) on delete cascade,
  from_stage text,
  to_stage text not null,
  actor_id uuid references ceda.profiles(id),
  note text,
  created_at timestamptz not null default now()
);
create index stage_history_idea_idx on ceda.stage_history(idea_id, created_at);

-- Secure innovator <-> CEDA thread per idea
create table ceda.idea_messages (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references ceda.ideas(id) on delete cascade,
  author_id uuid not null references ceda.profiles(id),
  from_ceda boolean not null,
  kind text not null default 'message' check (kind in ('message','info_request','resubmission_note')),
  body text not null check (length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Evaluation
-- ---------------------------------------------------------------------------
create table ceda.criteria (
  key text primary key,
  label text not null,
  description text not null,
  weight numeric not null check (weight >= 0),
  position int not null,
  active boolean not null default true
);

create table ceda.assignments (
  idea_id uuid not null references ceda.ideas(id) on delete cascade,
  evaluator_id uuid not null references ceda.profiles(id),
  assigned_by uuid references ceda.profiles(id),
  coi_status text not null default 'pending' check (coi_status in ('pending','none','declared')),
  coi_note text,
  coi_declared_at timestamptz,
  submitted_at timestamptz,
  overall_comment text,
  created_at timestamptz not null default now(),
  primary key (idea_id, evaluator_id)
);

create table ceda.scores (
  idea_id uuid not null,
  evaluator_id uuid not null,
  criterion_key text not null references ceda.criteria(key),
  score int not null check (score between 1 and 5),
  comment text,
  updated_at timestamptz not null default now(),
  primary key (idea_id, evaluator_id, criterion_key),
  foreign key (idea_id, evaluator_id) references ceda.assignments(idea_id, evaluator_id) on delete cascade
);

create table ceda.decline_reasons (
  code text primary key,
  label text not null,
  suggested_next_step text not null,
  needs_public_source boolean not null default false,
  active boolean not null default true
);

create table ceda.decisions (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references ceda.ideas(id) on delete cascade,
  outcome text not null check (outcome in ('approve','decline','more_info')),
  rationale text not null check (length(rationale) >= 10),
  suggested_next_step text,
  public_source text,
  decided_by uuid not null references ceda.profiles(id),
  created_at timestamptz not null default now()
);

create table ceda.decision_reasons (
  decision_id uuid not null references ceda.decisions(id) on delete cascade,
  reason_code text not null references ceda.decline_reasons(code),
  primary key (decision_id, reason_code)
);

create table ceda.appeals (
  id uuid primary key default gen_random_uuid(),
  decision_id uuid not null unique references ceda.decisions(id),
  idea_id uuid not null references ceda.ideas(id) on delete cascade,
  requested_by uuid not null references ceda.profiles(id),
  grounds_type text not null check (grounds_type in ('new_information','process_not_followed')),
  grounds_text text not null check (length(grounds_text) >= 20),
  requested_at timestamptz not null default now(),
  deadline_at timestamptz not null,
  reviewer_id uuid references ceda.profiles(id),
  outcome text check (outcome in ('upheld','overturned','re_evaluate')),
  outcome_reason text,
  decided_at timestamptz,
  constraint appeal_in_window check (requested_at <= deadline_at)
);

-- ---------------------------------------------------------------------------
-- Pathways
-- ---------------------------------------------------------------------------
create table ceda.pathway_rules (
  id uuid primary key default gen_random_uuid(),
  priority int not null,
  kind text not null default 'primary' check (kind in ('primary','added')),
  track_key text references ceda.tracks(key),
  conditions jsonb not null default '{}',
  route_key text not null,
  route_label text not null,
  explanation text not null,
  active boolean not null default true
);
comment on column ceda.pathway_rules.conditions is
  'Keys (all optional, all must hold): is_business bool, business_stage text[], funding_min numeric, funding_max numeric, collateral_shortfall bool, wants_equity bool, challenge_priority text, needs_finance bool';

create table ceda.pathways (
  idea_id uuid primary key references ceda.ideas(id) on delete cascade,
  recommended_route text not null,
  recommended_label text not null,
  recommended_added jsonb not null default '[]',
  rule_ids uuid[] not null default '{}',
  explanations jsonb not null default '[]',
  confirmed_route text,
  confirmed_label text,
  confirmed_added jsonb,
  override_reason text,
  confirmed_by uuid references ceda.profiles(id),
  confirmed_at timestamptz,
  handoff_status text not null default 'not_started' check (handoff_status in ('not_started','summary_ready','handed_off','acknowledged')),
  handoff_payload jsonb,
  pilot_branch_id uuid references ceda.branches(id),
  process_owner_id uuid references ceda.profiles(id),
  pilot_start date,
  pilot_baseline text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Impact
-- ---------------------------------------------------------------------------
create table ceda.kpis (
  key text primary key,
  track_key text not null references ceda.tracks(key),
  label text not null,
  unit text not null check (unit in ('hours','BWP','jobs','%','days','people')),
  direction text not null check (direction in ('up','down'))
);

create table ceda.impact_milestones (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references ceda.ideas(id) on delete cascade,
  kpi_key text not null references ceda.kpis(key),
  baseline numeric,
  target numeric,
  actual numeric,
  as_of date not null default current_date,
  note text,
  recorded_by uuid not null references ceda.profiles(id),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Branch-assisted consent
-- ---------------------------------------------------------------------------
create table ceda.assisted_consents (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null unique references ceda.ideas(id) on delete cascade,
  citizen_name text not null,
  citizen_email text not null,
  officer_id uuid not null references ceda.profiles(id),
  branch_id uuid references ceda.branches(id),
  method text not null check (method in ('email_otp','signed_form')),
  consent_text_version text not null,
  ai_consent boolean not null default false,
  otp_hash text,
  otp_expires_at timestamptz,
  otp_verified_at timestamptz,
  form_attachment_id uuid references ceda.attachments(id),
  claim_token_hash text,
  captured_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  claimed_by_user_id uuid references ceda.profiles(id),
  claimed_at timestamptz
);

-- ---------------------------------------------------------------------------
-- Notifications and alerts
-- ---------------------------------------------------------------------------
create table ceda.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references ceda.profiles(id) on delete cascade,
  idea_id uuid references ceda.ideas(id) on delete cascade,
  kind text not null,
  title text not null,
  body text not null default '',
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on ceda.notifications(user_id, created_at desc);

create table ceda.subscriptions (
  user_id uuid primary key references ceda.profiles(id) on delete cascade,
  email_status_updates boolean not null default true,
  email_new_challenges boolean not null default false,
  updated_at timestamptz not null default now()
);

create table ceda.email_outbox (
  id bigserial primary key,
  user_id uuid references ceda.profiles(id) on delete cascade,
  to_email text not null,
  template text not null,
  payload jsonb not null default '{}', -- references only, never idea content
  status text not null default 'queued' check (status in ('queued','sent','failed','skipped')),
  attempts int not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

-- ---------------------------------------------------------------------------
-- Live chat
-- ---------------------------------------------------------------------------
create table ceda.business_hours (
  dow int primary key check (dow between 0 and 6), -- 0 = Sunday
  opens time,
  closes time
);

create table ceda.holidays (
  day date primary key,
  name text not null,
  confirmed boolean not null default false
);

create table ceda.chat_agents (
  user_id uuid primary key references ceda.profiles(id) on delete cascade,
  max_concurrent int not null default 3 check (max_concurrent between 1 and 10),
  is_online boolean not null default false,
  last_seen_at timestamptz
);

create table ceda.conversations (
  id uuid primary key default gen_random_uuid(),
  visitor_id uuid not null references auth.users(id) on delete cascade,
  visitor_name text,
  topic text not null default 'general' check (topic in ('general','submission','evaluation','technical')),
  status text not null default 'queued' check (status in ('queued','active','closed','ticket')),
  agent_id uuid references ceda.profiles(id),
  opened_at timestamptz not null default now(),
  accepted_at timestamptz,
  closed_at timestamptz,
  rating int check (rating between 1 and 5),
  ticket_email text,
  ticket_message text
);
create index conversations_status_idx on ceda.conversations(status, opened_at);

create table ceda.chat_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references ceda.conversations(id) on delete cascade,
  sender_id uuid references auth.users(id),
  sender_kind text not null check (sender_kind in ('visitor','agent','system','assistant')),
  body text not null check (length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index chat_messages_conv_idx on ceda.chat_messages(conversation_id, created_at);

-- ---------------------------------------------------------------------------
-- Data protection
-- ---------------------------------------------------------------------------
create table ceda.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references ceda.profiles(id) on delete cascade,
  purpose text not null check (purpose in ('terms','privacy','ai_processing','award_publication')),
  version text not null,
  granted boolean not null,
  created_at timestamptz not null default now()
);

create table ceda.dsr_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references ceda.profiles(id) on delete cascade,
  kind text not null check (kind in ('export','deletion')),
  status text not null default 'open' check (status in ('open','done','rejected')),
  note text,
  created_at timestamptz not null default now(),
  closed_at timestamptz
);

-- ---------------------------------------------------------------------------
-- AI
-- ---------------------------------------------------------------------------
create table ceda.ai_feature_flags (
  key text primary key,
  label text not null,
  enabled boolean not null default true,
  updated_by uuid references ceda.profiles(id),
  updated_at timestamptz not null default now()
);

create table ceda.ai_usage_log (
  id bigserial primary key,
  feature text not null,
  model text not null,
  user_id uuid references ceda.profiles(id),
  idea_id uuid references ceda.ideas(id) on delete set null,
  input_sha256 text,
  input_tokens int,
  output_tokens int,
  latency_ms int,
  redactions int not null default 0,
  outcome text not null,
  created_at timestamptz not null default now()
);

create table ceda.idea_ai_briefs (
  idea_id uuid not null references ceda.ideas(id) on delete cascade,
  version_no int not null,
  brief jsonb not null,
  quotes_dropped int not null default 0,
  model text not null,
  created_at timestamptz not null default now(),
  primary key (idea_id, version_no)
);

-- ---------------------------------------------------------------------------
-- Audit (append-only)
-- ---------------------------------------------------------------------------
create table ceda.audit_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  actor_id uuid,
  action text not null,
  table_name text,
  row_id text,
  idea_id uuid,
  old_data jsonb,
  new_data jsonb
);
create index audit_log_at_idx on ceda.audit_log(at desc);
create index audit_log_idea_idx on ceda.audit_log(idea_id);
