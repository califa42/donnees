import 'server-only';
import { sql } from 'drizzle-orm';
import { db } from '@/db/client';

// Rubric codes shown on the company page, in display order.
export const keyFigures = [
  { code: '70', label: 'Revenue' },
  { code: '9900', label: 'Gross margin' },
  { code: '9901', label: 'Operating result' },
  { code: '9904', label: 'Net result' },
  { code: '10/15', label: 'Equity' },
  { code: '17/49', label: 'Liabilities' },
  { code: '42/48', label: 'Debts due within one year' },
  { code: '54/58', label: 'Cash' },
  { code: '20/58', label: 'Total assets' },
  { code: '9087', label: 'Employees (FTE)', unit: 'count' },
] as const;

export type FinancialYear = {
  reference: string;
  start: string | null;
  end: string | null;
  months: number | null;
  model: string | null;
  // Rubric code -> value as a decimal string. A missing code was not published.
  figures: Record<string, string>;
};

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

type FigureRow = { reference_number: string; code: string; value: string };

export async function findCompany(number: string, maxYears = 5): Promise<Company | null> {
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

  // One deposit per financial year: the most recent filing with figures (a correction
  // filed later replaces the initial deposit).
  const yearly: FilingRow[] = [];
  const seen = new Set<string>();
  for (const f of filings) {
    const key = f.exercise_end ?? f.reference_number;
    if (!f.rubric_count || seen.has(key)) continue;
    seen.add(key);
    yearly.push(f);
    if (yearly.length === maxYears) break;
  }

  const references = yearly.map((f) => f.reference_number);
  const codes = keyFigures.map((k) => k.code);
  const figureRows = references.length
    ? ((await db().execute(sql`
        select reference_number, code, value::text
        from nbb.rubric
        where period = 'N'
          and reference_number in (${sql.join(references.map((r) => sql`${r}`), sql`, `)})
          and code in (${sql.join(codes.map((c) => sql`${c}`), sql`, `)})
      `)) as unknown as FigureRow[])
    : [];

  const latest = filings[0];
  return {
    number,
    name: latest.enterprise_name,
    naceCode: latest.nace_code,
    legalFormCode: latest.legal_form_code,
    years: yearly.map((f) => ({
      reference: f.reference_number,
      start: f.exercise_start,
      end: f.exercise_end,
      months: monthsBetween(f.exercise_start, f.exercise_end),
      model: f.model_type,
      figures: Object.fromEntries(
        figureRows
          .filter((r) => r.reference_number === f.reference_number)
          .map((r) => [r.code, r.value]),
      ),
    })),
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

function monthsBetween(start: string | null, end: string | null) {
  if (!start || !end) return null;
  const s = new Date(start + 'T00:00:00Z');
  const e = new Date(end + 'T00:00:00Z');
  return (e.getUTCFullYear() - s.getUTCFullYear()) * 12 + e.getUTCMonth() - s.getUTCMonth() + 1;
}
