"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { ProjectInsert, ProjectUpdate } from "@/types/database";

export async function createProject(input: ProjectInsert) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("projects")
    .insert({ ...input, user_id: user.id })
    .select()
    .single();
  if (error) throw error;

  revalidatePath("/projects");
  return data;
}

export async function updateProject(id: string, input: ProjectUpdate) {
  const supabase = await createClient();
  const { error } = await supabase.from("projects").update(input).eq("id", id);
  if (error) throw error;

  revalidatePath("/projects");
  revalidatePath(`/projects/${id}`);
}

export async function deleteProject(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("projects").delete().eq("id", id);
  if (error) throw error;

  revalidatePath("/projects");
}
