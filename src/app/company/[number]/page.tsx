import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { connection } from 'next/server';
import { SiteShell } from '@/components/site-shell';
import { CompanySearch } from '@/components/company-search';
import { formatEnterpriseNumber, parseEnterpriseNumber } from '@/lib/enterprise-number';
import { findCompany, keyFigures, type FinancialYear } from '@/repositories/companies';

type Props = { params: Promise<{ number: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const number = parseEnterpriseNumber((await params).number);
  if (!number) return { title: 'Company not found' };
  await connection();
  const company = await findCompany(number, 1);
  return {
    title: company?.name
      ? `${company.name} · ${formatEnterpriseNumber(number)}`
      : formatEnterpriseNumber(number),
    robots: { index: false, follow: true },
  };
}

const euro = new Intl.NumberFormat('en-GB', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
});
const decimal = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 });
const percent = new Intl.NumberFormat('en-GB', { style: 'percent', maximumFractionDigits: 1 });

const date = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' }).format(
        new Date(value + 'T00:00:00Z'),
      )
    : '—';

function ratio(year: FinancialYear, top: string, bottom: string) {
  const a = Number(year.figures[top]);
  const b = Number(year.figures[bottom]);
  return year.figures[top] && year.figures[bottom] && b !== 0 ? percent.format(a / b) : null;
}

export default async function Page({ params }: Props) {
  const raw = (await params).number;
  const number = parseEnterpriseNumber(raw);
  if (!number) notFound();
  if (number !== raw) redirect(`/company/${number}`);
  await connection();
  const company = await findCompany(number);
  const display = formatEnterpriseNumber(number);

  return (
    <SiteShell>
      <div className="mx-auto max-w-5xl py-10 sm:py-14">
        <CompanySearch className="max-w-xl" />
        {!company ? (
          <section className="mt-12">
            <h1 className="text-3xl font-semibold tracking-tight">BE {display}</h1>
            <p className="mt-3 text-neutral-600">
              No annual accounts have been imported for this company yet.
            </p>
          </section>
        ) : (
          <>
            <header className="mt-12">
              <p className="text-sm font-medium text-neutral-500">BE {display}</p>
              <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">
                {company.name ?? 'Unnamed company'}
              </h1>
              <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm text-neutral-600">
                {company.naceCode && (
                  <div>
                    <dt className="inline">NACE code: </dt>
                    <dd className="inline font-medium text-neutral-900">{company.naceCode}</dd>
                  </div>
                )}
                {company.legalFormCode && (
                  <div>
                    <dt className="inline">Legal form code: </dt>
                    <dd className="inline font-medium text-neutral-900">
                      {company.legalFormCode}
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="inline">Filings: </dt>
                  <dd className="inline font-medium text-neutral-900">{company.filings.length}</dd>
                </div>
              </dl>
            </header>

            <section aria-labelledby="figures-title" className="mt-12">
              <h2 id="figures-title" className="text-xl font-semibold tracking-tight">
                Key figures
              </h2>
              {company.years.length === 0 ? (
                <p className="mt-3 text-neutral-600">
                  None of the imported filings contains structured figures.
                </p>
              ) : (
                <>
                  <div className="mt-4 overflow-x-auto rounded-xl border border-neutral-200">
                    <table className="w-full min-w-[40rem] text-sm">
                      <thead className="bg-neutral-50 text-neutral-600">
                        <tr>
                          <th scope="col" className="px-4 py-3 text-left font-medium">
                            Financial year ending
                          </th>
                          {company.years.map((y) => (
                            <th key={y.reference} scope="col" className="px-4 py-3 text-right font-medium">
                              <span className="block text-neutral-900">{date(y.end)}</span>
                              {y.months !== null && y.months !== 12 && (
                                <span className="block text-xs font-normal text-amber-700">
                                  {y.months} months
                                </span>
                              )}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-200">
                        {keyFigures.map((k) => (
                          <tr key={k.code}>
                            <th scope="row" className="px-4 py-2.5 text-left font-normal text-neutral-700">
                              {k.label}
                              <span className="ml-2 text-xs text-neutral-400">{k.code}</span>
                            </th>
                            {company.years.map((y) => {
                              const value = y.figures[k.code];
                              return (
                                <td key={y.reference} className="px-4 py-2.5 text-right tabular-nums">
                                  {value === undefined ? (
                                    <span className="text-neutral-400" title="Not published">
                                      —
                                    </span>
                                  ) : 'unit' in k ? (
                                    decimal.format(Number(value))
                                  ) : (
                                    euro.format(Number(value))
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                        <tr className="bg-neutral-50/60">
                          <th scope="row" className="px-4 py-2.5 text-left font-normal text-neutral-700">
                            Net margin
                          </th>
                          {company.years.map((y) => (
                            <td key={y.reference} className="px-4 py-2.5 text-right tabular-nums">
                              {ratio(y, '9904', '70') ?? <span className="text-neutral-400">—</span>}
                            </td>
                          ))}
                        </tr>
                        <tr className="bg-neutral-50/60">
                          <th scope="row" className="px-4 py-2.5 text-left font-normal text-neutral-700">
                            Equity ratio
                          </th>
                          {company.years.map((y) => (
                            <td key={y.reference} className="px-4 py-2.5 text-right tabular-nums">
                              {ratio(y, '10/15', '20/58') ?? (
                                <span className="text-neutral-400">—</span>
                              )}
                            </td>
                          ))}
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-3 text-xs leading-5 text-neutral-500">
                    Source: National Bank of Belgium, Central Balance Sheet Office. A dash means the
                    figure was not published in that filing, for example revenue in an abridged
                    model. Financial years that are not 12 months long are marked.
                  </p>
                </>
              )}
            </section>

            <section aria-labelledby="filings-title" className="mt-12">
              <h2 id="filings-title" className="text-xl font-semibold tracking-tight">
                Filings
              </h2>
              <div className="mt-4 overflow-x-auto rounded-xl border border-neutral-200">
                <table className="w-full min-w-[36rem] text-sm">
                  <thead className="bg-neutral-50 text-left text-neutral-600">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-medium">Filed</th>
                      <th scope="col" className="px-4 py-3 font-medium">Financial year</th>
                      <th scope="col" className="px-4 py-3 font-medium">Model</th>
                      <th scope="col" className="px-4 py-3 font-medium">Type</th>
                      <th scope="col" className="px-4 py-3 font-medium">Figures</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {company.filings.map((f) => (
                      <tr key={f.reference}>
                        <td className="px-4 py-2.5 tabular-nums">{date(f.depositDate)}</td>
                        <td className="px-4 py-2.5 tabular-nums">
                          {date(f.start)} – {date(f.end)}
                        </td>
                        <td className="px-4 py-2.5">{f.model ?? '—'}</td>
                        <td className="px-4 py-2.5">{f.type}</td>
                        <td className="px-4 py-2.5 text-neutral-600">
                          {f.hasFigures ? 'Yes' : 'Not available'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <p className="mt-10 text-sm">
              <Link href="/" className="text-neutral-600 underline underline-offset-4">
                Back to home
              </Link>
            </p>
          </>
        )}
      </div>
    </SiteShell>
  );
}
