import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AppShell from "@/components/AppShell";
import ProjectList from "@/components/ProjectList";

export default async function ProjectsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: projects, error } = await supabase
    .from("projects")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    return (
      <AppShell title="Projects">
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4">
          <p className="text-sm text-destructive">
            Couldn&apos;t load projects: {error.message}
          </p>
        </div>
      </AppShell>
    );
  }

  const { data: tasks } = await supabase
    .from("tasks")
    .select("id, project_id, completed, due_date, repeat_rule, repeat_interval")
    .not("project_id", "is", null);

  return (
    <AppShell title="Projects">
      <ProjectList initialProjects={projects ?? []} tasks={tasks ?? []} />
    </AppShell>
  );
}
