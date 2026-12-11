"use client";

import { useMemo, useState } from "react";
import { ArrowDownUp, ChevronLeft, ChevronRight, Ellipsis, FolderKanban, Link2, Plus, Search, Trash2, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { AppPage, AppShell, PageHeading } from "@/components/app-shell";
import { LocalizedLink } from "@/components/localized-link";
import { useWorkspaceData } from "@/components/providers";
import { PersonAvatar, ProgressLine, StatusBadge } from "@/components/ui-kit";
import { localizePath } from "@/lib/locales";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination";
import type { Project } from "@/lib/data";

function ProjectCreateDialog({ onCreate }: { onCreate: (project: Omit<Project, "id">) => void }) {
  const t = useTranslations("projects");
  const common = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const { profile } = useWorkspaceData();
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (name.trim().length < 3) return setError(t("nameError"));
    const initials = profile.name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "OC";
    onCreate({ name: name.trim(), description: description.trim(), lead: profile.name, initials, color: "neutral", status: "On track", progress: 0, dueDate: "2027-01-15", members: [initials] });
    toast.success(t("created"), { description: t("createdDescription", { name: name.trim() }) });
    setOpen(false);
    setName("");
    setDescription("");
    setError("");
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button size="sm" onClick={() => setOpen(true)}><Plus aria-hidden="true" />{t("newProject")}</Button>
      <DialogContent>
        <DialogHeader><DialogTitle>{t("createTitle")}</DialogTitle><DialogDescription>{t("createDescription")}</DialogDescription></DialogHeader>
        <form onSubmit={submit} className="form-stack">
          <div className="field"><Label htmlFor="project-name">{t("name")}</Label><Input id="project-name" autoFocus placeholder={t("namePlaceholder")} value={name} onChange={(event) => setName(event.target.value)} aria-invalid={Boolean(error)} /></div>
          <div className="field"><Label htmlFor="project-description">{common("description")}</Label><Input id="project-description" placeholder={t("descriptionPlaceholder")} value={description} onChange={(event) => setDescription(event.target.value)} /></div>
          {error && <p className="field-error" role="alert">{error}</p>}
          <DialogFooter><Button type="button" variant="outline" onClick={() => setOpen(false)}>{common("cancel")}</Button><Button type="submit">{t("createAction")}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ProjectsContent() {
  const t = useTranslations("projects");
  const c = useTranslations("common");
  const locale = useLocale();
  const { projects, createProject, deleteProjects } = useWorkspaceData();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("dueDate");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [deleteIds, setDeleteIds] = useState<string[]>([]);
  const pageSize = 5;
  const filtered = useMemo(() => projects
    .filter((project) => (status === "all" || project.status === status) && `${project.name} ${project.description} ${project.lead}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()))
    .sort((a, b) => sort === "name" ? a.name.localeCompare(b.name) : sort === "progress" ? b.progress - a.progress : a.dueDate.localeCompare(b.dueDate)), [projects, query, status, sort]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);
  const allVisible = visible.length > 0 && visible.every((project) => selected.includes(project.id));
  const activeCount = projects.filter((project) => project.status !== "Complete").length;
  const riskCount = projects.filter((project) => project.status === "At risk").length;

  const toggleAll = (checked: boolean) => setSelected(checked ? Array.from(new Set([...selected, ...visible.map((project) => project.id)])) : selected.filter((id) => !visible.some((project) => project.id === id)));
  const toggleOne = (id: string, checked: boolean) => setSelected((current) => checked ? Array.from(new Set([...current, id])) : current.filter((item) => item !== id));
  const confirmDelete = () => {
    deleteProjects(deleteIds);
    toast.success(t("deleteSuccess", { count: deleteIds.length }));
    setSelected((current) => current.filter((id) => !deleteIds.includes(id)));
    setDeleteIds([]);
  };
  const copyInvite = async (project?: Project) => {
    const path = project ? `${process.env.NEXT_PUBLIC_BASE_PATH || ""}${localizePath(`/projects/#${project.id}`, locale as "en-US" | "en-GB" | "vi-VN")}` : `${process.env.NEXT_PUBLIC_BASE_PATH || ""}${localizePath("/sign-up/", locale as "en-US" | "en-GB" | "vi-VN")}`;
    try {
      await navigator.clipboard.writeText(new URL(path, window.location.origin).toString());
      toast.success(project ? t("copyProjectLink") : t("inviteCopied"), { description: project?.name ?? t("inviteCopiedDescription") });
    } catch {
      toast.error(t("copyFailed"), { description: t("copyFailedDescription") });
    }
  };
  const paginationLabel = c("pageOf", { page, pages: pageCount });
  const rowActions = (project: Project) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={t("rowActions", { name: project.name })}><Ellipsis aria-hidden="true" /></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuItem asChild><LocalizedLink href="/tasks/"><FolderKanban aria-hidden="true" />{t("viewProjectTasks")}</LocalizedLink></DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void copyInvite(project)}><Link2 aria-hidden="true" />{t("copyProjectLink")}</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => setDeleteIds([project.id])}><Trash2 aria-hidden="true" />{c("delete")}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <AppPage>
      <PageHeading title={t("title")} description={t("description")} action={<><Button variant="outline" size="sm" onClick={() => void copyInvite()}><Users aria-hidden="true" />{t("invite")}</Button><ProjectCreateDialog onCreate={createProject} /></>} />
      <div className="metric-strip mb-7" aria-label={t("title")}>
        <div className="metric-item"><div className="metric-label">{t("activeProjects")}</div><div className="metric-value">{activeCount}</div></div>
        <div className="metric-item"><div className="metric-label">{t("onTrackCount")}</div><div className="metric-value">{projects.filter((project) => project.status === "On track").length}</div></div>
        <div className="metric-item"><div className="metric-label">{t("attention")}</div><div className="metric-value">{riskCount}</div></div>
        <div className="metric-item"><div className="metric-label">{c("complete")}</div><div className="metric-value">{projects.filter((project) => project.status === "Complete").length}</div></div>
      </div>

      <section className="surface overflow-hidden" aria-label={t("allProjects")}>
        <div className="surface-heading flex-wrap">
          <div><h2>{t("allProjects")} <span className="ml-1 text-xs font-normal text-muted-foreground">{projects.length}</span></h2></div>
          <div className="projects-toolbar">
            {selected.length > 0 && <Button variant="destructive" onClick={() => setDeleteIds(selected)}><Trash2 aria-hidden="true" />{t("deleteSelected", { count: selected.length })}</Button>}
            <div className="toolbar-search"><Search aria-hidden="true" /><Input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder={t("search")} aria-label={t("search")} /></div>
            <Select value={status} onValueChange={(value) => { setStatus(value); setPage(1); }}><SelectTrigger className="w-[158px]" aria-label={t("filterStatus")}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">{c("allStatuses")}</SelectItem><SelectItem value="On track">{c("onTrack")}</SelectItem><SelectItem value="At risk">{c("atRisk")}</SelectItem><SelectItem value="Complete">{c("complete")}</SelectItem></SelectContent></Select>
            <Select value={sort} onValueChange={setSort}><SelectTrigger className="w-[145px]" aria-label={t("sort")}><ArrowDownUp aria-hidden="true" /><SelectValue /></SelectTrigger><SelectContent><SelectItem value="dueDate">{t("sortDue")}</SelectItem><SelectItem value="name">{t("sortName")}</SelectItem><SelectItem value="progress">{t("sortProgress")}</SelectItem></SelectContent></Select>
          </div>
        </div>

        {visible.length === 0 ? <div className="empty-state"><div><FolderKanban className="mx-auto mb-3 size-5" aria-hidden="true" /><h3>{query || status !== "all" ? t("noMatch") : t("noneYet")}</h3><p>{t("emptyDescription")}</p>{(query || status !== "all") && <Button variant="outline" size="sm" className="mt-4" onClick={() => { setQuery(""); setStatus("all"); setPage(1); }}>{c("clearFilters")}</Button>}</div></div> : <>
          <div className="project-table-wrap">
            <Table edgeInset="surface">
              <TableHeader><TableRow><TableHead className="w-12"><Checkbox aria-label={c("selectAll")} checked={allVisible} onCheckedChange={(checked) => toggleAll(checked === true)} /></TableHead><TableHead>{t("title")}</TableHead><TableHead>{t("lead")}</TableHead><TableHead>{c("status")}</TableHead><TableHead>{t("progress")}</TableHead><TableHead>{c("dueDate")}</TableHead><TableHead><span className="sr-only">{c("actions")}</span></TableHead></TableRow></TableHeader>
              <TableBody>{visible.map((project) => (
                <TableRow key={project.id} id={project.id}>
                  <TableCell><Checkbox aria-label={t("selectProject", { name: project.name })} checked={selected.includes(project.id)} onCheckedChange={(checked) => toggleOne(project.id, checked === true)} /></TableCell>
                  <TableCell><div className="project-name-cell"><LocalizedLink href="/tasks/">{project.name}</LocalizedLink><span>{project.description}</span></div></TableCell>
                  <TableCell><span className="flex items-center gap-2 whitespace-nowrap"><PersonAvatar initials={project.initials} name={project.lead} />{project.lead}</span></TableCell>
                  <TableCell><StatusBadge status={project.status} /></TableCell>
                  <TableCell><div className="flex min-w-28 items-center gap-2"><ProgressLine value={project.progress} className="max-w-20 flex-1" /><span className="progress-value">{project.progress}%</span></div></TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{new Date(`${project.dueDate}T12:00:00`).toLocaleDateString(locale, { month: "short", day: "numeric", year: "numeric" })}</TableCell>
                  <TableCell className="text-right">{rowActions(project)}</TableCell>
                </TableRow>
              ))}</TableBody>
            </Table>
          </div>
          <div className="project-mobile-list">{visible.map((project) => (
            <article className="mobile-project-card" key={project.id} id={project.id}>
              <div className="mobile-project-main"><div className="min-w-0 flex-1"><div className="flex min-w-0 items-center gap-3"><Checkbox aria-label={t("selectProject", { name: project.name })} checked={selected.includes(project.id)} onCheckedChange={(checked) => toggleOne(project.id, checked === true)} /><LocalizedLink className="list-row-title min-w-0 flex-1" href="/tasks/">{project.name}</LocalizedLink></div><p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{project.description}</p></div>{rowActions(project)}</div>
              <div className="mobile-project-stats"><span className="flex items-center gap-2"><PersonAvatar initials={project.initials} name={project.lead} />{project.lead}</span><StatusBadge className="justify-self-center" status={project.status} /><span>{project.progress}% {t("progress").toLowerCase()}</span><span className="justify-self-center">{new Date(`${project.dueDate}T12:00:00`).toLocaleDateString(locale, { month: "short", day: "numeric" })}</span></div>
              <ProgressLine value={project.progress} />
            </article>
          ))}</div>
          <div className="table-footer"><span>{c("showing", { from: filtered.length === 0 ? 0 : (page - 1) * pageSize + 1, to: Math.min(page * pageSize, filtered.length), total: filtered.length })}</span><Pagination className="pagination-controls" aria-label={c("paginationNavigation")}><PaginationContent className="w-full justify-end gap-2"><PaginationItem><span>{paginationLabel}</span></PaginationItem><PaginationItem><Button variant="outline" size="icon" aria-label={c("previousPage")} disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft aria-hidden="true" /></Button></PaginationItem><PaginationItem><Button variant="outline" size="icon" aria-label={c("nextPage")} disabled={page >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}><ChevronRight aria-hidden="true" /></Button></PaginationItem></PaginationContent></Pagination></div>
        </>}
      </section>

      <AlertDialog open={deleteIds.length > 0} onOpenChange={(open) => !open && setDeleteIds([])}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{t("deleteSelectedTitle")}</AlertDialogTitle><AlertDialogDescription>{t("deleteSelectedDescription", { count: deleteIds.length })}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>{c("cancel")}</AlertDialogCancel><AlertDialogAction onClick={confirmDelete}>{t("deleteProjects")}</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
      </AlertDialog>
    </AppPage>
  );
}

export function ProjectsScreen() {
  return <AppShell><ProjectsContent /></AppShell>;
}
