"use client";

import { useState, type FormEvent } from "react";
import type { Project, RepeatRule, Task, TaskInsert } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface TaskFormProps {
  tasks: Task[];
  projects: Project[];
  initialTask?: Task;
  defaultParentId?: string | null;
  // When set, the project is fixed to this id and the project picker is
  // hidden entirely — used when creating tasks from within a project page,
  // where re-selecting the project you're already in is just friction.
  lockedProjectId?: string;
  onSubmit: (input: TaskInsert) => Promise<void>;
  onCancel: () => void;
}

export default function TaskForm({
  tasks,
  projects,
  initialTask,
  defaultParentId = null,
  lockedProjectId,
  onSubmit,
  onCancel,
}: TaskFormProps) {
  const [title, setTitle] = useState(initialTask?.title ?? "");
  const [description, setDescription] = useState(
    initialTask?.description ?? "",
  );
  const [startDate, setStartDate] = useState(initialTask?.start_date ?? "");
  const [dueDate, setDueDate] = useState(initialTask?.due_date ?? "");
  const [projectId, setProjectId] = useState(initialTask?.project_id ?? "");
  const [repeatRule, setRepeatRule] = useState<RepeatRule>(
    initialTask?.repeat_rule ?? "none",
  );
  const [repeatInterval, setRepeatInterval] = useState(
    initialTask?.repeat_interval ?? 2,
  );
  const [parentTaskId, setParentTaskId] = useState<string>(
    initialTask?.parent_task_id ?? defaultParentId ?? "",
  );
  const [submitting, setSubmitting] = useState(false);

  const eligibleParents = tasks.filter(
    (t) => t.id !== initialTask?.id && t.parent_task_id === null,
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim() || null,
        start_date: startDate || null,
        due_date: dueDate || null,
        repeat_rule: repeatRule,
        repeat_interval: repeatRule === "every_n_days" ? repeatInterval : null,
        parent_task_id: parentTaskId || null,
        project_id: lockedProjectId ?? (projectId || null),
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-lg border border-border bg-card p-4 shadow-xs"
    >
      <div className="space-y-1.5">
        <Label htmlFor="task-title">Title</Label>
        <Input
          id="task-title"
          required
          placeholder="What needs doing?"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          autoFocus
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="task-description">Description</Label>
        <Textarea
          id="task-description"
          placeholder="Optional details"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={2}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="task-start">Start date</Label>
          <Input
            id="task-start"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="task-due">Due date</Label>
          <Input
            id="task-due"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
        </div>

        {!lockedProjectId && (
          <div className="space-y-1.5">
            <Label>Project</Label>
            <Select
              value={projectId || "none"}
              onValueChange={(v) => setProjectId(v === "none" ? "" : v)}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="No project" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No project</SelectItem>
                {projects.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="space-y-1.5">
          <Label>Parent task</Label>
          <Select
            value={parentTaskId || "none"}
            onValueChange={(v) => setParentTaskId(v === "none" ? "" : v)}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="None (top-level)" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">None (top-level)</SelectItem>
              {eligibleParents.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>Repeat</Label>
          <Select
            value={repeatRule}
            onValueChange={(v) => setRepeatRule(v as RepeatRule)}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Does not repeat</SelectItem>
              <SelectItem value="daily">Daily</SelectItem>
              <SelectItem value="weekdays">Weekdays (Mon-Fri)</SelectItem>
              <SelectItem value="every_n_days">Every N days</SelectItem>
              <SelectItem value="weekly">Weekly</SelectItem>
              <SelectItem value="monthly">Monthly</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {repeatRule === "every_n_days" && (
          <div className="space-y-1.5">
            <Label htmlFor="task-interval">Every how many days?</Label>
            <Input
              id="task-interval"
              type="number"
              min={2}
              value={repeatInterval}
              onChange={(e) => setRepeatInterval(Number(e.target.value))}
            />
          </div>
        )}
      </div>

      <div className="flex gap-2 pt-1">
        <Button type="submit" disabled={submitting} size="sm">
          {submitting ? "Saving..." : initialTask ? "Save changes" : "Add task"}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
