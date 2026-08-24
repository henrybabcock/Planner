"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { createNote, deleteNote, updateNote } from "@/app/actions/notes";
import type { Note } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

interface NotesSectionProps {
  taskId?: string;
  projectId?: string;
  // When adding a note to a task that belongs to a project, auto-link the
  // note to that project too, so it also shows up in the project's notes.
  autoProjectId?: string;
}

function NoteForm({
  initialNote,
  onSubmit,
  onCancel,
}: {
  initialNote?: Note;
  onSubmit: (title: string, body: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initialNote?.title ?? "");
  const [body, setBody] = useState(initialNote?.body ?? "");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      await onSubmit(title.trim(), body.trim());
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-2 rounded-lg border border-border bg-card p-3"
    >
      <Input
        required
        placeholder="Note title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        autoFocus
      />
      <Textarea
        placeholder="Write something..."
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={3}
      />
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={submitting}>
          {submitting ? "Saving..." : "Save"}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export default function NotesSection({
  taskId,
  projectId,
  autoProjectId,
}: NotesSectionProps) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNewForm, setShowNewForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  // Only meaningful in project mode: "all" includes notes also linked to a
  // task within this project; "project" shows only notes with no task link.
  const [filter, setFilter] = useState<"all" | "project">("all");

  async function fetchNotes(): Promise<Note[]> {
    const supabase = createClient();
    let query = supabase
      .from("notes")
      .select("*")
      .order("updated_at", { ascending: false });
    query = taskId
      ? query.eq("task_id", taskId)
      : query.eq("project_id", projectId!);
    const { data } = await query;
    return data ?? [];
  }

  async function refresh() {
    setNotes(await fetchNotes());
  }

  useEffect(() => {
    let ignore = false;
    fetchNotes().then((data) => {
      if (!ignore) {
        setNotes(data);
        setLoading(false);
      }
    });
    return () => {
      ignore = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId, projectId]);

  async function handleCreate(title: string, body: string) {
    await createNote({
      title,
      body: body || null,
      task_id: taskId,
      project_id: projectId ?? autoProjectId,
    });
    setShowNewForm(false);
    await refresh();
  }

  async function handleUpdate(id: string, title: string, body: string) {
    await updateNote(id, { title, body: body || null });
    setEditingId(null);
    await refresh();
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this note?")) return;
    await deleteNote(id);
    await refresh();
  }

  if (loading) {
    return <p className="text-xs text-muted-foreground">Loading notes...</p>;
  }

  const visibleNotes =
    projectId && filter === "project"
      ? notes.filter((n) => n.task_id === null)
      : notes;

  return (
    <div className="space-y-2">
      {projectId && (
        <div className="flex gap-1.5">
          {(
            [
              ["all", "All notes"],
              ["project", "Project only"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              onClick={() => setFilter(value)}
              className={cn(
                "rounded-full px-2.5 py-1 text-xs font-medium transition-colors",
                filter === value
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {visibleNotes.map((note) =>
        editingId === note.id ? (
          <NoteForm
            key={note.id}
            initialNote={note}
            onSubmit={(title, body) => handleUpdate(note.id, title, body)}
            onCancel={() => setEditingId(null)}
          />
        ) : (
          <div
            key={note.id}
            className="rounded-lg border border-border bg-card p-3"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-sm font-medium">{note.title}</span>
              <div className="flex shrink-0 gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs text-muted-foreground"
                  onClick={() => setEditingId(note.id)}
                >
                  Edit
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive"
                  onClick={() => handleDelete(note.id)}
                >
                  Delete
                </Button>
              </div>
            </div>
            {note.body && (
              <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
                {note.body}
              </p>
            )}
            {projectId && note.task_id && (
              <p className="mt-2 text-xs text-muted-foreground/70">
                Linked to a task
              </p>
            )}
          </div>
        ),
      )}

      {showNewForm ? (
        <NoteForm onSubmit={handleCreate} onCancel={() => setShowNewForm(false)} />
      ) : (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowNewForm(true)}
          className="w-full border-dashed bg-card text-muted-foreground hover:text-foreground"
        >
          <Plus className="size-3.5" />
          Add note
        </Button>
      )}
    </div>
  );
}
