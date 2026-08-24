"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Star } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Project, Task } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { isTaskComplete } from "@/lib/tasks";
import { useToday } from "@/hooks/useToday";

interface TaskDetailModalProps {
  task: Task;
  projects?: Project[];
  onClose: () => void;
}

// due_date/start_date are plain "YYYY-MM-DD" calendar dates; format them in
// UTC so the displayed day never shifts with the viewer's timezone.
function formatDateOnly(value: string | null) {
  if (!value) return null;
  return new Date(`${value}T00:00:00Z`).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatRepeatRule(task: Task) {
  switch (task.repeat_rule) {
    case "every_n_days":
      return `Every ${task.repeat_interval ?? 1} days`;
    case "weekdays":
      return "Weekdays (Mon–Fri)";
    case "none":
      return null;
    default:
      return task.repeat_rule.charAt(0).toUpperCase() + task.repeat_rule.slice(1);
  }
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex gap-3 text-sm">
      <span className="w-24 shrink-0 text-muted-foreground">{label}</span>
      <span className="text-foreground">{value}</span>
    </div>
  );
}

export default function TaskDetailModal({
  task,
  projects = [],
  onClose,
}: TaskDetailModalProps) {
  // Fetched here rather than derived from the caller's list: a subtask
  // without a due date in the visible range wouldn't appear there, but it
  // still belongs in this task's detail view.
  const [subtasks, setSubtasks] = useState<Task[]>([]);
  const today = useToday();

  useEffect(() => {
    let ignore = false;
    createClient()
      .from("tasks")
      .select("*")
      .eq("parent_task_id", task.id)
      .order("created_at", { ascending: true })
      .then(({ data }) => {
        if (!ignore) setSubtasks(data ?? []);
      });
    return () => {
      ignore = true;
    };
  }, [task.id]);

  const project = projects.find((p) => p.id === task.project_id);
  const repeat = formatRepeatRule(task);
  const completed = isTaskComplete(task, today);
  const completedSubtasks = subtasks.filter((t) => isTaskComplete(t, today)).length;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 pr-6">
            {task.is_favorite && (
              <Star className="size-4 shrink-0 fill-amber-400 text-amber-500" />
            )}
            <span
              className={cn(
                completed && "text-muted-foreground line-through",
              )}
            >
              {task.title}
            </span>
            <Badge
              variant={completed ? "secondary" : "outline"}
              className="ml-auto shrink-0 font-normal"
            >
              {completed ? "Complete" : "Active"}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-2">
          {task.description && (
            <p className="mb-3 whitespace-pre-wrap text-sm text-muted-foreground">
              {task.description}
            </p>
          )}
          {task.start_date && (
            <Row label="Start" value={formatDateOnly(task.start_date)} />
          )}
          {task.due_date && (
            <Row label="Due" value={formatDateOnly(task.due_date)} />
          )}
          {project && <Row label="Project" value={project.name} />}
          {repeat && <Row label="Repeats" value={repeat} />}
          {subtasks.length > 0 && (
            <Row
              label="Subtasks"
              value={`${completedSubtasks}/${subtasks.length} complete`}
            />
          )}
        </div>

        {subtasks.length > 0 && (
          <ul className="space-y-1 border-t border-border pt-3">
            {subtasks.map((sub) => (
              <li
                key={sub.id}
                className={cn(
                  "text-sm",
                  isTaskComplete(sub, today)
                    ? "text-muted-foreground line-through"
                    : "text-foreground",
                )}
              >
                {isTaskComplete(sub, today) ? "✓" : "○"} {sub.title}
              </li>
            ))}
          </ul>
        )}

        <DialogFooter>
          <Button type="button" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
