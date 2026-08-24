import { useSyncExternalStore } from "react";
import { todayLocalDateString } from "@/lib/tasks";

// "Today" never changes from an event we can subscribe to (there's no
// browser API that fires when the calendar date rolls over), so this store
// has nothing to subscribe/unsubscribe — it only exists to give
// useSyncExternalStore a client snapshot (the real date) and a distinct
// server snapshot ("", since the server doesn't know the viewer's timezone).
function subscribe() {
  return () => {};
}

/**
 * Today's date as "YYYY-MM-DD" in the viewer's local timezone. Resolves to
 * "" during server rendering and the first client render (React requires
 * both to match to avoid a hydration error), then the real date immediately
 * after. Consumers should treat "" as "unknown yet" (see isTaskComplete's
 * fallback).
 */
export function useToday(): string {
  return useSyncExternalStore(subscribe, todayLocalDateString, () => "");
}
