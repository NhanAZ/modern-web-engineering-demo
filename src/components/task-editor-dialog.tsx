"use client";

import { useCallback, useState, type ComponentProps } from "react";
import { useLocale, useTranslations } from "next-intl";
import { format, parseISO } from "date-fns";
import { CalendarDays, Check, ChevronDown, ChevronsUpDown } from "lucide-react";
import { toast } from "sonner";
import type { Priority, Task, TaskStatus } from "@/lib/data";
import { useWorkspaceData } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { dateFnsLocale, datePattern } from "@/lib/dates";
import type { AppLocale } from "@/lib/locales";

const statusValues: TaskStatus[] = ["Backlog", "In progress", "In review", "Done"];
const priorityValues: Priority[] = ["Low", "Medium", "High"];
const people = ["Olivia Chen", "Jordan Miles", "Amara Khan", "Theo Rivera", "Sofia Kim"];
const initialsByName: Record<string, string> = { "Olivia Chen": "OC", "Jordan Miles": "JM", "Amara Khan": "AK", "Theo Rivera": "TR", "Sofia Kim": "SK" };

export function TaskEditorDialog({ open, onOpenChange, onCloseAutoFocus, task }: { open: boolean; onOpenChange: (open: boolean) => void; onCloseAutoFocus?: ComponentProps<typeof DialogContent>["onCloseAutoFocus"]; task?: Task }) {
  const { projects, createTask, updateTask } = useWorkspaceData();
  const common = useTranslations("common");
  const t = useTranslations("tasks");
  const locale = useLocale();
  const defaultProject = task?.project ?? projects[0]?.name ?? "";
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [project, setProject] = useState(defaultProject);
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? "Backlog");
  const [priority, setPriority] = useState<Priority>(task?.priority ?? "Medium");
  const [assignee, setAssignee] = useState(task?.assignee ?? "Olivia Chen");
  const [dueDate, setDueDate] = useState(task?.dueDate ?? "2026-12-18");
  const [error, setError] = useState("");
  const [assigneeOpen, setAssigneeOpen] = useState(false);

  const resetForm = useCallback(() => {
    setTitle(task?.title ?? "");
    setDescription(task?.description ?? "");
    setProject(defaultProject);
    setStatus(task?.status ?? "Backlog");
    setPriority(task?.priority ?? "Medium");
    setAssignee(task?.assignee ?? "Olivia Chen");
    setDueDate(task?.dueDate ?? "2026-12-18");
    setError("");
    setAssigneeOpen(false);
  }, [task?.title, task?.description, defaultProject, task?.status, task?.priority, task?.assignee, task?.dueDate]);

  const handleCloseAutoFocus = useCallback((event: Event) => {
    resetForm();
    onCloseAutoFocus?.(event);
  }, [onCloseAutoFocus, resetForm]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (title.trim().length < 3) return setError(t("nameError"));
    if (!project) return setError(t("projectError"));
    const nextTask = {
      title: title.trim(),
      description: description.trim(),
      project,
      status,
      priority,
      assignee,
      initials: initialsByName[assignee] ?? "OC",
      dueDate,
      labels: task?.labels ?? [],
    };
    if (task) {
      updateTask({ ...task, ...nextTask });
      toast.success(t("updated"), { description: title.trim() });
    } else {
      createTask(nextTask);
      toast.success(t("created"), { description: title.trim() });
    }
    onOpenChange(false);
  };

  const date = parseISO(`${dueDate}T12:00:00`);
  const formattedDate = format(date, datePattern(locale as AppLocale, "long"), { locale: dateFnsLocale(locale) });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="task-editor-dialog" onCloseAutoFocus={handleCloseAutoFocus}>
        <DialogHeader>
          <DialogTitle>{task ? t("editTitle") : t("createTitle")}</DialogTitle>
          <DialogDescription>{task ? t("editDescription") : t("createDescription")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="task-editor-form">
          <DialogBody className="task-editor-body">
            <div className="form-stack">
          <div className="field"><Label htmlFor="task-title">{t("name")}</Label><Input id="task-title" autoFocus placeholder={t("namePlaceholder")} value={title} onChange={(event) => setTitle(event.target.value)} aria-invalid={Boolean(error && title.trim().length < 3)} /></div>
          <div className="field"><Label htmlFor="task-description">{common("description")}</Label><Textarea id="task-description" placeholder={t("descriptionPlaceholder")} value={description} onChange={(event) => setDescription(event.target.value)} rows={3} /></div>
          <div className="form-grid">
            <div className="field"><Label htmlFor="task-project">{common("project")}</Label><Select value={project} onValueChange={setProject}><SelectTrigger id="task-project" className="w-full"><SelectValue placeholder={t("chooseProject")} /></SelectTrigger><SelectContent>{projects.map((item) => <SelectItem key={item.id} value={item.name}>{item.name}</SelectItem>)}</SelectContent></Select></div>
            <div className="field"><Label>{common("assignee")}</Label><Popover open={assigneeOpen} onOpenChange={setAssigneeOpen}><PopoverTrigger asChild><Button type="button" variant="outline" role="combobox" aria-label={common("assignee")} aria-expanded={assigneeOpen} className="w-full justify-between font-normal"><span className="truncate">{assignee}</span><ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" /></Button></PopoverTrigger><PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] p-0"><Command><CommandInput placeholder={t("findTeammate")} /><CommandList><CommandEmpty>{t("noTeammate")}</CommandEmpty><CommandGroup>{people.map((person) => <CommandItem key={person} value={person} onSelect={() => { setAssignee(person); setAssigneeOpen(false); }}><Check className={`size-4 ${assignee === person ? "opacity-100" : "opacity-0"}`} aria-hidden="true" />{person}</CommandItem>)}</CommandGroup></CommandList></Command></PopoverContent></Popover></div>
            <div className="field"><Label htmlFor="task-status">{t("status")}</Label><Select value={status} onValueChange={(value) => setStatus(value as TaskStatus)}><SelectTrigger id="task-status" className="w-full"><SelectValue /></SelectTrigger><SelectContent>{statusValues.map((value) => <SelectItem key={value} value={value}>{common(value === "In progress" ? "inProgress" : value === "In review" ? "inReview" : value.toLowerCase() as "backlog" | "done")}</SelectItem>)}</SelectContent></Select></div>
            <div className="field"><Label htmlFor="task-priority">{t("priority")}</Label><Select value={priority} onValueChange={(value) => setPriority(value as Priority)}><SelectTrigger id="task-priority" className="w-full"><SelectValue /></SelectTrigger><SelectContent>{priorityValues.map((value) => <SelectItem key={value} value={value}>{common(value.toLowerCase() as "low" | "medium" | "high")}</SelectItem>)}</SelectContent></Select></div>
          </div>
          <div className="field"><Label>{t("dueDate")}</Label><Popover><PopoverTrigger asChild><Button type="button" variant="outline" aria-label={`${t("dueDate")}: ${formattedDate}`} className="w-full justify-between font-normal"><span className="inline-flex items-center gap-2"><CalendarDays className="size-4 text-muted-foreground" aria-hidden="true" />{formattedDate}</span><ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" /></Button></PopoverTrigger><PopoverContent align="start" className="w-auto p-0"><Calendar mode="single" locale={dateFnsLocale(locale)} selected={date} onSelect={(value) => value && setDueDate(format(value, "yyyy-MM-dd"))} /></PopoverContent></Popover></div>
              {error && <p className="field-error" role="alert">{error}</p>}
            </div>
          </DialogBody>
          <DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>{common("cancel")}</Button><Button type="submit">{task ? common("saveChanges") : common("createTask")}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
