export type ProjectStatus = "On track" | "At risk" | "Complete";
export type TaskStatus = "Backlog" | "In progress" | "In review" | "Done";
export type Priority = "Low" | "Medium" | "High";

export type Project = {
  id: string;
  name: string;
  description: string;
  lead: string;
  initials: string;
  color: string;
  status: ProjectStatus;
  progress: number;
  dueDate: string;
  members: string[];
};

export type Task = {
  id: string;
  title: string;
  project: string;
  status: TaskStatus;
  priority: Priority;
  assignee: string;
  initials: string;
  dueDate: string;
  description: string;
  labels: string[];
};

export const initialProjects: Project[] = [
  { id: "PRJ-042", name: "Atlas redesign", description: "Redesign the home screen around common customer workflows.", lead: "Olivia Chen", initials: "OC", color: "sage", status: "On track", progress: 72, dueDate: "2026-12-18", members: ["OC", "JM", "AK", "TR"] },
  { id: "PRJ-039", name: "Mobile onboarding", description: "Reduce steps in the account setup flow.", lead: "Jordan Miles", initials: "JM", color: "coral", status: "At risk", progress: 48, dueDate: "2026-12-14", members: ["JM", "SK", "OC"] },
  { id: "PRJ-036", name: "Billing foundation", description: "Show billing terms and plan changes before confirmation.", lead: "Amara Khan", initials: "AK", color: "blue", status: "On track", progress: 86, dueDate: "2026-12-22", members: ["AK", "TR", "JM", "SK"] },
  { id: "PRJ-031", name: "Customer research", description: "Summarize interviews and identify product questions.", lead: "Theo Rivera", initials: "TR", color: "amber", status: "Complete", progress: 100, dueDate: "2026-12-05", members: ["TR", "OC"] },
  { id: "PRJ-028", name: "Design system refresh", description: "Document reusable components and their supported states.", lead: "Sofia Kim", initials: "SK", color: "plum", status: "On track", progress: 63, dueDate: "2027-01-09", members: ["SK", "AK", "OC"] },
  { id: "PRJ-025", name: "Activation experiments", description: "Test onboarding changes against the activation event set.", lead: "Olivia Chen", initials: "OC", color: "sage", status: "On track", progress: 31, dueDate: "2027-01-16", members: ["OC", "JM", "SK"] },
];

export const initialTasks: Task[] = [
  { id: "DAY-284", title: "Map the account setup flow", project: "Mobile onboarding", status: "In progress", priority: "High", assignee: "Jordan Miles", initials: "JM", dueDate: "2026-12-10", description: "Document the current account setup journey and flag the moments where people hesitate.", labels: ["Research", "Onboarding"] },
  { id: "DAY-281", title: "Review empty state copy", project: "Atlas redesign", status: "In review", priority: "Medium", assignee: "Sofia Kim", initials: "SK", dueDate: "2026-12-11", description: "Rewrite Atlas empty-state messages in the project's plain-spoken voice.", labels: ["Content"] },
  { id: "DAY-279", title: "Add invoice preview", project: "Billing foundation", status: "Backlog", priority: "Medium", assignee: "Amara Khan", initials: "AK", dueDate: "2026-12-12", description: "Give workspace admins a clear invoice preview before they confirm a plan change.", labels: ["Billing", "Web"] },
  { id: "DAY-276", title: "Audit keyboard focus order", project: "Design system refresh", status: "In progress", priority: "High", assignee: "Theo Rivera", initials: "TR", dueDate: "2026-12-13", description: "Check the focus sequence for navigation, forms, and overlay surfaces.", labels: ["Accessibility"] },
  { id: "DAY-273", title: "Prepare launch checklist", project: "Atlas redesign", status: "Backlog", priority: "Low", assignee: "Olivia Chen", initials: "OC", dueDate: "2026-12-15", description: "Collect the final QA, support, and release steps for the Atlas rollout.", labels: ["Launch"] },
  { id: "DAY-270", title: "Test plan change edge cases", project: "Billing foundation", status: "In review", priority: "High", assignee: "Amara Khan", initials: "AK", dueDate: "2026-12-16", description: "Validate prorated upgrades, downgrades, and cancellations in the billing preview.", labels: ["QA", "Billing"] },
  { id: "DAY-268", title: "Share interview synthesis", project: "Customer research", status: "Done", priority: "Medium", assignee: "Theo Rivera", initials: "TR", dueDate: "2026-12-06", description: "Summarize the recurring customer patterns and the questions still open.", labels: ["Research"] },
  { id: "DAY-266", title: "Refine mobile navigation", project: "Mobile onboarding", status: "In progress", priority: "Medium", assignee: "Sofia Kim", initials: "SK", dueDate: "2026-12-17", description: "Simplify the account setup steps for small screens and one-handed use.", labels: ["Mobile", "Navigation"] },
  { id: "DAY-263", title: "Define activation events", project: "Activation experiments", status: "Backlog", priority: "Low", assignee: "Olivia Chen", initials: "OC", dueDate: "2026-12-18", description: "Agree on the smallest useful event set for the next activation experiment.", labels: ["Analytics"] },
  { id: "DAY-259", title: "Update component usage notes", project: "Design system refresh", status: "Done", priority: "Low", assignee: "Sofia Kim", initials: "SK", dueDate: "2026-12-04", description: "Clarify when to use the compact and full-width field variants.", labels: ["Documentation"] },
];

export const activity = [
  { initials: "JM", name: "Jordan Miles", action: "moved Map the account setup flow to In progress", time: "12 min ago", tone: "sage" },
  { initials: "AK", name: "Amara Khan", action: "completed the billing review checklist", time: "48 min ago", tone: "coral" },
  { initials: "SK", name: "Sofia Kim", action: "shared a new Atlas prototype", time: "2 hours ago", tone: "blue" },
  { initials: "TR", name: "Theo Rivera", action: "added notes to Customer research", time: "Yesterday", tone: "amber" },
];

export const team = [
  { initials: "OC", name: "Olivia Chen", role: "Product lead", tone: "sage" },
  { initials: "JM", name: "Jordan Miles", role: "Product designer", tone: "coral" },
  { initials: "AK", name: "Amara Khan", role: "Engineer", tone: "blue" },
  { initials: "TR", name: "Theo Rivera", role: "Researcher", tone: "amber" },
  { initials: "SK", name: "Sofia Kim", role: "Design engineer", tone: "plum" },
];

export const statusValues: TaskStatus[] = ["Backlog", "In progress", "In review", "Done"];
export const priorityValues: Priority[] = ["Low", "Medium", "High"];
