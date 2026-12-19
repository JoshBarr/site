// Use the same decoded building triangles and soffit test as the road bake.
import { readFileSync } from "node:fs";
import { surveyDecks } from "../street_decks.mjs";

const probes = JSON.parse(readFileSync(0, "utf8")).map(([x, z, ground]) => ({
  p: [x, z],
  ground,
  bridge: true,
  hits: [],
  floor: -Infinity,
}));

await surveyDecks(probes);

process.stdout.write(JSON.stringify(probes.map((p) => p.floor)));
