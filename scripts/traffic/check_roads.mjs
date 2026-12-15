import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createJiti } from "jiti";
import { probeTerrain } from "./probes.mjs";
import {
  lowerRoutes,
  checkOverpasses,
  checkConnections,
} from "./overpasses.mjs";
import { audit } from "./audit.mjs";

const load = createJiti(import.meta.url);
const { STREET_TOP } = load("../../src/components/scene/traffic/pavement.ts");
const { VERTICAL_SCALE } = load("../../src/components/scene/terrain/scale.ts");
const read = async (file) => JSON.parse(await readFile(file, "utf8"));
const root = process.argv[2] ?? "public/roads/streets";
const { tiles, size, source, bridges } = await read(root + "/manifest.json");
const parts = [];
const beds = [];

for (const [x, z] of tiles) {
  const { roads } = await read(root + "/" + x + "_" + z + ".json");
  parts.push(...roads);
  beds.push({
    roads,
    box: {
      min: { x: x * size - 16, z: z * size - 16 },
      max: { x: (x + 1) * size + 16, z: (z + 1) * size + 16 },
    },
  });
}

const measurements = [];
const review = (entry) => measurements.push(entry);
const { issues, ...stats } = audit(parts, source, bridges, review);

if (!bridges?.length)
  issues.push({ kind: "missing source bridge list", value: 1, warning: false });

const terrain = await read("public/terrain/manifest.json");
const { origin } = terrain;

const near = await lowerRoutes(terrain, await read("public/roads/roads.json"));

Object.assign(stats, checkConnections(parts, near, issues, review));

Object.assign(stats, checkOverpasses(parts, near, issues, review));

Object.assign(stats, await probeTerrain(terrain, beds, issues));

issues.sort((a, b) => b.value - a.value);

const counts = {};

for (const { kind } of issues) counts[kind] = (counts[kind] ?? 0) + 1;

// Local OSM names are optional. CI can run from published assets alone.
const names = new Map();

try {
  const { elements } = await read(".cache/terrain/osm_roads.json");

  for (const { id, tags } of elements)
    names.set(id, tags.name ?? tags.destination);
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

for (const entry of [...issues, ...measurements]) {
  const { id, x, y, z, upper } = entry;

  if (!id) continue;
  entry.name = names.get(id);

  if (upper) entry.upperName = names.get(upper);

  if (!Number.isFinite(x)) continue;

  const e = origin[0] + x,
    n = origin[1] - z,
    h = y * VERTICAL_SCALE + STREET_TOP;

  entry.scene =
    "http://localhost:3000/scene?cam=" +
    [e + 34, n - 42, h + 30, e, n, h].map(Math.round).join(",") +
    "&t=2026-11-10T00:00:00Z&cloud=0&rain=0&freeze";
}

const dips = measurements
  .filter((r) => r.kind === "bridge dip" && r.value >= 0.1)
  .sort((a, b) => b.value - a.value);

const crossings = measurements
  .filter((r) => r.kind !== "bridge dip")
  .sort((a, b) => a.value - b.value);

const out = ".cache/traffic";

await mkdir(out, { recursive: true });

await writeFile(
  out + "/audit.json",
  JSON.stringify({ ...stats, counts, issues, dips, crossings }, null, 2)
);

const escape = (text) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

function way(id, name) {
  if (!id) return "—";

  return (
    '<a href="https://www.openstreetmap.org/way/' +
    id +
    '">' +
    (name ? escape(name) + " · " : "") +
    id +
    "</a>"
  );
}

function table(entries, label, unit) {
  return (
    '<div class="scroll"><table><thead><tr><th>Check</th><th>' +
    label +
    "</th><th>OSM way</th><th>Overhead way</th><th>Scene</th></tr></thead><tbody>" +
    entries
      .map(
        ({ kind, value, id, name, upper, upperName, scene, at }) =>
          "<tr><td>" +
          kind +
          "</td><td>" +
          value.toFixed(3) +
          unit +
          "</td><td>" +
          way(id, name) +
          "</td><td>" +
          way(upper, upperName) +
          "</td><td>" +
          (scene
            ? '<a href="' + escape(scene) + '">' + at.toFixed(1) + " m</a>"
            : "—") +
          "</td></tr>"
      )
      .join("") +
    "</tbody></table></div>"
  );
}

const fmt = (n) => n.toLocaleString("en-NZ");

await writeFile(
  out + "/audit.html",
  `<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1"><title>Wellington street audit</title>
<style>
body{font:16px/1.5 system-ui;margin:3rem auto;max-width:75rem;padding:0 4%;color:#232628}
h1,h2{letter-spacing:-.025em;line-height:1.15}h2{margin-top:2rem}
a{color:#185b78;text-underline-offset:3px}p{max-width:80ch}
.scroll{overflow:auto;max-height:30rem;border:1px solid #ddd;border-radius:6px}
td,th{text-align:left;padding:.55rem .9rem;border-bottom:1px solid #ddd}
th{position:sticky;top:0;background:#f1f3f4}table{width:100%;border-collapse:collapse;font-size:.9rem;font-variant-numeric:tabular-nums}
td:nth-child(2),td:last-child{white-space:nowrap}tr:hover{background:#f6f8f8}
</style>
<h1>Wellington street audit</h1>
<p><strong>${issues.length} errors</strong> · ${fmt(stats.ways)} ways · ${fmt(stats.metres / 1000)} km · ${fmt(stats.segments)} segments</p>
<p>${fmt(stats.probes)} terrain samples · ${stats.covered} covered · ${fmt(stats.through)} through movements · ${stats.highwayJoins} highway joins · ${stats.levelCrossings} level crossings</p>
<p>Select a distance along a way to open the scene on localhost port 3000. Road names come from the local OSM extract when available.</p>
${issues.length ? "<h2>Failed checks</h2><p>Clearance failures show the shortfall in scene metres. Grades are fractions of rise over run.</p>" + table(issues, "Value", "") : ""}
<h2>Crossing clearance</h2>
<p>${stats.bridges} mapped bridges · ${stats.railCrossings} crossings over rail · ${stats.rampHighwayCrossings} ramps over highways · ${stats.streetUnderpasses} crossings under streets · ${stats.highwayUnderpasses} under highways · ${stats.underpasses} under rail</p>
<p>The minimum is 5 scene metres over rail and 4.5 over roads. The table shows the gap at each centreline intersection. The audit also checks both edges of bridges over rail and surface highways.</p>
${table(crossings, "Headroom", " m")}
<h2>Bridge profile review</h2>
<p>Largest dips below a straight line between two points on the same bridge, in survey metres. Dips of 10 cm or more are listed for inspection. A surveyed curve can be intentional.</p>
${table(dips, "Depth", " m")}
</html>`
);

console.log(stats, counts);

console.log("Review .cache/traffic/audit.html");

if (issues.length) process.exitCode = 1;
