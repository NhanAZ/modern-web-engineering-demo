"use client";

import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns";
import { ArrowRight, FolderKanban, ListTodo, Plus, TrendingUp } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { AppPage, AppShell, PageHeading } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { PersonAvatar, ProgressLine, StatusBadge } from "@/components/ui-kit";
import { LocalizedLink } from "@/components/localized-link";
import { useWorkspaceData } from "@/components/providers";
import { activity } from "@/lib/data";
import { dateFnsLocale, datePattern } from "@/lib/dates";

const statuses = ["Backlog", "In progress", "In review", "Done"] as const;
// Keep the sample workspace timeline stable across static rendering and browser hydration.
const DEMO_REFERENCE_DATE = new Date("2026-12-10T12:00:00.000Z");

function formatActivityTime(index: number, t: (key: string, values?: Record<string, number>) => string) {
  if (index === 0) return t("minutesAgo", { count: 12 });
  if (index === 1) return t("minutesAgo", { count: 48 });
  if (index === 2) return t("hoursAgo", { count: 2 });
  return t("yesterday");
}

function DashboardContent() {
  const t = useTranslations("dashboard");
  const c = useTranslations("common");
  const locale = useLocale();
  const { projects, tasks } = useWorkspaceData();
  const today = DEMO_REFERENCE_DATE;
  const weekEnd = addDays(today, 7);
  const activeProjects = projects.filter((project) => project.status !== "Complete");
  const openTasks = tasks.filter((task) => task.status !== "Done");
  const dueSoon = openTasks
    .filter((task) => {
      const day = parseISO(`${task.dueDate}T12:00:00`);
      return differenceInCalendarDays(day, today) >= 0 && differenceInCalendarDays(day, weekEnd) <= 0;
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 4);
  const completed = tasks.filter((task) => task.status === "Done").length;
  const statusCounts = statuses.map((status) => ({ status, count: tasks.filter((task) => task.status === status).length }));
  const maxCount = Math.max(1, ...statusCounts.map(({ count }) => count));

  return (
    <AppPage>
      <PageHeading title={t("title")} description={t("description")} action={<Button size="sm" onClick={() => window.dispatchEvent(new Event("daymark:new-task"))}><Plus aria-hidden="true" />{c("newTask")}</Button>} />
      <div className="metric-strip" aria-label={t("title")}>
        <div className="metric-item"><div className="metric-label">{t("activeProjects")}</div><div className="metric-value">{activeProjects.length}</div></div>
        <div className="metric-item"><div className="metric-label">{t("openTasks")}</div><div className="metric-value">{openTasks.length}</div></div>
        <div className="metric-item"><div className="metric-label">{t("dueSoon")}</div><div className="metric-value">{openTasks.filter((task) => differenceInCalendarDays(parseISO(`${task.dueDate}T12:00:00`), today) >= 0 && differenceInCalendarDays(parseISO(`${task.dueDate}T12:00:00`), weekEnd) <= 0).length}</div></div>
        <div className="metric-item"><div className="metric-label">{t("completed")}</div><div className="metric-value">{completed}</div></div>
      </div>

      <div className="dashboard-grid">
        <div className="dashboard-column">
          <section aria-labelledby="project-progress-heading">
            <div className="surface-heading"><div><h2 id="project-progress-heading">{t("projectProgress")}</h2><p>{t("taskCount", { count: projects.length })}</p></div><LocalizedLink className="section-link" href="/projects/">{t("viewProjects")}<ArrowRight aria-hidden="true" /></LocalizedLink></div>
            <div className="surface plain-list">
              {projects.slice(0, 5).map((project) => (
                <div className="list-row" key={project.id}>
                  <span data-geometry="project-icon-container" className="row-icon-frame row-icon-frame-project"><FolderKanban data-geometry="row-icon" className="size-4" aria-hidden="true" /></span>
                  <div className="list-row-main"><span className="list-row-title">{project.name}</span><div className="list-row-meta"><span>{project.lead}</span><span aria-hidden="true">·</span><span>{project.progress}%</span></div></div>
                  <div className="hidden w-24 sm:block"><ProgressLine value={project.progress} /></div>
                  <StatusBadge status={project.status} />
                </div>
              ))}
              {projects.length === 0 && <div className="empty-state"><div><FolderKanban className="mx-auto mb-3 size-5" aria-hidden="true" /><h3>{t("noProjects")}</h3><LocalizedLink href="/projects/" className="section-link mt-3">{t("createProject")}<ArrowRight aria-hidden="true" /></LocalizedLink></div></div>}
            </div>
          </section>

          <section aria-labelledby="work-status-heading">
            <div className="surface-heading"><div><h2 id="work-status-heading">{t("workByStatus")}</h2><p>{t("taskCount", { count: tasks.length })}</p></div><TrendingUp data-geometry="heading-icon" className="size-4 text-muted-foreground" aria-hidden="true" /></div>
            <div className="surface surface-content status-counts" role="list" aria-label={t("workByStatus")}>
              {statusCounts.map(({ status, count }) => (
                <div className="status-count-row" role="listitem" key={status}>
                  <span>{c(status === "In progress" ? "inProgress" : status === "In review" ? "inReview" : status.toLowerCase() as "backlog" | "done")}</span>
                  <ProgressLine value={Math.round((count / maxCount) * 100)} />
                  <strong>{count}</strong>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="dashboard-column">
          <section aria-labelledby="upcoming-heading">
            <div className="surface-heading"><div><h2 id="upcoming-heading">{t("upcoming")}</h2><p>{t("dueSoon")}</p></div><LocalizedLink className="section-link" href="/tasks/">{t("viewTasks")}<ArrowRight aria-hidden="true" /></LocalizedLink></div>
            <div className="surface plain-list">
              {dueSoon.map((task) => (
                <div className="list-row" key={task.id}>
                  <span data-geometry="upcoming-icon-container" className="row-icon-frame row-icon-frame-upcoming"><ListTodo data-geometry="row-icon" className="size-4" aria-hidden="true" /></span>
                  <div className="list-row-main"><span className="list-row-title">{task.title}</span><div className="list-row-meta"><span>{task.project}</span><span aria-hidden="true">·</span><span>{task.assignee.split(" ")[0]}</span></div></div>
                  <span className="whitespace-nowrap text-xs text-muted-foreground">{format(parseISO(`${task.dueDate}T12:00:00`), datePattern(locale as "en-US" | "en-GB" | "vi-VN"), { locale: dateFnsLocale(locale) })}</span>
                </div>
              ))}
              {dueSoon.length === 0 && <div className="empty-state"><div><h3>{t("noUpcoming")}</h3><Button className="mt-4" variant="outline" size="sm" onClick={() => window.dispatchEvent(new Event("daymark:new-task"))}><Plus aria-hidden="true" />{c("newTask")}</Button></div></div>}
            </div>
          </section>

          <section aria-labelledby="activity-heading">
            <div className="surface-heading"><div><h2 id="activity-heading">{t("recentActivity")}</h2><p>{t("sampleActivity")}</p></div></div>
            <div className="surface activity-list">
              {activity.map((item, index) => {
                const action = index === 0 ? t("activityMoved", { status: c("inProgress") }) : index === 1 ? t("activityCompleted") : index === 2 ? t("activityShared") : t("activityNotes");
                return <div className="activity-item" key={`${item.initials}-${item.time}`}><PersonAvatar initials={item.initials} name={item.name} /><div><p className="activity-copy"><strong>{item.name}</strong> {action}</p><p className="activity-meta">{formatActivityTime(index, t)}</p></div></div>;
              })}
            </div>
          </section>
        </div>
      </div>
    </AppPage>
  );
}

export function DashboardScreen() {
  return <AppShell><DashboardContent /></AppShell>;
}
