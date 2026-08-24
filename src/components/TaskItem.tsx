"use client";

import { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  ListPlus,
  Pencil,
  Star,
  StickyNote,
  Trash2,
} from "lucide-react";
import type { Project, Task, TaskInsert, TaskUpdate } from "@/types/database";
import TaskForm from "./TaskForm";
import NotesSection from "./NotesSection";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { isTaskComplete } from "@/lib/tasks";
import { useToday } from "@/hooks/useToday";

interface TaskItemProps {
  task: Task;
  tasks: Task[];
  subtasks: Task[];
  projects: Project[];
  onToggleComplete: (id: string, currentlyCompleted: boolean) => void;
  onToggleFavorite: (id: string, currentlyFavorite: boolean) => void;
  onUpdate: (id: string, input: TaskUpdate) => Promise<void>;
  onDelete: (id: string) => void;
  onAddSubtask: (input: TaskInsert) => Promise<void>;
  depth?: number;
}

function formatRepeatRule(task: Task) {
  switch (task.repeat_rule) {
    case "every_n_days":
      return `Every ${task.repeat_interval ?? 1}d`;
    case "weekdays":
      return "Weekdays";
    default:
      return task.repeat_rule.charAt(0).toUpperCase() + task.repeat_rule.slice(1);
  }
}

function formatDueDate(dueDate: string | null) {
  if (!dueDate) return null;
  // dueDate is a plain "YYYY-MM-DD" calendar date; format in UTC so the
  // displayed day never shifts based on the viewer's local timezone.
  return new Date(`${dueDate}T00:00:00Z`).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export default function TaskItem({
  task,
  tasks,
  subtasks,
  projects,
  onToggleComplete,
  onToggleFavorite,
  onUpdate,
  onDelete,
  onAddSubtask,
  depth = 0,
}: TaskItemProps) {
  const [editing, setEditing] = useState(false);
  const [addingSubtask, setAddingSubtask] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [subtasksExpanded, setSubtasksExpanded] = useState(false);
  const today = useToday();

  const completed = isTaskComplete(task, today);
  const completedSubtasks = subtasks.filter((t) => isTaskComplete(t, today)).length;
  const hasSubtasks = subtasks.length > 0;
  const project = projects.find((p) => p.id === task.project_id);

  if (editing) {
    return (
      <TaskForm
        tasks={tasks}
        projects={projects}
        initialTask={task}
        onSubmit={async (input) => {
          await onUpdate(task.id, input);
          setEditing(false);
        }}
        onCancel={() => setEditing(false)}
      />
    );
  }

  return (
    <div style={{ marginLeft: depth * 24 }}>
      <div className="group rounded-lg border border-border bg-card shadow-xs transition-colors hover:border-slate-300">
        <div className="flex items-start gap-2 p-3">
          {hasSubtasks ? (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSubtasksExpanded((v) => !v)}
              aria-expanded={subtasksExpanded}
              aria-label={
                subtasksExpanded ? "Collapse subtasks" : "Expand subtasks"
              }
              className="size-8 shrink-0 text-muted-foreground"
            >
              {subtasksExpanded ? (
                <ChevronDown className="size-4" />
              ) : (
                <ChevronRight className="size-4" />
              )}
            </Button>
          ) : (
            <span className="size-8 shrink-0" aria-hidden />
          )}

          <Checkbox
            checked={completed}
            onCheckedChange={() => onToggleComplete(task.id, completed)}
            aria-label={completed ? "Mark incomplete" : "Mark complete"}
            className="mt-2 size-[18px] shrink-0"
          />

          <div className="min-w-0 flex-1 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "text-sm font-medium",
                  completed && "text-muted-foreground line-through",
                )}
              >
                {task.title}
              </span>
              {hasSubtasks && (
                <button
                  onClick={() => setSubtasksExpanded((v) => !v)}
                  className="rounded-full"
                >
                  <Badge variant="secondary" className="font-normal">
                    {completedSubtasks}/{subtasks.length}
                  </Badge>
                </button>
              )}
              {project && (
                <Badge variant="outline" className="font-normal">
                  {project.name}
                </Badge>
              )}
              {task.repeat_rule !== "none" && (
                <Badge variant="outline" className="font-normal text-blue-700">
                  {formatRepeatRule(task)}
                </Badge>
              )}
              {task.due_date && (
                <span className="text-xs text-muted-foreground">
                  {formatDueDate(task.due_date)}
                </span>
              )}
            </div>
            {task.description && (
              <p className="mt-1 text-sm text-muted-foreground">
                {task.description}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-0.5">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onToggleFavorite(task.id, task.is_favorite)}
              aria-label={
                task.is_favorite ? "Remove from favorites" : "Add to favorites"
              }
              title={
                task.is_favorite ? "Remove from favorites" : "Add to favorites"
              }
              className="size-8"
            >
              <Star
                className={cn(
                  "size-4",
                  task.is_favorite
                    ? "fill-amber-400 text-amber-500"
                    : "text-muted-foreground",
                )}
              />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setEditing(true)}
              aria-label="Edit task"
              title="Edit"
              className="size-8 text-muted-foreground"
            >
              <Pencil className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                setAddingSubtask(true);
                setSubtasksExpanded(true);
              }}
              aria-label="Add subtask"
              title="Add subtask"
              className="size-8 text-muted-foreground"
            >
              <ListPlus className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowNotes((v) => !v)}
              aria-label={showNotes ? "Hide notes" : "Show notes"}
              title="Notes"
              className={cn(
                "size-8",
                showNotes ? "text-foreground" : "text-muted-foreground",
              )}
            >
              <StickyNote className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onDelete(task.id)}
              aria-label="Delete task"
              title="Delete"
              className="size-8 text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        </div>

        {showNotes && (
          <div className="border-t border-border bg-muted/30 p-3">
            <NotesSection
              taskId={task.id}
              autoProjectId={task.project_id ?? undefined}
            />
          </div>
        )}
      </div>

      {addingSubtask && (
        <div className="mt-2 ml-6">
          <TaskForm
            tasks={tasks}
            projects={projects}
            defaultParentId={task.id}
            lockedProjectId={task.project_id ?? undefined}
            onSubmit={async (input) => {
              await onAddSubtask(input);
              setAddingSubtask(false);
            }}
            onCancel={() => setAddingSubtask(false)}
          />
        </div>
      )}

      {hasSubtasks && subtasksExpanded && (
        <div className="mt-2 space-y-2">
          {subtasks.map((sub) => (
            <TaskItem
              key={sub.id}
              task={sub}
              tasks={tasks}
              subtasks={tasks.filter((t) => t.parent_task_id === sub.id)}
              projects={projects}
              onToggleComplete={onToggleComplete}
              onToggleFavorite={onToggleFavorite}
              onUpdate={onUpdate}
              onDelete={onDelete}
              onAddSubtask={onAddSubtask}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}
