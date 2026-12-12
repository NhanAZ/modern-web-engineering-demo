"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Bell, ChevronUp, CircleHelp, Command as CommandIcon, Info, LayoutDashboard, ListTodo, LogOut, Plus, Search, Settings2, FolderKanban, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { SheetClose } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { PersonAvatar } from "@/components/ui-kit";
import { LocalizedLink } from "@/components/localized-link";
import { ThemeMenu, LocaleSwitcher } from "@/components/theme-controls";
import { useWorkspaceData } from "@/components/providers";
import { brandMarkUrl } from "@/lib/brand-assets";
import { normalizePathname } from "@/lib/locales";
import Image from "next/image";

const links = [
  { href: "/dashboard/", key: "dashboard" as const, icon: LayoutDashboard },
  { href: "/projects/", key: "projects" as const, icon: FolderKanban },
  { href: "/tasks/", key: "tasks" as const, icon: ListTodo },
  { href: "/settings/", key: "settings" as const, icon: Settings2 },
];

const CommandSearch = dynamic(
  () => import("@/components/command-search").then((module) => module.CommandSearch),
  { ssr: false },
);
const TaskEditorDialog = dynamic(
  () => import("@/components/task-editor-dialog").then((module) => module.TaskEditorDialog),
  { ssr: false },
);

export function Brand({ href = "/" }: { href?: string }) {
  const t = useTranslations("common");
  return (
    <LocalizedLink href={href} className="brand-lockup" aria-label={t("brandHome")}>
      <Image className="brand-mark" src={brandMarkUrl} alt="" aria-hidden="true" width={23} height={23} unoptimized />
      <span>Daymark</span>
    </LocalizedLink>
  );
}

function WorkspaceActions() {
  const t = useTranslations("common");
  const s = useTranslations("shell");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchReady, setSearchReady] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [createReady, setCreateReady] = useState(false);
  const searchTriggerRef = useRef<HTMLButtonElement>(null);
  const createTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (connection?.saveData || /2g/.test(connection?.effectiveType ?? "")) return;

    const preload = () => {
      void import("@/components/command-search").then(() => setSearchReady(true));
      void import("@/components/task-editor-dialog").then(() => setCreateReady(true));
    };
    if (typeof window.requestIdleCallback === "function") {
      const idleId = window.requestIdleCallback(preload, { timeout: 1500 });
      return () => window.cancelIdleCallback(idleId);
    }

    const timeoutId = window.setTimeout(preload, 400);
    return () => window.clearTimeout(timeoutId);
  }, []);

  const loadSearch = useCallback(() => {
    void import("@/components/command-search").then(() => setSearchReady(true));
  }, []);
  const loadTaskEditor = useCallback(() => {
    void import("@/components/task-editor-dialog").then(() => setCreateReady(true));
  }, []);
  const openSearch = useCallback(() => {
    loadSearch();
    setSearchOpen(true);
  }, [loadSearch]);
  const openTaskEditor = useCallback(() => {
    loadTaskEditor();
    setCreateOpen(true);
  }, [loadTaskEditor]);
  const restoreSearchFocus = useCallback((event: Event) => {
    event.preventDefault();
    searchTriggerRef.current?.focus();
  }, []);
  const restoreCreateFocus = useCallback((event: Event) => {
    event.preventDefault();
    createTriggerRef.current?.focus();
  }, []);

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isEditing = target?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "");
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openSearch();
      }
      if (event.key.toLowerCase() === "c" && !isEditing && !event.metaKey && !event.ctrlKey && !event.altKey) openTaskEditor();
    };
    window.addEventListener("keydown", keydown);
    window.addEventListener("daymark:new-task", openTaskEditor);
    return () => {
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("daymark:new-task", openTaskEditor);
    };
  }, [openSearch, openTaskEditor]);

  return (
    <div className="topbar-actions">
      <Button ref={searchTriggerRef} variant="outline" size="lg" className="command-button" onPointerEnter={loadSearch} onFocus={loadSearch} onClick={openSearch} aria-label={s("searchWorkspace")}>
        <Search aria-hidden="true" /><span>{t("search")}</span><KbdGroup aria-hidden="true" className="command-shortcut"><Kbd data-shortcut-key="command"><CommandIcon className="size-3" aria-hidden="true" /></Kbd><Kbd data-shortcut-key="letter"><span data-shortcut-glyph="" className="relative top-[0.5px]">K</span></Kbd></KbdGroup>
      </Button>
      <Button ref={createTriggerRef} variant="default" size="lg" className="create-button" onPointerEnter={loadTaskEditor} onFocus={loadTaskEditor} onClick={openTaskEditor} aria-label={t("createTask")}><Plus aria-hidden="true" /><span>{t("createTask")}</span></Button>
      <LocaleSwitcher />
      <ThemeMenu />
      <NotificationsMenu />
      <AccountMenu />
      {searchReady && <CommandSearch open={searchOpen} onOpenChange={setSearchOpen} onCloseAutoFocus={restoreSearchFocus} />}
      {createReady && <TaskEditorDialog open={createOpen} onOpenChange={setCreateOpen} onCloseAutoFocus={restoreCreateFocus} />}
    </div>
  );
}

function Navigation({ onNavigate, ariaLabel }: { onNavigate?: () => void; ariaLabel?: string }) {
  const pathname = normalizePathname(usePathname());
  const t = useTranslations("common");
  const nav = useTranslations("shell");
  return (
    <nav aria-label={ariaLabel ?? nav("workspaceGroup")} className="space-y-6">
      <SidebarGroup className="nav-group">
        <SidebarGroupLabel className="nav-section-label">{nav("workspaceGroup")}</SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu className="nav-menu">
            {links.slice(0, 3).map(({ href, key, icon: Icon }) => {
              const active = pathname.startsWith(href.replace(/\/$/, ""));
              return (
                <SidebarMenuItem key={href}>
                  <SidebarMenuButton asChild isActive={active} className="nav-link">
                    <LocalizedLink href={href} onClick={onNavigate} aria-current={active ? "page" : undefined}>
                      <Icon aria-hidden="true" /><span>{t(key)}</span>
                    </LocalizedLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
      <SidebarGroup className="nav-group">
        <SidebarGroupLabel className="nav-section-label">{nav("personalGroup")}</SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu className="nav-menu">
            <SidebarMenuItem>
              <SidebarMenuButton asChild isActive={pathname.startsWith("/settings")} className="nav-link">
                <LocalizedLink href="/settings/" onClick={onNavigate} aria-current={pathname.startsWith("/settings") ? "page" : undefined}>
                  <Settings2 aria-hidden="true" /><span>{t("settings")}</span>
                </LocalizedLink>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    </nav>
  );
}

function WorkspaceSidebar() {
  const t = useTranslations("common");
  const s = useTranslations("shell");
  const { isMobile, setOpenMobile } = useSidebar();
  const sidebarLabel = isMobile ? s("mobileNavigation") : s("workspaceGroup");

  return (
    <Sidebar
      side="left"
      variant="sidebar"
      collapsible={isMobile ? "offcanvas" : "none"}
      className="desktop-rail"
      onMobileCloseAutoFocus={(event) => {
        event.preventDefault();
        document.querySelector<HTMLButtonElement>('[data-slot="sidebar-trigger"]')?.focus();
      }}
    >
      <SidebarHeader className="rail-top">
        <div className="sidebar-brand-row"><Brand href="/dashboard/" />{isMobile && <SheetClose asChild><Button variant="ghost" size="icon" className="sidebar-close-trigger" aria-label={s("closeNavigation")}><X aria-hidden="true" /></Button></SheetClose>}</div>
        <span className="workspace-chip">{s("workspaceName")}</span>
      </SidebarHeader>
      <SidebarContent className="mobile-nav-body">
        <Navigation onNavigate={() => isMobile && setOpenMobile(false)} ariaLabel={sidebarLabel} />
      </SidebarContent>
      <SidebarFooter className={`rail-bottom${isMobile ? " mobile-nav-footer" : ""}`}>
        {isMobile ? <>
          <div className="mobile-preferences"><span>{t("language")}</span><LocaleSwitcher className="w-full" onLocaleChange={() => setOpenMobile(false)} /><span>{t("theme")}</span><ThemeMenu /></div>
          <AccountMenu layout="sidebar" />
        </> : <>
          <div className="rail-tip" role="note"><span className="rail-tip-mark" aria-hidden="true"><Info /></span><div className="rail-tip-copy"><p>{t("demoOnly")}</p><span>{s("keyboardHint")}</span></div></div>
          <AccountMenu layout="sidebar" />
        </>}
      </SidebarFooter>
    </Sidebar>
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

  return (
    <SidebarProvider className="app-frame" style={{ "--sidebar-width": "clamp(208px, 16.11vw, 232px)" } as React.CSSProperties}>
      <WorkspaceSidebar />
      <SidebarInset className="workspace-area">
        <header className="workspace-topbar">
          <div className="topbar-leading">
            <SidebarTrigger className="mobile-nav-trigger" aria-label={s("openNavigation")} />
            <span className="topbar-context">{t("workspace")}<span aria-hidden="true">/</span><strong>{t(titleKey)}</strong></span>
          </div>
          <WorkspaceActions />
        </header>
        {children}
      </SidebarInset>

    </SidebarProvider>
  );
}

export function AppPage({ children }: { children: React.ReactNode }) {
  return <div className="page-content">{children}</div>;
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
