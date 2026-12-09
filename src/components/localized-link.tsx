"use client";

import Link from "next/link";
import { useLocale } from "next-intl";
import type { ComponentProps } from "react";
import { localeFromSegment, localizePath, type AppLocale } from "@/lib/locales";

type LinkProps = ComponentProps<typeof Link>;

function getLocale(locale: string): AppLocale {
  return localeFromSegment(locale) ?? (locale === "en-GB" ? "en-GB" : locale === "vi-VN" ? "vi-VN" : "en-US");
}

export function LocalizedLink({ href, ...props }: LinkProps) {
  const locale = useLocale();
  const localizedHref = typeof href === "string" && href.startsWith("/")
    ? localizePath(href, getLocale(locale))
    : href;
  return <Link href={localizedHref} {...props} />;
}
