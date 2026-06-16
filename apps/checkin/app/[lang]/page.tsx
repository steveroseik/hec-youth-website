import Link from "next/link";

import { LanguageToggle, SurfaceCard } from "@hec/ui";

import { assertLocale, getDictionary } from "@/src/i18n/dictionaries";

export default async function CheckinHome({
  params,
}: PageProps<"/[lang]">) {
  const locale = assertLocale((await params).lang);
  const dict = await getDictionary(locale);

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <SurfaceCard className="w-full max-w-4xl">
        <div className="flex items-start justify-between gap-6">
          <div className="max-w-2xl space-y-4">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--accent-strong)]">
              {dict.home.eyebrow}
            </p>
            <h1 className="text-4xl font-black tracking-tight sm:text-5xl">
              {dict.home.title}
            </h1>
            <p className="max-w-xl text-lg leading-8 text-black/70">
              {dict.home.description}
            </p>
          </div>
          <div className="flex flex-col items-end gap-3">
            <LanguageToggle
              currentLocale={locale}
              labels={{
                ar: dict.common.switchToArabic,
                en: dict.common.switchToEnglish,
              }}
            />
            <span className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-bold text-white">
              {dict.common.subtitle}
            </span>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-4 sm:flex-row">
          <Link
            className="inline-flex min-h-14 items-center justify-center rounded-full bg-[var(--accent)] px-6 text-base font-semibold text-white transition hover:bg-[var(--accent-strong)]"
            href={`/${locale}/s/demo-session`}
          >
            {dict.home.sessionCta}
          </Link>
          <Link
            className="inline-flex min-h-14 items-center justify-center rounded-full border border-[var(--border)] bg-white/80 px-6 text-base font-semibold transition hover:bg-white"
            href={`/${locale}/join/demo-signup`}
          >
            {dict.home.signupCta}
          </Link>
        </div>
      </SurfaceCard>
    </main>
  );
}
