"use client";

import { ChevronDown, Monitor, Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { useLocale } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useThemePreference, type ThemePreference } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { localizePath, type AppLocale } from "@/lib/locales";

const narrowViewportQuery = "(max-width: 620px)";

function subscribeNarrowViewport(onChange: () => void) {
  const media = window.matchMedia(narrowViewportQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function getNarrowViewport() {
  return window.matchMedia(narrowViewportQuery).matches;
}

function currentAppLocale(locale: string): AppLocale {
  return locale === "vi-VN" ? "vi-VN" : "en-US";
}

const themeOptions: { value: ThemePreference; icon: typeof Sun; message: "system" | "light" | "dark" }[] = [
  { value: "system", icon: Monitor, message: "system" },
  { value: "light", icon: Sun, message: "light" },
  { value: "dark", icon: Moon, message: "dark" },
];

export function ThemeMenu() {
  const t = useTranslations("common");
  const { theme, setTheme } = useThemePreference();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-lg" aria-label={t("chooseTheme")}>
          {theme === "system" ? <Monitor aria-hidden="true" /> : theme === "dark" ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuLabel>{t("theme")}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup value={theme} onValueChange={(value) => setTheme(value as ThemePreference)}>
          {themeOptions.map(({ value, icon: Icon, message }) => (
            <DropdownMenuRadioItem key={value} value={value}>
              <Icon aria-hidden="true" />{t(message)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function LocaleSwitcher({ className, onLocaleChange }: { className?: string; onLocaleChange?: () => void }) {
  const t = useTranslations("common");
  const locale = currentAppLocale(useLocale());
  const isNarrowViewport = useSyncExternalStore(subscribeNarrowViewport, getNarrowViewport, () => false);
  const pathname = usePathname();
  const router = useRouter();
  const changeLocale = (value: string) => {
    const nextLocale = value as AppLocale;
    window.localStorage.setItem("daymark-language", nextLocale);
    document.documentElement.lang = nextLocale;
    onLocaleChange?.();
    router.push(localizePath(pathname, nextLocale));
  };
  const languageName = locale === "vi-VN" ? t("vietnamese") : t("english");

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="default" aria-label={`${t("language")}: ${languageName}`} className={`locale-menu-trigger h-9 ${className ?? ""}`}>
          <span>{languageName}</span><ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={isNarrowViewport ? "start" : "end"} className="min-w-44">
        <DropdownMenuLabel>{t("language")}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup value={locale} onValueChange={changeLocale}>
          <DropdownMenuRadioItem value="en-US">{t("english")}</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="vi-VN">{t("vietnamese")}</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
