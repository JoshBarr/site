import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { plants, ships } from "./catalogue";
import { type AtlasReport, bakeImpostors, indexRecipes } from "./impostors";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    check: { type: "boolean" },
    out: { type: "string", default: "public" },
    report: { type: "string" },
    list: { type: "boolean" },
  },
});

const all = [...plants, ...ships];
const recipes = indexRecipes(all);

const selected = new Set(
  positionals.flatMap((id) => {
    if (id === "plants") return plants;

    if (id === "ships") return ships;
    const recipe = recipes.get(id);

    if (!recipe) throw new Error("No atlas recipe for " + id);

    return [recipe];
  })
);

const jobs = selected.size ? [...selected] : all;

if (values.list) {
  for (const { id, kind } of jobs) console.log(id, kind);
} else {
  const reports: AtlasReport[] = [];

  for await (const { report, data } of bakeImpostors(jobs)) {
    const file = join(values.out, report.path);

    if (values.check) {
      if (!readFileSync(file).equals(data))
        throw new Error("Outdated atlas " + file);
    } else {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, data);
    }

    reports.push(report);
    console.log(file, report.views, "views", report.bytes, "bytes");
  }

  if (values.report) {
    mkdirSync(dirname(values.report), { recursive: true });
    writeFileSync(values.report, JSON.stringify(reports, null, 2) + "\n");
  }
}
