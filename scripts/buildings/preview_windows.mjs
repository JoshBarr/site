// Run after node scripts/buildings/build_tiles.mjs --window-study.
// Inline the viewer so the result also opens from file:// without a server.
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { layoutBuilding } from "./window_layout.mjs";
import { windowMesh } from "./window_mesh.mjs";

const here = (path) => new URL(path, import.meta.url);
const dir = here("../../.cache/window-layout/");
const source = JSON.parse(await readFile(new URL("walls.json", dir)));
const layouts = {};

let count = 0,
  doors = 0,
  near = 0,
  flat = 0;

for (const sample of source) {
  const { planes } = layoutBuilding(sample);
  layouts[sample.key] = planes;

  for (const plane of planes) {
    const wall = sample.walls[plane.wall];
    count += plane.boxes.length;
    doors += plane.boxes.filter((b) => b[0] === "door").length;
    near += windowMesh(wall, plane, true).length / 3;
    flat += 2;
  }
}

console.log({ buildings: source.length, count, doors, near, flat });

await writeFile(new URL("openings.json", dir), JSON.stringify(layouts));

const cases = [
  [16973878, "Upland Road"],
  [9043997, "Villa"],
  [19202062, "Picture windows"],
  [12976157, "Riddiford Street"],
  [4587531, "Cuba Street"],
];

const samples = cases.map(([id, label]) => {
  const b = source.find((b) => b.key.startsWith("w" + id + "@"));
  const { planes, family, hidden } = layoutBuilding(b);
  const focus = planes.findIndex((p) => p.boxes.some((b) => b[0] === "door"));

  if (focus < 0) throw Error("No entrance at " + label);

  return { ...b, planes, family, label, focus, hidden };
});

const built = await build({
  configFile: false,
  publicDir: false,
  logLevel: "error",
  build: {
    write: false,
    lib: {
      entry: fileURLToPath(here("./window_viewer.mjs")),
      name: "Study",
      formats: ["iife"],
    },
  },
});

const html = await readFile(here("windows.html"), "utf8");

await writeFile(
  new URL("index.html", dir),
  html
    .replace("/* DATA */", () => JSON.stringify(samples))
    .replace("/* JS */", () =>
      built[0].output[0].code.replaceAll("</script", "<\\/script")
    )
);
