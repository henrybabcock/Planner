import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AppShell from "@/components/AppShell";
import TaskList from "@/components/TaskList";

export default async function Home() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [{ data: tasks, error }, { data: projects }] = await Promise.all([
    supabase
      .from("tasks")
      .select("*")
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false }),
    supabase.from("projects").select("*").order("name", { ascending: true }),
  ]);

  if (error) {
    return (
      <AppShell title="Tasks">
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4">
          <p className="text-sm text-destructive">
            Couldn&apos;t load tasks: {error.message}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Make sure the schema migrations have been run against your Supabase
            project and the table/column names match src/types/database.ts.
          </p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell title="Tasks">
      <TaskList initialTasks={tasks ?? []} projects={projects ?? []} />
    </AppShell>
  );
}
