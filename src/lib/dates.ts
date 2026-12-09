import { enGB, enUS, vi } from "date-fns/locale";
import type { Locale } from "date-fns";
import type { AppLocale } from "@/lib/locales";

export function dateFnsLocale(locale: string): Locale {
  if (locale === "vi-VN") return vi;
  if (locale === "en-GB") return enGB;
  return enUS;
}

export function datePattern(locale: AppLocale, style: "short" | "long" = "short") {
  if (locale === "vi-VN") return style === "long" ? "d MMMM yyyy" : "d MMM";
  if (locale === "en-GB") return style === "long" ? "d MMMM yyyy" : "d MMM";
  return style === "long" ? "MMM d, yyyy" : "MMM d";
}
