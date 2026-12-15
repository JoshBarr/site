// Refresh the compact OSM node extract used alongside the terrain's ways.
// © OpenStreetMap contributors, ODbL. Download new-zealand-latest.osm.pbf
// from https://download.geofabrik.de/australia-oceania/new-zealand.html
// and run node scripts/traffic/controls.mjs path/to/new-zealand.osm.pbf
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const data = execFileSync(
  "ogr2ogr",
  [
    "-f",
    "GeoJSON",
    "/vsistdout/",
    process.argv[2],
    "points",
    "-spat",
    "174.63",
    "-41.42",
    "175.08",
    "-41.049",
    "-where",
    "highway IN ('traffic_signals','stop','give_way')",
    "-select",
    "highway,other_tags",
  ],
  { maxBuffer: 16 * 1024 * 1024 }
);

const nodes = JSON.parse(data).features.map(({ geometry, properties }) => {
  const { highway, other_tags } = properties;

  const direction = other_tags?.match(
    /"(?:traffic_signals:)?direction"=>"(forward|backward)"/
  )?.[1];

  // GDAL can expose a trailing fractional bit after PBF decoding.
  const [lon, lat] = geometry.coordinates;

  return [
    Number(lon.toFixed(7)),
    Number(lat.toFixed(7)),
    highway,
    direction ?? "",
  ];
});

if (!nodes.length) throw new Error("Empty junction extract");

const rows = nodes.map(
  (node) => "  [" + node.map((value) => JSON.stringify(value)).join(", ") + "]"
);

writeFileSync(
  "scripts/traffic/controls.json",
  "[\n" + rows.join(",\n") + "\n]\n"
);

console.log(nodes.length, "control nodes");
