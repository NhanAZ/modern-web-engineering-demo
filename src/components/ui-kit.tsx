import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { cn } from "cn";

const avatarTones: Record<string, string> = {
  OC: "bg-[#dcebe2] text-[#365947] dark:bg-[#304638] dark:text-[#d2eadb]",
  JM: "bg-[#f4e0d8] text-[#89503e] dark:bg-[#49352d] dark:text-[#f0c1ad]",
  AK: "bg-[#dce8eb] text-[#41626b] dark:bg-[#2d4145] dark:text-[#b8d8dd]",
  TR: "bg-[#f0e8d7] text-[#7b6338] dark:bg-[#453d2d] dark:text-[#e7d3a8]",
  SK: "bg-[#e9e1ee] text-[#685475] dark:bg-[#41364a] dark:text-[#d2c1df]",
};

export function PersonAvatar({ initials, name, size = "default", className }: { initials: string; name?: string; size?: "small" | "default" | "large"; className?: string }) {
  const sizeClass = size === "small" ? "size-7 text-[10px]" : size === "large" ? "size-12 text-sm" : "size-8 text-[11px]";
  return (
    <Avatar aria-label={name ?? initials} className={cn(sizeClass, "border-2 border-[var(--surface)]", className)}>
      <AvatarFallback className={cn("font-semibold", avatarTones[initials] ?? "bg-muted text-muted-foreground")}>{initials}</AvatarFallback>
    </Avatar>
  );
}

const statusStyles: Record<string, string> = {
  "On track": "bg-[#e9f2ec] text-[#376c50] dark:bg-[#263c2e] dark:text-[#abd0b6]",
  "At risk": "bg-[#f8eee0] text-[#9b682c] dark:bg-[#443723] dark:text-[#e3b66f]",
  Complete: "bg-[#e9efed] text-[#65766d] dark:bg-[#2c3832] dark:text-[#b8c7bd]",
  Backlog: "bg-muted text-muted-foreground",
  "In progress": "bg-[#e5efea] text-[#376c50] dark:bg-[#263c2e] dark:text-[#abd0b6]",
  "In review": "bg-[#edf0f1] text-[#5f737c] dark:bg-[#29363b] dark:text-[#afc4ca]",
  Done: "bg-[#e9efed] text-[#65766d] dark:bg-[#2c3832] dark:text-[#b8c7bd]",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return <Badge variant="secondary" className={cn("gap-1.5 rounded-md border-0 px-2 py-1 font-medium", statusStyles[status] ?? "bg-muted text-muted-foreground", className)}><span className="status-dot size-1.5" />{status}</Badge>;
}

export function PriorityMark({ priority }: { priority: "Low" | "Medium" | "High" }) {
  const color = priority === "High" ? "text-[var(--danger)]" : priority === "Medium" ? "text-[var(--warning)]" : "text-muted-foreground";
  const bars = priority === "High" ? 3 : priority === "Medium" ? 2 : 1;
  return <span className={cn("inline-flex h-4 items-end gap-0.5", color)} aria-label={`${priority} priority`} title={`${priority} priority`}>
    {[1, 2, 3].map((item) => <span key={item} className={cn("w-[2px] rounded-t-sm bg-current", item === 1 ? "h-1.5" : item === 2 ? "h-2.5" : "h-3.5", item > bars && "opacity-20")} />)}
  </span>;
}

export function ProgressLine({ value, className }: { value: number; className?: string }) {
  return <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)} role="progressbar" aria-label="Project progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}><div className="h-full rounded-full bg-[var(--primary)] transition-[width] duration-300" style={{ width: `${value}%` }} /></div>;
}
