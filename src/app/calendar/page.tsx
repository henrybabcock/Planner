import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AppShell from "@/components/AppShell";
import PlannerCalendar from "@/components/PlannerCalendar";

export default async function CalendarPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: projects } = await supabase
    .from("projects")
    .select("*")
    .order("name", { ascending: true });

  return (
    <AppShell width="wide" title="Calendar">
      <PlannerCalendar projects={projects ?? []} />
    </AppShell>
  );
}
