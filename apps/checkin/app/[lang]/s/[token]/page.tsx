import Link from "next/link";

import { LanguageToggle } from "@hec/ui";

import { CheckinShell } from "@/src/components/checkin/checkin-shell";
import { assertLocale, getDictionary } from "@/src/i18n/dictionaries";

export default async function SessionPage({
  params,
}: PageProps<"/[lang]/s/[token]">) {
  const { lang, token } = await params;
  const locale = assertLocale(lang);
  const dict = await getDictionary(locale);

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <section className="w-full max-w-2xl rounded-[2rem] border border-[var(--border)] bg-[var(--card)] p-8 shadow-[0_24px_80px_rgba(86,52,28,0.12)]">
        <div className="flex items-start justify-between gap-4">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--accent-strong)]">
            {token}
          </p>
          <LanguageToggle
            currentLocale={locale}
            labels={{
              ar: dict.common.switchToArabic,
              en: dict.common.switchToEnglish,
            }}
          />
        </div>
        <h1 className="mt-4 text-4xl font-black tracking-tight">
          {dict.session.title}
        </h1>
        <p className="mt-4 text-lg leading-8 text-black/70">
          {dict.session.description}
        </p>
        <div className="mt-8">
          <CheckinShell locale={locale} sessionToken={token} />
        </div>
        <Link className="mt-8 inline-flex font-semibold underline" href={`/${locale}`}>
          {dict.session.back}
        </Link>
      </section>
    </main>
  );
}
