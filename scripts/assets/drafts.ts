import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { plants, ships } from "./catalogue";
import {
  bakeImpostors,
  compress,
  indexRecipes,
  type AtlasReport,
} from "./impostors";
import { sha256 } from "./ktx2";

const recipes = indexRecipes([...plants, ...ships]);

// One bake per recipe and resolution in this session. All layers in a plant
// sheet share one file, even when the review selects only one of them. `pack`
// is swapped out where there's no encoder.
export function drafts(out: string, pack: typeof compress = compress) {
  const files = new Map<
    string,
    { data: Buffer; report: AtlasReport; file: string }
  >();

  async function prepare({
    recipe,
    frames,
  }: {
    recipe?: string;
    frames: number[];
  }) {
    const routes = new Map<string, Buffer>();

    for (const frame of frames) {
      const job = recipe && recipes.get(recipe);

      if (!job)
        throw Error(
          "This atlas uses a separate baker. Choose a mesh pair or use evaluate:lod."
        );
      const key = job.id + "-" + frame;

      if (!files.has(key)) {
        for await (const baked of bakeImpostors([job], frame)) {
          const data = await pack(baked.data, baked.report);

          const report = {
            ...baked.report,
            bytes: data.byteLength,
            sha256: sha256(data),
          };

          const file = "atlases/" + frame + "/" + report.path;
          const path = join(out, file);
          await mkdir(dirname(path), { recursive: true });
          await writeFile(path, data);
          files.set(key, { data, report, file });
          console.log(
            "Baked",
            file,
            report.views,
            "views",
            report.bytes,
            "bytes"
          );
        }
      }

      const { data, report } = files.get(key)!;
      routes.set("/" + report.path, data);
    }

    return routes;
  }

  return {
    prepare,
    manifest: () =>
      Array.from(files.values(), ({ report, file }) => ({ ...report, file })),
  };
}
