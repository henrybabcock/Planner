// The 10 preset event colors. Keep `value` in sync with the
// events_color_check constraint in the database.
export const EVENT_COLORS = [
  { value: "blue", label: "Blue", hex: "#2563eb" },
  { value: "indigo", label: "Indigo", hex: "#4f46e5" },
  { value: "violet", label: "Violet", hex: "#7c3aed" },
  { value: "pink", label: "Pink", hex: "#db2777" },
  { value: "red", label: "Red", hex: "#dc2626" },
  { value: "orange", label: "Orange", hex: "#ea580c" },
  { value: "amber", label: "Amber", hex: "#d97706" },
  { value: "emerald", label: "Emerald", hex: "#059669" },
  { value: "teal", label: "Teal", hex: "#0d9488" },
  { value: "slate", label: "Slate", hex: "#475569" },
] as const;

export type EventColor = (typeof EVENT_COLORS)[number]["value"];

export const DEFAULT_EVENT_COLOR: EventColor = "blue";

export function eventColorHex(color: string | null | undefined): string {
  return (
    EVENT_COLORS.find((c) => c.value === color)?.hex ??
    EVENT_COLORS[0].hex
  );
}
