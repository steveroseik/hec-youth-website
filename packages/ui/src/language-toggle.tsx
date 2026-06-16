"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

interface LanguageToggleProps {
  currentLocale: "ar" | "en";
  labels: {
    ar: string;
    en: string;
  };
}

export function LanguageToggle({
  currentLocale,
  labels,
}: LanguageToggleProps) {
  const pathname = usePathname();
  const nextLocale = currentLocale === "ar" ? "en" : "ar";
  const segments = pathname.split("/");

  if (segments.length > 1) {
    segments[1] = nextLocale;
  }

  const target = segments.join("/") || `/${nextLocale}`;

  return (
    <Link
      className="inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--border)] bg-white/75 px-4 text-sm font-semibold transition hover:bg-white"
      href={target}
      locale={false}
    >
      {nextLocale === "ar" ? labels.ar : labels.en}
    </Link>
  );
}
