"use client";

import { useMemo, type ComponentProps } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { FolderKanban, LayoutDashboard, ListTodo, Plus, Settings2 } from "lucide-react";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command";
import { localizePath, type AppLocale } from "@/lib/locales";

const links = [
  { href: "/dashboard/", key: "dashboard" as const, icon: LayoutDashboard },
  { href: "/projects/", key: "projects" as const, icon: FolderKanban },
  { href: "/tasks/", key: "tasks" as const, icon: ListTodo },
  { href: "/settings/", key: "settings" as const, icon: Settings2 },
];

export function CommandSearch({ open, onOpenChange, onCloseAutoFocus }: { open: boolean; onOpenChange: (open: boolean) => void; onCloseAutoFocus?: ComponentProps<typeof CommandDialog>["onCloseAutoFocus"] }) {
  const t = useTranslations("common");
  const s = useTranslations("shell");
  const router = useRouter();
  const locale = useLocale();
  const routes = useMemo(() => links.map((item) => ({ ...item, title: t(item.key) })), [t]);
  const openRoute = (href: string) => {
    onOpenChange(false);
    router.push(localizePath(href, locale as AppLocale));
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} onCloseAutoFocus={onCloseAutoFocus} title={s("commandTitle")} description={s("commandHint")}>
      <Command>
        <CommandInput placeholder={s("commandHint")} />
        <CommandList>
          <CommandEmpty>{s("noCommands")}</CommandEmpty>
          <CommandGroup heading={s("workspaceGroup")}>
            {routes.map((route) => (
              <CommandItem key={route.href} value={route.title} onSelect={() => openRoute(route.href)}>
                <route.icon aria-hidden="true" />
                {route.title}
                <span className="ml-auto text-xs text-muted-foreground">{s("goTo", { page: route.title })}</span>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup>
            <CommandItem value={s("createTaskAction")} onSelect={() => { onOpenChange(false); window.dispatchEvent(new Event("daymark:new-task")); }}>
              <Plus aria-hidden="true" />{s("createTaskAction")}
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
