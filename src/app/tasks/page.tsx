"use client";

import { useEffect, useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { ArrowUpDown, CalendarDays, ChevronLeft, ChevronRight, Ellipsis, Kanban, List, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AppPage, AppShell, PageHeading } from "@/components/app-shell";
import { PersonAvatar, PriorityMark, StatusBadge } from "@/components/ui-kit";
import { useWorkspaceData } from "@/components/providers";
import { TaskEditorDialog } from "@/components/task-editor-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import type { Task, TaskStatus } from "@/lib/data";

const columns: TaskStatus[] = ["Backlog", "In progress", "In review", "Done"];

function TaskDetailsSheet({
  task,
  onClose,
  onEdit,
  onDelete,
  onMove,
}: {
  task: Task | null;
  onClose: () => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
  onMove: (task: Task, status: TaskStatus) => void;
}) {
  return (
    <Sheet open={Boolean(task)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-[480px]">
        {task && <>
          <SheetHeader>
            <div className="flex items-center justify-between pr-8">
              <span className="text-[10px] font-medium text-muted-foreground">{task.id} <span className="mx-1.5">·</span> {task.project}</span>
              <DropdownMenu>
                <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label="Task actions"><Ellipsis className="size-4" /></Button></DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => onEdit(task)}>Edit task</DropdownMenuItem>
                  <DropdownMenuItem onSelect={async () => { try { await navigator.clipboard.writeText(task.id); toast.success("Task ID copied"); } catch { toast.error("Could not copy the task ID"); } }}>Copy task ID</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => onDelete(task)}>Delete task</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <SheetTitle className="mt-3 text-xl leading-snug tracking-tight">{task.title}</SheetTitle>
            <SheetDescription>{task.description || "No description has been added."}</SheetDescription>
          </SheetHeader>

          <div className="mt-8 space-y-5">
            <div className="grid grid-cols-2 gap-4">
              <div><p className="field-label">Status</p><Select value={task.status} onValueChange={(value) => onMove(task, value as TaskStatus)}><SelectTrigger className="h-8 w-full text-[11px]"><SelectValue /></SelectTrigger><SelectContent>{columns.map((status) => <SelectItem key={status} value={status}>{status}</SelectItem>)}</SelectContent></Select></div>
              <div><p className="field-label">Priority</p><div className="flex items-center gap-2 text-xs"><PriorityMark priority={task.priority} />{task.priority}</div></div>
              <div><p className="field-label">Assignee</p><div className="flex items-center gap-2 text-xs"><PersonAvatar initials={task.initials} size="small" />{task.assignee}</div></div>
              <div><p className="field-label">Due date</p><div className="flex items-center gap-2 text-xs text-muted-foreground"><CalendarDays className="size-3.5" />{format(parseISO(`${task.dueDate}T12:00:00`), "MMM d, yyyy")}</div></div>
            </div>
            <div className="soft-divider" />
            <div><p className="field-label">Labels</p><div className="flex flex-wrap gap-1.5">{task.labels.length ? task.labels.map((label) => <span key={label} className="rounded-md bg-muted px-2 py-1 text-[10px] text-muted-foreground">{label}</span>) : <span className="text-[11px] text-muted-foreground">No labels</span>}</div></div>
            <div className="rounded-lg border border-border bg-muted/45 p-3"><p className="text-[10px] font-semibold">Activity</p><div className="mt-3 flex gap-2.5"><PersonAvatar initials={task.initials} size="small" /><p className="text-[10px] leading-5"><span className="font-medium">{task.assignee}</span> updated this task <span className="text-muted-foreground">· 2 hours ago</span><span className="block text-muted-foreground">Status changed to {task.status}</span></p></div></div>
          </div>

          <SheetFooter className="mt-8"><Button variant="outline" onClick={() => onDelete(task)} className="mr-auto text-destructive hover:text-destructive"><Trash2 className="size-3.5" />Delete</Button><Button variant="ghost" onClick={onClose}>Close</Button><Button onClick={() => onEdit(task)}>Edit task</Button></SheetFooter>
        </>}
      </SheetContent>
    </Sheet>
  );
}

function KanbanBoard({ tasks, onOpen, onMove }: { tasks: Task[]; onOpen: (task: Task) => void; onMove: (task: Task, status: TaskStatus) => void }) {
  const [dragging, setDragging] = useState<string | null>(null);
  const [target, setTarget] = useState<TaskStatus | null>(null);
  return (
    <div className="grid min-w-[1050px] grid-cols-4 gap-3">
      {columns.map((status) => {
        const items = tasks.filter((task) => task.status === status);
        return (
          <section key={status} onDragOver={(event) => { event.preventDefault(); setTarget(status); }} onDragLeave={() => setTarget(null)} onDrop={(event) => { event.preventDefault(); const item = tasks.find((task) => task.id === event.dataTransfer.getData("text/plain")); if (item) onMove(item, status); setDragging(null); setTarget(null); }} className={`kanban-column min-h-[480px] rounded-lg bg-muted/55 p-2.5 ${target === status ? "drop-target" : ""}`} aria-label={`${status} tasks`}>
            <div className="mb-2 flex items-center justify-between px-1.5 py-1"><div className="flex items-center gap-2"><span className={`size-2 rounded-full ${status === "Done" ? "bg-[var(--success)]" : status === "In review" ? "bg-[var(--info)]" : status === "In progress" ? "bg-[var(--warning)]" : "bg-muted-foreground/50"}`} /><h2 className="text-[11px] font-semibold">{status}</h2><span className="text-[10px] text-muted-foreground">{items.length}</span></div><Button variant="ghost" size="icon-xs" aria-label={`Add task to ${status}`} onClick={() => window.dispatchEvent(new Event("daymark:new-task"))}><Plus className="size-3.5" /></Button></div>
            <div className="space-y-2">{items.map((task) => <article key={task.id} draggable onDragStart={(event) => { event.dataTransfer.setData("text/plain", task.id); event.dataTransfer.effectAllowed = "move"; setDragging(task.id); }} onDragEnd={() => { setDragging(null); setTarget(null); }} onClick={() => onOpen(task)} className={`kanban-card panel p-3 ${dragging === task.id ? "dragging" : ""}`} tabIndex={0} role="button" onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onOpen(task); } }} aria-label={`Open task ${task.title}`}>
              <div className="flex items-start justify-between gap-2"><span className="text-[9px] text-muted-foreground">{task.id}</span><PriorityMark priority={task.priority} /></div>
              <h3 className="mt-2 text-[11px] font-medium leading-5">{task.title}</h3>
              <p className="mt-1 line-clamp-2 text-[10px] leading-4 text-muted-foreground">{task.description}</p>
              <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5"><span className="max-w-[140px] truncate text-[9px] text-muted-foreground">{task.project}</span><PersonAvatar initials={task.initials} size="small" /></div>
            </article>)}</div>
          </section>
        );
      })}
    </div>
  );
}

function TasksContent() {
  const { tasks, updateTask, deleteTask } = useWorkspaceData();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [sortBy, setSortBy] = useState("dueDate");
  const [view, setView] = useState("list");
  const [selected, setSelected] = useState<string[]>([]);
  const [taskForDetails, setTaskForDetails] = useState<Task | null>(null);
  const [taskForEdit, setTaskForEdit] = useState<Task | undefined>();
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 7;

  useEffect(() => {
    try {
      const preferences = JSON.parse(localStorage.getItem("daymark-settings") ?? "{}") as { defaultView?: string };
      // Restore the saved workspace view after hydration without changing static output.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (preferences.defaultView === "board") setView("board");
    } catch { toast.error("Could not load the saved task view"); }
  }, []);

  const filtered = useMemo(() => tasks
    .filter((task) => (statusFilter === "all" || task.status === statusFilter) && (priorityFilter === "all" || task.priority === priorityFilter) && `${task.title} ${task.project} ${task.id} ${task.assignee}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => sortBy === "title" ? a.title.localeCompare(b.title) : sortBy === "priority" ? ["High", "Medium", "Low"].indexOf(a.priority) - ["High", "Medium", "Low"].indexOf(b.priority) : a.dueDate.localeCompare(b.dueDate)),
  [tasks, statusFilter, priorityFilter, query, sortBy]);
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const selectAll = visible.length > 0 && visible.every((task) => selected.includes(task.id));
  const moveTask = (task: Task, status: TaskStatus) => { updateTask({ ...task, status }); toast.success("Task moved", { description: `${task.title} · ${status}` }); };
  const confirmDelete = () => { if (deleteTarget) { deleteTask(deleteTarget.id); setTaskForDetails(null); toast.success("Task deleted", { description: deleteTarget.title }); setDeleteTarget(null); } };
  const confirmBulkDelete = () => { selected.forEach((id) => deleteTask(id)); toast.success(`${selected.length} tasks deleted`); setSelected([]); setBulkDeleteOpen(false); };

  return (
    <AppPage>
      <PageHeading eyebrow="Workspace / Tasks" title="My tasks" description="A practical view of the work that needs your attention." action={<Button size="sm" onClick={() => window.dispatchEvent(new Event("daymark:new-task"))}><Plus className="size-3.5" />New task</Button>} />
      <div className="mb-4 grid gap-3 sm:grid-cols-3"><div className="panel px-4 py-3"><div className="text-[10px] text-muted-foreground">Assigned to me</div><div className="mt-1 text-lg font-semibold tracking-tight">8<span className="ml-1.5 text-[10px] font-normal text-muted-foreground">open tasks</span></div></div><div className="panel px-4 py-3"><div className="text-[10px] text-muted-foreground">Due this week</div><div className="mt-1 text-lg font-semibold tracking-tight">5<span className="ml-1.5 text-[10px] font-normal text-muted-foreground">to keep in view</span></div></div><div className="panel px-4 py-3"><div className="text-[10px] text-muted-foreground">Completed</div><div className="mt-1 text-lg font-semibold tracking-tight">18<span className="ml-1.5 text-[10px] font-normal text-muted-foreground">this week</span></div></div></div>

      <section className="panel overflow-hidden">
        <div className="panel-header flex-wrap"><div><div className="section-title">Task queue <span className="ml-1 rounded bg-muted px-1.5 py-0.5 text-[10px] font-normal text-muted-foreground">{filtered.length}</span></div><p className="mt-1 text-[11px] text-muted-foreground">Filter, prioritize, and keep the work moving</p></div><Tabs value={view} onValueChange={setView}><TabsList className="h-8"><TabsTrigger className="h-7 gap-1.5 px-2 text-[10px]" value="list"><List className="size-3.5" />List</TabsTrigger><TabsTrigger className="h-7 gap-1.5 px-2 text-[10px]" value="board"><Kanban className="size-3.5" />Board</TabsTrigger></TabsList></Tabs></div>
        <div className="flex flex-wrap items-center gap-2 border-y border-border px-4 py-2.5">
          {selected.length > 0 && <Button variant="destructive" size="sm" onClick={() => setBulkDeleteOpen(true)}><Trash2 className="size-3.5" />Delete {selected.length}</Button>}
          <div className="relative"><Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" /><Input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Search tasks" aria-label="Search tasks" className="h-8 w-[190px] pl-8 text-[11px]" /></div>
          <Select value={statusFilter} onValueChange={(value) => { setStatusFilter(value); setPage(1); }}><SelectTrigger className="h-8 w-[128px] text-[11px]" aria-label="Filter tasks by status"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem>{columns.map((status) => <SelectItem key={status} value={status}>{status}</SelectItem>)}</SelectContent></Select>
          <Select value={priorityFilter} onValueChange={(value) => { setPriorityFilter(value); setPage(1); }}><SelectTrigger className="h-8 w-[126px] text-[11px]" aria-label="Filter tasks by priority"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All priorities</SelectItem>{["High", "Medium", "Low"].map((priority) => <SelectItem key={priority} value={priority}>{priority} priority</SelectItem>)}</SelectContent></Select>
          <Select value={sortBy} onValueChange={setSortBy}><SelectTrigger className="ml-auto h-8 w-[126px] text-[11px]" aria-label="Sort tasks"><ArrowUpDown className="mr-1 size-3.5" /><SelectValue /></SelectTrigger><SelectContent><SelectItem value="dueDate">Due date</SelectItem><SelectItem value="priority">Priority</SelectItem><SelectItem value="title">Task name</SelectItem></SelectContent></Select>
        </div>

        {view === "list" ? filtered.length > 0 ? <>
          <div className="overflow-x-auto"><Table className="min-w-[900px]"><TableHeader><TableRow className="bg-muted/55 hover:bg-muted/55"><TableHead className="w-10 pl-5"><Checkbox aria-label="Select all tasks on this page" checked={selectAll} onCheckedChange={(checked) => setSelected(checked === true ? Array.from(new Set([...selected, ...visible.map((task) => task.id)])) : selected.filter((id) => !visible.some((task) => task.id === id)))} /></TableHead><TableHead>Task</TableHead><TableHead>Project</TableHead><TableHead>Priority</TableHead><TableHead>Status</TableHead><TableHead>Assignee</TableHead><TableHead>Due date</TableHead><TableHead className="w-12 pr-4 text-right"> </TableHead></TableRow></TableHeader><TableBody>{visible.map((task) => <TableRow key={task.id} className="data-row"><TableCell className="pl-5"><Checkbox aria-label={`Select ${task.title}`} checked={selected.includes(task.id)} onCheckedChange={(checked) => setSelected(checked === true ? [...selected, task.id] : selected.filter((id) => id !== task.id))} /></TableCell><TableCell><button className="block max-w-[260px] truncate text-left text-[11px] font-medium hover:underline" onClick={() => setTaskForDetails(task)}>{task.title}</button><span className="mt-1 block text-[9px] text-muted-foreground">{task.id}</span></TableCell><TableCell className="max-w-[160px] truncate text-[10px] text-muted-foreground">{task.project}</TableCell><TableCell><span className="inline-flex items-center gap-2 text-[10px]"><PriorityMark priority={task.priority} />{task.priority}</span></TableCell><TableCell><button onClick={() => { const next = columns[(columns.indexOf(task.status) + 1) % columns.length]; moveTask(task, next); }} aria-label={`Change status for ${task.title}`}><StatusBadge status={task.status} className="whitespace-nowrap text-[9px]" /></button></TableCell><TableCell><span className="flex items-center gap-2 whitespace-nowrap text-[10px]"><PersonAvatar initials={task.initials} size="small" />{task.assignee.split(" ")[0]}</span></TableCell><TableCell className="whitespace-nowrap text-[10px] text-muted-foreground">{format(parseISO(`${task.dueDate}T12:00:00`), "MMM d")}</TableCell><TableCell className="pr-4 text-right"><DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`Actions for ${task.title}`}><Ellipsis className="size-4" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => setTaskForDetails(task)}>Open details</DropdownMenuItem><DropdownMenuItem onSelect={() => setTaskForEdit(task)}>Edit task</DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setDeleteTarget(task)}>Delete task</DropdownMenuItem></DropdownMenuContent></DropdownMenu></TableCell></TableRow>)}</TableBody></Table></div>
          <div className="flex flex-col gap-3 border-t border-border px-5 py-3 sm:flex-row sm:items-center sm:justify-between"><span className="text-[10px] text-muted-foreground">Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} of {filtered.length} tasks</span><div className="flex items-center gap-2"><span className="mr-2 text-[10px] text-muted-foreground">Page {page} of {pageCount}</span><Button variant="outline" size="icon-sm" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft className="size-4" /></Button><Button variant="outline" size="icon-sm" aria-label="Next page" disabled={page >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}><ChevronRight className="size-4" /></Button></div></div>
        </> : <div className="empty-state"><div className="flex flex-col items-center"><span className="empty-icon"><Search className="size-5" /></span><h3 className="mt-3 text-sm font-semibold">No tasks found</h3><p className="mt-1 text-[11px] text-muted-foreground">Try changing the filters or search phrase.</p><Button variant="outline" size="sm" className="mt-4" onClick={() => { setQuery(""); setStatusFilter("all"); setPriorityFilter("all"); }}>Clear filters</Button></div></div> : <div className="overflow-x-auto p-4"><KanbanBoard tasks={filtered} onOpen={setTaskForDetails} onMove={moveTask} /></div>}
      </section>

      <TaskDetailsSheet task={taskForDetails} onClose={() => setTaskForDetails(null)} onEdit={(task) => { setTaskForDetails(null); setTaskForEdit(task); }} onDelete={setDeleteTarget} onMove={moveTask} />
      {taskForEdit && <TaskEditorDialog open onOpenChange={(open) => !open && setTaskForEdit(undefined)} task={taskForEdit} key={taskForEdit.id} />}
      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete this task?</AlertDialogTitle><AlertDialogDescription>“{deleteTarget?.title}” will be removed from your demo workspace on this device.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel onClick={() => setDeleteTarget(null)}>Cancel</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={confirmDelete}>Delete task</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
      <AlertDialog open={bulkDeleteOpen} onOpenChange={setBulkDeleteOpen}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete selected tasks?</AlertDialogTitle><AlertDialogDescription>{selected.length} selected tasks will be removed from this browser&#39;s demo workspace.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={confirmBulkDelete}>Delete tasks</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </AppPage>
  );
}

export default function TasksPage() { return <AppShell><TasksContent /></AppShell>; }
