"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { Bell, RotateCcw, Save, Settings2, ShieldCheck, UserRound } from "lucide-react";
import { toast } from "sonner";
import { AppPage, AppShell, PageHeading } from "@/components/app-shell";
import { useThemePreference, useWorkspaceData, type ThemePreference, type WorkspaceProfile } from "@/components/providers";
import { PersonAvatar } from "@/components/ui-kit";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LocaleSwitcher } from "@/components/theme-controls";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { localizePath } from "@/lib/locales";

type Preferences = {
  weeklySummary: boolean;
  taskUpdates: boolean;
  productNews: boolean;
  defaultView: "list" | "board";
  density: number;
  timezone: string;
  language: string;
};

const defaults: Preferences = {
  weeklySummary: true,
  taskUpdates: true,
  productNews: false,
  defaultView: "list",
  density: 50,
  timezone: "America/Los_Angeles",
  language: "en-US",
};

const defaultProfile: WorkspaceProfile = { name: "Olivia Chen", email: "olivia@daymark.studio", role: "Product lead" };
const themes: { value: ThemePreference; key: "system" | "light" | "dark"; note: "followDevice" | "clearAndBright" | "lowLight" }[] = [
  { value: "system", key: "system", note: "followDevice" },
  { value: "light", key: "light", note: "clearAndBright" },
  { value: "dark", key: "dark", note: "lowLight" },
];

function SettingsContent() {
  const t = useTranslations("settings");
  const c = useTranslations("common");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useThemePreference();
  const { profile, setProfile } = useWorkspaceData();
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [role, setRole] = useState(profile.role);
  const [preferences, setPreferences] = useState<Preferences>(defaults);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [resetOpen, setResetOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem("daymark-settings") ?? "{}") as Partial<Preferences> & Partial<WorkspaceProfile>;
      // Restore browser-only settings after the static shell hydrates.
      if (typeof saved.name === "string") {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setName(saved.name);
      }
      if (typeof saved.email === "string") {
        setEmail(saved.email);
      }
      if (typeof saved.role === "string") {
        setRole(saved.role);
      }
      setPreferences({ ...defaults, ...saved, language: locale });
    } catch {
      setPreferences({ ...defaults, language: locale });
    }
  }, [locale]);

  useEffect(() => {
    const density = preferences.density < 35 ? "comfortable" : preferences.density > 65 ? "compact" : "balanced";
    document.documentElement.dataset.density = density;
  }, [preferences.density]);

  const updatePreference = <K extends keyof Preferences>(key: K, value: Preferences[K]) => setPreferences((current) => ({ ...current, [key]: value }));
  const save = () => {
    const nextErrors: Record<string, string> = {};
    if (name.trim().length < 2) nextErrors.name = t("nameError");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) nextErrors.email = t("emailError");
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      toast.error(t("checkFields"), { description: t("notSaved") });
      return;
    }
    const nextProfile = { name: name.trim(), email: email.trim(), role: role.trim() || defaultProfile.role };
    setProfile(nextProfile);
    localStorage.setItem("daymark-settings", JSON.stringify({ ...preferences, language: locale, ...nextProfile }));
    toast.success(t("saved"), { description: t("savedBody") });
  };
  const reset = () => {
    setName(defaultProfile.name);
    setEmail(defaultProfile.email);
    setRole(defaultProfile.role);
    setPreferences({ ...defaults, language: "en-US" });
    setProfile(defaultProfile);
    setTheme("system");
    setErrors({});
    localStorage.removeItem("daymark-settings");
    localStorage.setItem("daymark-language", "en-US");
    document.documentElement.dataset.density = "balanced";
    toast.success(t("resetSuccess"), { description: t("resetSuccessBody") });
    setResetOpen(false);
    router.push(localizePath(pathname, "en-US"));
  };
  const initials = name.trim().split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "OC";

  return (
    <AppPage>
      <PageHeading title={t("title")} description={t("description")} action={<><Button variant="outline" size="sm" onClick={() => setResetOpen(true)}><RotateCcw aria-hidden="true" />{c("reset")}</Button><Button size="sm" onClick={save}><Save aria-hidden="true" />{c("saveChanges")}</Button></>} />
      <Tabs defaultValue="profile" orientation="vertical" className="settings-layout">
        <TabsList variant="navigation" className="settings-tabs">
          <TabsTrigger value="profile"><UserRound aria-hidden="true" />{t("profileTab")}</TabsTrigger>
          <TabsTrigger value="preferences"><Settings2 aria-hidden="true" />{t("preferencesTab")}</TabsTrigger>
          <TabsTrigger value="notifications"><Bell className="size-4" aria-hidden="true" />{t("notificationsTab")}</TabsTrigger>
        </TabsList>

        <div className="settings-content">
          <TabsContent value="profile" className="mt-0 space-y-4">
            <section className="surface surface-content settings-section">
              <div className="settings-section-heading"><h2 className="section-title">{t("personalInfo")}</h2><p className="section-note">{t("personalInfoBody")}</p></div>
              <div className="profile-summary"><PersonAvatar initials={initials} name={name} size="large" /><div><p>{t("profilePhoto")}</p><span>{t("initialsPhoto")}</span></div></div>
              <div className="form-grid">
                <div className="field"><Label htmlFor="profile-name">{t("fullName")}</Label><Input id="profile-name" value={name} onChange={(event) => setName(event.target.value)} aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "profile-name-error" : undefined} />{errors.name && <p id="profile-name-error" className="field-error" role="alert">{errors.name}</p>}</div>
                <div className="field"><Label htmlFor="profile-email">{t("email")}</Label><Input id="profile-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "profile-email-error" : undefined} />{errors.email && <p id="profile-email-error" className="field-error" role="alert">{errors.email}</p>}</div>
                <div className="field"><Label htmlFor="profile-role">{t("role")}</Label><Input id="profile-role" value={role} onChange={(event) => setRole(event.target.value)} /></div>
                <div className="field"><Label htmlFor="profile-timezone">{t("timezone")}</Label><Select value={preferences.timezone} onValueChange={(value) => updatePreference("timezone", value)}><SelectTrigger id="profile-timezone" className="w-full"><SelectValue /></SelectTrigger><SelectContent>{([["America/Los_Angeles", "pacificTime"], ["America/New_York", "easternTime"], ["Europe/London", "londonTime"], ["Asia/Singapore", "singaporeTime"], ["Asia/Tokyo", "tokyoTime"]] as const).map(([value, label]) => <SelectItem value={value} key={value}>{t(label)}</SelectItem>)}</SelectContent></Select></div>
              </div>
            </section>
            <section className="surface surface-content settings-section">
              <div className="surface-heading !px-0 !pt-0"><div><h2>{t("accountAccess")}</h2><p>{t("accountAccessBody")}</p></div><ShieldCheck className="size-4 text-muted-foreground" aria-hidden="true" /></div>
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4"><div><p className="text-sm font-medium">{t("security")}</p><p className="mt-1 text-xs text-muted-foreground">{t("authNotConnected")}</p></div><Button variant="outline" size="sm" onClick={() => toast.info(c("demoOnly"), { description: t("manageAccessToast") })}>{t("manageAccess")}</Button></div>
            </section>
          </TabsContent>

          <TabsContent value="preferences" className="mt-0 space-y-4">
            <section className="surface surface-content settings-section">
              <div className="settings-section-heading"><h2 className="section-title">{t("appearance")}</h2><p className="section-note">{t("appearanceBody")}</p></div>
              <div className="field"><Label>{t("colorTheme")}</Label><RadioGroup value={theme} onValueChange={(value) => setTheme(value as ThemePreference)} className="appearance-options">
                {themes.map((item) => <label htmlFor={`theme-${item.value}`} className="appearance-option" data-selected={theme === item.value} key={item.value}><RadioGroupItem id={`theme-${item.value}`} value={item.value} /><span><p>{c(item.key)}</p><span>{t(item.note)}</span></span></label>)}
              </RadioGroup></div>
            </section>
            <section className="surface surface-content settings-section">
              <div className="settings-section-heading"><h2 className="section-title">{t("workspaceDefaults")}</h2><p className="section-note">{t("workspaceDefaultsBody")}</p></div>
              <div className="grid gap-6 sm:grid-cols-2">
                <div className="field"><Label>{t("defaultTaskView")}</Label><RadioGroup orientation="horizontal" value={preferences.defaultView} onValueChange={(value) => updatePreference("defaultView", value as Preferences["defaultView"])} className="flex flex-wrap gap-5">{(["list", "board"] as const).map((value) => <label htmlFor={`view-${value}`} className="flex items-center gap-2 text-sm" key={value}><RadioGroupItem id={`view-${value}`} value={value} />{t(value)}</label>)}</RadioGroup></div>
                <div className="field"><Label>{c("language")}</Label><LocaleSwitcher className="w-full" /><p className="field-help">{t("languageNote")}</p></div>
                <div className="field sm:col-span-2"><Label>{t("density")}</Label><div className="density-control"><div className="density-scale"><Slider value={[preferences.density]} onValueChange={(value) => updatePreference("density", value[0] ?? 50)} min={30} max={70} step={1} aria-label={t("density")} aria-describedby="density-scale-labels" /><div className="density-labels" id="density-scale-labels"><span>{t("comfortable")}</span><span>{t("balanced")}</span><span>{t("compact")}</span></div></div></div></div>
              </div>
            </section>
          </TabsContent>

          <TabsContent value="notifications" className="mt-0">
            <section className="surface surface-content settings-section">
              <div className="settings-section-heading"><h2 className="section-title">{t("notificationsTitle")}</h2><p className="section-note">{t("notificationsBody")}</p></div>
              {([{ key: "weeklySummary" as const, title: t("weeklySummary"), body: t("weeklySummaryBody") }, { key: "taskUpdates" as const, title: t("taskUpdates"), body: t("taskUpdatesBody") }, { key: "productNews" as const, title: t("productNews"), body: t("productNewsBody") }]).map((item) => <div className="switch-row" key={item.key}><div><p>{item.title}</p><span>{item.body}</span></div><Switch checked={preferences[item.key]} onCheckedChange={(checked) => updatePreference(item.key, checked)} aria-label={item.title} /></div>)}
              <p className="border-t border-border pt-4 text-xs text-muted-foreground">{t("emailSimulated")}</p>
            </section>
          </TabsContent>
        </div>
      </Tabs>
      <AlertDialog open={resetOpen} onOpenChange={setResetOpen}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{t("resetTitle")}</AlertDialogTitle><AlertDialogDescription>{t("resetDescription")}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>{t("keepSettings")}</AlertDialogCancel><AlertDialogAction onClick={reset}>{t("resetAction")}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </AppPage>
  );
}

export function SettingsScreen() {
  return <AppShell><SettingsContent /></AppShell>;
}
