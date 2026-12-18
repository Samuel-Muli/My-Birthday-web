// Optional static / Android staging. Only explicitly named project files are copied.
import { copyFile, mkdir, realpath, stat } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import "../settings.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = resolve(process.argv[2] || "dist");
const { photos, music, video } = globalThis.BIRTHDAY;
const files = new Set([
  "index.html", "manifest.webmanifest", "sw.js", "style.css", "settings.js",
  "js/app.js", "js/effects.js", "js/time.js", "js/offline.js",
  "assets/icon-180.png", "assets/icon-192.png", "assets/icon-512.png", "assets/gift.svg",
  "assets/lake.webp", "assets/portrait.webp", "assets/fonts/DM-Sans-OFL.txt",
  "assets/fonts/Playfair-OFL.txt", "assets/fonts/DMSans_400Regular.ttf",
  "assets/fonts/DMSans_700Bold.ttf", "assets/fonts/PlayfairDisplay_400Regular.ttf",
  "assets/fonts/PlayfairDisplay_400Regular_Italic.ttf",
  ...photos.flatMap(photo => [photo.src, photo.preview]), music, video,
].filter(Boolean));

const entries = [];
for (const file of files) {
  const source = await realpath(resolve(root, file));
  const name = relative(root, source);
  if (name.startsWith(".." + sep) || isAbsolute(name) || !(await stat(source)).isFile()) {
    throw new Error("Expected a local project file for " + file);
  }
  entries.push([source, resolve(output, name)]);
}
// Never mix an old media collection into a new export.
await mkdir(output);
for (const [source, destination] of entries) {
  await mkdir(dirname(destination), {recursive:true});
  await copyFile(source, destination);
}
console.log("Staged", entries.length, "files in", output);
