"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { PersonAvatar, PriorityMark } from "@/components/ui-kit";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Task, TaskStatus } from "@/lib/data";

const columns: TaskStatus[] = ["Backlog", "In progress", "In review", "Done"];
const statusKey: Record<TaskStatus, "backlog" | "inProgress" | "inReview" | "done"> = {
  Backlog: "backlog", "In progress": "inProgress", "In review": "inReview", Done: "done",
};

export function KanbanBoard({ tasks, onOpen, onMove }: { tasks: Task[]; onOpen: (task: Task) => void; onMove: (task: Task, status: TaskStatus) => void }) {
  const t = useTranslations("tasks");
  const c = useTranslations("common");
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [target, setTarget] = useState<TaskStatus | null>(null);

  return (
    <div className="kanban-viewport">
      <div className="kanban-board">
        {columns.map((status) => {
          const items = tasks.filter((task) => task.status === status);
          return (
            <section key={status} className="kanban-column" role="region" aria-label={t("columnTasks", { status: c(statusKey[status]) })} data-over={target === status} onDragOver={(event) => { event.preventDefault(); setTarget(status); }} onDragLeave={() => setTarget(null)} onDrop={(event) => { event.preventDefault(); const id = event.dataTransfer.getData("text/plain"); const moved = tasks.find((task) => task.id === id); if (moved) onMove(moved, status); setDraggingId(null); setTarget(null); }}>
              <header className="kanban-column-header"><h2>{c(statusKey[status])}</h2><span className="kanban-column-count">{items.length}</span></header>
              <div className="kanban-column-list">
                {items.map((task) => (
                  <article key={task.id} className="kanban-card" draggable onDragStart={(event) => { event.dataTransfer.setData("text/plain", task.id); event.dataTransfer.effectAllowed = "move"; setDraggingId(task.id); }} onDragEnd={() => { setDraggingId(null); setTarget(null); }} data-dragging={draggingId === task.id}>
                    <button type="button" className="kanban-card-open" aria-label={t("openTask", { name: task.title })} onClick={() => onOpen(task)}><p className="kanban-card-title">{task.title}</p></button>
                    <div className="kanban-card-meta"><span className="text-xs text-muted-foreground">{task.project}</span><PriorityMark priority={task.priority} /></div>
                    <div className="kanban-card-footer"><span className="flex min-w-0 items-center gap-2 truncate text-xs text-muted-foreground"><PersonAvatar initials={task.initials} name={task.assignee} /><span>{task.assignee.split(" ")[0]}</span></span><Select value={task.status} onValueChange={(value) => onMove(task, value as TaskStatus)}><SelectTrigger className="status-select" aria-label={t("changeStatus", { name: task.title })}><SelectValue /></SelectTrigger><SelectContent>{columns.map((value) => <SelectItem key={value} value={value}>{c(statusKey[value])}</SelectItem>)}</SelectContent></Select></div>
                  </article>
                ))}
                {items.length === 0 && <p className="px-3 py-6 text-center text-xs text-muted-foreground">{t("noTasks")}</p>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
