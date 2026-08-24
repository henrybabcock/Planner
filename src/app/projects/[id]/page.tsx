import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AppShell from "@/components/AppShell";
import ProjectDetail from "@/components/ProjectDetail";

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [{ data: project }, { data: tasks }, { data: projects }] =
    await Promise.all([
      supabase.from("projects").select("*").eq("id", id).single(),
      supabase
        .from("tasks")
        .select("*")
        .eq("project_id", id)
        .order("due_date", { ascending: true, nullsFirst: false }),
      supabase.from("projects").select("*").order("name", { ascending: true }),
    ]);

  if (!project) {
    notFound();
  }

  return (
    <AppShell width="full">
      <ProjectDetail
        initialProject={project}
        initialTasks={tasks ?? []}
        projects={projects ?? []}
      />
    </AppShell>
  );
}
