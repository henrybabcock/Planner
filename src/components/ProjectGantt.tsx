"use client";

import { useEffect, useRef } from "react";
import { Gantt } from "dhtmlx-gantt";
import type { GanttStatic, ZoomLevel } from "dhtmlx-gantt";
import "dhtmlx-gantt/codebase/dhtmlxgantt.css";
import { updateTask } from "@/app/actions/tasks";
import type { Task } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import { isTaskComplete } from "@/lib/tasks";
import { useToday } from "@/hooks/useToday";

// "YYYY-MM-DD" -> local midnight. Never use `new Date("YYYY-MM-DD")` here —
// that parses as UTC midnight and can render on the wrong calendar day
// depending on the viewer's timezone, since dhtmlx-gantt's scale rendering
// reads a Date's *local* components.
function parseDateOnly(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function formatDateOnly(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// Ordered coarsest-last: zoomIn/zoomOut step through these in order. Each
// level pairs a coarse top scale with a finer bottom one, the way most Gantt
// tools present it (e.g. months over weeks).
const ZOOM_LEVELS: ZoomLevel[] = [
  {
    name: "day",
    scale_height: 50,
    min_column_width: 32,
    scales: [
      { unit: "month", step: 1, format: "%F %Y" },
      { unit: "day", step: 1, format: "%j" },
    ],
  },
  {
    name: "week",
    scale_height: 50,
    min_column_width: 60,
    scales: [
      { unit: "month", step: 1, format: "%F %Y" },
      { unit: "week", step: 1, format: "%d %M" },
    ],
  },
  {
    name: "biweek",
    scale_height: 50,
    min_column_width: 60,
    scales: [
      { unit: "month", step: 1, format: "%F %Y" },
      { unit: "week", step: 2, format: "%d %M" },
    ],
  },
  {
    name: "month",
    scale_height: 50,
    min_column_width: 70,
    scales: [
      { unit: "year", step: 1, format: "%Y" },
      { unit: "month", step: 1, format: "%M" },
    ],
  },
  {
    name: "quarter",
    scale_height: 50,
    min_column_width: 70,
    scales: [
      { unit: "year", step: 1, format: "%Y" },
      {
        unit: "quarter",
        step: 1,
        format: (date: Date) => `Q${Math.floor(date.getMonth() / 3) + 1}`,
      },
    ],
  },
  {
    name: "year",
    scale_height: 50,
    min_column_width: 80,
    scales: [{ unit: "year", step: 1, format: "%Y" }],
  },
];

// Puts the horizontal scrollbar inside the timeline column (rather than the
// default, where it spans the task grid too) so it only scrolls the part
// that actually moves.
const GANTT_LAYOUT = {
  css: "gantt_container",
  cols: [
    { view: "grid", scrollY: "scrollVer" },
    { resizer: true, width: 1 },
    {
      rows: [
        { view: "timeline", scrollX: "scrollHor", scrollY: "scrollVer" },
        { view: "scrollbar", id: "scrollHor" },
      ],
    },
    { view: "scrollbar", id: "scrollVer" },
  ],
};

interface ProjectGanttProps {
  tasks: Task[];
  onTaskClick: (taskId: string) => void;
  onTaskDatesChanged: () => void;
}

export default function ProjectGantt({
  tasks,
  onTaskClick,
  onTaskDatesChanged,
}: ProjectGanttProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  // A dedicated instance per mount (rather than the shared `gantt` singleton)
  // — this is dhtmlx's own recommended React pattern, and it's what makes
  // mount/unmount (including React StrictMode's double-invoke in dev, and
  // navigating between different projects) safe to do repeatedly.
  const ganttRef = useRef<GanttStatic | null>(null);
  const didInitialFitRef = useRef(false);
  const callbacksRef = useRef({ onTaskClick, onTaskDatesChanged });
  const today = useToday();

  useEffect(() => {
    callbacksRef.current = { onTaskClick, onTaskDatesChanged };
  });

  const topLevelTasks = tasks.filter((t) => t.parent_task_id === null);
  const plottable = topLevelTasks.filter((t) => t.start_date || t.due_date);
  const unplottableCount = topLevelTasks.length - plottable.length;

  // Mount-only: create and configure this instance. Kept separate from the
  // data effect below so that updating tasks doesn't reset the user's
  // current zoom level or scroll position.
  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;

    const instance = Gantt.getGanttInstance();
    ganttRef.current = instance;

    instance.config.layout = GANTT_LAYOUT;
    instance.config.columns = [{ name: "text", label: "Task", tree: true, width: 220 }];
    instance.config.details_on_dblclick = false;
    instance.config.drag_progress = false;
    instance.config.drag_links = false;
    instance.config.row_height = 34;
    instance.config.scale_height = 50;
    instance.templates.task_class = (_start, _end, task) =>
      (task.progress ?? 0) >= 1 ? "gantt-task-completed" : "";
    // The task grid already lists every name, so labelling the bars too is
    // just duplicated noise (and clips awkwardly on short bars).
    instance.templates.task_text = () => "";

    instance.ext.zoom.init({ levels: ZOOM_LEVELS });
    instance.ext.zoom.setLevel("week");

    instance.attachEvent("onTaskClick", (id) => {
      callbacksRef.current.onTaskClick(String(id));
      return true;
    });
    instance.attachEvent("onAfterTaskUpdate", async (id) => {
      const task = instance.getTask(id);
      if (!task.start_date || !task.end_date) return;
      const dueDateExclusive = new Date(task.end_date);
      dueDateExclusive.setDate(dueDateExclusive.getDate() - 1);
      await updateTask(String(id), {
        start_date: formatDateOnly(task.start_date),
        due_date: formatDateOnly(dueDateExclusive),
      });
      callbacksRef.current.onTaskDatesChanged();
    });

    instance.init(container);

    return () => {
      instance.destructor();
      container.innerHTML = "";
      ganttRef.current = null;
      didInitialFitRef.current = false;
    };
  }, []);

  useEffect(() => {
    const instance = ganttRef.current;
    if (!instance || !containerRef.current) return;

    // More than ~10 rows and a fixed height (with its own scrollbar) is
    // more usable than the chart pushing the rest of the page down.
    if (plottable.length > 10) {
      instance.config.autosize = false;
      containerRef.current.style.height = "420px";
    } else {
      instance.config.autosize = "y";
      containerRef.current.style.height = "";
    }

    instance.clearAll();
    instance.parse({
      data: plottable.map((t) => {
        const start = parseDateOnly(t.start_date ?? t.due_date!);
        const end = parseDateOnly(t.due_date ?? t.start_date!);
        end.setDate(end.getDate() + 1); // dhtmlx end_date is exclusive
        return {
          id: t.id,
          text: t.title,
          start_date: start,
          end_date: end,
          progress: isTaskComplete(t, today) ? 1 : 0,
        };
      }),
    });

    // Fit the timeline to the data once, on the first load that actually has
    // tasks — zoomToFit needs parsed data to measure. Guarded so later task
    // edits don't yank the zoom back out from under the user.
    if (!didInitialFitRef.current && plottable.length > 0) {
      didInitialFitRef.current = true;
      instance.ext.zoom.zoomToFit();
    }
  }, [plottable, today]);

  return (
    <div>
      <div className="mb-3 flex gap-1.5">
        <Button
          variant="outline"
          size="sm"
          onClick={() => ganttRef.current?.ext.zoom.zoomIn()}
        >
          <ZoomIn className="size-3.5" />
          Zoom in
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => ganttRef.current?.ext.zoom.zoomOut()}
        >
          <ZoomOut className="size-3.5" />
          Zoom out
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => ganttRef.current?.ext.zoom.zoomToFit()}
        >
          <Maximize2 className="size-3.5" />
          Fit
        </Button>
      </div>
      {plottable.length === 0 && (
        <p className="mb-2 text-sm text-gray-400">
          No tasks with a start or due date yet — add one to see it on the chart.
        </p>
      )}
      {/*
        Always rendered, never CSS-hidden, and never zero-height: init()
        happens in an effect that runs before the data-loading effect ever
        calls parse(), so dhtmlx-gantt would otherwise measure an empty,
        heightless div at the exact instant it initializes and warn about
        (or fail to render into) a zero-height container. The inline
        min-height is just a floor for that first instant — the data effect
        takes over sizing via config.autosize immediately after.
      */}
      <div ref={containerRef} style={{ minHeight: 50 }} />
      {unplottableCount > 0 && (
        <p className="mt-2 text-xs text-gray-400">
          {unplottableCount} task{unplottableCount === 1 ? "" : "s"} without a
          start or due date {unplottableCount === 1 ? "isn't" : "aren't"} shown here.
        </p>
      )}
    </div>
  );
}
