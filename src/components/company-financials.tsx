'use client';

import { useId, useState } from 'react';
import { BarChart3, Eye, EyeOff, Info, Table2 } from 'lucide-react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { cn } from '@/lib/utils';
import {
  metrics,
  metricValue,
  sections,
  yearChange,
  type Change,
  type FinancialYear,
  type Metric,
  type MetricKey,
} from '@/lib/financial-metrics';

const TABLE_YEARS = 4;

const grouped = new Intl.NumberFormat('fr-BE', { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat('fr-BE', { maximumFractionDigits: 1 });

function formatValue(metric: Metric, value: number | null) {
  if (value === null) return '-';
  return metric.unit === 'fte' ? decimal.format(value) : `€ ${grouped.format(value)}`;
}

function formatAxis(value: number) {
  const abs = Math.abs(value);
  if (abs >= 1e9) return `${decimal.format(value / 1e9)} B`;
  if (abs >= 1e6) return `${decimal.format(value / 1e6)} M`;
  if (abs >= 1e3) return `${decimal.format(value / 1e3)} k`;
  return grouped.format(value);
}

const toneClass: Record<Change['tone'], string> = {
  'strong-good': 'text-green-600',
  good: 'text-lime-600',
  flat: 'text-amber-500',
  bad: 'text-orange-500',
  'strong-bad': 'text-red-600',
};

export function CompanyFinancials({ name, years }: { name: string; years: FinancialYear[] }) {
  const [view, setView] = useState<'table' | 'chart'>('table');
  return (
    <section aria-labelledby="financials-title">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 id="financials-title" className="text-xl font-semibold tracking-tight">
          Financial data of {name}
        </h2>
        <div role="group" aria-label="View" className="flex rounded-lg border border-neutral-200 p-0.5 text-sm">
          {(
            [
              { key: 'table', label: 'Table', Icon: Table2 },
              { key: 'chart', label: 'Chart', Icon: BarChart3 },
            ] as const
          ).map(({ key, label, Icon }) => (
            <button
              key={key}
              type="button"
              aria-pressed={view === key}
              onClick={() => setView(key)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium text-neutral-600 transition-colors',
                view === key ? 'bg-neutral-100 text-neutral-900' : 'hover:text-neutral-900',
              )}
            >
              <Icon aria-hidden="true" className="size-4" />
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-5">
        {view === 'table' ? (
          <FinancialTable years={years.slice(0, TABLE_YEARS)} />
        ) : (
          <FinancialChart years={years} />
        )}
      </div>
      <p className="mt-3 text-xs leading-5 text-neutral-500">
        Source: National Bank of Belgium, Central Balance Sheet Office. A dash means the figure was
        not published. Changes compare each year with the year before it.
      </p>
    </section>
  );
}

function MetricInfo({ metric }: { metric: Metric }) {
  const id = useId();
  return (
    <span className="group relative inline-flex">
      <button
        type="button"
        aria-describedby={id}
        aria-label={`About ${metric.label}`}
        className="inline-flex rounded-full text-neutral-400 hover:text-neutral-700 focus-visible:text-neutral-700"
      >
        <Info aria-hidden="true" className="size-3.5" />
      </button>
      <span
        role="tooltip"
        id={id}
        className="invisible absolute left-5 top-1/2 z-20 hidden w-72 -translate-y-1/2 rounded-lg group-focus-within:block group-hover:block border border-neutral-200 bg-white text-left text-sm font-normal normal-case tracking-normal opacity-0 shadow-lg transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100"
      >
        <span className="block border-b border-neutral-200 bg-neutral-50 px-3 py-2 text-xs font-semibold text-neutral-900">
          Rubric {metric.rubric}
        </span>
        <span className="block px-3 py-2 leading-5 text-neutral-600">{metric.description}</span>
      </span>
    </span>
  );
}

function ChangeBadge({ change }: { change: Change | null }) {
  if (!change) return null;
  const sign = change.percent > 0 ? '' : change.percent < 0 ? '-' : '';
  return (
    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap tabular-nums', toneClass[change.tone])}>
      <span aria-hidden="true">{change.arrow}</span>
      <span className="sr-only">{change.percent >= 0 ? 'up' : 'down'}</span>
      {sign}
      {Math.round(Math.abs(change.percent) * 100)}%
    </span>
  );
}

function FinancialTable({ years }: { years: FinancialYear[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-neutral-200 lg:overflow-visible">
      <table className="w-full min-w-[46rem] text-sm">
        <thead className="border-b border-neutral-200 bg-neutral-50 text-neutral-500">
          <tr>
            <th scope="col" className="w-44 px-4 py-3">
              <span className="sr-only">Metric</span>
            </th>
            {years.map((y, i) => (
              <ColumnHeader key={y.end} year={y} withChange={i < years.length - 1} />
            ))}
          </tr>
        </thead>
        {sections.map((section) => {
          const rows = metrics.filter((m) => m.section === section.key);
          return (
            <tbody key={section.key}>
              <tr>
                <th
                  scope="colgroup"
                  colSpan={years.length * 2}
                  className="px-4 pb-1 pt-5 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500"
                >
                  {section.label}
                </th>
              </tr>
              {rows.map((metric, r) => (
                <tr key={metric.key} className={cn(r < rows.length - 1 && 'border-b border-neutral-100')}>
                  <th scope="row" className="px-4 py-2.5 text-left font-normal text-neutral-800">
                    <span className="inline-flex items-center gap-1.5">
                      {metric.label}
                      <MetricInfo metric={metric} />
                    </span>
                  </th>
                  {years.map((y, i) => {
                    const value = metricValue(y, metric.key);
                    const previous = years[i + 1];
                    return (
                      <ValueCells
                        key={y.end}
                        metric={metric}
                        value={value}
                        change={
                          previous && metric.showChange
                            ? yearChange(value, metricValue(previous, metric.key), metric.higherIsBetter)
                            : null
                        }
                        withChange={i < years.length - 1}
                      />
                    );
                  })}
                </tr>
              ))}
            </tbody>
          );
        })}
      </table>
    </div>
  );
}

function ColumnHeader({ year, withChange }: { year: FinancialYear; withChange: boolean }) {
  return (
    <>
      <th scope="col" className="px-4 py-3 text-right font-medium">
        <span className="block">{year.end.slice(0, 4)}</span>
        {year.months !== null && year.months !== 12 && (
          <span className="block text-xs font-normal text-amber-700">{year.months} months</span>
        )}
      </th>
      {withChange && (
        <th scope="col" className="w-20 px-2 py-3">
          <span className="sr-only">Change from {Number(year.end.slice(0, 4)) - 1}</span>
        </th>
      )}
    </>
  );
}

function ValueCells({
  metric,
  value,
  change,
  withChange,
}: {
  metric: Metric;
  value: number | null;
  change: Change | null;
  withChange: boolean;
}) {
  return (
    <>
      <td className="px-4 py-2.5 text-right tabular-nums text-neutral-900">
        {formatValue(metric, value)}
      </td>
      {withChange && (
        <td className="px-2 py-2.5 text-left">
          <ChangeBadge change={change} />
        </td>
      )}
    </>
  );
}

function FinancialChart({ years }: { years: FinancialYear[] }) {
  const chartMetrics = metrics.filter((m) => m.inChart);
  const [hidden, setHidden] = useState<Set<MetricKey>>(new Set());
  const data = [...years].reverse().map((y) => ({
    year: y.end.slice(0, 4),
    ...Object.fromEntries(chartMetrics.map((m) => [m.key, metricValue(y, m.key)])),
  }));
  const visible = chartMetrics.filter((m) => !hidden.has(m.key));
  const ticks = niceTicks(
    data.flatMap((d) => visible.map((m) => (d as Record<string, unknown>)[m.key])).filter(
      (v): v is number => typeof v === 'number',
    ),
  );
  const toggle = (key: MetricKey) =>
    setHidden((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <div className="grid overflow-hidden rounded-xl border border-neutral-200 md:grid-cols-[15rem_1fr]">
      <ul className="flex flex-wrap gap-x-6 gap-y-1 border-b border-neutral-200 p-4 md:flex-col md:border-b-0 md:border-r md:p-6">
        {chartMetrics.map((m) => {
          const off = hidden.has(m.key);
          return (
            <li key={m.key} className="md:w-full">
              <button
                type="button"
                aria-pressed={!off}
                onClick={() => toggle(m.key)}
                className={cn(
                  'flex w-full items-center justify-between gap-4 rounded-md py-2 text-sm',
                  off ? 'text-neutral-400' : 'text-neutral-800',
                )}
              >
                <span className="inline-flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: off ? '#d4d4d4' : m.color }}
                  />
                  {m.label}
                </span>
                {off ? (
                  <EyeOff aria-label="Hidden" className="size-4 text-neutral-400" />
                ) : (
                  <Eye aria-label="Shown" className="size-4 text-neutral-500" />
                )}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="h-80 p-4 sm:p-6">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 10, right: 16, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="#e5e5e5" />
            <XAxis dataKey="year" tickLine={false} axisLine={false} tick={{ fill: '#171717', fontSize: 13 }} />
            <YAxis
              ticks={ticks}
              domain={[ticks[0], ticks[ticks.length - 1]]}
              tickFormatter={formatAxis}
              tickLine={false}
              axisLine={false}
              width={56}
              tick={{ fill: '#171717', fontSize: 13 }}
            />
            <Tooltip
              formatter={(value, key) => {
                const metric = chartMetrics.find((m) => m.key === key)!;
                return [formatValue(metric, typeof value === 'number' ? value : null), metric.label];
              }}
              contentStyle={{ borderRadius: 8, borderColor: '#e5e5e5', fontSize: 13 }}
            />
            {chartMetrics.map((m) => (
              <Area
                key={m.key}
                type="linear"
                dataKey={m.key}
                name={m.key}
                hide={hidden.has(m.key)}
                stroke={m.color}
                strokeWidth={1.5}
                fill={m.color}
                fillOpacity={0.06}
                dot={{ r: 3.5, fill: m.color, stroke: '#fff', strokeWidth: 1 }}
                activeDot={{ r: 5 }}
                connectNulls={false}
                isAnimationActive={false}
              />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// Four or five evenly spaced ticks on round values (1, 2, 2.5, 5 x 10^n), always including 0.
function niceTicks(values: number[]) {
  const max = Math.max(0, ...values);
  const min = Math.min(0, ...values);
  const range = max - min || 1;
  const magnitude = 10 ** Math.floor(Math.log10(range / 4));
  const step = [1, 2, 2.5, 5, 10].map((f) => f * magnitude).find((s) => range / s <= 5)!;
  const ticks: number[] = [];
  for (let t = Math.floor(min / step) * step; t < max + step; t += step) ticks.push(t);
  return ticks;
}
