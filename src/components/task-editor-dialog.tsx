"use client";

import { useState } from "react";
import { format, parseISO } from "date-fns";
import { CalendarDays, Check, ChevronsUpDown, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import type { Priority, Task, TaskStatus } from "@/lib/data";
import { useWorkspaceData } from "@/components/providers";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export function TaskEditorDialog({ open, onOpenChange, task }: { open: boolean; onOpenChange: (open: boolean) => void; task?: Task }) {
  const { projects, createTask, updateTask } = useWorkspaceData();
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [project, setProject] = useState(task?.project ?? projects[0]?.name ?? "");
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? "Backlog");
  const [priority, setPriority] = useState<Priority>(task?.priority ?? "Medium");
  const [assignee, setAssignee] = useState(task?.assignee ?? "Olivia Chen");
  const [dueDate, setDueDate] = useState(task?.dueDate ?? "2026-12-18");
  const [error, setError] = useState("");
  const [assigneeOpen, setAssigneeOpen] = useState(false);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (title.trim().length < 3) return setError("Use at least 3 characters for the task name.");
    if (!project) return setError("Choose a project for this task.");
    const person = { "Olivia Chen": "OC", "Jordan Miles": "JM", "Amara Khan": "AK", "Theo Rivera": "TR", "Sofia Kim": "SK" }[assignee] ?? "OC";
    const nextTask = { title: title.trim(), description: description.trim(), project, status, priority, assignee, initials: person, dueDate, labels: task?.labels ?? [] };
    if (task) {
      updateTask({ ...task, ...nextTask });
      toast.success("Task updated", { description: `${title.trim()} has been saved.` });
    } else {
      createTask(nextTask);
      toast.success("Task created", { description: `${title.trim()} was added to your workspace.` });
    }
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[540px]">
        <DialogHeader>
          <DialogTitle>{task ? "Edit task" : "Create a task"}</DialogTitle>
          <DialogDescription>{task ? "Update the details and keep your team in sync." : "Add a clear next step to your workspace."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div><Label htmlFor="task-title" className="field-label">Task name</Label><Input id="task-title" autoFocus placeholder="What needs to get done?" value={title} onChange={(event) => setTitle(event.target.value)} aria-invalid={Boolean(error && title.trim().length < 3)} /></div>
          <div><Label htmlFor="task-description" className="field-label">Description</Label><Textarea id="task-description" placeholder="Add a little context for your team" value={description} onChange={(event) => setDescription(event.target.value)} rows={3} /></div>
          <div className="grid grid-cols-2 gap-4">
            <div><Label className="field-label">Project</Label><Select value={project} onValueChange={setProject}><SelectTrigger className="w-full"><SelectValue placeholder="Choose a project" /></SelectTrigger><SelectContent>{projects.map((item) => <SelectItem key={item.id} value={item.name}>{item.name}</SelectItem>)}</SelectContent></Select></div>
            <div><Label className="field-label">Assignee</Label><Popover open={assigneeOpen} onOpenChange={setAssigneeOpen}><PopoverTrigger asChild><Button type="button" variant="outline" role="combobox" aria-expanded={assigneeOpen} className="w-full justify-between font-normal"><span className="truncate">{assignee}</span><ChevronsUpDown className="ml-2 size-3.5 shrink-0 text-muted-foreground" /></Button></PopoverTrigger><PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start"><Command><CommandInput placeholder="Find a teammate" /><CommandList><CommandEmpty>No teammate found.</CommandEmpty><CommandGroup>{["Olivia Chen", "Jordan Miles", "Amara Khan", "Theo Rivera", "Sofia Kim"].map((person) => <CommandItem key={person} value={person} onSelect={() => { setAssignee(person); setAssigneeOpen(false); }}><Check className={`size-4 ${assignee === person ? "opacity-100" : "opacity-0"}`} />{person}</CommandItem>)}</CommandGroup></CommandList></Command></PopoverContent></Popover></div>
            <div><Label className="field-label">Status</Label><Select value={status} onValueChange={(value) => setStatus(value as TaskStatus)}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent>{["Backlog", "In progress", "In review", "Done"].map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent></Select></div>
            <div><Label className="field-label">Priority</Label><Select value={priority} onValueChange={(value) => setPriority(value as Priority)}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent>{["Low", "Medium", "High"].map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent></Select></div>
          </div>
          <div><Label className="field-label">Due date</Label><Popover><PopoverTrigger asChild><Button type="button" variant="outline" className="w-full justify-between font-normal"><span className="inline-flex items-center gap-2"><CalendarDays className="size-4 text-muted-foreground" />{format(parseISO(`${dueDate}T12:00:00`), "MMM d, yyyy")}</span><ChevronDown className="size-4 text-muted-foreground" /></Button></PopoverTrigger><PopoverContent align="start" className="w-auto p-0"><Calendar mode="single" selected={parseISO(`${dueDate}T12:00:00`)} onSelect={(date) => date && setDueDate(format(date, "yyyy-MM-dd"))} /></PopoverContent></Popover></div>
          {error && <p className="field-error" role="alert">{error}</p>}
          <DialogFooter className="pt-2"><Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit">{task ? "Save changes" : "Create task"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
