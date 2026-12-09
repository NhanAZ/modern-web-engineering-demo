"use client";

import { useTranslations } from "next-intl";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import type { Priority, ProjectStatus, TaskStatus } from "@/lib/data";

const statusKeys: Record<ProjectStatus | TaskStatus, string> = {
  "On track": "onTrack",
  "At risk": "atRisk",
  Complete: "complete",
  Backlog: "backlog",
  "In progress": "inProgress",
  "In review": "inReview",
  Done: "done",
};

export function PersonAvatar({ initials, name, size = "default" }: { initials: string; name?: string; size?: "default" | "large" }) {
  return (
    <Avatar className={size === "large" ? "size-12" : "size-8"}>
      {name && <AvatarFallback aria-label={name}>{initials}</AvatarFallback>}
      {!name && <AvatarFallback>{initials}</AvatarFallback>}
    </Avatar>
  );
}

export function StatusBadge({ status, className = "" }: { status: ProjectStatus | TaskStatus; className?: string }) {
  const t = useTranslations("common");
  return <Badge variant="outline" data-status={status.toLowerCase().replaceAll(" ", "-")} className={`status-badge ${className}`}>{t(statusKeys[status])}</Badge>;
}

export function PriorityMark({ priority, className = "" }: { priority: Priority; className?: string }) {
  const t = useTranslations("common");
  return <span className={`priority-mark priority-${priority.toLowerCase()} ${className}`}><span aria-hidden="true" />{t(priority.toLowerCase())}</span>;
}

export function ProgressLine({ value, className = "" }: { value: number; className?: string }) {
  return <Progress value={value} aria-label={`${value}%`} className={`progress-line ${className}`} />;
}
