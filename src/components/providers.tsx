"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { Toaster } from "sonner";
import { initialProjects, initialTasks, type Project, type Task } from "@/lib/data";

export type ThemePreference = "system" | "light" | "dark";
export type WorkspaceProfile = { name: string; email: string; role: string };

const defaultProfile: WorkspaceProfile = {
  name: "Olivia Chen",
  email: "olivia@daymark.studio",
  role: "Product lead",
};

type ThemeContextValue = {
  theme: ThemePreference;
  setTheme: (theme: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyTheme(theme: ThemePreference) {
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
  profile: WorkspaceProfile;
  setProfile: (profile: WorkspaceProfile) => void;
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
  const pathname = usePathname();
  const closeButtonAriaLabel = pathname?.split("/").includes("vi") ? "Đóng thông báo" : "Close notification";
  const [theme, setTheme] = useState<ThemePreference>("system");
  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [profile, setProfile] = useState<WorkspaceProfile>(defaultProfile);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const storedTheme = window.localStorage.getItem("daymark-theme") as ThemePreference | null;
    const settings = readStorage<Record<string, unknown>>("daymark-settings", {});
    const density = typeof settings.density === "number" ? settings.density : 50;
    document.documentElement.dataset.density = density < 35 ? "comfortable" : density > 65 ? "compact" : "balanced";
    if (storedTheme === "system" || storedTheme === "light" || storedTheme === "dark") {
      // Restore browser preference after static HTML hydrates.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTheme(storedTheme);
    }
    if (typeof settings.name === "string" || typeof settings.email === "string" || typeof settings.role === "string") {
      // Restore the persisted profile after hydration to keep the export deterministic.
      setProfile({
        name: typeof settings.name === "string" ? settings.name : defaultProfile.name,
        email: typeof settings.email === "string" ? settings.email : defaultProfile.email,
        role: typeof settings.role === "string" ? settings.role : defaultProfile.role,
      });
    }
    // Restore editable sample data from this browser after hydration.
    setProjects(readStorage("daymark-projects", initialProjects));
    setTasks(readStorage("daymark-tasks", initialTasks));
    setReady(true);
  }, []);

  useEffect(() => {
    applyTheme(theme);
    window.localStorage.setItem("daymark-theme", theme);
    if (theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => applyTheme("system");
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
    profile,
    setProfile,
    createTask: (task) => setTasks((current) => [{ ...task, id: `DAY-${Math.floor(290 + Math.random() * 700)}` }, ...current]),
    updateTask: (task) => setTasks((current) => current.map((item) => item.id === task.id ? task : item)),
    deleteTask: (id) => setTasks((current) => current.filter((item) => item.id !== id)),
    createProject: (project) => setProjects((current) => [{ ...project, id: `PRJ-${String(Math.floor(43 + Math.random() * 900)).padStart(3, "0")}` }, ...current]),
    deleteProjects: (ids) => setProjects((current) => current.filter((item) => !ids.includes(item.id))),
  }), [projects, tasks, profile]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      <DataContext.Provider value={value}>
        {children}
        <Toaster position="bottom-right" closeButton={false} theme={theme} toastOptions={{ closeButtonAriaLabel }} />
      </DataContext.Provider>
    </ThemeContext.Provider>
  );
}
