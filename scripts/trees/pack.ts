// Group small, versioned tree files without changing their record order.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import {
  TreeIndex,
  TREE_BYTES,
  bandEnd,
} from "../../src/components/scene/trees/manifest";
import { treePages } from "../../src/components/scene/trees/pages";

const root = "public/trees";

const index = new TreeIndex(
  JSON.parse(readFileSync(`${root}/manifest.json`, "utf8"))
);

const { pages, bands } = treePages(index);

for (const { path, tiles, bytes } of pages.values()) {
  const parts: Buffer[] = [];

  for (const { key, count } of tiles) {
    let start = 0;

    for (let band = 0; band < bands; band++) {
      const end = bandEnd(count, index.manifest.bands[band]);

      if (end === start) continue;
      const file = `${root}/${band}/${key}.bin`;
      const data = readFileSync(file);

      if (data.length !== (end - start) * TREE_BYTES)
        throw new Error(`Unexpected size of ${file}`);
      parts.push(data);
      start = end;
    }
  }

  const output = Buffer.concat(parts);

  if (output.length !== bytes) throw new Error(`Unexpected size of ${path}`);
  mkdirSync(dirname(`${root}/${path}`), { recursive: true });
  writeFileSync(`${root}/${path}`, output);
}
