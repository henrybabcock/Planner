import { WifiOff } from "lucide-react";

export const metadata = {
  title: "Offline — Planner",
};

export default function OfflinePage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/40 px-4">
      <div className="w-full max-w-sm rounded-xl border border-border bg-card p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex size-11 items-center justify-center rounded-full bg-secondary">
          <WifiOff className="size-5 text-muted-foreground" aria-hidden />
        </div>
        <h1 className="text-lg font-semibold tracking-tight">You&apos;re offline</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Planner needs a connection to load your tasks and events. This page
          will work again as soon as you&apos;re back online.
        </p>
      </div>
    </div>
  );
}
