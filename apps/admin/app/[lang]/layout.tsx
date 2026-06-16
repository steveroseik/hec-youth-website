import type { ReactNode } from "react";

import "../globals.css";

import { assertLocale } from "@/src/i18n/dictionaries";

export function generateStaticParams() {
  return [{ lang: "ar" }, { lang: "en" }];
}

export default async function LocaleLayout({
  children,
  params,
}: Readonly<{
  children: ReactNode;
  params: Promise<{ lang: string }>;
}>) {
  const { lang } = await params;
  const locale = assertLocale(lang);

  return (
    <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
      <body>{children}</body>
    </html>
  );
}
