export type AppLocale = "en-US" | "en-GB" | "vi-VN";
export type LocaleSegment = "vi" | "en-gb";

export function localeFromSegment(segment: string): AppLocale | null {
  if (segment === "vi") return "vi-VN";
  if (segment === "en-gb") return "en-GB";
  return null;
}

export function localeSegment(locale: AppLocale): LocaleSegment | null {
  if (locale === "vi-VN") return "vi";
  if (locale === "en-GB") return "en-gb";
  return null;
}

export function localizePath(pathname: string, locale: AppLocale): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  let path = pathname || "/";
  if (basePath && path.startsWith(basePath)) path = path.slice(basePath.length) || "/";
  path = path.startsWith("/") ? path : `/${path}`;
  path = path.replace(/^\/(vi|en-gb)(?=\/|$)/, "") || "/";
  const segment = localeSegment(locale);
  const localized = segment ? `/${segment}${path === "/" ? "/" : path}` : path;
  return localized.replace(/\/{2,}/g, "/");
}

export function normalizePathname(pathname: string): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  let path = pathname || "/";
  if (basePath && path.startsWith(basePath)) path = path.slice(basePath.length) || "/";
  path = path.replace(/^\/(vi|en-gb)(?=\/|$)/, "") || "/";
  return path.startsWith("/") ? path : `/${path}`;
}
