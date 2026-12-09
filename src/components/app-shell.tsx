"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowUpRight, Bell, ChevronDown, CircleHelp, Command as CommandIcon, FolderKanban, Home, Inbox, LogOut, Menu, Moon, Plus, Search, Settings2, Sun, Users } from "lucide-react";
import { toast } from "sonner";
import { useThemePreference } from "@/components/providers";
import { PersonAvatar } from "@/components/ui-kit";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator, CommandShortcut } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { TaskEditorDialog } from "@/components/task-editor-dialog";
import { activity } from "@/lib/data";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarProvider } from "@/components/ui/sidebar";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";

const navGroups = [
  { label: "Workspace", links: [{ href: "/dashboard/", title: "Overview", icon: Home }, { href: "/projects/", title: "Projects", icon: FolderKanban }, { href: "/tasks/", title: "My tasks", icon: Inbox, count: "8" }] },
  { label: "Manage", links: [{ href: "/settings/", title: "Settings", icon: Settings2 }] },
];

export function Brand({ compact = false }: { compact?: boolean }) {
  return <Link href="/" className="inline-flex items-center gap-2.5 font-semibold tracking-[-.035em]" aria-label="Daymark home">
    <span className="grid size-7 place-items-center rounded-[8px] bg-[var(--primary)] text-[var(--primary-foreground)]"><span className="size-[9px] rotate-45 rounded-[2px] bg-current" /></span>
    {!compact && <span className="text-[15px]">daymark</span>}
  </Link>;
}

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return <nav aria-label="Workspace navigation" className="mt-7 space-y-1">
    {navGroups.map((group) => <div key={group.label}>
      <div className="nav-section-label">{group.label}</div>
      {group.links.map(({ href, title, icon: Icon, count }) => <Link key={href} href={href} onClick={onNavigate} className="nav-link" aria-current={pathname === href ? "page" : undefined}>
        <Icon className="nav-icon" strokeWidth={1.7} /><span className="flex-1">{title}</span>{count && <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">{count}</span>}
      </Link>)}
    </div>)}
    <div className="nav-section-label">Your teams</div>
    <Link href="/projects/" className="nav-link" onClick={onNavigate}><span className="grid size-5 place-items-center rounded bg-[#e5eee8] text-[9px] font-bold text-[#47765e] dark:bg-[#304638] dark:text-[#c4ddcb]">D</span><span className="flex-1">Daymark Studio</span><ChevronDown className="size-3.5" /></Link>
  </nav>;
}

function ThemeMenu() {
  const { theme, setTheme } = useThemePreference();
  return <DropdownMenu>
    <Tooltip><TooltipTrigger asChild><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="Choose color theme"><Sun className="size-[17px] dark:hidden" /><Moon className="hidden size-[17px] dark:block" /></Button></DropdownMenuTrigger></TooltipTrigger><TooltipContent>Appearance</TooltipContent></Tooltip>
    <DropdownMenuContent align="end" className="w-48">
      <DropdownMenuLabel>Appearance</DropdownMenuLabel><DropdownMenuSeparator />
      <DropdownMenuRadioGroup value={theme} onValueChange={(value) => setTheme(value as "system" | "light" | "dark")}>
        <DropdownMenuRadioItem value="system"><span className="flex items-center gap-2"><CommandIcon className="size-4 text-muted-foreground" />System</span></DropdownMenuRadioItem>
        <DropdownMenuRadioItem value="light"><span className="flex items-center gap-2"><Sun className="size-4 text-muted-foreground" />Light</span></DropdownMenuRadioItem>
        <DropdownMenuRadioItem value="dark"><span className="flex items-center gap-2"><Moon className="size-4 text-muted-foreground" />Dark</span></DropdownMenuRadioItem>
      </DropdownMenuRadioGroup>
    </DropdownMenuContent>
  </DropdownMenu>;
}

function CommandSearch({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter();
  const navigate = (path: string) => { onOpenChange(false); router.push(path); };
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="overflow-hidden p-0 sm:max-w-[540px]">
      <DialogHeader className="sr-only"><DialogTitle>Search Daymark</DialogTitle><DialogDescription>Find a page or jump to an action.</DialogDescription></DialogHeader>
      <Command className="rounded-xl">
        <CommandInput placeholder="Search pages, projects, or actions..." />
        <CommandList className="max-h-[360px]">
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup heading="Navigate">
            <CommandItem onSelect={() => navigate("/dashboard/")}><Home />Overview <CommandShortcut>K O</CommandShortcut></CommandItem>
            <CommandItem onSelect={() => navigate("/projects/")}><FolderKanban />Projects</CommandItem>
            <CommandItem onSelect={() => navigate("/tasks/")}><Inbox />My tasks</CommandItem>
            <CommandItem onSelect={() => navigate("/settings/")}><Settings2 />Settings</CommandItem>
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Quick actions">
            <CommandItem onSelect={() => { onOpenChange(false); window.dispatchEvent(new Event("daymark:new-task")); }}><Plus />Create a task</CommandItem>
            <CommandItem onSelect={() => navigate("/settings/")}><Users />Invite a teammate</CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    </DialogContent>
  </Dialog>;
}

function NotificationMenu() {
  const [read, setRead] = useState(false);
  return <Popover>
    <PopoverTrigger asChild><Button variant="ghost" size="icon" aria-label="Notifications" className="relative"><Bell className="size-[17px]" />{!read && <span className="absolute right-[8px] top-[7px] size-1.5 rounded-full bg-[#d2765d] ring-2 ring-[var(--background)]" />}</Button></PopoverTrigger>
    <PopoverContent align="end" className="w-[340px] p-0">
      <div className="flex items-center justify-between border-b border-border px-4 py-3"><div><p className="text-sm font-semibold">Notifications</p><p className="mt-0.5 text-[11px] text-muted-foreground">Updates from your workspace</p></div><Button variant="ghost" size="sm" className="h-7 text-[11px]" onClick={() => setRead(true)}>Mark all read</Button></div>
      {activity.slice(0, 3).map((item) => <div key={item.name} className="flex gap-3 border-b border-border/70 px-4 py-3 last:border-0"><PersonAvatar initials={item.initials} size="small" /><p className="min-w-0 flex-1 text-[11px] leading-5"><span className="font-semibold">{item.name}</span> {item.action}<span className="block text-[10px] text-muted-foreground">{item.time}</span></p></div>)}
    </PopoverContent>
  </Popover>;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const title = navGroups.flatMap((group) => group.links).find((item) => item.href === pathname)?.title ?? "Workspace";

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); setSearchOpen(true); }
      if (event.key.toLowerCase() === "c" && !["INPUT", "TEXTAREA"].includes((event.target as HTMLElement).tagName) && !event.metaKey && !event.ctrlKey) setCreateOpen(true);
    };
    const create = () => setCreateOpen(true);
    window.addEventListener("keydown", keydown);
    window.addEventListener("daymark:new-task", create);
    return () => { window.removeEventListener("keydown", keydown); window.removeEventListener("daymark:new-task", create); };
  }, []);

  const signOutDemo = () => toast.info("Demo workspace", { description: "Sign out is simulated in this frontend preview." });

  return <SidebarProvider className="workspace-shell">
    <Sidebar collapsible="none" className="workspace-sidebar" aria-label="Main sidebar">
      <SidebarHeader className="flex-row items-center justify-between px-4 pb-1 pt-5"><Brand /><Button variant="ghost" size="icon-sm" aria-label="Workspace options" onClick={() => toast.message("Daymark Studio", { description: "Your product design workspace." })}><ChevronDown className="size-4 text-muted-foreground" /></Button></SidebarHeader>
      <SidebarContent className="px-3"><SidebarNav /></SidebarContent>
      <SidebarFooter className="mt-auto space-y-2 px-3 pb-4">
        <div className="rounded-lg border border-border bg-muted/50 p-3"><div className="flex items-center gap-2 text-[11px] font-medium"><span className="size-1.5 rounded-full bg-[var(--success)]" />All systems operational</div><p className="mt-1.5 pl-3.5 text-[10px] text-muted-foreground">Last synced just now</p></div>
        <DropdownMenu><DropdownMenuTrigger asChild><button className="flex w-full items-center gap-2.5 rounded-lg p-2 text-left transition-colors hover:bg-muted"><PersonAvatar initials="OC" /><span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold">Olivia Chen</span><span className="block truncate text-[10px] text-muted-foreground">olivia@daymark.studio</span></span><ChevronDown className="size-4 text-muted-foreground" /></button></DropdownMenuTrigger><DropdownMenuContent side="top" align="end" className="w-[218px]"><DropdownMenuLabel>My account</DropdownMenuLabel><DropdownMenuItem asChild><Link href="/settings/"><Settings2 />Settings</Link></DropdownMenuItem><DropdownMenuItem onSelect={() => toast.message("Help center", { description: "You are viewing the interactive Daymark demo." })}><CircleHelp />Help center</DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem onSelect={signOutDemo}><LogOut />Sign out <DropdownMenuShortcut>⇧⌘Q</DropdownMenuShortcut></DropdownMenuItem></DropdownMenuContent></DropdownMenu>
      </SidebarFooter>
    </Sidebar>

    <main className="workspace-main">
      <header className="workspace-topbar">
        <div className="flex items-center gap-3">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}><SheetTrigger asChild><Button className="md:hidden" variant="ghost" size="icon" aria-label="Open navigation"><Menu className="size-5" /></Button></SheetTrigger><SheetContent side="left" className="w-[280px] p-4"><SheetHeader className="sr-only"><SheetTitle>Workspace navigation</SheetTitle></SheetHeader><Brand /><SidebarNav onNavigate={() => setMobileOpen(false)} /></SheetContent></Sheet>
          <div className="hidden h-4 w-px bg-border sm:block" /><Breadcrumb><BreadcrumbList className="text-xs"><BreadcrumbItem><BreadcrumbLink asChild><Link href="/dashboard/">Workspace</Link></BreadcrumbLink></BreadcrumbItem><BreadcrumbSeparator /><BreadcrumbItem><BreadcrumbPage className="text-xs font-medium">{title}</BreadcrumbPage></BreadcrumbItem></BreadcrumbList></Breadcrumb>
        </div>
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="sm" className="hidden h-8 gap-2 px-2.5 text-muted-foreground sm:flex" onClick={() => setSearchOpen(true)}><Search className="size-3.5" /><span>Search</span><kbd className="ml-5 rounded border border-border px-1 py-0.5 text-[9px] font-medium">⌘ K</kbd></Button>
          <Button variant="ghost" size="icon" className="sm:hidden" aria-label="Search" onClick={() => setSearchOpen(true)}><Search className="size-4" /></Button>
          <NotificationMenu />
          <ThemeMenu />
          <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="ml-1 rounded-full" aria-label="Account menu"><PersonAvatar initials="OC" size="small" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuLabel>Olivia Chen</DropdownMenuLabel><DropdownMenuItem asChild><Link href="/settings/"><Settings2 />Settings</Link></DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem onSelect={signOutDemo}><LogOut />Sign out</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
        </div>
      </header>
      {children}
    </main>
    <CommandSearch open={searchOpen} onOpenChange={setSearchOpen} />
    {createOpen && <TaskEditorDialog open={createOpen} onOpenChange={setCreateOpen} />}
  </SidebarProvider>;
}

export function AppPage({ children }: { children: React.ReactNode }) {
  return <div className="page-content">{children}</div>;
}

export function PageHeading({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: React.ReactNode }) {
  return <div className="page-heading"><div>{eyebrow && <div className="eyebrow">{eyebrow}</div>}<h1 className="page-title">{title}</h1>{description && <p className="page-subtitle">{description}</p>}</div>{action && <div className="flex shrink-0 items-center gap-2">{action}</div>}</div>;
}

export function DemoHint() {
  return <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-1 text-[10px] text-muted-foreground"><span className="size-1.5 rounded-full bg-[var(--success)]" />Interactive demo</span>;
}

export function AccountMenu() {
  return <Button variant="outline" size="sm" asChild><Link href="/sign-in/">Sign in <ArrowUpRight className="ml-1 size-3.5" /></Link></Button>;
}
