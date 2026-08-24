"use client";

import type { Project, Task, TaskUpdate } from "@/types/database";
import TaskForm from "./TaskForm";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface TaskEditModalProps {
  task: Task;
  tasks: Task[];
  projects: Project[];
  onUpdate: (id: string, input: TaskUpdate) => Promise<void>;
  onClose: () => void;
}

export default function TaskEditModal({
  task,
  tasks,
  projects,
  onUpdate,
  onClose,
}: TaskEditModalProps) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit task</DialogTitle>
        </DialogHeader>
        {/*
          TaskForm brings its own card chrome; inside a dialog that would be a
          box-in-a-box, so it's flattened here.
        */}
        <div className="[&>form]:border-0 [&>form]:bg-transparent [&>form]:p-0 [&>form]:shadow-none">
          <TaskForm
            tasks={tasks}
            projects={projects}
            initialTask={task}
            onSubmit={async (input) => {
              await onUpdate(task.id, input);
              onClose();
            }}
            onCancel={onClose}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
