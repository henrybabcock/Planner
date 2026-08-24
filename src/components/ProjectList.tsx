"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { createProject } from "@/app/actions/projects";
import type { Project } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { isTaskComplete } from "@/lib/tasks";
import { useToday } from "@/hooks/useToday";
import type { RepeatRule } from "@/types/database";

interface TaskSummary {
  id: string;
  project_id: string | null;
  completed: boolean;
  due_date: string | null;
  repeat_rule: RepeatRule;
  repeat_interval: number | null;
}

export default function ProjectList({
  initialProjects,
  tasks,
}: {
  initialProjects: Project[];
  tasks: TaskSummary[];
}) {
  const router = useRouter();
  const today = useToday();
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      const project = await createProject({
        name: name.trim(),
        description: description.trim() || null,
      });
      router.push(`/projects/${project.id}`);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4">
      {showForm ? (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-lg border border-border bg-card p-4 shadow-xs"
        >
          <div className="space-y-1.5">
            <Label htmlFor="project-name">Project name</Label>
            <Input
              id="project-name"
              required
              placeholder="e.g. Kitchen renovation"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="project-description">Description</Label>
            <Textarea
              id="project-description"
              placeholder="Optional"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
            />
          </div>
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={submitting}>
              {submitting ? "Creating..." : "Create project"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <Button
          variant="outline"
          onClick={() => setShowForm(true)}
          className="w-full border-dashed bg-card text-muted-foreground hover:text-foreground"
        >
          <Plus className="size-4" />
          New project
        </Button>
      )}

      <div className="space-y-2">
        {initialProjects.length === 0 && (
          <div className="rounded-lg border border-dashed border-border bg-card/50 py-12 text-center">
            <p className="text-sm text-muted-foreground">
              No projects yet. Create one above.
            </p>
          </div>
        )}
        {initialProjects.map((project) => {
          const projectTasks = tasks.filter((t) => t.project_id === project.id);
          const completed = projectTasks.filter((t) => isTaskComplete(t, today)).length;
          const pct = projectTasks.length
            ? Math.round((completed / projectTasks.length) * 100)
            : 0;
          return (
            <Link
              key={project.id}
              href={`/projects/${project.id}`}
              className="group flex items-center gap-4 rounded-lg border border-border bg-card p-4 shadow-xs transition-colors hover:border-slate-300"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium">
                    {project.name}
                  </span>
                </div>
                {project.description && (
                  <p className="mt-0.5 line-clamp-1 text-sm text-muted-foreground">
                    {project.description}
                  </p>
                )}
                {projectTasks.length > 0 && (
                  <div className="mt-2 flex items-center gap-2">
                    <div className="h-1.5 w-32 overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {completed}/{projectTasks.length}
                    </span>
                  </div>
                )}
              </div>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
