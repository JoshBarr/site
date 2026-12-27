import { decodeSurvey as decodeTile } from "../../scripts/buildings/prepare";
import { readFile } from "node:fs/promises";
import { Ray, Vector3 } from "three";
import {
  attachAwnings,
  clearFootpath,
  extractAwnings,
} from "../../scripts/buildings/awnings.mjs";
import { describe, expect, it } from "vitest";
import {
  EXTRA_SIZE,
  type BuildingData,
} from "../../src/components/scene/buildings/decode";
import { TRIM_ROWS } from "../../src/components/scene/buildings/seed";
import type { BuildingsManifest } from "../../src/components/scene/buildings/manifest";

// Sections through WCC features 4587531, 12976157 and 16973878. All
// coordinates are in the rendered frame, including terrain exaggeration.
const sections = [
  {
    street: "Cuba St",
    x: 475.39,
    z: 1310.29,
    eye: 25,
    east: -0.91,
    south: -0.408,
    depth: 2.3,
    thickness: 0.23,
  },
  {
    street: "Riddiford St",
    x: 962.5,
    z: 3000.6,
    eye: 26,
    east: -0.98,
    south: 0.2,
    depth: 2.81,
    thickness: 0.2,
  },
  {
    street: "Upland Rd",
    x: -458.8,
    z: 341.6,
    eye: 152.4,
    east: 0.803,
    south: -0.596,
    depth: 2.36,
    thickness: 0.2,
  },
];

async function streetTile(level: number, x: number, z: number) {
  const root = "public/buildings";

  const manifest: BuildingsManifest = JSON.parse(
    await readFile(root + "/manifest.json", "utf8")
  );

  const size = manifest.rootSize / 2 ** level;
  const tx = Math.floor((x + manifest.rootSize / 2) / size);
  const ty = Math.floor((z + manifest.rootSize / 2) / size);
  const tiles = manifest.levels.find((l) => l.level === level)!.tiles;

  const [, , minX, minZ, maxX, maxZ] = tiles.find(
    (t) => t[0] === tx && t[1] === ty
  )!;

  const bytes = await readFile(`${root}/${level}/${tx}/${ty}.bin`);

  const { data } = await decodeTile(new Uint8Array(bytes).buffer, {
    minX,
    minZ,
    maxX,
    maxZ,
    encoding: manifest.encoding,
  });

  return data!;
}

function hits({ position, index, extra }: BuildingData, ray: Ray) {
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3(),
    point = new Vector3();

  const result: { distance: number; rows: number }[] = [];

  for (let i = 0; i < index.length; i += 3) {
    a.fromArray(position, index[i] * 3);
    b.fromArray(position, index[i + 1] * 3);
    c.fromArray(position, index[i + 2] * 3);

    if (!ray.intersectTriangle(a, b, c, false, point)) continue;
    const distance = point.distanceTo(ray.origin);

    if (distance < 8)
      result.push({ distance, rows: extra[index[i] * EXTRA_SIZE + 3] & 255 });
  }

  return result.sort((u, v) => u.distance - v.distance);
}

describe("Wellington shopfronts", () => {
  it.each([6, 7])(
    "keeps the Upland Road parapet and roof at level %i",
    async (level) => {
      const { x, z, east, south } = sections[2];
      const data = await streetTile(level, x, z);
      const facing = new Vector3(east, 0, south).normalize();
      const along = new Vector3(-south, 0, east).normalize();
      const origin = new Vector3(x, 155.5, z);

      // The slab itself survived when the wall above it collapsed. Check
      // both ends of the parapet and the raised section behind the shop.
      for (const offset of [-4, 0, 4]) {
        const street = origin
          .clone()
          .addScaledVector(facing, 4)
          .addScaledVector(along, offset);

        const [wall] = hits(data, new Ray(street, facing.clone().negate()));
        expect(wall?.distance).toBeCloseTo(5.17, 1);
      }

      for (const [depth, height] of [
        [3, 154.27],
        [9, 156.06],
        [11, 154.28],
      ]) {
        const above = new Vector3(x, 160, z)
          .addScaledVector(facing, -depth)
          .addScaledVector(along, -1);

        const [roof] = hits(data, new Ray(above, new Vector3(0, -1, 0)));
        expect(above.y - roof.distance).toBeCloseTo(height, 1);
      }
    }
  );

  it("keeps the pitched eave behind the Upland Road shops", async () => {
    const { x, z, east, south } = sections[2];

    const up = (depth: number) => {
      const under = new Vector3(x, 155, z)
        .addScaledVector(new Vector3(east, 0, south).normalize(), -depth)
        .addScaledVector(new Vector3(-south, 0, east).normalize(), -4);

      return new Ray(under, new Vector3(0, 1, 0));
    };

    // The boards stand out past the wall, which is all the medium level has.
    const [soffit, roof] = hits(await streetTile(7, x, z), up(12));
    const [medium] = hits(await streetTile(6, x, z), up(12.5));
    expect(roof, "expected an eave with a separate underside").toBeDefined();
    expect(soffit.rows).toBe(TRIM_ROWS);
    expect(roof.distance - soffit.distance).toBeGreaterThan(0.15);
    expect(roof.distance).toBeCloseTo(2.89, 1);
    expect(medium.distance).toBeCloseTo(roof.distance, 1);
  });

  it.each(sections)(
    "keeps the $street footpath open across the LOD switch",
    async ({ x, z, eye, east, south, depth, thickness }) => {
      const under = new Vector3(x, eye, z);
      const outward = new Vector3(east, 0, south).normalize();
      const street = under.clone().addScaledVector(outward, 4);
      const inward = outward.clone().negate();
      const distances: number[] = [];

      for (const level of [6, 7]) {
        const data = await streetTile(level, x, z);
        const [base, top] = hits(data, new Ray(under, new Vector3(0, 1, 0)));
        expect(top.distance - base.distance).toBeCloseTo(thickness, 1);
        const [shop] = hits(data, new Ray(street, inward));
        const edge = street.clone();
        edge.y += (base.distance + top.distance) / 2;
        const [fascia] = hits(data, new Ray(edge, inward));
        expect(fascia.rows).toBe(0);
        expect(shop.distance - fascia.distance).toBeCloseTo(depth, 1);
        distances.push(shop.distance);
      }

      expect(distances[0]).toBeCloseTo(distances[1], 1);
    }
  );
});

describe("separate awning geometry", () => {
  // Two diagonals on opposite sides of a canopy. The higher roof
  // behind it shares a plan edge with the recessed wall.
  const sample = async (
    ground: (x: number) => number = () => 12,
    beside = true,
    thickness = 0.2
  ) => {
    const positions = new Float64Array(
      [
        [0, 0, 15],
        [0, 2, 15],
        [6, 0, 15],
        [6, 2, 15],
        [0, 0, 15 + thickness],
        [0, 2, 15 + thickness],
        [6, 0, 15 + thickness],
        [6, 2, 15 + thickness],
        [0, 2, 12],
        [6, 2, 12],
        [0, 2, 19],
        [6, 2, 19],
        [0, 6, 19],
      ].flat()
    );

    const source = new Uint32Array([
      0, 1, 2, 2, 1, 3, 4, 6, 7, 4, 7, 5, 0, 2, 6, 0, 6, 4, 3, 1, 8, 3, 8, 9,
      10, 11, 12,
    ]);

    const roof = new Uint32Array([
      0, 2, 1, 2, 3, 1, 4, 6, 7, 4, 7, 5, 10, 11, 12,
    ]);

    const awnings = await extractAwnings(
      { positions, source, roof, shift: 0, base: 12 },
      ground,
      () => beside
    );

    return { positions, awnings };
  };

  it("removes both slab surfaces from the roof and retains the facing and rear wall", async () => {
    const { positions, awnings } = await sample();
    expect(Array.from(awnings!.roof)).toEqual([10, 11, 12]);
    expect(awnings!.anchors[10]).toBe(1);
    expect(awnings!.supports).toEqual([[3, 1]]);

    for (const near of [true, false]) {
      const mesh = attachAwnings(null, { positions, awnings }, 10, near);
      expect(mesh.triangles.length).toBe(8 * 3);
      expect(
        mesh.triangles.slice(0, 18).every((i: number) => mesh.tags.get(i) === 1)
      ).toBe(true);
      expect(
        mesh.triangles.slice(18).every((i: number) => !mesh.tags.has(i))
      ).toBe(true);
    }
  });

  it("keeps a joined street canopy intact across a noisy ground sample", async () => {
    const { awnings } = await sample((x) => (x < 3 ? 12 : 14));
    expect(awnings!.streetFaces).toEqual([0, 1, 2, 2, 1, 3]);
    expect(awnings!.simple).toEqual(awnings!.detail);
    expect(awnings!.supports).toEqual([[3, 1]]);
  });

  it("keeps upper balconies close up and excludes thick or low slabs from street canopies", async () => {
    for (const { awnings } of [
      await sample(() => 5),
      await sample(() => 12, false),
    ]) {
      expect(awnings!.street).toBe(false);
      expect(awnings!.simple).toHaveLength(0);
      expect(awnings!.detail).toHaveLength(18);
    }

    expect((await sample(() => 12, true, 3)).awnings).toBeUndefined();
    const { awnings } = await sample(() => 15);
    expect(awnings?.street).toBeFalsy();
  });

  it("clips only the part of a longer wall over the pavement", async () => {
    const { awnings } = await sample();

    const out = [-2, 1, 17, 8, 1, 17],
      triangles: number[] = [];

    const tags = new Map();
    expect(clearFootpath(out, triangles, tags, 0, 1, 10, awnings!)).toBe(true);
    const point = new Vector3();

    const wallAt = (x: number, y: number) => {
      const ray = new Ray(new Vector3(x, -1, y), new Vector3(0, 1, 0));

      for (let i = 0; i < triangles.length; i += 3) {
        const [a, b, c] = triangles
          .slice(i, i + 3)
          .map((v) => new Vector3().fromArray(out, v * 3));

        if (ray.intersectTriangle(a, b, c, false, point)) return true;
      }

      return false;
    };

    expect(wallAt(-1, 13)).toBe(true);
    expect(wallAt(3, 13)).toBe(false);
    expect(wallAt(3, 16)).toBe(true);
    expect(wallAt(7, 13)).toBe(true);
  });
});
