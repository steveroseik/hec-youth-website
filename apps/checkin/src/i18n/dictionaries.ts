import "server-only";

import { notFound } from "next/navigation";

import { type Locale, hasLocale } from "./config";

const dictionaries = {
  ar: () => import("./messages/ar.json").then((module) => module.default),
  en: () => import("./messages/en.json").then((module) => module.default),
};

export type Dictionary = Awaited<ReturnType<(typeof dictionaries)[Locale]>>;

export function assertLocale(value: string): Locale {
  if (!hasLocale(value)) {
    notFound();
  }

  return value;
}

export async function getDictionary(locale: Locale) {
  return dictionaries[locale]();
}
