"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { Toaster } from "sonner";
import { initialProjects, initialTasks, type Project, type Task } from "@/lib/data";

export type ThemePreference = "system" | "light" | "dark";
type ThemeContextValue = { theme: ThemePreference; setTheme: (theme: ThemePreference) => void };
const ThemeContext = createContext<ThemeContextValue | null>(null);

function syncTheme(theme: ThemePreference) {
  const dark = theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
}

export function useThemePreference() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useThemePreference must be used within AppProviders");
  return value;
}

type DataContextValue = {
  projects: Project[];
  tasks: Task[];
  createTask: (task: Omit<Task, "id">) => void;
  updateTask: (task: Task) => void;
  deleteTask: (id: string) => void;
  createProject: (project: Omit<Project, "id">) => void;
  deleteProjects: (ids: string[]) => void;
};
const DataContext = createContext<DataContextValue | null>(null);

export function useWorkspaceData() {
  const value = useContext(DataContext);
  if (!value) throw new Error("useWorkspaceData must be used within AppProviders");
  return value;
}

function readStorage<T>(key: string, fallback: T): T {
  try {
    const saved = window.localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemePreference>("system");
  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const storedTheme = window.localStorage.getItem("daymark-theme") as ThemePreference | null;
    try {
      const savedSettings = JSON.parse(window.localStorage.getItem("daymark-settings") ?? "{}") as { density?: number };
      const density = savedSettings.density ?? 50;
      document.documentElement.dataset.density = density < 35 ? "comfortable" : density > 65 ? "compact" : "balanced";
    } catch { document.documentElement.dataset.density = "balanced"; }
    // Restore browser-only preferences after hydration to keep static HTML deterministic.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (storedTheme === "system" || storedTheme === "light" || storedTheme === "dark") setThemeState(storedTheme);
    setProjects(readStorage("daymark-projects", initialProjects));
    setTasks(readStorage("daymark-tasks", initialTasks));
    setReady(true);
  }, []);

  useEffect(() => {
    syncTheme(theme);
    window.localStorage.setItem("daymark-theme", theme);
    if (theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => syncTheme("system");
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [theme]);

  useEffect(() => {
    if (ready) window.localStorage.setItem("daymark-projects", JSON.stringify(projects));
  }, [projects, ready]);
  useEffect(() => {
    if (ready) window.localStorage.setItem("daymark-tasks", JSON.stringify(tasks));
  }, [tasks, ready]);

  const value = useMemo<DataContextValue>(() => ({
    projects,
    tasks,
    createTask: (task) => setTasks((current) => [{ ...task, id: `DAY-${Math.floor(290 + Math.random() * 700)}` }, ...current]),
    updateTask: (task) => setTasks((current) => current.map((item) => item.id === task.id ? task : item)),
    deleteTask: (id) => setTasks((current) => current.filter((item) => item.id !== id)),
    createProject: (project) => setProjects((current) => [{ ...project, id: `PRJ-${String(Math.floor(43 + Math.random() * 900)).padStart(3, "0")}` }, ...current]),
    deleteProjects: (ids) => setProjects((current) => current.filter((item) => !ids.includes(item.id))),
  }), [projects, tasks]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme: setThemeState }}>
      <DataContext.Provider value={value}>
        {children}
        <Toaster position="bottom-right" closeButton richColors theme={theme === "system" ? undefined : theme} className="toast-success" />
      </DataContext.Provider>
    </ThemeContext.Provider>
  );
}
