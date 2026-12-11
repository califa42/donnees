import 'server-only';
import { sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { metricCodes, type FinancialYear } from '@/lib/financial-metrics';

export type Filing = {
  reference: string;
  depositDate: string | null;
  start: string | null;
  end: string | null;
  model: string | null;
  type: string;
  hasFigures: boolean;
};

export type Company = {
  number: string;
  name: string | null;
  naceCode: string | null;
  legalFormCode: string | null;
  // Most recent first.
  years: FinancialYear[];
  filings: Filing[];
};

type FilingRow = {
  reference_number: string;
  enterprise_name: string | null;
  nace_code: string | null;
  legal_form_code: string | null;
  deposit_date: string | null;
  exercise_start: string | null;
  exercise_end: string | null;
  model_type: string | null;
  deposit_type: string;
  rubric_count: number;
};

type FigureRow = { reference_number: string; period: 'N' | 'NM1'; code: string; value: string };

export async function findCompany(number: string, maxYears = 10): Promise<Company | null> {
  const filings = (await db().execute(sql`
    select d.reference_number, d.enterprise_name, d.nace_code, d.legal_form_code,
      d.deposit_date::text, d.exercise_start::text, d.exercise_end::text,
      d.model_type, d.deposit_type,
      (select count(*)::int from nbb.rubric r where r.reference_number = d.reference_number) as rubric_count
    from nbb.deposit d
    where d.enterprise_number = ${number}
    order by d.exercise_end desc nulls last, d.deposit_date desc nulls last
  `)) as unknown as FilingRow[];
  if (!filings.length) return null;

  // One deposit per financial year: the latest filing with figures, so a correction
  // replaces the initial deposit.
  const yearly: FilingRow[] = [];
  const seen = new Set<string>();
  for (const f of filings) {
    if (!f.rubric_count || !f.exercise_end || seen.has(f.exercise_end)) continue;
    seen.add(f.exercise_end);
    yearly.push(f);
  }

  const references = yearly.map((f) => f.reference_number);
  const figureRows = references.length
    ? ((await db().execute(sql`
        select reference_number, period, code, value::text
        from nbb.rubric
        where reference_number in (${sql.join(references.map((r) => sql`${r}`), sql`, `)})
          and code in (${sql.join(metricCodes.map((c) => sql`${c}`), sql`, `)})
      `)) as unknown as FigureRow[])
    : [];

  const valuesOf = (reference: string, period: 'N' | 'NM1') =>
    Object.fromEntries(
      figureRows
        .filter((r) => r.reference_number === reference && r.period === period)
        .map((r) => [r.code, Number(r.value)]),
    );

  // Each year comes from its own filing. A year with no filing of its own is taken from
  // the comparative column (NM1) of the following year's filing.
  const years = new Map<string, FinancialYear>();
  for (const f of yearly) {
    years.set(f.exercise_end!, {
      end: f.exercise_end!,
      months: monthsBetween(f.exercise_start, f.exercise_end),
      fromComparative: false,
      raw: valuesOf(f.reference_number, 'N'),
    });
  }
  for (const f of yearly) {
    if (!f.exercise_start) continue;
    const previousEnd = dayBefore(f.exercise_start);
    const raw = valuesOf(f.reference_number, 'NM1');
    if (years.has(previousEnd) || !Object.keys(raw).length) continue;
    years.set(previousEnd, { end: previousEnd, months: null, fromComparative: true, raw });
  }

  const latest = filings[0];
  return {
    number,
    name: latest.enterprise_name,
    naceCode: latest.nace_code,
    legalFormCode: latest.legal_form_code,
    years: [...years.values()].sort((a, b) => b.end.localeCompare(a.end)).slice(0, maxYears),
    filings: filings.map((f) => ({
      reference: f.reference_number,
      depositDate: f.deposit_date,
      start: f.exercise_start,
      end: f.exercise_end,
      model: f.model_type,
      type: f.deposit_type,
      hasFigures: f.rubric_count > 0,
    })),
  };
}

function dayBefore(date: string) {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

function monthsBetween(start: string | null, end: string | null) {
  if (!start || !end) return null;
  const s = new Date(start + 'T00:00:00Z');
  const e = new Date(end + 'T00:00:00Z');
  return (e.getUTCFullYear() - s.getUTCFullYear()) * 12 + e.getUTCMonth() - s.getUTCMonth() + 1;
}
