"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Bell, ChevronUp, CircleHelp, Info, LayoutDashboard, ListTodo, LogOut, Menu, Plus, Search, Settings2, FolderKanban } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { TaskEditorDialog } from "@/components/task-editor-dialog";
import { PersonAvatar } from "@/components/ui-kit";
import { LocalizedLink } from "@/components/localized-link";
import { ThemeMenu, LocaleSwitcher } from "@/components/theme-controls";
import { useWorkspaceData } from "@/components/providers";
import { brandMarkUrl } from "@/lib/brand-assets";
import { localizePath, normalizePathname, type AppLocale } from "@/lib/locales";
import Image from "next/image";

const links = [
  { href: "/dashboard/", key: "dashboard" as const, icon: LayoutDashboard },
  { href: "/projects/", key: "projects" as const, icon: FolderKanban },
  { href: "/tasks/", key: "tasks" as const, icon: ListTodo },
  { href: "/settings/", key: "settings" as const, icon: Settings2 },
];

export function Brand({ href = "/" }: { href?: string }) {
  const t = useTranslations("common");
  return (
    <LocalizedLink href={href} className="brand-lockup" aria-label={t("brandHome")}>
      <Image className="brand-mark" src={brandMarkUrl} alt="" aria-hidden="true" width={23} height={23} unoptimized />
      <span>Daymark</span>
    </LocalizedLink>
  );
}

function Navigation({ onNavigate, ariaLabel }: { onNavigate?: () => void; ariaLabel?: string }) {
  const pathname = normalizePathname(usePathname());
  const t = useTranslations("common");
  const nav = useTranslations("shell");
  return (
    <nav aria-label={ariaLabel ?? nav("workspaceGroup")} className="space-y-6">
      <div>
        <p className="nav-section-label">{nav("workspaceGroup")}</p>
        <div className="mt-2 space-y-1">
          {links.slice(0, 3).map(({ href, key, icon: Icon }) => {
            const active = pathname.startsWith(href.replace(/\/$/, ""));
            return (
              <LocalizedLink key={href} href={href} onClick={onNavigate} aria-current={active ? "page" : undefined} className={`nav-link${active ? " nav-link-active" : ""}`}>
                <Icon aria-hidden="true" />{t(key)}
              </LocalizedLink>
            );
          })}
        </div>
      </div>
      <div>
        <p className="nav-section-label">{nav("personalGroup")}</p>
        <LocalizedLink href="/settings/" onClick={onNavigate} aria-current={pathname.startsWith("/settings") ? "page" : undefined} className={`nav-link mt-2${pathname.startsWith("/settings") ? " nav-link-active" : ""}`}>
          <Settings2 aria-hidden="true" />{t("settings")}
        </LocalizedLink>
      </div>
    </nav>
  );
}

function CommandSearch({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("common");
  const s = useTranslations("shell");
  const router = useRouter();
  const locale = useLocale();
  const routes = useMemo(() => links.map((item) => ({ ...item, title: t(item.key) })), [t]);
  const openRoute = (href: string) => {
    onOpenChange(false);
    router.push(localizePath(href, locale as AppLocale));
  };
  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} title={s("commandTitle")} description={s("commandHint")}>
      <Command>
        <CommandInput placeholder={s("commandHint")} />
        <CommandList>
          <CommandEmpty>{s("noCommands")}</CommandEmpty>
          <CommandGroup heading={s("workspaceGroup")}>
            {routes.map((route) => (
              <CommandItem key={route.href} value={route.title} onSelect={() => openRoute(route.href)}>
                <route.icon aria-hidden="true" />{route.title}<span className="ml-auto text-xs text-muted-foreground">{s("goTo", { page: route.title })}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup>
            <CommandItem value={s("createTaskAction")} onSelect={() => { onOpenChange(false); window.dispatchEvent(new Event("daymark:new-task")); }}>
              <Plus aria-hidden="true" />{s("createTaskAction")}
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  );
}

function NotificationsMenu() {
  const t = useTranslations("common");
  const s = useTranslations("shell");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-lg" aria-label={t("notifications")}><Bell aria-hidden="true" /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72 p-0">
        <DropdownMenuLabel className="px-4 py-3 font-medium">{t("notificationSummary")}</DropdownMenuLabel>
        <DropdownMenuSeparator className="mx-4" />
        <div className="notification-summary-row">
          <span className="notification-icon-frame" aria-hidden="true"><Bell className="size-4" /></span>
          <div className="min-w-0"><p className="text-sm font-medium">{s("notificationTitle")}</p><p className="mt-1 text-sm text-muted-foreground">{s("notificationBody")}</p></div>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function AccountMenu({ layout = "compact" }: { layout?: "compact" | "sidebar" }) {
  const t = useTranslations("common");
  const s = useTranslations("shell");
  const { profile } = useWorkspaceData();
  const showIdentity = layout === "sidebar";
  const initials = profile.name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size={showIdentity ? "default" : "icon-lg"}
          className={showIdentity ? "account-trigger account-trigger-rail" : "account-trigger"}
          aria-label={showIdentity ? `${t("account")}: ${profile.name}` : t("account")}
        >
          <PersonAvatar initials={initials || "OC"} name={profile.name} />
          {showIdentity && <span className="account-trigger-copy"><span className="account-trigger-name">{profile.name}</span><span className="account-trigger-email">{profile.email}</span></span>}
          {showIdentity && <ChevronUp aria-hidden="true" />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="font-normal">
          <span className="block text-sm font-medium">{profile.name}</span>
          <span className="mt-1 block truncate text-xs text-muted-foreground">{profile.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild><LocalizedLink href="/settings/"><Settings2 aria-hidden="true" />{t("settings")}</LocalizedLink></DropdownMenuItem>
        <DropdownMenuItem onSelect={() => toast.info(s("workspaceName"), { description: t("simulated") })}><CircleHelp aria-hidden="true" />{t("help")}</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => toast.info(t("demoOnly"), { description: t("simulated") })}><LogOut aria-hidden="true" />{t("signOut")}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const t = useTranslations("common");
  const s = useTranslations("shell");
  const [searchOpen, setSearchOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  const normalizedPath = normalizePathname(pathname);
  const titleKey = links.find((link) => normalizedPath.startsWith(link.href.replace(/\/$/, "")))?.key ?? "dashboard";

  useEffect(() => {
    const root = document.documentElement;
    const body = document.body;
    const pixels = (value: string) => Number.parseFloat(value) || 0;
    const readBodyInsets = () => {
      const style = getComputedStyle(body);
      return { margin: pixels(style.marginRight), padding: pixels(style.paddingRight) };
    };
    let baseline = readBodyInsets();

    const syncScrollbarCompensation = () => {
      if (!body.hasAttribute("data-scroll-locked")) {
        root.removeAttribute("data-scroll-lock-compensated");
        baseline = readBodyInsets();
        return;
      }

      const style = getComputedStyle(body);
      const librarySize = pixels(style.getPropertyValue("--removed-body-scroll-bar-size"));
      const marginDelta = Math.abs(pixels(style.marginRight) - baseline.margin);
      const paddingDelta = Math.abs(pixels(style.paddingRight) - baseline.padding);
      root.toggleAttribute("data-scroll-lock-compensated", Math.max(librarySize, marginDelta, paddingDelta) > 1);
    };

    const observer = new MutationObserver(syncScrollbarCompensation);
    observer.observe(body, { attributes: true, attributeFilter: ["data-scroll-locked", "style"] });
    syncScrollbarCompensation();
    return () => {
      observer.disconnect();
      root.removeAttribute("data-scroll-lock-compensated");
    };
  }, []);

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isEditing = target?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "");
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
      if (event.key.toLowerCase() === "c" && !isEditing && !event.metaKey && !event.ctrlKey && !event.altKey) setCreateOpen(true);
    };
    const create = () => setCreateOpen(true);
    window.addEventListener("keydown", keydown);
    window.addEventListener("daymark:new-task", create);
    return () => {
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("daymark:new-task", create);
    };
  }, []);

  return (
    <div className="app-frame">
      <aside className="desktop-rail">
        <div className="rail-top"><Brand href="/dashboard/" /><span className="workspace-chip">{s("workspaceName")}</span></div>
        <Navigation />
        <footer className="rail-bottom">
          <div className="rail-tip" role="note"><span className="rail-tip-mark" aria-hidden="true"><Info /></span><div className="rail-tip-copy"><p>{t("demoOnly")}</p><span>{s("keyboardHint")}</span></div></div>
          <AccountMenu layout="sidebar" />
        </footer>
      </aside>

      <div className="workspace-area">
        <header className="workspace-topbar">
          <div className="topbar-leading">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild><Button variant="ghost" size="icon-lg" className="mobile-nav-trigger" aria-label={s("openNavigation")}><Menu aria-hidden="true" /></Button></SheetTrigger>
              <SheetContent side="left" className="mobile-nav-sheet">
                <SheetHeader><SheetTitle><Brand href="/dashboard/" /></SheetTitle></SheetHeader>
                <Navigation onNavigate={() => setMobileOpen(false)} ariaLabel={s("mobileNavigation")} />
                <div className="mobile-preferences"><span>{t("language")}</span><LocaleSwitcher className="w-full" onLocaleChange={() => setMobileOpen(false)} /><span>{t("theme")}</span><ThemeMenu /></div>
                <div className="mt-auto pt-6"><AccountMenu layout="sidebar" /></div>
              </SheetContent>
            </Sheet>
            <span className="topbar-context">{t("workspace")}<span aria-hidden="true">/</span><strong>{t(titleKey)}</strong></span>
          </div>
          <div className="topbar-actions">
            <Button variant="outline" size="lg" className="command-button" onClick={() => setSearchOpen(true)} aria-label={s("searchWorkspace")}>
              <Search aria-hidden="true" /><span>{t("search")}</span><kbd>⌘ K</kbd>
            </Button>
            <Button variant="default" size="lg" className="create-button" onClick={() => setCreateOpen(true)} aria-label={t("createTask")}><Plus aria-hidden="true" /><span>{t("createTask")}</span></Button>
            <LocaleSwitcher />
            <ThemeMenu />
            <NotificationsMenu />
            <AccountMenu />
          </div>
        </header>
        {children}
      </div>

      <CommandSearch open={searchOpen} onOpenChange={setSearchOpen} />
      {createOpen && <TaskEditorDialog open onOpenChange={setCreateOpen} />}
    </div>
  );
}

export function AppPage({ children }: { children: React.ReactNode }) {
  return <main className="page-content">{children}</main>;
}

export function PageHeading({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="page-heading">
      <div className="page-heading-copy"><h1>{title}</h1>{description && <p>{description}</p>}</div>
      {action && <div className="page-heading-action">{action}</div>}
    </div>
  );
}

export function PublicHeader({ children }: { children: React.ReactNode }) {
  return <header className="public-header"><Brand />{children}<div className="public-header-controls"><LocaleSwitcher /><ThemeMenu /></div></header>;
}

export function LandingFooter() {
  const copy = useTranslations("landing");
  return <footer className="public-footer"><Brand /><p>{copy("footerNote")}</p><span>{copy("copyright", { year: new Date().getFullYear() })}</span></footer>;
}
