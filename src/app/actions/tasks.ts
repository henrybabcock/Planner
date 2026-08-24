"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { RepeatRule, TaskInsert, TaskUpdate } from "@/types/database";

// dueDate is a plain "YYYY-MM-DD" calendar date (Postgres `date` column, no
// time-of-day or timezone). Arithmetic must stay in UTC-based Date methods —
// local getDate()/setDate() would reinterpret the UTC-midnight instant in
// the server's local timezone and can shift the result by a day.
function advanceDueDate(
  dueDate: string,
  rule: RepeatRule,
  repeatInterval: number | null,
): string {
  const next = new Date(`${dueDate}T00:00:00Z`);
  switch (rule) {
    case "daily":
      next.setUTCDate(next.getUTCDate() + 1);
      break;
    case "weekly":
      next.setUTCDate(next.getUTCDate() + 7);
      break;
    case "monthly":
      next.setUTCMonth(next.getUTCMonth() + 1);
      break;
    case "weekdays": {
      next.setUTCDate(next.getUTCDate() + 1);
      const day = next.getUTCDay(); // 0 = Sunday, 6 = Saturday
      if (day === 6) next.setUTCDate(next.getUTCDate() + 2);
      else if (day === 0) next.setUTCDate(next.getUTCDate() + 1);
      break;
    }
    case "every_n_days":
      next.setUTCDate(next.getUTCDate() + (repeatInterval ?? 1));
      break;
    case "none":
      break;
  }
  return next.toISOString().slice(0, 10);
}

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

export async function toggleTaskComplete(
  id: string,
  currentlyCompleted: boolean,
) {
  const supabase = await createClient();

  const { data: task, error: fetchError } = await supabase
    .from("tasks")
    .select("due_date, repeat_rule, repeat_interval")
    .eq("id", id)
    .single();
  if (fetchError) throw fetchError;

  // Repeating tasks with a due date advance to the next occurrence
  // instead of staying marked complete.
  if (
    !currentlyCompleted &&
    task.repeat_rule !== "none" &&
    task.due_date
  ) {
    const { error } = await supabase
      .from("tasks")
      .update({
        due_date: advanceDueDate(
          task.due_date,
          task.repeat_rule,
          task.repeat_interval,
        ),
        completed: false,
      })
      .eq("id", id);
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from("tasks")
      .update({ completed: !currentlyCompleted })
      .eq("id", id);
    if (error) throw error;
  }

  revalidatePath("/");
}
