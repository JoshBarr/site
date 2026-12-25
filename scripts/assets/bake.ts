import { statSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { isDeepStrictEqual, parseArgs } from "node:util";
import { plants, ships } from "./catalogue";
import {
  type AtlasReport,
  bakeImpostors,
  compress,
  indexRecipes,
} from "./impostors";
import { sha256 } from "./ktx2";

// What a sheet was baked from, and the file's own hash for its
// address. basisu isn't everywhere the tests run, so they compare this.
const stamp = (id: string, file: string) =>
  values.out === "public"
    ? `src/components/scene/vegetation/${id}Bake.json`
    : file + ".json";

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
      const saved = readFileSync(file);

      const current =
        report.kind === "octahedral"
          ? isDeepStrictEqual(
              JSON.parse(readFileSync(stamp(report.id, file), "utf8")),
              { source: report.sha256, file: sha256(saved) }
            )
          : saved.equals(await compress(data, report));

      if (!current) throw new Error("Outdated atlas " + file);
    } else {
      const made = await compress(data, report);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, made);

      if (report.kind === "octahedral")
        writeFileSync(
          stamp(report.id, file),
          JSON.stringify(
            { source: report.sha256, file: sha256(made) },
            null,
            2
          ) + "\n"
        );
    }

    report.bytes = statSync(file).size;
    reports.push(report);
    console.log(file, report.views, "views", report.bytes, "bytes");
  }

  if (values.report) {
    mkdirSync(dirname(values.report), { recursive: true });
    writeFileSync(values.report, JSON.stringify(reports, null, 2) + "\n");
  }
}
