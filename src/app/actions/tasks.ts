"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { advanceDueDate, rewindDueDate } from "@/lib/tasks";
import type { TaskInsert, TaskUpdate } from "@/types/database";

export async function createTask(input: TaskInsert) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await supabase.from("tasks").insert({
    ...input,
    user_id: user.id,
    completed: input.completed ?? false,
    repeat_rule: input.repeat_rule ?? "none",
  });
  if (error) throw error;

  revalidatePath("/");
}

export async function updateTask(id: string, input: TaskUpdate) {
  const supabase = await createClient();
  const { error } = await supabase.from("tasks").update(input).eq("id", id);
  if (error) throw error;

  revalidatePath("/");
}

export async function deleteTask(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("tasks").delete().eq("id", id);
  if (error) throw error;

  revalidatePath("/");
}

export async function toggleTaskFavorite(
  id: string,
  currentlyFavorite: boolean,
) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("tasks")
    .update({ is_favorite: !currentlyFavorite })
    .eq("id", id);
  if (error) throw error;

  revalidatePath("/");
  revalidatePath("/projects");
}

// `currentlyComplete` is the checkbox's *displayed* state (see
// isTaskComplete in src/lib/tasks.ts), not the raw stored `completed` column
// — for a repeating task those two can disagree on purpose. Completing a
// repeating task advances due_date to its next occurrence and marks it
// complete, so it reads as "done" right up until that next occurrence
// arrives, at which point it reverts to active on its own — no scheduled job
// needed, since isTaskComplete derives the display from today vs. due_date
// on every render. Un-completing does the exact inverse: rewind due_date and
// clear the flag, so toggling twice in a row is always a no-op.
export async function toggleTaskComplete(id: string, currentlyComplete: boolean) {
  const supabase = await createClient();

  const { data: task, error: fetchError } = await supabase
    .from("tasks")
    .select("due_date, repeat_rule, repeat_interval")
    .eq("id", id)
    .single();
  if (fetchError) throw fetchError;

  const isRepeating = task.repeat_rule !== "none" && task.due_date;

  const update = isRepeating
    ? {
        completed: !currentlyComplete,
        due_date: currentlyComplete
          ? rewindDueDate(task.due_date!, task.repeat_rule, task.repeat_interval)
          : advanceDueDate(task.due_date!, task.repeat_rule, task.repeat_interval),
      }
    : { completed: !currentlyComplete };

  const { error } = await supabase.from("tasks").update(update).eq("id", id);
  if (error) throw error;

  revalidatePath("/");
  revalidatePath("/projects");
}
