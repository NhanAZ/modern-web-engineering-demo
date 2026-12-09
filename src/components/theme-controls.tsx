"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useLocale } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useThemePreference, type ThemePreference } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { localeFromSegment, localizePath, type AppLocale } from "@/lib/locales";

function currentAppLocale(locale: string): AppLocale {
  return localeFromSegment(locale) ?? (locale === "vi-VN" ? "vi-VN" : locale === "en-GB" ? "en-GB" : "en-US");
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
        <Button variant="ghost" size="icon" aria-label={t("chooseTheme")}>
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

export function LocaleSwitcher({ className }: { className?: string }) {
  const t = useTranslations("common");
  const locale = currentAppLocale(useLocale());
  const pathname = usePathname();
  const router = useRouter();
  const changeLocale = (value: string) => {
    const nextLocale = value as AppLocale;
    window.localStorage.setItem("daymark-language", nextLocale);
    router.push(localizePath(pathname, nextLocale));
  };

  return (
    <Select value={locale} onValueChange={changeLocale}>
      <SelectTrigger aria-label={t("language")} className={className ?? "w-[142px]"}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end">
        <SelectItem value="en-US">English (US)</SelectItem>
        <SelectItem value="en-GB">English (UK)</SelectItem>
        <SelectItem value="vi-VN">Tiếng Việt</SelectItem>
      </SelectContent>
    </Select>
  );
}
