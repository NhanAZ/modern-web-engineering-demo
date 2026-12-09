"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowUpDown, ChevronLeft, ChevronRight, Ellipsis, FolderPlus, Plus, Search, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { AppPage, AppShell, PageHeading } from "@/components/app-shell";
import { PersonAvatar, ProgressLine, StatusBadge } from "@/components/ui-kit";
import { useWorkspaceData } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import type { Project } from "@/lib/data";

function ProjectCreateDialog({ onCreate }: { onCreate: (project: Omit<Project, "id">) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (name.trim().length < 3) return setError("Project names need at least 3 characters.");
    onCreate({ name: name.trim(), description: description.trim() || "A new shared project.", lead: "Olivia Chen", initials: "OC", color: "sage", status: "On track", progress: 0, dueDate: "2027-01-15", members: ["OC"] });
    toast.success("Project created", { description: `${name.trim()} is ready for your team.` });
    setOpen(false); setName(""); setDescription(""); setError("");
  };
  return <Dialog open={open} onOpenChange={setOpen}><DialogTrigger asChild><Button size="sm"><Plus className="size-3.5" />New project</Button></DialogTrigger><DialogContent><DialogHeader><DialogTitle>Create a project</DialogTitle><DialogDescription>Give your team a shared place to move this work forward.</DialogDescription></DialogHeader><form onSubmit={submit} className="space-y-4"><div><Label htmlFor="project-name" className="field-label">Project name</Label><Input id="project-name" autoFocus placeholder="e.g. Website refresh" value={name} onChange={(event) => setName(event.target.value)} /></div><div><Label htmlFor="project-description" className="field-label">Description</Label><Input id="project-description" placeholder="What is this project working toward?" value={description} onChange={(event) => setDescription(event.target.value)} /></div>{error && <p className="field-error" role="alert">{error}</p>}<DialogFooter><Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit">Create project</Button></DialogFooter></form></DialogContent></Dialog>;
}

function ProjectsContent() {
  const { projects, createProject, deleteProjects } = useWorkspaceData();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("dueDate");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const pageSize = 5;
  const filtered = useMemo(() => projects.filter((project) => (status === "all" || project.status === status) && `${project.name} ${project.description} ${project.lead}`.toLowerCase().includes(query.toLowerCase())).sort((a, b) => sort === "name" ? a.name.localeCompare(b.name) : sort === "progress" ? b.progress - a.progress : a.dueDate.localeCompare(b.dueDate)), [projects, query, status, sort]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);
  const allVisible = visible.length > 0 && visible.every((project) => selected.includes(project.id));

  const toggleAll = (checked: boolean) => setSelected(checked ? Array.from(new Set([...selected, ...visible.map((project) => project.id)])) : selected.filter((id) => !visible.some((project) => project.id === id)));
  const toggleOne = (id: string, checked: boolean) => setSelected(checked ? [...selected, id] : selected.filter((item) => item !== id));
  const bulkDelete = () => { deleteProjects(selected); toast.success(`${selected.length} project${selected.length === 1 ? "" : "s"} deleted`); setSelected([]); setConfirmDelete(false); };

  return <AppPage>
    <PageHeading eyebrow="Workspace / Projects" title="Projects" description="Keep the team&#39;s larger goals in view and moving forward." action={<><Button variant="outline" size="sm" onClick={async () => { const path = (process.env.NEXT_PUBLIC_BASE_PATH || "") + "/sign-up/"; try { await navigator.clipboard.writeText(new URL(path, window.location.origin).toString()); toast.success("Invite link copied", { description: "Share the Daymark demo with a teammate." }); } catch { toast.error("Could not copy the invite link", { description: "Check your browser clipboard permissions." }); } }}><Users className="size-3.5" />Invite team</Button><ProjectCreateDialog onCreate={createProject} /></>} />

    <div className="mb-4 grid gap-3 sm:grid-cols-3"><div className="panel px-4 py-3"><div className="text-[10px] text-muted-foreground">Active projects</div><div className="mt-1 text-lg font-semibold tracking-tight">{projects.filter((project) => project.status !== "Complete").length}<span className="ml-1.5 text-[10px] font-normal text-muted-foreground">in motion</span></div></div><div className="panel px-4 py-3"><div className="text-[10px] text-muted-foreground">On track</div><div className="mt-1 text-lg font-semibold tracking-tight">{projects.filter((project) => project.status === "On track").length}<span className="ml-1.5 text-[10px] font-normal text-muted-foreground">projects</span></div></div><div className="panel px-4 py-3"><div className="text-[10px] text-muted-foreground">Need attention</div><div className="mt-1 text-lg font-semibold tracking-tight">{projects.filter((project) => project.status === "At risk").length}<span className="ml-1.5 text-[10px] font-normal text-muted-foreground">project</span></div></div></div>

    <section className="panel overflow-hidden" aria-label="Project list">
      <div className="panel-header flex-wrap"><div><div className="section-title">All projects <span className="ml-1 rounded bg-muted px-1.5 py-0.5 text-[10px] font-normal text-muted-foreground">{filtered.length}</span></div><p className="mt-1 text-[11px] text-muted-foreground">A shared view of plans across Daymark Studio</p></div><div className="flex flex-wrap items-center gap-2">
        {selected.length > 0 && <Button size="sm" variant="destructive" onClick={() => setConfirmDelete(true)}><Trash2 className="size-3.5" />Delete {selected.length}</Button>}
        <div className="relative"><Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" /><Input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Search projects" className="h-8 w-[170px] pl-8 text-[11px]" aria-label="Search projects" /></div>
        <Select value={status} onValueChange={(value) => { setStatus(value); setPage(1); }}><SelectTrigger className="h-8 w-[132px] text-[11px]" aria-label="Filter by status"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem><SelectItem value="On track">On track</SelectItem><SelectItem value="At risk">At risk</SelectItem><SelectItem value="Complete">Complete</SelectItem></SelectContent></Select>
        <Select value={sort} onValueChange={setSort}><SelectTrigger className="h-8 w-[125px] text-[11px]" aria-label="Sort projects"><ArrowUpDown className="mr-1 size-3.5" /><SelectValue /></SelectTrigger><SelectContent><SelectItem value="dueDate">Due date</SelectItem><SelectItem value="name">Name</SelectItem><SelectItem value="progress">Progress</SelectItem></SelectContent></Select>
      </div></div>

      {visible.length > 0 ? <><div className="overflow-x-auto"><Table className="min-w-[820px]"><TableHeader><TableRow className="bg-muted/55 hover:bg-muted/55"><TableHead className="w-10 pl-5"><Checkbox aria-label="Select all projects on this page" checked={allVisible} onCheckedChange={(checked) => toggleAll(checked === true)} /></TableHead><TableHead>Project</TableHead><TableHead>Lead</TableHead><TableHead>Status</TableHead><TableHead className="min-w-[150px]">Progress</TableHead><TableHead>Due date</TableHead><TableHead className="w-12 pr-4 text-right">Actions</TableHead></TableRow></TableHeader><TableBody>{visible.map((project) => <TableRow key={project.id} className="data-row"><TableCell className="pl-5"><Checkbox aria-label={`Select ${project.name}`} checked={selected.includes(project.id)} onCheckedChange={(checked) => toggleOne(project.id, checked === true)} /></TableCell><TableCell><div className="flex min-w-[280px] items-center gap-3"><div className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted"><span className="size-2.5 rounded-[3px] bg-[var(--chart-a)]" style={{ backgroundColor: project.color === "coral" ? "var(--chart-c)" : project.color === "blue" ? "var(--chart-b)" : project.color === "amber" ? "var(--chart-e)" : "var(--chart-a)" }} /></div><div className="min-w-0"><Link href="/tasks/" className="block truncate text-[11px] font-semibold hover:underline">{project.name}</Link><p className="mt-1 truncate text-[10px] text-muted-foreground">{project.description}</p></div></div></TableCell><TableCell><div className="flex items-center gap-2 whitespace-nowrap"><PersonAvatar initials={project.initials} size="small" /><span className="text-[11px]">{project.lead}</span></div></TableCell><TableCell><StatusBadge status={project.status} className="text-[9px]" /></TableCell><TableCell><div className="flex items-center gap-2"><ProgressLine value={project.progress} className="max-w-[88px]" /><span className="text-[10px] tabular-nums text-muted-foreground">{project.progress}%</span></div></TableCell><TableCell className="text-[10px] text-muted-foreground">{new Date(`${project.dueDate}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</TableCell><TableCell className="pr-4 text-right"><DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`Actions for ${project.name}`}><Ellipsis className="size-4" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem asChild><Link href="/tasks/">View project tasks</Link></DropdownMenuItem><DropdownMenuItem onSelect={async () => { const path = (process.env.NEXT_PUBLIC_BASE_PATH || "") + "/projects/"; try { await navigator.clipboard.writeText(new URL(path, window.location.origin).toString()); toast.success("Project link copied", { description: project.name }); } catch { toast.error("Could not copy the project link", { description: "Check your browser clipboard permissions." }); } }}>Copy project link</DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => { deleteProjects([project.id]); toast.success("Project deleted", { description: project.name }); }}>Delete project</DropdownMenuItem></DropdownMenuContent></DropdownMenu></TableCell></TableRow>)}</TableBody></Table></div><div className="flex flex-col gap-3 border-t border-border px-5 py-3 sm:flex-row sm:items-center sm:justify-between"><span className="text-[10px] text-muted-foreground">Showing {filtered.length === 0 ? 0 : (page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} of {filtered.length} projects</span><div className="flex items-center gap-2"><span className="mr-2 text-[10px] text-muted-foreground">Page {page} of {pageCount}</span><Button variant="outline" size="icon-sm" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft className="size-4" /></Button><Button variant="outline" size="icon-sm" aria-label="Next page" disabled={page >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}><ChevronRight className="size-4" /></Button></div></div></> : <div className="empty-state"><div className="flex flex-col items-center"><span className="empty-icon"><FolderPlus className="size-5" /></span><h3 className="mt-3 text-sm font-semibold">{query || status !== "all" ? "No projects match this view" : "No projects yet"}</h3><p className="mt-1 max-w-[260px] text-[11px] leading-5 text-muted-foreground">Try another search or create a project to give your team&#39;s work a home.</p>{(query || status !== "all") && <Button variant="outline" size="sm" className="mt-4" onClick={() => { setQuery(""); setStatus("all"); }}>Clear filters</Button>}</div></div>}
    </section>
    <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete selected projects?</AlertDialogTitle><AlertDialogDescription>This removes {selected.length} project{selected.length === 1 ? "" : "s"} from this browser&#39;s demo workspace. This action cannot be undone.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={bulkDelete}>Delete projects</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </AppPage>;
}

export default function ProjectsPage() { return <AppShell><ProjectsContent /></AppShell>; }
