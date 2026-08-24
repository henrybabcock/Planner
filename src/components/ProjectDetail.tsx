"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { deleteProject, updateProject } from "@/app/actions/projects";
import {
  createTask,
  deleteTask,
  toggleTaskComplete,
  toggleTaskFavorite,
  updateTask,
} from "@/app/actions/tasks";
import type { Project, Task, TaskInsert, TaskUpdate } from "@/types/database";
import ProjectGantt from "./ProjectGantt";
import TaskForm from "./TaskForm";
import TaskItem from "./TaskItem";
import TaskEditModal from "./TaskEditModal";
import NotesSection from "./NotesSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Trash2 } from "lucide-react";

export default function ProjectDetail({
  initialProject,
  initialTasks,
  projects,
}: {
  initialProject: Project;
  initialTasks: Task[];
  projects: Project[];
}) {
  const router = useRouter();
  const [tasks, setTasks] = useState(initialTasks);
  const [editingDescription, setEditingDescription] = useState(false);
  const [description, setDescription] = useState(
    initialProject.description ?? "",
  );
  const [showNewTaskForm, setShowNewTaskForm] = useState(false);
  const [ganttEditingTaskId, setGanttEditingTaskId] = useState<string | null>(
    null,
  );
  const [savingDescription, setSavingDescription] = useState(false);

  const [prevInitialTasks, setPrevInitialTasks] = useState(initialTasks);
  if (initialTasks !== prevInitialTasks) {
    setPrevInitialTasks(initialTasks);
    setTasks(initialTasks);
  }

  async function handleSaveDescription(e: FormEvent) {
    e.preventDefault();
    setSavingDescription(true);
    try {
      await updateProject(initialProject.id, {
        description: description.trim() || null,
      });
      setEditingDescription(false);
      router.refresh();
    } finally {
      setSavingDescription(false);
    }
  }

  async function handleCreateTask(input: TaskInsert) {
    await createTask(input);
    setShowNewTaskForm(false);
    router.refresh();
  }

  async function handleAddSubtask(input: TaskInsert) {
    await createTask(input);
    router.refresh();
  }

  async function handleUpdateTask(id: string, input: TaskUpdate) {
    await updateTask(id, input);
    router.refresh();
  }

  async function handleDeleteTask(id: string) {
    setTasks((prev) => prev.filter((t) => t.id !== id && t.parent_task_id !== id));
    await deleteTask(id);
    router.refresh();
  }

  async function handleToggleComplete(id: string, currentlyCompleted: boolean) {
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

  async function handleDeleteProject() {
    if (!confirm(`Delete project "${initialProject.name}"? Tasks will be kept but unlinked.`)) return;
    await deleteProject(initialProject.id);
    router.push("/projects");
  }

  const ganttEditingTask = tasks.find((t) => t.id === ganttEditingTaskId);
  const topLevelTasks = tasks.filter((t) => t.parent_task_id === null);

  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">
            {initialProject.name}
          </h1>
          {editingDescription ? (
            <form onSubmit={handleSaveDescription} className="mt-3 space-y-2">
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="Project description"
                autoFocus
              />
              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={savingDescription}>
                  Save
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setDescription(initialProject.description ?? "");
                    setEditingDescription(false);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <button
              onClick={() => setEditingDescription(true)}
              className="mt-1 block text-left text-sm text-muted-foreground hover:text-foreground"
            >
              {initialProject.description || "+ Add a description"}
            </button>
          )}
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleDeleteProject}
          className="shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="size-4" />
          Delete
        </Button>
      </div>

      <section className="rounded-xl border border-border bg-card p-4 shadow-xs">
        <h2 className="mb-3 text-sm font-semibold">Timeline</h2>
        <ProjectGantt
          tasks={tasks}
          onTaskClick={(id) => setGanttEditingTaskId(id)}
          onTaskDatesChanged={() => router.refresh()}
        />
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold">Tasks</h2>
        {showNewTaskForm ? (
          <TaskForm
            tasks={tasks}
            projects={projects}
            lockedProjectId={initialProject.id}
            onSubmit={handleCreateTask}
            onCancel={() => setShowNewTaskForm(false)}
          />
        ) : (
          <Button
            variant="outline"
            onClick={() => setShowNewTaskForm(true)}
            className="w-full border-dashed bg-card text-muted-foreground hover:text-foreground"
          >
            <Plus className="size-4" />
            Add task to this project
          </Button>
        )}
        <div className="mt-3 space-y-2">
          {topLevelTasks.length === 0 && (
            <div className="rounded-lg border border-dashed border-border bg-card/50 py-10 text-center">
              <p className="text-sm text-muted-foreground">
                No tasks in this project yet.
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
              onUpdate={handleUpdateTask}
              onDelete={handleDeleteTask}
              onAddSubtask={handleAddSubtask}
            />
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold">Notes</h2>
        <NotesSection projectId={initialProject.id} />
      </section>

      {ganttEditingTask && (
        <TaskEditModal
          task={ganttEditingTask}
          tasks={tasks}
          projects={projects}
          onUpdate={handleUpdateTask}
          onClose={() => setGanttEditingTaskId(null)}
        />
      )}
    </div>
  );
}
