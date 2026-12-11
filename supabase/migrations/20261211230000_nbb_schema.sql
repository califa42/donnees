-- NBB (Centrale des bilans) annual accounts: raw deposits, normalized deposits,
-- rubrics, mandates, participations, shareholders, ingestion log, code lookup.
-- Source of the design: docs/DATA_SOURCES_NBB.md, section 5.
--
-- DRAFT. Not applied anywhere yet.
--
-- Access model: everything lives in the private schema "nbb", which the Data API
-- does not expose (supabase/config.toml: [api] schemas = ["public"]). Like the
-- billing tables, it is read and written by the server database connection only:
-- row-level security is on, there are no client policies, and anon/authenticated
-- have no privileges. On a hosted project, never add "nbb" to the exposed schemas.

create schema nbb;
revoke all on schema nbb from public, anon, authenticated;
alter default privileges in schema nbb revoke all on tables from public, anon, authenticated;
alter default privileges in schema nbb revoke all on sequences from public, anon, authenticated;

-- One row per deposit, as received. Replayable source for the normalization step.
-- Storage can hold the JSON instead: leave the jsonb columns null and set storage_path.
create table nbb.deposit_raw (
  reference_number text primary key,
  enterprise_number text not null check (enterprise_number ~ '^[0-9]{10}$'),
  deposit_date date,
  reference_json jsonb,
  accounting_json jsonb,
  storage_path text,
  source text not null check (source in ('extracts', 'archive', 'query')),
  fetched_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending', 'normalized', 'failed')),
  normalized_version integer,
  error text,
  check (accounting_json is not null or storage_path is not null or status = 'pending')
);
create index deposit_raw_status_idx on nbb.deposit_raw (status) where status <> 'normalized';

-- One row per deposit. A correction is its own deposit with deposit_type = 'Correction'.
create table nbb.deposit (
  reference_number text primary key references nbb.deposit_raw (reference_number) on delete cascade,
  enterprise_number text not null check (enterprise_number ~ '^[0-9]{10}$'),
  enterprise_name text,
  deposit_date date,
  exercise_start date,
  exercise_end date,
  model_type text,
  deposit_type text not null check (deposit_type in ('Initial', 'Correction')),
  nace_code text,
  legal_form_code text,
  general_assembly_date date
);
create index deposit_enterprise_idx on nbb.deposit (enterprise_number, exercise_end desc);
create index deposit_nace_idx on nbb.deposit (nace_code);

-- One row per published rubric and period. A rubric that was not published has no
-- row: absent means not published, never zero.
-- period: N = the deposit's financial year, NM1 = the previous one.
create table nbb.rubric (
  reference_number text not null references nbb.deposit (reference_number) on delete cascade,
  code text not null,
  period text not null check (period in ('N', 'NM1')),
  value numeric not null,
  data_type text,
  primary key (reference_number, code, period)
);

-- Mandates, participations and shareholders. Only the top-level JSON structure is
-- documented so far, so each row keeps its JSON object as received. Promote fields to
-- columns once real deposits have been reviewed.
create table nbb.mandate_legal (
  reference_number text not null references nbb.deposit (reference_number) on delete cascade,
  position integer not null,
  entity jsonb,
  mandates jsonb,
  representatives jsonb,
  primary key (reference_number, position)
);

-- Natural persons (names, private addresses): personal data under the GDPR.
-- Server access only; do not copy these rows to other tables, logs or analytics.
create table nbb.mandate_natural (
  reference_number text not null references nbb.deposit (reference_number) on delete cascade,
  position integer not null,
  person jsonb,
  profession jsonb,
  mandates jsonb,
  primary key (reference_number, position)
);

create table nbb.participation (
  reference_number text not null references nbb.deposit (reference_number) on delete cascade,
  position integer not null,
  payload jsonb not null,
  primary key (reference_number, position)
);

create table nbb.shareholder (
  reference_number text not null references nbb.deposit (reference_number) on delete cascade,
  kind text not null check (kind in ('entity', 'individual')),
  position integer not null,
  payload jsonb not null,
  primary key (reference_number, kind, position)
);

-- One row per day and product, to detect a missed day before the 30-day window closes.
create table nbb.ingestion_log (
  day date not null,
  product text not null check (product in ('extracts', 'archive', 'query')),
  status text not null check (status in ('ok', 'partial', 'missing', 'failed')),
  file_received boolean not null default false,
  deposit_count integer not null default 0,
  error_count integer not null default 0,
  errors text,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  primary key (day, product)
);

-- Prefixed codes (pcd:m, cty:m, lgf:m, fct:m, nmt:m, atc:m, met:) kept raw elsewhere.
create table nbb.code_lookup (
  prefix text not null,
  code text not null,
  label_fr text,
  label_nl text,
  primary key (prefix, code)
);

alter table nbb.deposit_raw enable row level security;
alter table nbb.deposit enable row level security;
alter table nbb.rubric enable row level security;
alter table nbb.mandate_legal enable row level security;
alter table nbb.mandate_natural enable row level security;
alter table nbb.participation enable row level security;
alter table nbb.shareholder enable row level security;
alter table nbb.ingestion_log enable row level security;
alter table nbb.code_lookup enable row level security;

revoke all on all tables in schema nbb from public, anon, authenticated;
revoke all on all sequences in schema nbb from public, anon, authenticated;
-- No client policies: application services access these tables through the server database connection.
