// Import NBB (Centrale des bilans) deposits into the local nbb schema.
//
//   bun scripts/nbb-import.ts --day 2026-12-10            one day of Extracts (references + accounts)
//   bun scripts/nbb-import.ts --company BE0869.703.978    every deposit of one company (Query)
//   add --dry-run to download and parse without writing to the database
//
// Reads NBB_BASE_URL, NBB_KEY_EXTRACTS, NBB_KEY_AUTHENTIC and DATABASE_URL from
// .env.local (Bun loads it). Keys are never printed. Refuses a non-local database
// unless --allow-remote is given.
//
// Not imported yet: mandates, participations and shareholders. They stay inside
// nbb.deposit_raw.accounting_json until the GDPR handling of natural persons is decided.
import { unzipSync, strFromU8 } from 'fflate';
import postgres from 'postgres';

const NORMALIZE_VERSION = 1;
// JSON accounting data exists only for XBRL deposits from this date (docs/DATA_SOURCES_NBB.md).
const JSON_FROM = '2022-04-04';

type Json = Record<string, unknown>;
type Raw = {
  reference: string;
  enterprise: string;
  depositDate: string | null;
  referenceJson: Json | null;
  accountingJson: Json | null;
};

const args = process.argv.slice(2);
const opt = (name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const dryRun = args.includes('--dry-run');
const day = opt('--day');
const company = opt('--company');
if (!!day === !!company) {
  console.error(
    'Usage: bun scripts/nbb-import.ts (--day YYYY-MM-DD | --company <enterprise number>) [--dry-run]',
  );
  process.exit(1);
}
if (day && !/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error('--day must be YYYY-MM-DD');

const base = process.env.NBB_BASE_URL || 'https://ws.cbso.nbb.be';

// Query returns PascalCase keys, Extracts camelCase: read either.
function field<T = unknown>(o: Json | null | undefined, name: string): T | undefined {
  if (!o) return undefined;
  const camel = name[0].toLowerCase() + name.slice(1);
  const pascal = name[0].toUpperCase() + name.slice(1);
  return (o[pascal] ?? o[camel]) as T | undefined;
}
const text = (v: unknown) => (v === undefined || v === null || v === '' ? null : String(v));
const enterpriseNumber = (v: string) => {
  const digits = v.replace(/\D/g, '');
  const n = digits.length === 9 ? '0' + digits : digits;
  if (!/^\d{10}$/.test(n)) throw new Error(`Not an enterprise number: ${v}`);
  return n;
};

async function nbb(path: string, key: string | undefined, accept: string) {
  if (!key) throw new Error(`Missing API key for ${path}`);
  const res = await fetch(base + path, {
    headers: {
      'NBB-CBSO-Subscription-Key': key,
      'X-Request-Id': crypto.randomUUID(),
      Accept: accept,
    },
  });
  return res;
}
async function nbbOk(path: string, key: string | undefined, accept: string) {
  const res = await nbb(path, key, accept);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
  return res;
}
const unzipJson = (buf: ArrayBuffer) => {
  const files = unzipSync(new Uint8Array(buf));
  return Object.entries(files)
    .filter(([name]) => name.endsWith('.json'))
    .map(([name, bytes]) => ({ name, json: JSON.parse(strFromU8(bytes)) as Json }));
};
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fromExtracts(date: string): Promise<Raw[]> {
  const key = process.env.NBB_KEY_EXTRACTS;
  const refs = unzipJson(
    await (await nbbOk(`/extracts/batch/${date}/references`, key, 'application/x.zip+json')).arrayBuffer(),
  );
  const accounts = unzipJson(
    await (
      await nbbOk(`/extracts/batch/${date}/accountingData`, key, 'application/x.zip+jsonxbrl')
    ).arrayBuffer(),
  );
  const byRef = new Map<string, Raw>();
  for (const { json } of refs) {
    const reference = String(field(json, 'ReferenceNumber'));
    byRef.set(reference, {
      reference,
      enterprise: enterpriseNumber(String(field(json, 'EnterpriseNumber'))),
      depositDate: text(field(json, 'DepositDate')),
      referenceJson: json,
      accountingJson: null,
    });
  }
  for (const { name, json } of accounts) {
    const reference = String(field(json, 'ReferenceNumber') ?? name.replace(/\.json$/, ''));
    const raw = byRef.get(reference);
    if (raw) raw.accountingJson = json;
    else console.warn(`Accounts without a reference in the same batch, skipped: ${reference}`);
  }
  return [...byRef.values()];
}

async function fromQuery(enterprise: string): Promise<Raw[]> {
  const key = process.env.NBB_KEY_AUTHENTIC;
  const list = (await (
    await nbbOk(`/authentic/legalEntity/${enterprise}/references`, key, 'application/json')
  ).json()) as Json[];
  const out: Raw[] = [];
  for (const ref of list) {
    const reference = String(field(ref, 'ReferenceNumber'));
    const depositDate = text(field(ref, 'DepositDate'));
    let accountingJson: Json | null = null;
    if (depositDate && depositDate >= JSON_FROM) {
      await pause(300);
      const res = await nbb(
        `/authentic/deposit/${reference}/accountingData`,
        key,
        'application/x.jsonxbrl',
      );
      if (res.ok) accountingJson = (await res.json()) as Json;
      else console.warn(`${reference}: no JSON accounts (HTTP ${res.status})`);
    }
    out.push({ reference, enterprise, depositDate, referenceJson: ref, accountingJson });
  }
  return out;
}

type Rubric = { code: string; period: string; value: string; data_type: string | null };
function rubrics(accounting: Json | null) {
  const seen = new Map<string, Rubric>();
  const issues: string[] = [];
  for (const r of field<Json[]>(accounting, 'Rubrics') ?? []) {
    const code = text(field(r, 'Code'));
    const period = text(field(r, 'Period'));
    const value = text(field(r, 'Value'));
    if (!code || !period || value === null) continue;
    if (period !== 'N' && period !== 'NM1') {
      issues.push(`period ${period} for ${code}`);
      continue;
    }
    // NBB sometimes writes "-9107." or ".19"; both are valid numeric values.
    if (!/^-?(\d+\.?\d*|\.\d+)$/.test(value)) {
      issues.push(`non-numeric ${code}=${value}`);
      continue;
    }
    const k = `${code}|${period}`;
    const prev = seen.get(k);
    if (prev) {
      if (prev.value !== value) issues.push(`duplicate ${k} (${prev.value} vs ${value})`);
      continue;
    }
    seen.set(k, { code, period, value, data_type: text(field(r, 'DataType')) });
  }
  return { rows: [...seen.values()], issues };
}

function databaseUrl() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  const host = new URL(url).hostname;
  if (!['127.0.0.1', 'localhost', '::1'].includes(host) && !args.includes('--allow-remote'))
    throw new Error(`Refusing to write to non-local database host ${host}. Pass --allow-remote to override.`);
  return url;
}

const source = day ? 'extracts' : 'query';
const logDay = day ?? new Date().toISOString().slice(0, 10);
const started = new Date();
const target = day ?? enterpriseNumber(company!);
console.log(`Downloading ${day ? `Extracts for ${day}` : `deposits of ${target}`}...`);
const deposits = day ? await fromExtracts(day) : await fromQuery(target);
const withJson = deposits.filter((d) => d.accountingJson).length;
console.log(`${deposits.length} deposits, ${withJson} with JSON accounts.`);

if (dryRun) {
  let count = 0;
  const issues: string[] = [];
  for (const d of deposits) {
    const r = rubrics(d.accountingJson);
    count += r.rows.length;
    issues.push(...r.issues.map((i) => `${d.reference}: ${i}`));
  }
  console.log(`Dry run: ${count} rubric rows parsed, ${issues.length} issues.`);
  issues.slice(0, 10).forEach((i) => console.log('  ' + i));
  process.exit(0);
}

const sql = postgres(databaseUrl(), { max: 1, prepare: false, onnotice: () => {} });
let normalized = 0;
let rubricRows = 0;
const errors: string[] = [];
try {
  for (const d of deposits) {
    try {
      await sql.begin(async (tx) => {
        await tx`
          insert into nbb.deposit_raw
            (reference_number, enterprise_number, deposit_date, reference_json, accounting_json, source, status)
          values (${d.reference}, ${d.enterprise}, ${d.depositDate},
                  ${d.referenceJson ? tx.json(d.referenceJson as never) : null},
                  ${d.accountingJson ? tx.json(d.accountingJson as never) : null},
                  ${source}, 'pending')
          on conflict (reference_number) do update set
            reference_json = coalesce(excluded.reference_json, nbb.deposit_raw.reference_json),
            accounting_json = coalesce(excluded.accounting_json, nbb.deposit_raw.accounting_json),
            deposit_date = coalesce(excluded.deposit_date, nbb.deposit_raw.deposit_date),
            fetched_at = now(), status = 'pending', error = null`;
        const ref = d.referenceJson;
        const ex = field<Json>(ref, 'ExerciseDates');
        const depositType = text(field(ref, 'DepositType')) ?? 'Initial';
        await tx`
          insert into nbb.deposit (reference_number, enterprise_number, enterprise_name, deposit_date,
            exercise_start, exercise_end, model_type, deposit_type, nace_code, legal_form_code, general_assembly_date)
          values (${d.reference}, ${d.enterprise},
            ${text(field(ref, 'EnterpriseName')) ?? text(field(d.accountingJson, 'EnterpriseName'))},
            ${d.depositDate}, ${text(field(ex, 'StartDate'))}, ${text(field(ex, 'EndDate'))},
            ${text(field(ref, 'ModelType'))}, ${depositType}, ${text(field(ref, 'ActivityCode'))},
            ${text(field(ref, 'LegalForm'))}, ${text(field(ref, 'GeneralAssemblyDate'))})
          on conflict (reference_number) do update set
            enterprise_name = excluded.enterprise_name, deposit_date = excluded.deposit_date,
            exercise_start = excluded.exercise_start, exercise_end = excluded.exercise_end,
            model_type = excluded.model_type, deposit_type = excluded.deposit_type,
            nace_code = excluded.nace_code, legal_form_code = excluded.legal_form_code,
            general_assembly_date = excluded.general_assembly_date`;
        const r = rubrics(d.accountingJson);
        await tx`delete from nbb.rubric where reference_number = ${d.reference}`;
        if (r.rows.length)
          await tx`insert into nbb.rubric ${tx(
            r.rows.map((x) => ({ reference_number: d.reference, ...x })),
            'reference_number',
            'code',
            'period',
            'value',
            'data_type',
          )}`;
        await tx`
          update nbb.deposit_raw set status = 'normalized', normalized_version = ${NORMALIZE_VERSION},
            error = ${r.issues.length ? r.issues.slice(0, 20).join('; ') : null}
          where reference_number = ${d.reference}`;
        rubricRows += r.rows.length;
        if (r.issues.length) errors.push(`${d.reference}: ${r.issues.length} rubric issues`);
      });
      normalized++;
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      errors.push(`${d.reference}: ${message}`);
      await sql`update nbb.deposit_raw set status = 'failed', error = ${message}
                where reference_number = ${d.reference}`.catch(() => {});
    }
  }
  const status = errors.some((e) => !e.includes('rubric issues'))
    ? normalized
      ? 'partial'
      : 'failed'
    : 'ok';
  await sql`
    insert into nbb.ingestion_log (day, product, status, file_received, deposit_count, error_count, errors, started_at, finished_at)
    values (${logDay}, ${source}, ${status}, true, ${normalized}, ${errors.length},
            ${errors.length ? errors.slice(0, 50).join('\n') : null}, ${started}, now())
    on conflict (day, product) do update set status = excluded.status, file_received = true,
      deposit_count = excluded.deposit_count, error_count = excluded.error_count,
      errors = excluded.errors, started_at = excluded.started_at, finished_at = excluded.finished_at`;
  console.log(
    `Saved ${normalized}/${deposits.length} deposits and ${rubricRows} rubric rows. Status: ${status}.`,
  );
  errors.slice(0, 10).forEach((e) => console.log('  ' + e));
} finally {
  await sql.end();
}
