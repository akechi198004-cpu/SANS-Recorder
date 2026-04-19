import { cp, mkdir } from "node:fs/promises";
import { build } from "esbuild";

const shared = {
  bundle: true,
  sourcemap: true,
  minify: false,
  target: "chrome120",
  platform: "browser",
  logLevel: "info",
};

await mkdir("dist", { recursive: true });
await cp("public", "dist", { recursive: true });

await Promise.all([
  build({
    ...shared,
    entryPoints: ["src/background/index.ts"],
    outfile: "dist/background.js",
    format: "esm",
  }),
  build({
    ...shared,
    entryPoints: ["src/content/index.ts"],
    outfile: "dist/content.js",
    format: "iife",
  }),
  build({
    ...shared,
    entryPoints: ["src/sidepanel/index.ts"],
    outfile: "dist/sidepanel.js",
    format: "iife",
  }),
]);
