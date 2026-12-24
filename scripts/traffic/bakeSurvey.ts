import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { compressTile } from "../assets/transport.mjs";
import { prepareShelters } from "./surveyGeometry";
import type { StreetSurveyIndex } from "../../src/components/scene/traffic/survey";
import type { Shelter } from "../../src/components/scene/traffic/busShelters";

// Survey edges are gzip authoring inputs. Publish them in the same HTTP
// encoding as shelter pages without changing their profile records.
const root = "public/roads/wellington/";
const out = root + "prepared/shelters/";

const { survey }: { survey: StreetSurveyIndex } = JSON.parse(
  readFileSync(root + "manifest.json", "utf8")
);

const pages = new Map<string, Shelter[]>();

for (const row of survey.shelters ?? []) {
  const [, x, , z] = row;
  const key = Math.floor(x / 256) + "_" + Math.floor(z / 256);

  if (!pages.has(key)) pages.set(key, []);
  pages.get(key)!.push(row);
}

const check = process.argv.includes("--check");

if (!check) mkdirSync(out, { recursive: true });

for (const [key, rows] of pages) {
  const file = out + key + ".bin",
    bytes = prepareShelters(rows);

  if (existsSync(file) && readFileSync(file).equals(bytes)) continue;

  if (check) throw Error("Stale shelter page " + key);
  writeFileSync(file, bytes);
}

console.log(pages.size, "shelter pages");

const edges = root + "prepared/edges/";

if (!check) mkdirSync(edges, { recursive: true });

for (const [x, z] of survey.edges) {
  const name = x + "_" + z + ".bin";
  const file = edges + name;
  const bytes = compressTile(gunzipSync(readFileSync(root + "edges/" + name)));

  if (existsSync(file) && readFileSync(file).equals(bytes)) continue;

  if (check) throw Error("Stale edge " + name);
  writeFileSync(file, bytes);
}
