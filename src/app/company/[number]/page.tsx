import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { connection } from 'next/server';
import { SiteShell } from '@/components/site-shell';
import { CompanySearch } from '@/components/company-search';
import { formatEnterpriseNumber, parseEnterpriseNumber } from '@/lib/enterprise-number';
import { CompanyFinancials } from '@/components/company-financials';
import { findCompany } from '@/repositories/companies';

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

const date = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' }).format(
        new Date(value + 'T00:00:00Z'),
      )
    : '—';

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

            <div className="mt-12">
              {company.years.length === 0 ? (
                <p className="text-neutral-600">
                  None of the imported filings contains structured figures.
                </p>
              ) : (
                <CompanyFinancials name={company.name ?? display} years={company.years} />
              )}
            </div>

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
