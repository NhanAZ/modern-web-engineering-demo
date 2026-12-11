"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { format, parseISO } from "date-fns";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Copy, Ellipsis, Eye, List, Pencil, Plus, Search, Trash2, Workflow } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { AppPage, AppShell, PageHeading } from "@/components/app-shell";
import { useWorkspaceData } from "@/components/providers";
import { PersonAvatar, PriorityMark } from "@/components/ui-kit";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Pagination, PaginationContent, PaginationItem } from "@/components/ui/pagination";
import { Input } from "@/components/ui/input";
import type { Priority, Task, TaskStatus } from "@/lib/data";
import { dateFnsLocale, datePattern } from "@/lib/dates";
import type { AppLocale } from "@/lib/locales";

const TaskEditorDialog = dynamic(
  () => import("@/components/task-editor-dialog").then((module) => module.TaskEditorDialog),
  { ssr: false },
);
const KanbanBoard = dynamic(
  () => import("@/components/task-kanban-board").then((module) => module.KanbanBoard),
  { ssr: false },
);

const columns: TaskStatus[] = ["Backlog", "In progress", "In review", "Done"];
const statusKey: Record<TaskStatus, "backlog" | "inProgress" | "inReview" | "done"> = {
  Backlog: "backlog", "In progress": "inProgress", "In review": "inReview", Done: "done",
};
const priorityOrder: Priority[] = ["High", "Medium", "Low"];

function TaskStatusControl({ task, label, statusLabels, onChange }: { task: Task; label: string; statusLabels: Record<TaskStatus, string>; onChange: (status: TaskStatus) => void }) {
  const [open, setOpen] = useState(false);
  const fallbackTrigger = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) restoreFocus.current = true;
    setOpen(nextOpen);
  };

  const restoreTriggerFocus = () => {
    if (!restoreFocus.current) return;
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) fallbackTrigger.current?.focus();
      restoreFocus.current = false;
    });
  };

  if (!open) {
    return (
      <Button
        ref={fallbackTrigger}
        variant="outline"
        size="default"
        className="task-status-trigger w-[130px] justify-between font-normal"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={false}
        onClick={() => setOpen(true)}
      >
        <span className="truncate">{statusLabels[task.status]}</span>
        <ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" />
      </Button>
    );
  }

  return (
    <Select value={task.status} open={open} onOpenChange={handleOpenChange} onValueChange={(value) => onChange(value as TaskStatus)}>
      <SelectTrigger className="task-status-trigger h-8 w-[130px]" aria-label={label}><SelectValue /></SelectTrigger>
      <SelectContent onCloseAutoFocus={restoreTriggerFocus}>
        {columns.map((status) => <SelectItem key={status} value={status}>{statusLabels[status]}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

function TaskRowActions({ task, labels, onOpen, onEdit, onDelete }: {
  task: Task;
  labels: { actions: string; openDetails: string; editTask: string; deleteTask: string };
  onOpen: (task: Task) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeFocusPolicy = useRef<"restore" | "skip">("restore");
  const trigger = (onClick?: () => void) => (
    <Button ref={triggerRef} variant="ghost" size="icon" aria-label={labels.actions} aria-haspopup="menu" aria-expanded={open} onClick={onClick}>
      <Ellipsis aria-hidden="true" />
    </Button>
  );

  if (!open) return trigger(() => setOpen(true));

  return (
    <DropdownMenu open={open} onOpenChange={(nextOpen) => {
      if (nextOpen) closeFocusPolicy.current = "restore";
      setOpen(nextOpen);
    }}>
      <DropdownMenuTrigger asChild>{trigger()}</DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52" onCloseAutoFocus={(event) => {
        if (closeFocusPolicy.current === "skip") {
          event.preventDefault();
          closeFocusPolicy.current = "restore";
          return;
        }
        requestAnimationFrame(() => {
          if (document.activeElement === document.body) triggerRef.current?.focus();
        });
      }}>
        <DropdownMenuItem onSelect={() => {
          closeFocusPolicy.current = "skip";
          onOpen(task);
        }}><Eye aria-hidden="true" />{labels.openDetails}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => {
          closeFocusPolicy.current = "skip";
          onEdit(task);
        }}><Pencil aria-hidden="true" />{labels.editTask}</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => {
          closeFocusPolicy.current = "skip";
          onDelete(task);
        }}><Trash2 aria-hidden="true" />{labels.deleteTask}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function TaskDetailsSheet({ task, onClose, onEdit, onDelete, onMove }: { task: Task | null; onClose: () => void; onEdit: (task: Task) => void; onDelete: (task: Task) => void; onMove: (task: Task, status: TaskStatus) => void }) {
  const t = useTranslations("tasks");
  const c = useTranslations("common");
  const locale = useLocale();
  const [actionsOpen, setActionsOpen] = useState(false);
  return (
    <Sheet open={Boolean(task)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="task-details-sheet w-full sm:max-w-[500px]">
        {task && <>
          <SheetHeader>
            <div className="flex items-center justify-between gap-4 pr-7">
              <span className="text-xs text-muted-foreground">{task.id} · {task.project}</span>
              <DropdownMenu open={actionsOpen} onOpenChange={setActionsOpen}>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label={c("taskActions")}><Ellipsis aria-hidden="true" /></Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-52">
                  <DropdownMenuItem onSelect={() => { setActionsOpen(false); onEdit(task); }}><Pencil aria-hidden="true" />{t("editTask")}</DropdownMenuItem>
                  <DropdownMenuItem onSelect={async () => { try { await navigator.clipboard.writeText(task.id); toast.success(t("taskIdCopied")); } catch { toast.error(t("taskIdCopyFailed")); } }}><Copy aria-hidden="true" />{t("copyTaskId")}</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => onDelete(task)}><Trash2 aria-hidden="true" />{t("deleteTask")}</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <SheetTitle className="text-xl leading-snug tracking-tight">{task.title}</SheetTitle>
            <SheetDescription>{task.description || t("noDescription")}</SheetDescription>
          </SheetHeader>
          <SheetBody className="task-details-body">
            <div className="task-details-content">
              <div className="task-detail-grid">
                <div className="field"><label htmlFor="task-detail-status">{t("status")}</label><Select value={task.status} onValueChange={(value) => onMove(task, value as TaskStatus)}><SelectTrigger id="task-detail-status" className="w-full"><SelectValue /></SelectTrigger><SelectContent>{columns.map((value) => <SelectItem key={value} value={value}>{c(statusKey[value])}</SelectItem>)}</SelectContent></Select></div>
                <div className="field"><label>{t("priority")}</label><div className="task-detail-value"><PriorityMark priority={task.priority} /></div></div>
                <div className="field"><label>{c("assignee")}</label><div className="task-detail-value"><PersonAvatar initials={task.initials} name={task.assignee} />{task.assignee}</div></div>
                <div className="field"><label>{t("dueDate")}</label><div className="task-detail-value text-muted-foreground"><CalendarDays className="size-4" aria-hidden="true" />{format(parseISO(`${task.dueDate}T12:00:00`), datePattern(locale as AppLocale, "long"), { locale: dateFnsLocale(locale) })}</div></div>
              </div>
              <div className="border-t border-border pt-4"><p className="text-sm font-medium">{t("labels")}</p><div className="task-label-list">{task.labels.length ? task.labels.map((label) => <span className="rounded-md bg-muted px-2.5 py-1 text-xs text-muted-foreground" key={label}>{label}</span>) : <span className="text-sm text-muted-foreground">{t("noLabels")}</span>}</div></div>
              <div className="border-t border-border pt-4"><p className="text-sm font-medium">{t("activity")}</p><div className="activity-item mt-3 rounded-md bg-muted/50"><PersonAvatar initials={task.initials} name={task.assignee} /><div><p className="activity-copy">{t("activityLine", { name: task.assignee })}</p><p className="activity-meta">{t("statusChanged", { status: c(statusKey[task.status]) })}</p></div></div></div>
            </div>
          </SheetBody>
          <SheetFooter className="task-details-footer mt-auto"><Button variant="destructive" className="mr-auto" onClick={() => onDelete(task)}><Trash2 aria-hidden="true" />{t("deleteTask")}</Button><Button variant="outline" onClick={onClose}>{c("close")}</Button><Button onClick={() => onEdit(task)}>{t("editTask")}</Button></SheetFooter>
        </>}
      </SheetContent>
    </Sheet>
  );
}

function TasksContent() {
  const t = useTranslations("tasks");
  const c = useTranslations("common");
  const locale = useLocale();
  const { tasks, updateTask, deleteTask } = useWorkspaceData();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [sortBy, setSortBy] = useState("dueDate");
  const [view, setView] = useState("list");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [details, setDetails] = useState<Task | null>(null);
  const [editTask, setEditTask] = useState<Task | undefined>();
  const [deleteIds, setDeleteIds] = useState<string[]>([]);
  const pageSize = 8;
  const statusLabels: Record<TaskStatus, string> = {
    Backlog: c("backlog"),
    "In progress": c("inProgress"),
    "In review": c("inReview"),
    Done: c("done"),
  };

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem("daymark-settings") ?? "{}") as { defaultView?: string };
      if (saved.defaultView === "board" || saved.defaultView === "list") {
        // Apply the persisted client preference after the static shell hydrates.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setView(saved.defaultView);
      }
    } catch { /* Keep the default list view when saved settings are unavailable. */ }
  }, []);

  const filtered = useMemo(() => tasks
    .filter((task) => (statusFilter === "all" || task.status === statusFilter) && (priorityFilter === "all" || task.priority === priorityFilter) && `${task.title} ${task.project} ${task.assignee} ${task.description}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()))
    .sort((a, b) => sortBy === "title" ? a.title.localeCompare(b.title) : sortBy === "priority" ? priorityOrder.indexOf(a.priority) - priorityOrder.indexOf(b.priority) : a.dueDate.localeCompare(b.dueDate)), [tasks, statusFilter, priorityFilter, query, sortBy]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);
  const allSelected = visible.length > 0 && visible.every((task) => selected.includes(task.id));

  const setStatus = (task: Task, status: TaskStatus) => {
    updateTask({ ...task, status });
    setDetails((current) => current?.id === task.id ? { ...task, status } : current);
    toast.success(t("statusChanged", { status: c(statusKey[status]) }));
  };
  const deleteSelected = () => {
    deleteIds.forEach(deleteTask);
    toast.success(t("deleteSuccess", { count: deleteIds.length }));
    setSelected((current) => current.filter((id) => !deleteIds.includes(id)));
    if (details && deleteIds.includes(details.id)) setDetails(null);
    setDeleteIds([]);
  };
  const toggleOne = (id: string, checked: boolean) => setSelected((current) => checked ? Array.from(new Set([...current, id])) : current.filter((item) => item !== id));
  const toggleAll = (checked: boolean) => setSelected((current) => checked ? Array.from(new Set([...current, ...visible.map((task) => task.id)])) : current.filter((id) => !visible.some((task) => task.id === id)));
  const changeQuery = (value: string) => { setQuery(value); setPage(1); };

  return (
    <AppPage>
      <PageHeading title={t("title")} description={t("description")} action={<Button size="sm" onClick={() => window.dispatchEvent(new Event("daymark:new-task"))}><Plus aria-hidden="true" />{c("newTask")}</Button>} />
      <section className="surface overflow-hidden" aria-label={t("allTasks")}>
        <Tabs value={view} onValueChange={setView} className="task-view-tabs gap-0">
          <div className="surface-heading flex-wrap">
            <div><h2>{t("allTasks")} <span className="ml-1 text-xs font-normal text-muted-foreground">{filtered.length}</span></h2><p>{t("dragInstructions")}</p></div>
            <TabsList><TabsTrigger value="list"><List aria-hidden="true" />{t("viewList")}</TabsTrigger><TabsTrigger value="board"><Workflow aria-hidden="true" />{t("viewBoard")}</TabsTrigger></TabsList>
          </div>
          <div className="border-t border-border px-[var(--surface-content-inset)] py-3">
          <div className="tasks-toolbar">
            {selected.length > 0 && <Button variant="destructive" onClick={() => setDeleteIds(selected)}><Trash2 aria-hidden="true" />{t("deleteSelected", { count: selected.length })}</Button>}
            <div className="toolbar-search"><Search aria-hidden="true" /><Input value={query} onChange={(event) => changeQuery(event.target.value)} placeholder={t("search")} aria-label={t("search")} /></div>
            <Select value={statusFilter} onValueChange={(value) => { setStatusFilter(value); setPage(1); }}><SelectTrigger className="w-[155px]" aria-label={t("filterStatus")}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">{c("allStatuses")}</SelectItem>{columns.map((status) => <SelectItem key={status} value={status}>{c(statusKey[status])}</SelectItem>)}</SelectContent></Select>
            <Select value={priorityFilter} onValueChange={(value) => { setPriorityFilter(value); setPage(1); }}><SelectTrigger className="w-[155px]" aria-label={t("filterPriority")}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">{c("allPriorities")}</SelectItem>{priorityOrder.map((priority) => <SelectItem key={priority} value={priority}>{c(priority.toLowerCase() as "low" | "medium" | "high")}</SelectItem>)}</SelectContent></Select>
            <Select value={sortBy} onValueChange={setSortBy}><SelectTrigger className="w-[145px]" aria-label={t("sort")}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="dueDate">{t("sortDue")}</SelectItem><SelectItem value="title">{t("sortTitle")}</SelectItem><SelectItem value="priority">{t("sortPriority")}</SelectItem></SelectContent></Select>
          </div>
        </div>
          <TabsContent value="list" className="flex-none text-base">
            {filtered.length === 0 ? <div className="empty-state"><div><Search className="mx-auto mb-3 size-5" aria-hidden="true" /><h3>{t("noTasks")}</h3><p>{t("emptyDescription")}</p><Button className="mt-4" variant="outline" size="sm" onClick={() => { setQuery(""); setStatusFilter("all"); setPriorityFilter("all"); }}>{c("clearFilters")}</Button></div></div> : <>
              <div className="task-table-wrap border-t border-border">
            <Table edgeInset="surface">
              <TableHeader><TableRow><TableHead className="w-12"><Checkbox aria-label={c("selectAll")} checked={allSelected} onCheckedChange={(checked) => toggleAll(checked === true)} /></TableHead><TableHead>{t("task")}</TableHead><TableHead>{t("project")}</TableHead><TableHead>{t("priority")}</TableHead><TableHead>{c("status")}</TableHead><TableHead>{c("assignee")}</TableHead><TableHead>{c("dueDate")}</TableHead><TableHead><span className="sr-only">{c("actions")}</span></TableHead></TableRow></TableHeader>
              <TableBody>{visible.map((task) => (
                <TableRow key={task.id}>
                  <TableCell><Checkbox aria-label={t("selectTask", { name: task.title })} checked={selected.includes(task.id)} onCheckedChange={(checked) => toggleOne(task.id, checked === true)} /></TableCell>
                  <TableCell><div><Button className="task-title-button px-0" variant="link" onClick={() => setDetails(task)} aria-label={t("openTask", { name: task.title })}>{task.title}</Button><span className="block text-xs text-muted-foreground">{task.id}</span></div></TableCell>
                  <TableCell className="max-w-44 truncate text-muted-foreground">{task.project}</TableCell>
                  <TableCell><PriorityMark priority={task.priority} /></TableCell>
                  <TableCell><TaskStatusControl task={task} label={t("changeStatus", { name: task.title })} statusLabels={statusLabels} onChange={(status) => setStatus(task, status)} /></TableCell>
                  <TableCell><span className="flex items-center gap-2 whitespace-nowrap"><PersonAvatar initials={task.initials} name={task.assignee} />{task.assignee.split(" ")[0]}</span></TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{format(parseISO(`${task.dueDate}T12:00:00`), datePattern(locale as AppLocale), { locale: dateFnsLocale(locale) })}</TableCell>
                  <TableCell className="text-right"><TaskRowActions task={task} labels={{ actions: t("taskActions", { name: task.title }), openDetails: t("openDetails"), editTask: t("editTask"), deleteTask: t("deleteTask") }} onOpen={setDetails} onEdit={setEditTask} onDelete={(selectedTask) => setDeleteIds([selectedTask.id])} /></TableCell>
                </TableRow>
              ))}</TableBody>
            </Table>
          </div>
              <div className="table-footer"><span>{c("showing", { from: (page - 1) * pageSize + 1, to: Math.min(page * pageSize, filtered.length), total: filtered.length })}</span><Pagination className="pagination-controls" aria-label={c("paginationNavigation")}><PaginationContent className="w-full justify-end gap-2"><PaginationItem><span>{c("pageOf", { page, pages: pageCount })}</span></PaginationItem><PaginationItem><Button variant="outline" size="icon" aria-label={c("previousPage")} disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft aria-hidden="true" /></Button></PaginationItem><PaginationItem><Button variant="outline" size="icon" aria-label={c("nextPage")} disabled={page >= pageCount} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}><ChevronRight aria-hidden="true" /></Button></PaginationItem></PaginationContent></Pagination></div>
            </>}
          </TabsContent>
          <TabsContent value="board" className="flex-none border-t border-border p-4 text-base">
            {filtered.length === 0 ? <div className="empty-state"><div><Search className="mx-auto mb-3 size-5" aria-hidden="true" /><h3>{t("noTasks")}</h3><p>{t("emptyDescription")}</p><Button className="mt-4" variant="outline" size="sm" onClick={() => { setQuery(""); setStatusFilter("all"); setPriorityFilter("all"); }}>{c("clearFilters")}</Button></div></div> : <KanbanBoard tasks={filtered} onOpen={setDetails} onMove={setStatus} />}
          </TabsContent>
        </Tabs>
      </section>

      {details && <TaskDetailsSheet task={details} onClose={() => setDetails(null)} onEdit={(task) => { setDetails(null); setEditTask(task); }} onDelete={(task) => setDeleteIds([task.id])} onMove={setStatus} />}
      {editTask && <TaskEditorDialog open onOpenChange={(open) => !open && setEditTask(undefined)} task={editTask} key={editTask.id} />}
      {deleteIds.length > 0 && <AlertDialog open onOpenChange={(open) => !open && setDeleteIds([])}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{deleteIds.length === 1 ? t("deleteTaskTitle") : t("deleteTasksTitle")}</AlertDialogTitle><AlertDialogDescription>{deleteIds.length === 1 ? t("deleteTaskDescription", { name: tasks.find((task) => task.id === deleteIds[0])?.title ?? "" }) : t("deleteTasksDescription", { count: deleteIds.length })}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>{c("cancel")}</AlertDialogCancel><AlertDialogAction onClick={deleteSelected}>{t("deleteTask")}</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
      </AlertDialog>}
    </AppPage>
  );
}

export function TasksScreen() {
  return <AppShell><TasksContent /></AppShell>;
}
