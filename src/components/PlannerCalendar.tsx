"use client";

import { useCallback, useEffect, useState } from "react";
import dayjs from "dayjs";
import {
  Calendar,
  dayjsLocalizer,
  Views,
  type Event as CalendarEvent,
  type View,
} from "react-big-calendar";
import "react-big-calendar/lib/css/react-big-calendar.css";
import { createClient } from "@/lib/supabase/client";
import EventFormModal from "./EventFormModal";
import TaskDetailModal from "./TaskDetailModal";
import type { Event, Project, RepeatRule, Task } from "@/types/database";
import { eventColorHex } from "@/lib/event-colors";
import { isTaskComplete, todayLocalDateString } from "@/lib/tasks";
import { useToday } from "@/hooks/useToday";

const localizer = dayjsLocalizer(dayjs);

// Week/Day views open scrolled to 6am rather than midnight — the small hours
// are dead space. Only the time-of-day is read (it's diffed against the
// grid's `min`), so the date part here is arbitrary. Module-level so its
// identity stays stable across renders.
const SCROLL_TO_TIME = new Date(1970, 0, 1, 6, 0, 0);

type CalendarItem = CalendarEvent & {
  resource: { type: "task"; task: Task } | { type: "event"; event: Event };
};

type ModalState =
  | { mode: "create"; start: Date; end: Date }
  | { mode: "edit"; event: Event }
  | { mode: "task"; task: Task }
  | null;

// A task's due_date is a plain "YYYY-MM-DD" calendar date. It must be turned
// into *local* midnight, not UTC midnight: react-big-calendar buckets events
// by their local calendar day, so `new Date("2026-08-20")` (UTC midnight)
// lands on Aug 19 for anyone west of UTC — shifting the task a day earlier
// and dropping it out of Day view entirely.
function parseDateOnlyLocal(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function getVisibleRange(
  range: Date[] | { start: Date; end: Date },
): { start: Date; end: Date } {
  // Day/Week/Month views all report `end` as the start-of-day instant of the
  // last visible day, not the end of it — a timestamptz query bounded by
  // that would silently exclude events later that same day. Always pad to
  // the true end of the last visible day.
  const raw = Array.isArray(range)
    ? { start: range[0], end: range[range.length - 1] }
    : range;
  return {
    start: dayjs(raw.start).startOf("day").toDate(),
    end: dayjs(raw.end).endOf("day").toDate(),
  };
}

// Events have a real time-of-day and are anchored to the viewer's local
// timezone (unlike tasks' date-only due_date), so this advances using plain
// local Date methods rather than the UTC-safe approach tasks use.
function advanceEventDate(
  date: Date,
  rule: RepeatRule,
  interval: number | null,
): Date {
  const next = new Date(date);
  switch (rule) {
    case "daily":
      next.setDate(next.getDate() + 1);
      break;
    case "weekly":
      next.setDate(next.getDate() + 7);
      break;
    case "monthly":
      next.setMonth(next.getMonth() + 1);
      break;
    case "weekdays": {
      next.setDate(next.getDate() + 1);
      const day = next.getDay();
      if (day === 6) next.setDate(next.getDate() + 2);
      else if (day === 0) next.setDate(next.getDate() + 1);
      break;
    }
    case "every_n_days":
      next.setDate(next.getDate() + (interval ?? 1));
      break;
    case "none":
      break;
  }
  return next;
}

// A repeating event is a single row with no fixed end — occurrences are
// computed on the fly for whatever range is currently visible, rather than
// stored as separate rows. Capped defensively in case of a bad interval.
const MAX_OCCURRENCES = 3000;

function expandOccurrences(
  event: Event,
  rangeStart: Date,
  rangeEnd: Date,
): Date[] {
  if (event.repeat_rule === "none") return [new Date(event.start_time)];

  const occurrences: Date[] = [];
  let cursor = new Date(event.start_time);
  let iterations = 0;
  while (cursor <= rangeEnd && iterations < MAX_OCCURRENCES) {
    if (cursor >= rangeStart) occurrences.push(new Date(cursor));
    cursor = advanceEventDate(cursor, event.repeat_rule, event.repeat_interval);
    iterations++;
  }
  return occurrences;
}

function eventToCalendarItems(
  e: Event,
  rangeStart: Date,
  rangeEnd: Date,
): CalendarItem[] {
  const durationMs = e.end_time
    ? new Date(e.end_time).getTime() - new Date(e.start_time).getTime()
    : 0;
  return expandOccurrences(e, rangeStart, rangeEnd).map((occurrenceStart) => ({
    title: e.title,
    start: occurrenceStart,
    end: durationMs > 0 ? new Date(occurrenceStart.getTime() + durationMs) : occurrenceStart,
    allDay: e.all_day,
    resource: { type: "event", event: e },
  }));
}

async function fetchCalendarItems(
  start: Date,
  end: Date,
): Promise<CalendarItem[]> {
  const supabase = createClient();
  const startDate = dayjs(start).format("YYYY-MM-DD");
  const endDate = dayjs(end).format("YYYY-MM-DD");

  const [tasksRes, nonRepeatingRes, repeatingRes] = await Promise.all([
    supabase
      .from("tasks")
      .select("*")
      .gte("due_date", startDate)
      .lte("due_date", endDate),
    supabase
      .from("events")
      .select("*")
      .eq("repeat_rule", "none")
      .lte("start_time", end.toISOString())
      .gte("start_time", start.toISOString()),
    // Repeating events may have started before the visible range but still
    // recur into it, so they're fetched without a lower start_time bound.
    supabase
      .from("events")
      .select("*")
      .neq("repeat_rule", "none")
      .lte("start_time", end.toISOString()),
  ]);

  // This only ever runs client-side (from a useEffect), so there's no SSR
  // render to disagree with — no need for useToday()'s hydration-safe "" dance.
  const today = todayLocalDateString();
  const taskItems: CalendarItem[] = (tasksRes.data ?? [])
    .filter((t) => t.due_date)
    .map((t) => {
      const date = parseDateOnlyLocal(t.due_date!);
      const complete = isTaskComplete(t, today);
      return {
        title: `${t.is_favorite ? "★ " : ""}${complete ? "✓ " : ""}${t.title}`,
        start: date,
        end: date,
        allDay: true,
        resource: { type: "task", task: t },
      };
    });

  const nonRepeatingItems: CalendarItem[] = (nonRepeatingRes.data ?? []).map(
    (e) => ({
      title: e.title,
      start: new Date(e.start_time),
      end: e.end_time ? new Date(e.end_time) : new Date(e.start_time),
      allDay: e.all_day,
      resource: { type: "event", event: e },
    }),
  );

  const repeatingItems: CalendarItem[] = (repeatingRes.data ?? []).flatMap(
    (e) => eventToCalendarItems(e, start, end),
  );

  return [...taskItems, ...nonRepeatingItems, ...repeatingItems];
}

export default function PlannerCalendar({
  projects = [],
}: {
  projects?: Project[];
}) {
  const [items, setItems] = useState<CalendarItem[]>([]);
  const today = useToday();
  const [range, setRange] = useState(() => {
    const now = dayjs();
    return { start: now.startOf("week").toDate(), end: now.endOf("week").toDate() };
  });
  // react-big-calendar's own internal view/date state (via its "uncontrollable"
  // wrapper) doesn't reliably trigger re-renders under React 19, so these are
  // driven explicitly instead of relying on defaultView/defaultDate.
  const [view, setView] = useState<View>(Views.WEEK);
  const [date, setDate] = useState(new Date());
  const [refreshToken, setRefreshToken] = useState(0);
  const [modal, setModal] = useState<ModalState>(null);

  // Phone-sized screens default to Day rather than Week — a one-time check
  // on mount (not a live resize listener), so rotating the phone or resizing
  // a desktop window doesn't yank the view out from under whatever the user
  // picked. The narrower Day view still has everything it needs: `items`
  // already holds the whole week's data from the initial fetch below, and
  // Day view just renders today's slice of it.
  useEffect(() => {
    if (window.matchMedia("(max-width: 640px)").matches) {
      // Deliberately not moved to useSyncExternalStore: that would make this
      // live-track viewport width, continuously overriding the view whenever
      // it crosses the breakpoint — not the one-time default this is meant
      // to be. There's no async race here either, so this genuinely is a
      // plain "synchronize with an external system on mount" effect.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setView(Views.DAY);
    }
  }, []);

  useEffect(() => {
    let ignore = false;
    fetchCalendarItems(range.start, range.end).then((result) => {
      if (!ignore) setItems(result);
    });
    return () => {
      ignore = true;
    };
  }, [range.start, range.end, refreshToken]);

  const handleRangeChange = useCallback(
    (newRange: Date[] | { start: Date; end: Date }) => {
      setRange(getVisibleRange(newRange));
    },
    [],
  );

  const handleSelectSlot = useCallback(
    (slotInfo: { start: Date; end: Date }) => {
      setModal({ mode: "create", start: slotInfo.start, end: slotInfo.end });
    },
    [],
  );

  const handleSelectEvent = useCallback((event: object) => {
    const item = event as CalendarItem;
    if (item.resource.type === "task") {
      setModal({ mode: "task", task: item.resource.task });
    } else {
      setModal({ mode: "edit", event: item.resource.event });
    }
  }, []);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-full bg-slate-500" />
          Task due date
        </span>
        <span>
          Drag a slot to add an event. Click an item to open it.
        </span>
      </div>
      <div className="planner-calendar rounded-xl border border-border bg-card p-3 shadow-xs sm:p-4">
      <Calendar
        localizer={localizer}
        events={items}
        startAccessor="start"
        endAccessor="end"
        views={[Views.MONTH, Views.WEEK, Views.DAY]}
        view={view}
        onView={setView}
        date={date}
        onNavigate={setDate}
        style={{ height: 680 }}
        scrollToTime={SCROLL_TO_TIME}
        onRangeChange={handleRangeChange}
        selectable
        onSelectSlot={handleSelectSlot}
        onSelectEvent={handleSelectEvent}
        eventPropGetter={(event) => {
          const item = event as CalendarItem;
          const isTask = item.resource.type === "task";
          return {
            style: {
              backgroundColor: isTask
                ? "#64748b" // slate-500, so tasks read as distinct from events
                : eventColorHex(item.resource.event.color),
              opacity: isTask && isTaskComplete(item.resource.task, today) ? 0.5 : 1,
              border: "none",
              borderRadius: "4px",
              fontSize: "0.75rem",
              padding: "1px 6px",
            },
          };
        }}
      />
      </div>
      {modal?.mode === "create" && (
        <EventFormModal
          initialStart={modal.start}
          initialEnd={modal.end}
          onClose={() => setModal(null)}
          onSaved={() => setRefreshToken((n) => n + 1)}
        />
      )}
      {modal?.mode === "edit" && (
        <EventFormModal
          initialStart={new Date(modal.event.start_time)}
          initialEnd={
            modal.event.end_time
              ? new Date(modal.event.end_time)
              : new Date(modal.event.start_time)
          }
          initialEvent={modal.event}
          onClose={() => setModal(null)}
          onSaved={() => setRefreshToken((n) => n + 1)}
        />
      )}
      {modal?.mode === "task" && (
        <TaskDetailModal
          task={modal.task}
          projects={projects}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}
