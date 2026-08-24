import type { RepeatRule, Task } from "@/types/database";

type CompletionFields = Pick<Task, "completed" | "repeat_rule" | "due_date">;

/** Today as a plain "YYYY-MM-DD" string in the viewer's local timezone. */
export function todayLocalDateString(): string {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
}

/**
 * Whether a task should render as checked off.
 *
 * Non-repeating tasks are simply their stored `completed` flag. Repeating
 * tasks work differently: completing one rolls `due_date` forward to the next
 * occurrence and leaves `completed` set, so "done" means "done for the
 * current cycle". It stays checked until that next occurrence actually comes
 * due, then quietly reappears — no scheduled job required, since it's
 * derived from the date rather than written by one.
 *
 * `today` comes from useToday(); it is "" during server rendering, where we
 * fall back to the stored flag.
 */
export function isTaskComplete(task: CompletionFields, today: string): boolean {
  if (!task.completed) return false;
  if (task.repeat_rule === "none" || !task.due_date) return true;
  if (!today) return true;
  return task.due_date > today;
}

/** Advance a "YYYY-MM-DD" date by one repeat interval. */
export function advanceDueDate(
  dueDate: string,
  rule: RepeatRule,
  repeatInterval: number | null,
): string {
  return shiftDueDate(dueDate, rule, repeatInterval, 1);
}

/** Move a "YYYY-MM-DD" date back by one repeat interval. */
export function rewindDueDate(
  dueDate: string,
  rule: RepeatRule,
  repeatInterval: number | null,
): string {
  return shiftDueDate(dueDate, rule, repeatInterval, -1);
}

// dueDate is a plain calendar date (Postgres `date`, no time or timezone), so
// arithmetic stays on UTC-based Date methods — local getDate()/setDate() would
// reinterpret the UTC-midnight instant in the runtime's timezone and can shift
// the result by a day.
function shiftDueDate(
  dueDate: string,
  rule: RepeatRule,
  repeatInterval: number | null,
  direction: 1 | -1,
): string {
  const next = new Date(`${dueDate}T00:00:00Z`);
  switch (rule) {
    case "daily":
      next.setUTCDate(next.getUTCDate() + direction);
      break;
    case "weekly":
      next.setUTCDate(next.getUTCDate() + 7 * direction);
      break;
    case "monthly":
      next.setUTCMonth(next.getUTCMonth() + direction);
      break;
    case "weekdays": {
      next.setUTCDate(next.getUTCDate() + direction);
      const day = next.getUTCDay(); // 0 = Sunday, 6 = Saturday
      if (direction === 1) {
        if (day === 6) next.setUTCDate(next.getUTCDate() + 2);
        else if (day === 0) next.setUTCDate(next.getUTCDate() + 1);
      } else {
        if (day === 0) next.setUTCDate(next.getUTCDate() - 2);
        else if (day === 6) next.setUTCDate(next.getUTCDate() - 1);
      }
      break;
    }
    case "every_n_days":
      next.setUTCDate(next.getUTCDate() + (repeatInterval ?? 1) * direction);
      break;
    case "none":
      break;
  }
  return next.toISOString().slice(0, 10);
}
