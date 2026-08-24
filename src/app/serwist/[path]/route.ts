import { spawnSync } from "node:child_process";
import { createSerwistRoute } from "@serwist/turbopack";

// Cache-busts the precached offline page whenever the deployed commit
// changes. Falls back to a random id when git isn't available (e.g. a
// build from a source archive rather than a checkout).
const revision =
  spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf-8" }).stdout?.trim() ||
  crypto.randomUUID();

export const {
  dynamic,
  dynamicParams,
  revalidate,
  generateStaticParams,
  GET,
} = createSerwistRoute({
  additionalPrecacheEntries: [{ url: "/~offline", revision }],
  swSrc: "src/app/sw.ts",
  useNativeEsbuild: true,
});
