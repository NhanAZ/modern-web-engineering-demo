"use client";

import { useState } from "react";
import { CalendarDays, LoaderCircle, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { AppPage, AppShell, PageHeading } from "@/components/app-shell";
import { PersonAvatar, PriorityMark, StatusBadge } from "@/components/ui-kit";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Checkbox } from "@/components/ui/checkbox";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { NavigationMenu, NavigationMenuContent, NavigationMenuItem, NavigationMenuLink, NavigationMenuList, NavigationMenuTrigger } from "@/components/ui/navigation-menu";
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from "@/components/ui/pagination";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetBody, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

function ShowcaseContent() {
  const t = useTranslations("showcase");
  const c = useTranslations("common");
  const [checked, setChecked] = useState(true);
  const [weekly, setWeekly] = useState(true);
  const [date, setDate] = useState<Date | undefined>(new Date(2026, 11, 12));
  const [capacity, setCapacity] = useState([64]);
  const [showcasePage, setShowcasePage] = useState(1);

  return (
    <AppPage>
      <PageHeading title={t("title")} description={t("description")} action={<Button size="sm" onClick={() => toast.success(t("showcaseToast"), { description: t("toastBody") })}><Plus aria-hidden="true" />{t("toast")}</Button>} />
      <div className="showcase-grid">
        <section className="surface surface-content showcase-section sm:col-span-2" aria-labelledby="avatar-variants-title">
          <h2 id="avatar-variants-title">{t("avatarVariants")}</h2>
          <p>{t("avatarVariantsBody")}</p>
          <div className="mt-5 flex flex-wrap items-end gap-5">
            <figure data-testid="avatar-size-sm" className="grid justify-items-center gap-2"><Avatar size="sm"><AvatarFallback>A</AvatarFallback></Avatar><figcaption className="text-xs text-muted-foreground">{t("avatarSmall")}</figcaption></figure>
            <figure data-testid="avatar-size-default" className="grid justify-items-center gap-2"><Avatar><AvatarFallback>OC</AvatarFallback></Avatar><figcaption className="text-xs text-muted-foreground">{t("avatarDefault")}</figcaption></figure>
            <figure data-testid="avatar-size-lg" className="grid justify-items-center gap-2"><Avatar size="lg"><AvatarFallback>RT</AvatarFallback></Avatar><figcaption className="text-xs text-muted-foreground">{t("avatarLarge")}</figcaption></figure>
            <figure data-testid="avatar-size-xl" className="grid justify-items-center gap-2"><Avatar size="xl"><AvatarFallback>OL</AvatarFallback></Avatar><figcaption className="text-xs text-muted-foreground">{t("avatarExtraLarge")}</figcaption></figure>
            <figure data-testid="avatar-image-loaded" className="grid justify-items-center gap-2"><Avatar size="lg"><AvatarImage src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'%3E%3Crect width='48' height='48' fill='%232c2c2c'/%3E%3C/svg%3E" alt="" /><AvatarFallback>IM</AvatarFallback></Avatar><figcaption className="text-xs text-muted-foreground">{t("avatarLoaded")}</figcaption></figure>
            <figure data-testid="avatar-image-failed" className="grid justify-items-center gap-2"><Avatar size="lg"><AvatarImage src="/avatar-fixture-missing.svg" alt="" /><AvatarFallback>OC</AvatarFallback></Avatar><figcaption className="text-xs text-muted-foreground">{t("avatarFailed")}</figcaption></figure>
          </div>
        </section>

        <section className="surface surface-content showcase-section"><h2>{t("buttons")}</h2><p>{t("buttonsBody")}</p><div className="showcase-controls"><Button size="sm">{t("small")}</Button><Button>{t("primary")}</Button><Button size="lg" variant="secondary">{t("large")}</Button><Button variant="outline">{t("outline")}</Button><Button variant="ghost">{t("ghost")}</Button><Button variant="destructive">{t("destructive")}</Button><Button variant="outline" size="icon" aria-label={c("createTask")}><Plus aria-hidden="true" /></Button><Button disabled>{t("disabled")}</Button></div><div className="mt-4 flex flex-wrap items-center gap-2"><Badge>{t("primary")}</Badge><Badge variant="secondary">{t("secondary")}</Badge><Badge variant="outline">{t("outline")}</Badge><Badge variant="destructive">{t("destructive")}</Badge></div><div className="form-grid mt-6"><div className="field"><Label htmlFor="sample-input">{t("input")}</Label><Input id="sample-input" placeholder={c("searchPlaceholder")} /></div><div className="field"><Label htmlFor="sample-select">{t("select")}</Label><Select defaultValue="design"><SelectTrigger id="sample-select" className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="design">Design</SelectItem><SelectItem value="engineering">Engineering</SelectItem><SelectItem value="research">Research</SelectItem></SelectContent></Select></div><div className="field sm:col-span-2"><Label htmlFor="sample-textarea">{t("textarea")}</Label><Textarea id="sample-textarea" placeholder={c("description")} /></div></div></section>

        <section className="surface surface-content showcase-section"><h2>{t("menus")}</h2><p>{t("menuTheme")}</p><div className="showcase-controls"><DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline">{t("openMenu")}</Button></DropdownMenuTrigger><DropdownMenuContent align="start"><DropdownMenuLabel>{t("menus")}</DropdownMenuLabel><DropdownMenuCheckboxItem checked={checked} onCheckedChange={setChecked}>{t("toggle")}</DropdownMenuCheckboxItem><DropdownMenuSeparator /><DropdownMenuItem onSelect={() => toast.success(t("primary"))}>{t("primary")}</DropdownMenuItem></DropdownMenuContent></DropdownMenu><Dialog><DialogTrigger asChild><Button variant="outline">{t("openDialog")}</Button></DialogTrigger><DialogContent><DialogHeader><DialogTitle>{t("dialogTitle")}</DialogTitle><DialogDescription>{t("dialogBody")}</DialogDescription></DialogHeader><Input placeholder={t("input")} /><DialogFooter><DialogClose asChild><Button variant="outline">{c("cancel")}</Button></DialogClose><DialogClose asChild><Button onClick={() => toast.success(c("success"))}>{c("save")}</Button></DialogClose></DialogFooter></DialogContent></Dialog><AlertDialog><AlertDialogTrigger asChild><Button variant="outline">{t("destructive")}</Button></AlertDialogTrigger><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{t("confirmTitle")}</AlertDialogTitle><AlertDialogDescription>{t("confirmBody")}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>{c("cancel")}</AlertDialogCancel><AlertDialogAction onClick={() => toast.success(c("success"))}>{c("delete")}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog><Popover><PopoverTrigger asChild><Button variant="outline"><CalendarDays aria-hidden="true" />{t("openPopover")}</Button></PopoverTrigger><PopoverContent className="w-auto p-0"><Calendar mode="single" selected={date} onSelect={setDate} /></PopoverContent></Popover></div><div className="mt-6 flex flex-wrap items-center gap-3"><PersonAvatar initials="OC" name="Olivia Chen" /><StatusBadge status="In progress" /><PriorityMark priority="High" /></div></section>

        <section data-testid="selection-fixtures" className="surface surface-content showcase-section"><h2>{t("selection")}</h2><p>{t("menuTheme")}</p><div className="mt-5 grid gap-6 sm:grid-cols-2"><div className="grid content-start gap-5"><div className="flex items-center gap-2"><Checkbox id="showcase-check" checked={checked} onCheckedChange={(value) => setChecked(value === true)} /><Label htmlFor="showcase-check">{t("checkbox")}</Label></div><div className="flex items-center gap-3"><Switch id="showcase-switch" checked={weekly} onCheckedChange={setWeekly} aria-label={t("switch")} /><Label htmlFor="showcase-switch">{t("switch")}</Label></div><div className="flex items-center gap-3"><Switch id="showcase-disabled-switch" size="sm" disabled aria-label={t("disabledSwitch")} /><Label htmlFor="showcase-disabled-switch">{t("disabledSwitch")}</Label></div><RadioGroup defaultValue="team" className="flex gap-4"><label className="flex items-center gap-2" htmlFor="scope-team"><RadioGroupItem id="scope-team" value="team" />Team</label><label className="flex items-center gap-2" htmlFor="scope-private"><RadioGroupItem id="scope-private" value="private" />Private</label></RadioGroup></div><div className="density-control"><div className="flex justify-between text-sm"><Label>{t("capacity")}</Label><span className="text-muted-foreground">{capacity[0]}%</span></div><Slider value={capacity} onValueChange={setCapacity} min={0} max={100} step={1} aria-label={t("capacity")} /><Progress value={capacity[0]} /><p className="field-help">5 workspace members.</p></div></div></section>

        <section className="surface surface-content showcase-section"><h2>{t("states")}</h2><p>{t("toastBody")}</p><div className="mt-5 grid gap-3 sm:grid-cols-3"><div className="rounded-md border border-border p-3"><p className="text-sm font-medium">{c("loading")}</p><Skeleton className="mt-3 h-3 w-2/3" /><Skeleton className="mt-2 h-3 w-full" /><Skeleton className="mt-2 h-3 w-4/5" /></div><div className="rounded-md border border-border p-3"><p className="text-sm font-medium">{c("empty")}</p><Button className="mt-3" size="sm" variant="outline" onClick={() => toast.message(t("nothingHere"))}>{t("nothingHere")}</Button></div><div className="rounded-md border border-border p-3"><p className="text-sm font-medium">{c("error")}</p><Button className="mt-3" size="sm" variant="outline" onClick={() => toast.success(c("success"))}>{t("retry")}</Button></div></div><div className="mt-5 flex items-center gap-3"><LoaderCircle className="size-4 animate-spin text-muted-foreground" aria-label={c("loading")} /><span className="text-sm text-muted-foreground">{c("loading")}</span></div></section>

        <section className="surface surface-content showcase-section" aria-labelledby="toast-surface-title">
          <h2 id="toast-surface-title">{t("toastSurfaceTitle")}</h2>
          <p>{t("toastSurfaceDescription")}</p>
          <div className="showcase-controls mt-5" data-testid="toast-showcase-controls">
            <Button data-testid="toast-success" variant="outline" onClick={() => toast.success(t("toastSuccessTitle"), { description: t("toastBody"), duration: 10000 })}>{t("showSuccess")}</Button>
            <Button data-testid="toast-info" variant="outline" onClick={() => toast.info(t("toastInfoTitle"), { description: t("toastBody"), duration: 10000 })}>{t("showInfo")}</Button>
            <Button data-testid="toast-warning" variant="outline" onClick={() => toast.warning(t("toastWarningTitle"), { description: t("toastBody"), duration: 10000 })}>{t("showWarning")}</Button>
            <Button data-testid="toast-error" variant="outline" onClick={() => toast.error(t("toastErrorTitle"), { description: t("toastBody"), duration: 10000 })}>{t("showError")}</Button>
            <Button data-testid="toast-persistent" variant="outline" onClick={() => toast.info(t("toastPersistentTitle"), { description: t("toastBody"), duration: Infinity, closeButton: true })}>{t("showPersistent")}</Button>
            <Button data-testid="toast-loading" variant="outline" onClick={() => toast.loading(t("toastLoadingTitle"), { description: t("toastBody"), id: "showcase-loading-toast", duration: Infinity })}>{t("showLoading")}</Button>
            <Button data-testid="toast-dismiss-loading" variant="outline" onClick={() => toast.dismiss("showcase-loading-toast")}>{t("dismissLoading")}</Button>
            <Button data-testid="toast-long" variant="outline" onClick={() => toast.info(t("toastLongTitle"), { description: t("toastLongBody"), duration: 10000 })}>{t("showLongToast")}</Button>
            <Button data-testid="toast-duplicates" variant="outline" onClick={() => {
              toast.success(t("toastDuplicateTitle"), { description: t("toastBody"), duration: 10000 });
              toast.success(t("toastDuplicateTitle"), { description: t("toastBody"), duration: 10000 });
            }}>{t("showDuplicates")}</Button>
          </div>
        </section>

        <section className="surface surface-content showcase-section sm:col-span-2"><h2>{t("tabs")}</h2><Tabs defaultValue="overview" className="mt-4"><TabsList><TabsTrigger value="overview">{t("tabOverview")}</TabsTrigger><TabsTrigger value="members">{t("tabMembers")}</TabsTrigger></TabsList><TabsContent value="overview" className="mt-4 text-sm text-muted-foreground">{t("description")}</TabsContent><TabsContent value="members" className="mt-4 text-sm text-muted-foreground">{t("memberCount")}</TabsContent></Tabs><Accordion type="single" collapsible className="mt-5 max-w-2xl"><AccordionItem value="theme"><AccordionTrigger>{t("menuTheme")}</AccordionTrigger><AccordionContent>{t("menuTheme")}</AccordionContent></AccordionItem></Accordion><div className="mt-5 overflow-hidden rounded-md border border-border"><Table><TableHeader><TableRow><TableHead>{t("table")}</TableHead><TableHead>{c("status")}</TableHead><TableHead>{c("actions")}</TableHead></TableRow></TableHeader><TableBody><TableRow><TableCell>Dropdown</TableCell><TableCell><StatusBadge status="In review" /></TableCell><TableCell>{t("focused")}</TableCell></TableRow><TableRow><TableCell>Switch</TableCell><TableCell><StatusBadge status="On track" /></TableCell><TableCell>{t("focused")}</TableCell></TableRow></TableBody></Table></div></section>

        <section className="surface surface-content showcase-section sm:col-span-2" aria-labelledby="foundation-variants-title" data-testid="foundation-variants">
          <h2 id="foundation-variants-title">{t("foundationVariants")}</h2>
          <p>{t("foundationVariantsBody")}</p>
          <div className="mt-5 grid gap-6 md:grid-cols-2">
            <div className="grid content-start gap-4">
              <div data-testid="horizontal-separator-fixture" className="grid gap-2 text-sm"><span>{t("horizontal")}</span><Separator orientation="horizontal" /></div>
              <div data-testid="vertical-separator-fixture" className="flex h-10 items-center gap-3 text-sm"><span>{t("vertical")}</span><Separator orientation="vertical" className="h-8" /><span>{t("vertical")}</span></div>
              <div data-testid="horizontal-tabs-fixture"><Tabs orientation="horizontal" defaultValue="overview"><TabsList><TabsTrigger value="overview">{t("tabOverview")}</TabsTrigger><TabsTrigger value="members">{t("tabMembers")}</TabsTrigger></TabsList><TabsContent value="overview" className="mt-2 text-sm text-muted-foreground">{t("description")}</TabsContent></Tabs></div>
              <div data-testid="vertical-tabs-fixture"><Tabs orientation="vertical" defaultValue="overview"><TabsList><TabsTrigger value="overview">{t("tabOverview")}</TabsTrigger><TabsTrigger value="members">{t("tabMembers")}</TabsTrigger></TabsList><TabsContent value="overview" className="mt-2 text-sm text-muted-foreground">{t("description")}</TabsContent></Tabs></div>
            </div>
            <ScrollArea data-testid="scroll-area-fixture" className="h-36 rounded-md border border-border">
              <div className="grid gap-2 p-3">{Array.from({ length: 8 }, (_, index) => <div key={index} className="rounded-sm border border-border px-2 py-1.5 text-sm">{t("scrollSample")} {index + 1}</div>)}</div>
            </ScrollArea>
          </div>
        </section>

        <section className="surface surface-content showcase-section sm:col-span-2" aria-labelledby="composition-fixtures-title" data-testid="composition-fixtures">
          <h2 id="composition-fixtures-title">{t("compositionFixtures")}</h2>
          <p>{t("compositionFixturesBody")}</p>
          <Breadcrumb className="mt-5" data-testid="breadcrumb-fixture">
            <BreadcrumbList><BreadcrumbItem><BreadcrumbLink href="../dashboard/">{t("breadcrumbWorkspace")}</BreadcrumbLink></BreadcrumbItem><BreadcrumbSeparator /><BreadcrumbItem><BreadcrumbLink href="../projects/">{t("breadcrumbProjects")}</BreadcrumbLink></BreadcrumbItem><BreadcrumbSeparator /><BreadcrumbItem><BreadcrumbPage>{t("breadcrumbTasks")}</BreadcrumbPage></BreadcrumbItem></BreadcrumbList>
          </Breadcrumb>
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <div className="grid content-start gap-4">
              <InputGroup data-testid="input-group-fixture">
                <InputGroupAddon><InputGroupText>{t("inputGroupPrefix")}</InputGroupText></InputGroupAddon>
                <InputGroupInput aria-label={t("inputGroupLabel")} placeholder={c("searchPlaceholder")} />
              </InputGroup>
              <NavigationMenu viewport={false} data-testid="navigation-menu-fixture">
                <NavigationMenuList><NavigationMenuItem><NavigationMenuTrigger>{t("navigationMenu")}</NavigationMenuTrigger><NavigationMenuContent><ul className="grid w-48 gap-1 p-2"><li><NavigationMenuLink href="../tasks/">{t("navigationTasks")}</NavigationMenuLink></li><li><NavigationMenuLink href="../projects/">{t("navigationProjects")}</NavigationMenuLink></li></ul></NavigationMenuContent></NavigationMenuItem></NavigationMenuList>
              </NavigationMenu>
              <Pagination aria-label={t("paginationLabel")} data-testid="pagination-fixture">
                <PaginationContent><PaginationItem><PaginationPrevious href="#page-previous" text={t("previousPage")} aria-label={t("previousPage")} onClick={(event) => { event.preventDefault(); setShowcasePage((page) => Math.max(1, page - 1)); }} /></PaginationItem>{[1, 2, 3].map((page) => <PaginationItem key={page}><PaginationLink href={`#page-${page}`} aria-label={`${t("page")} ${page}`} isActive={showcasePage === page} onClick={(event) => { event.preventDefault(); setShowcasePage(page); }}>{page}</PaginationLink></PaginationItem>)}<PaginationItem><PaginationNext href="#page-next" text={t("nextPage")} aria-label={t("nextPage")} onClick={(event) => { event.preventDefault(); setShowcasePage((page) => Math.min(3, page + 1)); }} /></PaginationItem></PaginationContent>
              </Pagination>
            </div>
            <div className="grid content-start gap-4">
              <Command data-testid="command-fixture" className="rounded-md border border-border">
                <CommandInput placeholder={t("commandPlaceholder")} />
                <CommandList><CommandEmpty>{t("commandEmpty")}</CommandEmpty><CommandGroup heading={t("commandGroup")}><CommandItem onSelect={() => toast.success(t("commandAction"))}>{t("commandAction")}</CommandItem><CommandItem onSelect={() => toast.success(t("navigationTasks"))}>{t("navigationTasks")}</CommandItem></CommandGroup></CommandList>
              </Command>
              <div className="flex flex-wrap items-center gap-3">
                <TooltipProvider delayDuration={0}><Tooltip><TooltipTrigger asChild><Button variant="outline">{t("tooltipTrigger")}</Button></TooltipTrigger><TooltipContent>{t("tooltipDescription")}</TooltipContent></Tooltip></TooltipProvider>
                <Sheet><SheetTrigger asChild><Button variant="outline">{t("openSheet")}</Button></SheetTrigger><SheetContent><SheetHeader><SheetTitle>{t("sheetTitle")}</SheetTitle><SheetDescription>{t("sheetDescription")}</SheetDescription></SheetHeader><SheetBody><p>{t("sheetBody")}</p></SheetBody><SheetFooter><SheetClose asChild><Button>{t("closeSheet")}</Button></SheetClose></SheetFooter></SheetContent></Sheet>
              </div>
            </div>
          </div>
          <p className="mt-3 text-xs text-muted-foreground" data-testid="pagination-state">{t("page")} {showcasePage}</p>
        </section>
      </div>
    </AppPage>
  );
}

export default function Showcase() {
  return <AppShell><ShowcaseContent /></AppShell>;
}
