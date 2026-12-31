// The highways' seal as it's drawn (geometry.ts), out of the tunnels: each
// length's left edge and then its right, at its start and its end, east,
// north and up. Read by highways.py, on stdout.
import { readFileSync } from "node:fs";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url);
const { Roads } = load("../../../src/components/scene/traffic/roads.ts");
const { medians } = load("../../../src/components/scene/traffic/medians.ts");

const { onStructure } = load(
  "../../../src/components/scene/traffic/geometry.ts"
);

const { TileIndex } = load("../../../src/components/scene/terrain/manifest.ts");

const read = (path) => JSON.parse(readFileSync("public/" + path, "utf8"));

const roads = new Roads(
  read("roads/roads.json"),
  new TileIndex(read("terrain/manifest.json"))
);

const inside = medians(roads);
const lengths = [];

roads.carriageways.forEach((road, k) => {
  const median = inside.get(road);

  const across = (i) => {
    const place = (lateral, up) => [
      road.x[i] + road.rightX[i] * lateral,
      -road.z[i] - road.rightZ[i] * lateral,
      road.y[i] + up,
    ];

    const lanes = road.pavedLanes[i] * road.laneWidth[i];

    return [
      ...place(road.leftEdge(i), 0),
      ...place(road.kerbAt(i) + lanes + median.width[i], median.up[i]),
    ];
  };

  for (let i = 0; i < road.count - 1; i++) {
    if (road.flags[i] & roads.flags.tunnel) continue;

    lengths.push([
      ...across(i),
      ...across(i + 1),
      k,
      i,
      Math.round(road.limit[i] * 3.6),
      onStructure(roads, road, i) ? 1 : 0,
    ]);
  }
});

process.stdout.write(
  JSON.stringify({ names: roads.carriageways.map((c) => c.name), lengths })
);
