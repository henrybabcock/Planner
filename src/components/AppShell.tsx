import type { ReactNode } from "react";
import NavBar from "./NavBar";
import { cn } from "@/lib/utils";

const WIDTHS = {
  // Reading-width column for list pages.
  default: "max-w-3xl",
  // Roomier, for the calendar grid.
  wide: "max-w-5xl",
  // Near-full width, so the Gantt chart has space to breathe.
  full: "max-w-[1800px]",
} as const;

export default function AppShell({
  children,
  width = "default",
  title,
  actions,
}: {
  children: ReactNode;
  width?: keyof typeof WIDTHS;
  title?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-muted/40">
      <NavBar />
      <main
        className={cn("mx-auto w-full px-4 py-8 sm:px-6", WIDTHS[width])}
      >
        {(title || actions) && (
          <div className="mb-6 flex items-center justify-between gap-4">
            {title && (
              <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            )}
            {actions}
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
