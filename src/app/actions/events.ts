"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { EventInsert, EventUpdate } from "@/types/database";

export async function createEvent(input: EventInsert) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await supabase.from("events").insert({
    ...input,
    user_id: user.id,
  });
  if (error) throw error;

  revalidatePath("/calendar");
}

export async function updateEvent(id: string, input: EventUpdate) {
  const supabase = await createClient();
  const { error } = await supabase.from("events").update(input).eq("id", id);
  if (error) throw error;

  revalidatePath("/calendar");
}

export async function deleteEvent(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("events").delete().eq("id", id);
  if (error) throw error;

  revalidatePath("/calendar");
}
