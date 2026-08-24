"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import type { Project, Task, TaskInsert, TaskUpdate } from "@/types/database";
import {
  createTask,
  deleteTask,
  toggleTaskComplete,
  toggleTaskFavorite,
  updateTask,
} from "@/app/actions/tasks";
import TaskForm from "./TaskForm";
import TaskItem from "./TaskItem";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { isTaskComplete } from "@/lib/tasks";
import { useToday } from "@/hooks/useToday";

type StatusFilter = "all" | "active" | "completed" | "favorites";

export default function TaskList({
  initialTasks,
  projects,
}: {
  initialTasks: Task[];
  projects: Project[];
}) {
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [showNewTaskForm, setShowNewTaskForm] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("active");
  const [projectFilter, setProjectFilter] = useState("none");
  const today = useToday();
  // Tasks toggled complete/incomplete this session stay visible in the
  // status filter they were toggled from, rather than immediately jumping to
  // wherever their new status belongs — a real page reload is what clears
  // this, not router.refresh(), so there's a window to undo a misclick
  // without having to switch filters first.
  const [recentlyToggledIds, setRecentlyToggledIds] = useState<Set<string>>(
    new Set(),
  );

  // Sync local (optimistic-update) state from server-provided props during
  // render rather than via useEffect, per React's recommended pattern.
  const [prevInitialTasks, setPrevInitialTasks] = useState(initialTasks);
  if (initialTasks !== prevInitialTasks) {
    setPrevInitialTasks(initialTasks);
    setTasks(initialTasks);
  }

  const topLevelTasks = tasks
    .filter((t) => t.parent_task_id === null)
    .filter((t) => {
      if (recentlyToggledIds.has(t.id)) return true;
      if (statusFilter === "active") return !isTaskComplete(t, today);
      if (statusFilter === "completed") return isTaskComplete(t, today);
      if (statusFilter === "favorites") return t.is_favorite;
      return true;
    })
    .filter((t) => {
      if (projectFilter === "all") return true;
      if (projectFilter === "none") return t.project_id === null;
      return t.project_id === projectFilter;
    });

  async function handleCreate(input: TaskInsert) {
    await createTask(input);
    setShowNewTaskForm(false);
    router.refresh();
  }

  async function handleAddSubtask(input: TaskInsert) {
    await createTask(input);
    router.refresh();
  }

  async function handleUpdate(id: string, input: TaskUpdate) {
    await updateTask(id, input);
    router.refresh();
  }

  async function handleDelete(id: string) {
    setTasks((prev) => prev.filter((t) => t.id !== id && t.parent_task_id !== id));
    await deleteTask(id);
    router.refresh();
  }

  async function handleToggleComplete(id: string, currentlyCompleted: boolean) {
    setRecentlyToggledIds((prev) => new Set(prev).add(id));
    await toggleTaskComplete(id, currentlyCompleted);
    router.refresh();
  }

  async function handleToggleFavorite(id: string, currentlyFavorite: boolean) {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, is_favorite: !currentlyFavorite } : t)),
    );
    await toggleTaskFavorite(id, currentlyFavorite);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as StatusFilter)}
        >
          <SelectTrigger size="sm" className="w-[150px] bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All tasks</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="favorites">Favorites</SelectItem>
          </SelectContent>
        </Select>

        <Select value={projectFilter} onValueChange={setProjectFilter}>
          <SelectTrigger size="sm" className="w-[170px] bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All projects</SelectItem>
            <SelectItem value="none">No project</SelectItem>
            {projects.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <span className="ml-auto text-sm text-muted-foreground">
          {topLevelTasks.length} {topLevelTasks.length === 1 ? "task" : "tasks"}
        </span>
      </div>

      {showNewTaskForm ? (
        <TaskForm
          tasks={tasks}
          projects={projects}
          onSubmit={handleCreate}
          onCancel={() => setShowNewTaskForm(false)}
        />
      ) : (
        <Button
          variant="outline"
          onClick={() => setShowNewTaskForm(true)}
          className="w-full border-dashed bg-card text-muted-foreground hover:text-foreground"
        >
          <Plus className="size-4" />
          Add task
        </Button>
      )}

      <div className="space-y-2">
        {topLevelTasks.length === 0 && (
          <div className="rounded-lg border border-dashed border-border bg-card/50 py-12 text-center">
            <p className="text-sm text-muted-foreground">
              No tasks match these filters.
            </p>
          </div>
        )}
        {topLevelTasks.map((task) => (
          <TaskItem
            key={task.id}
            task={task}
            tasks={tasks}
            subtasks={tasks.filter((t) => t.parent_task_id === task.id)}
            projects={projects}
            onToggleComplete={handleToggleComplete}
            onToggleFavorite={handleToggleFavorite}
            onUpdate={handleUpdate}
            onDelete={handleDelete}
            onAddSubtask={handleAddSubtask}
          />
        ))}
      </div>
    </div>
  );
}
