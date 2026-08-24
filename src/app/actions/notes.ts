"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { NoteInsert, NoteUpdate } from "@/types/database";

export async function createNote(input: NoteInsert) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await supabase
    .from("notes")
    .insert({ ...input, user_id: user.id });
  if (error) throw error;

  revalidatePath("/");
  revalidatePath("/projects");
}

export async function updateNote(id: string, input: NoteUpdate) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("notes")
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;

  revalidatePath("/");
  revalidatePath("/projects");
}

export async function deleteNote(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("notes").delete().eq("id", id);
  if (error) throw error;

  revalidatePath("/");
  revalidatePath("/projects");
}
