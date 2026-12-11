import Form from 'next/form';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';

export function CompanySearch({
  defaultValue,
  className,
}: {
  defaultValue?: string;
  className?: string;
}) {
  return (
    <Form action="/company" className={cn('w-full', className)} role="search">
      <label htmlFor="company-search" className="sr-only">
        Enterprise number
      </label>
      <div className="flex items-center gap-2 rounded-xl border border-neutral-300 bg-white p-1.5 shadow-sm focus-within:border-neutral-500">
        <Search aria-hidden="true" className="ml-2 size-5 shrink-0 text-neutral-500" />
        <input
          id="company-search"
          name="q"
          defaultValue={defaultValue}
          placeholder="Enterprise number, e.g. 0869.703.978"
          autoComplete="off"
          inputMode="text"
          required
          className="min-w-0 flex-1 bg-transparent px-1 py-2 text-base outline-none placeholder:text-neutral-400"
        />
        <button type="submit" className="button rounded-lg px-5">
          Search
        </button>
      </div>
    </Form>
  );
}
