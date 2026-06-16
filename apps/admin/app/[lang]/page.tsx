import Link from "next/link";

import { assertLocale, getDictionary } from "@/src/i18n/dictionaries";

const adminRoutes = [
  "login",
  "dashboard",
  "members",
  "sessions",
  "classes",
  "devices",
] as const;

export default async function AdminHome({
  params,
}: PageProps<"/[lang]">) {
  const locale = assertLocale((await params).lang);
  const dict = await getDictionary(locale);

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <section className="w-full max-w-5xl rounded-[2rem] border border-[var(--border)] bg-[var(--panel)] p-8 shadow-[0_24px_80px_rgba(19,46,61,0.12)] backdrop-blur">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">
          {dict.home.eyebrow}
        </p>
        <h1 className="mt-4 text-4xl font-black tracking-tight sm:text-5xl">
          {dict.home.title}
        </h1>
        <p className="mt-4 max-w-2xl text-lg leading-8 text-black/70">
          {dict.home.description}
        </p>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {adminRoutes.map((route) => (
            <Link
              key={route}
              href={`/${locale}/${route}`}
              className="rounded-[1.5rem] border border-[var(--border)] bg-white/90 p-5 text-lg font-semibold capitalize transition hover:-translate-y-0.5 hover:shadow-lg"
            >
              {route}
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
