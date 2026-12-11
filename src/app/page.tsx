import Link from 'next/link';
import { ArrowRight, BookOpen, ChevronDown } from 'lucide-react';
import { Logo } from '@/components/logo';
import { PricingSection } from '@/components/pricing-section';
import { publicMetadata } from '@/lib/public-metadata';

// Layout and type follow DESIGN.md.
export const revalidate = 300;

export const metadata = publicMetadata(
  'Hikari by CoreMVP',
  'An open-source Next.js application foundation with accounts, protected pages, subscription billing, Docs, and Blog.',
  '/',
);

const nav = [
  { label: 'Docs', href: '/docs' },
  { label: 'Blog', href: '/blog' },
  { label: 'Pricing', href: '/#pricing' },
];

const features = [
  {
    title: 'Accounts',
    text: 'Sign up, sign in and password recovery with Supabase, plus pages that only signed-in users can open.',
  },
  {
    title: 'Subscriptions',
    text: 'Stripe Checkout and Customer Portal, with access checked on the server against the saved subscription state.',
  },
  {
    title: 'Docs and Blog',
    text: 'Write in MDX and publish from the same repository as your application.',
  },
];

const tools = [
  {
    name: 'Next.js',
    text: 'One application for your pages, your API and your content.',
    href: '/docs/getting-started/project-structure',
  },
  {
    name: 'Supabase',
    text: 'Postgres and authentication, running locally while you build.',
    href: '/docs/features/authentication',
  },
  {
    name: 'Stripe',
    text: 'Recurring billing with verified webhooks.',
    href: '/docs/features/payments',
  },
];

const questions = [
  {
    q: 'What is Hikari?',
    a: 'An open-source Next.js application foundation with accounts, protected pages, subscription billing, Docs and Blog.',
  },
  {
    q: 'Is it free?',
    a: 'The source is MIT licensed. Hosting, database usage, domains, email delivery and payment processing are not included.',
  },
  {
    q: 'Do I need Stripe to start?',
    a: 'No. Accounts work without it. Subscription features need your Stripe settings.',
  },
  {
    q: 'What do I need to run it locally?',
    a: 'Git, Bun, Node.js and Docker.',
  },
];

const footer = [
  {
    title: 'Product',
    links: [
      { label: 'Documentation', href: '/docs' },
      { label: 'Blog', href: '/blog' },
      { label: 'Sign in', href: '/signin' },
    ],
  },
  {
    title: 'Guides',
    links: [
      { label: 'Run locally', href: '/docs/getting-started' },
      { label: 'Connect billing', href: '/docs/features/payments' },
      { label: 'Deploy', href: '/docs/deployment/vercel' },
    ],
  },
  {
    title: 'Source',
    links: [
      { label: 'GitHub', href: 'https://github.com/coremvp/hikari' },
      {
        label: 'License',
        href: 'https://github.com/coremvp/hikari/blob/main/LICENSE',
      },
    ],
  },
];

const section = 'border-t border-gray-100 px-6 py-20 md:py-28';
const columns =
  'mx-auto grid max-w-5xl gap-10 md:grid-cols-[1fr_2fr] md:gap-12';
const heading =
  'text-balance text-2xl font-semibold tracking-tight sm:text-3xl';
const pill =
  'inline-flex items-center justify-center gap-2 rounded-full bg-gray-950 font-medium text-white hover:bg-gray-800';

export default function Home() {
  return (
    <div className="bg-white text-gray-950">
      <header className="sticky top-0 z-30 border-b border-gray-200 bg-white text-[15px] font-medium">
        <div className="mx-auto flex h-[72px] max-w-5xl items-center justify-between gap-4 px-6">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <Logo />
          </Link>
          <nav aria-label="Main" className="hidden sm:flex">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-full px-4 py-3 hover:text-[#ff6154]"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <Link href="/signin" className={`${pill} h-10 px-5`}>
            Sign in
          </Link>
        </div>
      </header>

      <main>
        <section className="bg-gray-50 px-6 pb-20 pt-24 text-center md:pb-32 md:pt-36">
          <h1 className="mx-auto max-w-3xl text-balance text-4xl font-semibold tracking-tight sm:text-5xl md:text-6xl">
            Your next application, ready to build
          </h1>
          <p className="mx-auto mt-6 max-w-md text-balance text-lg leading-8 text-gray-500">
            Accounts, subscriptions, docs and a blog in one open-source Next.js
            project. Free to use.
          </p>
          <Link
            href="/signup"
            className="mx-auto mt-10 flex max-w-[34rem] items-center justify-between rounded-full border border-gray-200 bg-white py-1.5 pl-5 pr-1.5 text-left text-gray-500 hover:border-gray-300"
          >
            Create your account
            <span className="flex size-10 items-center justify-center rounded-full bg-[#ff6154] text-white shadow-sm">
              <ArrowRight aria-hidden="true" className="size-4" />
            </span>
          </Link>
          <Link
            href="/docs"
            className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm text-gray-500 hover:text-gray-950"
          >
            <BookOpen aria-hidden="true" className="size-4" /> Read the docs
          </Link>
        </section>

        <section className={section}>
          <div className={columns}>
            <h2 className={heading}>One project for the basics</h2>
            <ul className="divide-y divide-gray-200">
              {features.map((f) => (
                <li key={f.title} className="py-8 first:pt-0 last:pb-0">
                  <h3 className="text-lg font-semibold">{f.title}</h3>
                  <p className="mt-2 max-w-md leading-7 text-gray-500">
                    {f.text}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className={`${section} border-b bg-gray-50`}>
          <div className={columns}>
            <h2 className={heading}>Built on tools you know</h2>
            <ul className="grid gap-6 sm:grid-cols-3">
              {tools.map((t) => (
                <li key={t.name} className="border-t border-gray-200 pt-5">
                  <h3 className="text-lg font-semibold">{t.name}</h3>
                  <p className="mt-2 text-sm leading-6 text-gray-500">
                    {t.text}
                  </p>
                  <Link
                    href={t.href}
                    className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-[#c2362b] hover:underline"
                  >
                    Learn more
                    <span className="sr-only"> about {t.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <div className="border-b border-gray-100 px-6">
          <div className="mx-auto max-w-5xl">
            <PricingSection />
          </div>
        </div>

        <section className="px-6 py-28 md:py-36">
          <div className="mx-auto flex max-w-5xl flex-col justify-between gap-8 md:flex-row md:items-center">
            <h2 className={heading}>Start your project</h2>
            <Link
              href="/docs/getting-started"
              className={`${pill} self-start px-8 py-4 text-[15px]`}
            >
              Get started
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </section>

        <section className={`${section} bg-gray-50`}>
          <div className={columns}>
            <h2 className={heading}>Common questions</h2>
            <div className="divide-y divide-gray-200">
              {questions.map((item) => (
                <details key={item.q} className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 font-medium">
                    {item.q}
                    <ChevronDown
                      aria-hidden="true"
                      className="size-4 shrink-0 text-gray-400 group-open:rotate-180"
                    />
                  </summary>
                  <p className="pb-5 leading-7 text-gray-500">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#0d0e12] px-6 py-20 text-sm text-gray-400">
        <div className="mx-auto grid max-w-5xl gap-10 sm:grid-cols-2 md:grid-cols-4">
          <p className="max-w-[14rem] text-base text-white">
            Hikari by CoreMVP. A brighter start for your next application.
          </p>
          {footer.map((column) => (
            <div key={column.title}>
              <h2 className="font-medium text-white">{column.title}</h2>
              <ul className="mt-4 space-y-3">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="hover:text-white">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </footer>
    </div>
  );
}
