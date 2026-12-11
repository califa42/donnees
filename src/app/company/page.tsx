import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { SiteShell } from '@/components/site-shell';
import { CompanySearch } from '@/components/company-search';
import { parseEnterpriseNumber } from '@/lib/enterprise-number';

export const metadata: Metadata = {
  title: 'Company search',
  robots: { index: false, follow: true },
};

type Props = { searchParams: Promise<{ q?: string }> };

export default async function Page({ searchParams }: Props) {
  const { q } = await searchParams;
  const query = q?.trim() ?? '';
  const number = query ? parseEnterpriseNumber(query) : null;
  if (number) redirect(`/company/${number}`);
  return (
    <SiteShell>
      <section className="mx-auto max-w-2xl py-16">
        <h1 className="text-3xl font-semibold tracking-tight">Find a company</h1>
        <p className="mt-3 text-neutral-600">
          Enter a Belgian enterprise number to see its annual accounts.
        </p>
        <CompanySearch defaultValue={query} className="mt-8" />
        {query && (
          <p role="alert" className="mt-4 text-sm text-red-700">
            “{query}” is not a valid enterprise number. Use 10 digits, such as 0869.703.978.
          </p>
        )}
      </section>
    </SiteShell>
  );
}
