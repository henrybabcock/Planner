import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Everything except static assets and the PWA plumbing. The PWA entries
     * matter: the service worker, manifest, icons and offline fallback are
     * all fetched without credentials (or while signed out), so redirecting
     * them to /login would break installation and the offline page.
     */
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|serwist/|~offline|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|webmanifest)$).*)",
  ],
};
