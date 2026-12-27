// Which roofs stand on nothing, for review: npm run audit:walls. What's open
// underneath in the finished near meshes (open_roof.mjs) and any with next to
// no wall at the ground, with the council's model and ours to compare.
import { mkdir, writeFile } from "node:fs/promises";
import { OPEN, openRoof } from "./open_roof.mjs";

export async function auditWalls(buildings, makeMesh, out, groundHeight) {
  const found = [];

  for (const b of buildings) {
    const { mesh, bottom } = await makeMesh(b);

    if (!mesh) continue;
    const { open, roof, foot, at } = openRoof(mesh, bottom);

    if (open < OPEN && foot > 0.4 * Math.sqrt(roof) && !b.restored) continue;
    found.push({
      id: b.id,
      centre: b.centre,
      at,
      foot,
      restored: b.restored,
      open: Math.round(open),
      roof: Math.round(roof),
      top: b.top + b.shift - b.ground,
      base: b.base + b.shift - b.ground,
      ground: b.ground,
      groundThere: at && (await groundHeight(...at)),
      shift: b.shift,
      bottom,
      suburban: b.suburban,
      footprint: Boolean(b.footprint),
      bridge: Boolean(b.bridge),
      deck: Boolean(b.deckAt),
      street: Boolean(b.awnings?.street),
      slab: Boolean(b.awnings),
      wholeSlab: Boolean(b.awnings && !b.awnings.roof.length),
      positions: Array.from(b.positions, (v) => Math.round(v * 1000) / 1000),
      source: b.source && Array.from(b.source),
      supports: b.awnings?.supports,
      mesh: {
        positions: Array.from(mesh.positions, (v) => Math.round(v * 1e3) / 1e3),
        triangles: Array.from(mesh.triangles),
      },
    });
  }

  await mkdir(out, { recursive: true });
  await writeFile(out + "/walls.json", JSON.stringify(found));
  console.log(`${found.length} of ${buildings.length} open underneath`);
}
