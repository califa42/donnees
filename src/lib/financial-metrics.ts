// Metrics shown in the company financial data table and chart, computed from NBB rubrics.

export type FinancialYear = {
  end: string; // financial year end, YYYY-MM-DD
  months: number | null; // length of the year, when known
  fromComparative: boolean; // read from the next filing's previous-year column
  raw: Record<string, number>; // rubric code -> value; a missing code was not published
};

export type MetricKey =
  | 'profit'
  | 'revenue'
  | 'grossMargin'
  | 'totalAssets'
  | 'equity'
  | 'debts'
  | 'employees';

export type Metric = {
  key: MetricKey;
  label: string;
  rubric: string;
  description: string;
  section: 'income' | 'balance' | 'other';
  // Whether a rise is good news; drives the colour of the year-on-year change.
  higherIsBetter: boolean;
  unit: 'eur' | 'fte';
  color: string;
  inChart: boolean;
  showChange: boolean;
};

export const metrics: Metric[] = [
  {
    key: 'profit',
    label: 'Profit/loss',
    rubric: '9904',
    description: 'Profit or loss for the financial year, after taxes (+/-).',
    section: 'income',
    higherIsBetter: true,
    unit: 'eur',
    color: '#e5735f',
    inChart: true,
    showChange: true,
  },
  {
    key: 'revenue',
    label: 'Revenue',
    rubric: '70',
    description:
      'Turnover: sales of goods and services from ordinary activities. Companies filing an abridged model may leave it out.',
    section: 'income',
    higherIsBetter: true,
    unit: 'eur',
    color: '#ecc02f',
    inChart: true,
    showChange: true,
  },
  {
    key: 'grossMargin',
    label: 'Gross margin',
    rubric: '9900',
    description:
      'Gross operating margin (+/-): revenue and other operating income minus purchases of goods and services. For full models it is computed as 70 + 71 + 72 + 74 − 60 − 61.',
    section: 'income',
    higherIsBetter: true,
    unit: 'eur',
    color: '#6d28d9',
    inChart: true,
    showChange: true,
  },
  {
    key: 'totalAssets',
    label: 'Total assets',
    rubric: '20/58',
    description: 'Balance sheet total: everything the company owns, equal to equity plus liabilities.',
    section: 'balance',
    higherIsBetter: true,
    unit: 'eur',
    color: '#06b6d4',
    inChart: true,
    showChange: true,
  },
  {
    key: 'equity',
    label: 'Equity',
    rubric: '10/15',
    description: 'Equity: capital, reserves and retained earnings belonging to the shareholders.',
    section: 'balance',
    higherIsBetter: true,
    unit: 'eur',
    color: '#10b981',
    inChart: true,
    showChange: true,
  },
  {
    key: 'debts',
    label: 'Debts',
    rubric: '17/49',
    description: 'Liabilities: provisions and all amounts owed, due after and within one year.',
    section: 'balance',
    higherIsBetter: false,
    unit: 'eur',
    color: '#ec4899',
    inChart: true,
    showChange: true,
  },
  {
    key: 'employees',
    label: 'Employees',
    rubric: '9087',
    description: 'Average number of employees during the year, in full-time equivalents.',
    section: 'other',
    higherIsBetter: true,
    unit: 'fte',
    color: '#64748b',
    inChart: false,
    showChange: false,
  },
];

export const sections = [
  { key: 'income', label: 'Income statement' },
  { key: 'balance', label: 'Balance sheet' },
  { key: 'other', label: 'Other' },
] as const;

// Rubrics the repository has to load to compute the metrics.
export const metricCodes = [
  ...new Set([...metrics.map((m) => m.rubric), '70', '71', '72', '74', '60', '61']),
];

export function metricValue(year: FinancialYear, key: MetricKey): number | null {
  const metric = metrics.find((m) => m.key === key)!;
  const value = year.raw[metric.rubric];
  if (value !== undefined) return value;
  // Full models do not publish the gross margin; derive it from its components.
  if (key === 'grossMargin' && year.raw['70'] !== undefined) {
    const r = (code: string) => year.raw[code] ?? 0;
    return r('70') + r('71') + r('72') + r('74') - r('60') - r('61');
  }
  return null;
}

export type Change = {
  percent: number;
  arrow: '↑' | '↗' | '→' | '↘' | '↓';
  tone: 'strong-good' | 'good' | 'flat' | 'bad' | 'strong-bad';
};

// Change from the previous year to this one, or null when it cannot be computed.
export function yearChange(
  current: number | null,
  previous: number | null,
  higherIsBetter: boolean,
): Change | null {
  if (current === null || previous === null || previous === 0) return null;
  const percent = (current - previous) / Math.abs(previous);
  if (Math.abs(percent) < 0.005) return { percent: 0, arrow: '→', tone: 'flat' };
  const up = percent > 0;
  const strong = Math.abs(percent) >= 0.25;
  const arrow = up ? (strong ? '↑' : '↗') : strong ? '↓' : '↘';
  const good = up === higherIsBetter;
  const tone = good
    ? Math.abs(percent) >= 0.2
      ? 'strong-good'
      : 'good'
    : Math.abs(percent) >= 0.2
      ? 'strong-bad'
      : 'bad';
  return { percent, arrow, tone };
}
