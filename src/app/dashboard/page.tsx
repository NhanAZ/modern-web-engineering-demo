"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ArrowUpRight, Check, CirclePlus, Ellipsis, FolderKanban, Plus, Sparkles, Users, Zap } from "lucide-react";
import { toast } from "sonner";
import { AppPage, AppShell, PageHeading } from "@/components/app-shell";
import { PersonAvatar, ProgressLine, StatusBadge } from "@/components/ui-kit";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { activity, initialProjects, initialTasks } from "@/lib/data";

function MomentumChart({ range }: { range: string }) {
  const points = range === "30d" ? "0,91 38,85 74,89 110,67 147,73 184,54 220,62 258,35 296,43 334,26 370,32 410,13 450,18 488,5" : range === "90d" ? "0,74 38,80 74,57 110,66 147,44 184,53 220,37 258,46 296,22 334,35 370,13 410,25 450,9 488,14" : "0,60 38,67 74,54 110,58 147,40 184,50 220,30 258,39 296,18 334,29 370,12 410,18 450,7 488,12";
  const coords = points.split(" ").map((item) => item.split(",").map(Number));
  const path = coords.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x} ${y}`).join(" ");
  return <svg viewBox="0 0 488 122" role="img" aria-label={`Task completion momentum over the last ${range === "7d" ? "7 days" : range === "30d" ? "30 days" : "90 days"}`} className="h-[142px] w-full overflow-visible">
    {[20, 48, 76, 104].map((y) => <line key={y} x1="0" y1={y} x2="488" y2={y} stroke="var(--border)" strokeDasharray="3 5" />)}
    <path d={`${path} L488 122 L0 122Z`} fill="var(--chart-a)" opacity=".08" />
    <path d={path} fill="none" stroke="var(--chart-a)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    {coords.map(([x, y], index) => <circle key={x} cx={x} cy={y} r={index === coords.length - 1 ? 4 : 2} fill="var(--surface)" stroke="var(--chart-a)" strokeWidth="2" />)}
    <g fill="var(--muted-foreground)" fontSize="9"><text x="0" y="120">Mon</text><text x="112" y="120">Tue</text><text x="224" y="120">Wed</text><text x="336" y="120">Thu</text><text x="461" y="120">Fri</text></g>
  </svg>;
}

function DashboardContent() {
  const [range, setRange] = useState("7d");
  return <AppPage>
    <PageHeading eyebrow="Wednesday, December 9, 2026" title="Good morning, Olivia" description="A clear view of what’s moving across your team this week." action={<><Button variant="outline" size="sm" onClick={async () => { const path = (process.env.NEXT_PUBLIC_BASE_PATH || "") + "/sign-up/"; try { await navigator.clipboard.writeText(new URL(path, window.location.origin).toString()); toast.success("Invite link copied", { description: "Share the Daymark demo with a teammate." }); } catch { toast.error("Could not copy the invite link", { description: "Check your browser clipboard permissions." }); } }}><Users className="size-3.5" />Invite</Button><Button size="sm" onClick={() => window.dispatchEvent(new Event("daymark:new-task"))}><Plus className="size-3.5" />New task</Button></>} />

    <section aria-label="Workspace metrics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {[{ label: "Open tasks", value: "24", change: "+12%", context: "vs. last week", icon: CirclePlus }, { label: "Completed this week", value: "18", change: "+8%", context: "vs. last week", icon: Check }, { label: "Active projects", value: "6", change: "2 due soon", context: "next 7 days", icon: FolderKanban }, { label: "Team capacity", value: "82%", change: "Healthy", context: "across 5 people", icon: Zap }].map(({ label, value, change, context, icon: Icon }, index) => <div key={label} className="panel metric-card"><div className="flex items-center justify-between"><span className="metric-label">{label}</span><Icon className="size-4 text-muted-foreground" strokeWidth={1.7} /></div><div className="metric-value">{value}</div><div className="flex items-center gap-1.5 text-[10px]"><span className={index === 3 ? "text-[var(--success)]" : "text-[var(--success)]"}>{change}</span><span className="text-muted-foreground">{context}</span></div></div>)}
    </section>

    <section className="mt-4 grid gap-4 xl:grid-cols-[1.55fr_1fr]">
      <article className="panel"><div className="panel-header"><div><div className="section-title">Team momentum</div><p className="mt-1 text-[11px] text-muted-foreground">Tasks completed across the workspace</p></div><Select value={range} onValueChange={setRange}><SelectTrigger className="h-8 w-[118px] text-[11px]" aria-label="Chart date range"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="7d">Last 7 days</SelectItem><SelectItem value="30d">Last 30 days</SelectItem><SelectItem value="90d">Last 90 days</SelectItem></SelectContent></Select></div><div className="px-5 pb-4"><div className="mb-1 flex items-baseline gap-2"><span className="text-2xl font-semibold tracking-[-.05em]">126</span><span className="text-[10px] text-muted-foreground">tasks completed</span><span className="ml-auto inline-flex items-center gap-1 text-[10px] text-[var(--success)]"><ArrowUpRight className="size-3" />14.2%</span></div><MomentumChart range={range} /></div></article>
      <article className="panel"><div className="panel-header"><div><div className="section-title">Project pulse</div><p className="mt-1 text-[11px] text-muted-foreground">Your team&#39;s active work</p></div><Button variant="ghost" size="icon-sm" asChild aria-label="View projects"><Link href="/projects/"><ArrowRight className="size-4" /></Link></Button></div><div className="space-y-4 px-5 pb-5">{initialProjects.slice(0, 4).map((project) => <div key={project.id}><div className="mb-2 flex items-center gap-2"><span className="size-2 rounded-[3px] bg-[var(--chart-a)]" /><span className="min-w-0 flex-1 truncate text-[11px] font-medium">{project.name}</span><span className="text-[10px] text-muted-foreground">{project.progress}%</span></div><ProgressLine value={project.progress} /></div>)}</div><div className="panel-divider px-5 py-3"><Link href="/projects/" className="inline-flex items-center gap-1 text-[10px] font-medium text-muted-foreground hover:text-foreground">View all projects <ArrowRight className="size-3" /></Link></div></article>
    </section>

    <section className="mt-4 grid gap-4 xl:grid-cols-[1.55fr_1fr]">
      <article className="panel overflow-hidden"><div className="panel-header"><div><div className="section-title">Upcoming tasks</div><p className="mt-1 text-[11px] text-muted-foreground">The next few things on your team&#39;s plate</p></div><Button variant="outline" size="sm" asChild><Link href="/tasks/">View all</Link></Button></div><div className="overflow-x-auto"><table className="w-full min-w-[590px] text-left text-[11px]"><thead className="border-y border-border bg-muted/60 text-[10px] font-medium text-muted-foreground"><tr><th className="px-5 py-2.5 font-medium">Task</th><th className="px-3 py-2.5 font-medium">Assignee</th><th className="px-3 py-2.5 font-medium">Status</th><th className="px-5 py-2.5 text-right font-medium">Due date</th></tr></thead><tbody>{initialTasks.slice(0, 5).map((task) => <tr key={task.id} className="data-row border-b border-border/70 last:border-0"><td className="max-w-[245px] px-5 py-3"><Link href="/tasks/" className="block truncate font-medium hover:underline">{task.title}</Link><span className="mt-1 block text-[9px] text-muted-foreground">{task.id} · {task.project}</span></td><td className="px-3 py-3"><span className="flex items-center gap-2 whitespace-nowrap"><PersonAvatar initials={task.initials} size="small" />{task.assignee.split(" ")[0]}</span></td><td className="px-3 py-3"><StatusBadge status={task.status} className="whitespace-nowrap text-[9px]" /></td><td className="px-5 py-3 text-right whitespace-nowrap text-muted-foreground">{new Date(`${task.dueDate}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</td></tr>)}</tbody></table></div></article>
      <article className="panel"><div className="panel-header"><div><div className="section-title">Recent activity</div><p className="mt-1 text-[11px] text-muted-foreground">The latest from your team</p></div><Button variant="ghost" size="icon-sm" aria-label="More activity options" onClick={() => toast.message("You're all caught up", { description: "Activity updates refresh as your team moves work." })}><Ellipsis className="size-4" /></Button></div><div className="px-5 pb-4">{activity.map((item, index) => <div key={item.name} className="relative flex gap-3 pb-5 last:pb-1"><PersonAvatar initials={item.initials} size="small" />{index < activity.length - 1 && <span className="absolute left-[14px] top-8 h-[calc(100%-24px)] w-px bg-border" />}<div className="min-w-0 pt-0.5"><p className="text-[10px] leading-[1.55]"><span className="font-semibold">{item.name.split(" ")[0]}</span> {item.action}</p><span className="mt-1 block text-[9px] text-muted-foreground">{item.time}</span></div></div>)}</div></article>
    </section>
    <div className="mt-5 flex flex-wrap items-center gap-3 rounded-lg border border-border/70 bg-card px-4 py-3 text-[10px] text-muted-foreground"><span className="grid size-6 place-items-center rounded-md bg-[#e6efe9] text-[var(--primary)] dark:bg-[#304638]"><Sparkles className="size-3.5" /></span><span className="flex-1">You’re on a steady pace. Your team closed 18 tasks this week.</span><Link href="/tasks/" className="font-semibold text-[var(--primary)]">See progress <ArrowRight className="ml-1 inline size-3" /></Link></div>
  </AppPage>;
}

export default function DashboardPage() { return <AppShell><DashboardContent /></AppShell>; }
