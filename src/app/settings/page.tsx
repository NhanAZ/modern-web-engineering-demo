"use client";

import { useEffect, useState } from "react";
import { Check, RotateCcw, Save, Settings2, ShieldCheck, UserRound } from "lucide-react";
import { toast } from "sonner";
import { AppPage, AppShell, PageHeading } from "@/components/app-shell";
import { PersonAvatar } from "@/components/ui-kit";
import { useThemePreference, type ThemePreference } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Slider } from "@/components/ui/slider";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

type Preferences = { weeklySummary: boolean; taskUpdates: boolean; productNews: boolean; defaultView: string; density: number; timezone: string; language: string };
const defaults: Preferences = { weeklySummary: true, taskUpdates: true, productNews: false, defaultView: "list", density: 50, timezone: "America/Los_Angeles", language: "en-US" };

function SettingsContent() {
  const { theme, setTheme } = useThemePreference();
  const [name, setName] = useState("Olivia Chen");
  const [email, setEmail] = useState("olivia@daymark.studio");
  const [role, setRole] = useState("Product lead");
  const [preferences, setPreferences] = useState(defaults);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [resetOpen, setResetOpen] = useState(false);

  useEffect(() => {
    try {
      const value = localStorage.getItem("daymark-settings");
      if (value) {
        const saved = JSON.parse(value) as Partial<Preferences> & { name?: string; email?: string; role?: string };
        // Restore browser-only settings after hydration to keep static HTML deterministic.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setName(saved.name ?? "Olivia Chen"); setEmail(saved.email ?? "olivia@daymark.studio"); setRole(saved.role ?? "Product lead");
        setPreferences({ ...defaults, ...saved });
      }
    } catch { toast.error("Could not load saved preferences", { description: "Default workspace settings are shown." }); }
  }, []);

  useEffect(() => {
    const mode = preferences.density < 35 ? "comfortable" : preferences.density > 65 ? "compact" : "balanced";
    document.documentElement.dataset.density = mode;
  }, [preferences.density]);

  const save = () => {
    const nextErrors: Record<string, string> = {};
    if (name.trim().length < 2) nextErrors.name = "Enter at least 2 characters.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) nextErrors.email = "Enter a valid email address.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) { toast.error("Check the highlighted fields", { description: "Your changes have not been saved." }); return; }
    localStorage.setItem("daymark-settings", JSON.stringify({ ...preferences, name: name.trim(), email: email.trim(), role }));
    toast.success("Settings saved", { description: "Your preferences are saved in this browser." });
  };

  const reset = () => {
    setName("Olivia Chen"); setEmail("olivia@daymark.studio"); setRole("Product lead"); setPreferences(defaults); setTheme("system"); setErrors({});
    localStorage.removeItem("daymark-settings"); toast.success("Settings reset", { description: "Your workspace is back to its default preferences." }); setResetOpen(false);
  };
  const updatePreference = <K extends keyof Preferences>(key: K, value: Preferences[K]) => setPreferences((current) => ({ ...current, [key]: value }));

  return <AppPage>
    <PageHeading eyebrow="Workspace / Settings" title="Settings" description="Make Daymark feel right for you and your team." action={<><Button variant="outline" size="sm" onClick={() => setResetOpen(true)}><RotateCcw className="size-3.5" />Reset</Button><Button size="sm" onClick={save}><Save className="size-3.5" />Save changes</Button></>} />
    <Tabs defaultValue="profile" className="grid items-start gap-5 md:grid-cols-[200px_1fr]">
      <TabsList className="h-auto w-full flex-row justify-start overflow-x-auto bg-transparent p-0 md:flex-col md:items-stretch">
        <TabsTrigger value="profile" className="justify-start gap-2 px-3 text-xs"><UserRound className="size-3.5" />Profile</TabsTrigger>
        <TabsTrigger value="preferences" className="justify-start gap-2 px-3 text-xs"><Settings2 className="size-3.5" />Preferences</TabsTrigger>
        <TabsTrigger value="notifications" className="justify-start gap-2 px-3 text-xs"><Check className="size-3.5" />Notifications</TabsTrigger>
      </TabsList>

      <div className="space-y-4">
        <TabsContent value="profile" className="mt-0 space-y-4">
          <section className="panel"><div className="panel-header"><div><h2 className="section-title">Personal information</h2><p className="mt-1 text-[11px] text-muted-foreground">Update the details your team sees.</p></div></div><div className="panel-divider p-5">
            <div className="mb-6 flex items-center gap-4"><PersonAvatar initials={name.trim().split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "OC"} name={name} size="large" /><div><p className="text-xs font-medium">Profile photo</p><p className="mt-1 text-[10px] text-muted-foreground">Initials are used in this frontend demo.</p></div></div>
            <div className="grid gap-4 sm:grid-cols-2"><div><Label htmlFor="profile-name" className="field-label">Full name</Label><Input id="profile-name" value={name} onChange={(event) => setName(event.target.value)} aria-invalid={Boolean(errors.name)} />{errors.name && <p className="field-error">{errors.name}</p>}</div><div><Label htmlFor="profile-email" className="field-label">Email address</Label><Input id="profile-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} aria-invalid={Boolean(errors.email)} />{errors.email && <p className="field-error">{errors.email}</p>}</div><div><Label htmlFor="profile-role" className="field-label">Role</Label><Input id="profile-role" value={role} onChange={(event) => setRole(event.target.value)} /></div><div><Label className="field-label">Time zone</Label><Select value={preferences.timezone} onValueChange={(value) => updatePreference("timezone", value)}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent>{[["America/Los_Angeles", "Pacific Time"], ["America/New_York", "Eastern Time"], ["Europe/London", "London"], ["Asia/Singapore", "Singapore"], ["Asia/Tokyo", "Tokyo"]].map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div></div>
          </div></section>
          <section className="panel"><div className="panel-header"><div><h2 className="section-title">Account access</h2><p className="mt-1 text-[11px] text-muted-foreground">Access controls are informational in this frontend preview.</p></div><ShieldCheck className="size-4 text-muted-foreground" /></div><div className="panel-divider flex items-center justify-between gap-4 p-5"><div><p className="text-xs font-medium">Password and security</p><p className="mt-1 text-[10px] text-muted-foreground">Authentication is not connected in this demo.</p></div><Button variant="outline" size="sm" onClick={() => toast.info("Demo only", { description: "Authentication and password management are not connected." })}>Manage access</Button></div></section>
        </TabsContent>

        <TabsContent value="preferences" className="mt-0 space-y-4">
          <section className="panel"><div className="panel-header"><div><h2 className="section-title">Appearance</h2><p className="mt-1 text-[11px] text-muted-foreground">Choose a theme that feels comfortable wherever you work.</p></div></div><div className="panel-divider p-5"><Label className="field-label">Color theme</Label><RadioGroup value={theme} onValueChange={(value) => setTheme(value as ThemePreference)} className="grid gap-2 sm:grid-cols-3">
            {[{ value: "system", title: "System", note: "Follow device" }, { value: "light", title: "Light", note: "Clear and bright" }, { value: "dark", title: "Dark", note: "Low light" }].map((item) => <label key={item.value} htmlFor={`theme-${item.value}`} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${theme === item.value ? "border-[var(--primary)] bg-muted/70" : "border-border hover:bg-muted/40"}`}><RadioGroupItem id={`theme-${item.value}`} value={item.value} className="mt-0.5" /><span><span className="block text-xs font-medium">{item.title}</span><span className="mt-1 block text-[10px] text-muted-foreground">{item.note}</span></span></label>)}
          </RadioGroup><p className="field-help">Theme preference is saved on this device and applies to menus and dialogs too.</p>
          <div className="mt-6 max-w-[420px]"><div className="mb-2 flex justify-between"><Label className="field-label mb-0">Content density</Label><span className="text-[10px] text-muted-foreground">{preferences.density < 35 ? "Comfortable" : preferences.density > 65 ? "Compact" : "Balanced"}</span></div><Slider value={[preferences.density]} onValueChange={([value]) => updatePreference("density", value)} min={0} max={100} step={10} aria-label="Content density" /><div className="mt-1 flex justify-between text-[9px] text-muted-foreground"><span>Comfortable</span><span>Compact</span></div><p className="field-help">Adjusts the workspace panel spacing to suit your preference.</p></div></div></section>
          <section className="panel"><div className="panel-header"><div><h2 className="section-title">Workspace defaults</h2><p className="mt-1 text-[11px] text-muted-foreground">Choose how you want to start your day.</p></div></div><div className="panel-divider p-5"><Label className="field-label">Default task view</Label><RadioGroup value={preferences.defaultView} onValueChange={(value) => updatePreference("defaultView", value)} className="flex flex-wrap gap-4">{[["list", "List"], ["board", "Board"]].map(([value, label]) => <label htmlFor={`view-${value}`} className="flex items-center gap-2 text-xs" key={value}><RadioGroupItem id={`view-${value}`} value={value} />{label}</label>)}</RadioGroup><div className="mt-5 max-w-[300px]"><Label className="field-label">Language</Label><Select value={preferences.language} onValueChange={(value) => updatePreference("language", value)}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="en-US">English (United States)</SelectItem><SelectItem value="en-GB">English (United Kingdom)</SelectItem></SelectContent></Select></div></div></section>
        </TabsContent>

        <TabsContent value="notifications" className="mt-0 space-y-4">
          <section className="panel"><div className="panel-header"><div><h2 className="section-title">Email notifications</h2><p className="mt-1 text-[11px] text-muted-foreground">Choose which workspace updates you would like to receive.</p></div></div><div className="panel-divider px-5">{[{ key: "weeklySummary" as const, title: "Weekly summary", note: "A Friday overview of progress, decisions, and what is next." }, { key: "taskUpdates" as const, title: "Task updates", note: "Get a note when someone assigns, mentions, or updates your work." }, { key: "productNews" as const, title: "Product notes", note: "Occasional updates about new Daymark features." }].map((item) => <div key={item.key} className="switch-track"><div><p className="text-xs font-medium">{item.title}</p><p className="mt-1 max-w-[460px] text-[10px] leading-5 text-muted-foreground">{item.note}</p></div><Switch checked={preferences[item.key]} onCheckedChange={(checked) => updatePreference(item.key, checked)} aria-label={item.title} /></div>)}</div><div className="border-t border-border px-5 py-3 text-[10px] text-muted-foreground">Email delivery is simulated. No messages are sent from this demo.</div></section>
        </TabsContent>
      </div>
    </Tabs>
    <AlertDialog open={resetOpen} onOpenChange={setResetOpen}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Reset your settings?</AlertDialogTitle><AlertDialogDescription>This will restore the demo&#39;s default profile and preferences on this device.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Keep my settings</AlertDialogCancel><AlertDialogAction onClick={reset}>Reset settings</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </AppPage>;
}

export default function SettingsPage() { return <AppShell><SettingsContent /></AppShell>; }
