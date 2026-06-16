import Link from "next/link";

import { LanguageToggle } from "@hec/ui";

import { assertLocale, getDictionary } from "@/src/i18n/dictionaries";

export default async function SignupOnlyPage({
  params,
}: PageProps<"/[lang]/join/[signupToken]">) {
  const { lang, signupToken } = await params;
  const locale = assertLocale(lang);
  const dict = await getDictionary(locale);

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <section className="w-full max-w-2xl rounded-[2rem] border border-[var(--border)] bg-[var(--card)] p-8 shadow-[0_24px_80px_rgba(86,52,28,0.12)]">
        <div className="flex items-start justify-between gap-4">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[var(--accent-strong)]">
            {signupToken}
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
          {dict.signup.title}
        </h1>
        <p className="mt-4 text-lg leading-8 text-black/70">
          {dict.signup.description}
        </p>
        <Link className="mt-8 inline-flex font-semibold underline" href={`/${locale}`}>
          {dict.signup.back}
        </Link>
      </section>
    </main>
  );
}
