import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Locale } from "@/lib/i18n";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(
  amount: number | null | undefined,
  locale: Locale = "es"
): string {
  const value = typeof amount === "number" && Number.isFinite(amount) ? amount : 0;
  const intlLocale = locale === "en" ? "en-IE" : "es-ES";
  return new Intl.NumberFormat(intlLocale, {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatDate(
  isoDate: string | null | undefined,
  locale: Locale = "es"
): string {
  if (!isoDate) return "—";
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  const intlLocale = locale === "en" ? "en-GB" : "es-ES";
  return new Intl.DateTimeFormat(intlLocale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(parsed);
}

export const formatDateES = (isoDate: string | null | undefined) =>
  formatDate(isoDate, "es");
