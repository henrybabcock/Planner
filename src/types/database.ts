// Mirrors schema.sql. Keep in sync if the schema changes.
//
// NOTE: Row/Insert/Update must be declared with `type`, not `interface` —
// postgrest-js's generic constraint checks silently fall back to `never`
// for named interfaces here (matches how Supabase's own codegen does it).

import type { EventColor } from "@/lib/event-colors";

export type { EventColor };

export type RepeatRule =
  | "none"
  | "daily"
  | "weekly"
  | "monthly"
  | "weekdays"
  | "every_n_days";

// due_date/start_date are Postgres `date` columns: plain "YYYY-MM-DD"
// strings with no time-of-day or timezone component. Never round-trip them
// through `new Date(...)`/`toISOString()` — that reinterprets them as UTC
// midnight and can shift the calendar day by one depending on the user's
// local timezone.

export type Task = {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  start_date: string | null; // "YYYY-MM-DD"
  due_date: string | null; // "YYYY-MM-DD"
  completed: boolean;
  is_favorite: boolean;
  parent_task_id: string | null;
  project_id: string | null;
  repeat_rule: RepeatRule;
  // Only meaningful when repeat_rule is "every_n_days" (the interval, in
  // days). Null for every other rule.
  repeat_interval: number | null;
  created_at: string;
};

export type TaskInsert = {
  id?: string;
  user_id?: string;
  title: string;
  description?: string | null;
  start_date?: string | null;
  due_date?: string | null;
  completed?: boolean;
  is_favorite?: boolean;
  parent_task_id?: string | null;
  project_id?: string | null;
  repeat_rule?: RepeatRule;
  repeat_interval?: number | null;
  created_at?: string;
};

export type TaskUpdate = {
  id?: string;
  user_id?: string;
  title?: string;
  description?: string | null;
  start_date?: string | null;
  due_date?: string | null;
  completed?: boolean;
  is_favorite?: boolean;
  parent_task_id?: string | null;
  project_id?: string | null;
  repeat_rule?: RepeatRule;
  repeat_interval?: number | null;
  created_at?: string;
};

export type Event = {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  start_time: string; // timestamptz, ISO string
  end_time: string | null; // timestamptz, ISO string
  all_day: boolean;
  color: EventColor;
  repeat_rule: RepeatRule;
  repeat_interval: number | null;
  created_at: string;
};

export type EventInsert = {
  id?: string;
  user_id?: string;
  title: string;
  description?: string | null;
  start_time: string;
  end_time?: string | null;
  all_day?: boolean;
  color?: EventColor;
  repeat_rule?: RepeatRule;
  repeat_interval?: number | null;
  created_at?: string;
};

export type EventUpdate = {
  id?: string;
  user_id?: string;
  title?: string;
  description?: string | null;
  start_time?: string;
  end_time?: string | null;
  all_day?: boolean;
  color?: EventColor;
  repeat_rule?: RepeatRule;
  repeat_interval?: number | null;
  created_at?: string;
};

export type Project = {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  created_at: string;
};

export type ProjectInsert = {
  id?: string;
  user_id?: string;
  name: string;
  description?: string | null;
  created_at?: string;
};

export type ProjectUpdate = {
  id?: string;
  user_id?: string;
  name?: string;
  description?: string | null;
  created_at?: string;
};

export type Note = {
  id: string;
  user_id: string;
  title: string;
  body: string | null;
  task_id: string | null;
  project_id: string | null;
  created_at: string;
  updated_at: string;
};

export type NoteInsert = {
  id?: string;
  user_id?: string;
  title: string;
  body?: string | null;
  task_id?: string | null;
  project_id?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type NoteUpdate = {
  id?: string;
  user_id?: string;
  title?: string;
  body?: string | null;
  task_id?: string | null;
  project_id?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type Database = {
  public: {
    Tables: {
      tasks: {
        Row: Task;
        Insert: TaskInsert;
        Update: TaskUpdate;
        Relationships: [];
      };
      events: {
        Row: Event;
        Insert: EventInsert;
        Update: EventUpdate;
        Relationships: [];
      };
      projects: {
        Row: Project;
        Insert: ProjectInsert;
        Update: ProjectUpdate;
        Relationships: [];
      };
      notes: {
        Row: Note;
        Insert: NoteInsert;
        Update: NoteUpdate;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
