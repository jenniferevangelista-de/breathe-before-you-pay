// Desktop: bundles the preload (Node/CJS) and the renderer (browser IIFE).
// --web: builds the camera-free replay page into web/ (for GitHub Pages and the demo video).
import { build } from "esbuild";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
const common = { bundle: true, logLevel: "warning", legalComments: "none" };
if (process.argv.includes("--web")) {
  mkdirSync("web/dist", { recursive: true });
  await build({ ...common, entryPoints: ["web/entry.js"], outfile: "web/dist/app.js", platform: "browser", format: "iife" });
  copyFileSync("app/renderer/styles.css", "web/dist/styles.css");
  const html = readFileSync("app/renderer/index.html", "utf8")
    .replace('href="styles.css"', 'href="dist/styles.css"')
    .replace('src="../../dist/desktop.js"', 'src="dist/app.js"')
    .replace(" media-src 'self' blob: mediastream:", "");
  writeFileSync("web/index.html", html);
  console.log("built web/index.html");
} else {
  await build({ ...common, entryPoints: ["app/preload.cjs"], outfile: "dist/preload.cjs", platform: "node", format: "cjs", external: ["electron"] });
  await build({ ...common, entryPoints: ["app/renderer/desktop.js"], outfile: "dist/desktop.js", platform: "browser", format: "iife" });
  console.log("built dist/preload.cjs and dist/desktop.js");
}
