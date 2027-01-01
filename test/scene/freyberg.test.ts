import { readFileSync } from "node:fs";
import {
  Box3,
  DoubleSide,
  Mesh,
  MeshStandardMaterial,
  Raycaster,
  Vector3,
} from "three/webgpu";
import { describe, expect, it } from "vitest";
import { freybergHeadland } from "../../scripts/cities/wellington/monuments/freybergHeadland";
import { freybergShore } from "../../scripts/cities/wellington/monuments/freybergShore";
import { freybergWharf } from "../../scripts/cities/wellington/monuments/freybergWharf";
import { tugboat } from "../../scripts/cities/wellington/monuments/tugboat";
import type { Monument } from "../../scripts/cities/wellington/monuments/types";
import { prepareGround } from "../../scripts/cities/wellington/terrain";
import {
  BAYS,
  DECK,
  HEADLAND,
  STREET,
  WALK,
  WALK_ENDS,
} from "../../scripts/cities/wellington/waterfront/freyberg";
import {
  type Plan,
  WATERFRONT_ORIGIN,
} from "../../src/components/scene/port/wharfPlan";
import {
  nztmToWorld,
  TileIndex,
} from "../../src/components/scene/terrain/manifest";
import { sampleHeight } from "../../src/components/scene/terrain/sampleHeight";
import { VERTICAL_SCALE } from "../../src/components/scene/terrain/scale";

// Freyberg Beach, in metres east and north of the waterfront's origin.

function stand({ site: [east, north], create }: Monument) {
  const mesh = new Mesh(
    create().solid,
    new MeshStandardMaterial({ side: DoubleSide })
  );

  mesh.position.set(
    east - WATERFRONT_ORIGIN[0],
    0,
    WATERFRONT_ORIGIN[1] - north
  );
  mesh.updateMatrixWorld();

  return mesh;
}

/** The highest of them at a place, in metres that aren't exaggerated. */
function over(meshes: Mesh[], [e, n]: Plan) {
  const down = new Raycaster(new Vector3(e, 40, -n), new Vector3(0, -1, 0));
  const [hit] = down.intersectObjects(meshes);

  return hit && hit.point.y / VERTICAL_SCALE;
}

describe("Freyberg Beach", () => {
  const walkway = freybergWharf.map(stand);

  it("walks from Oriental Parade out to the wharf's end without a gap", () => {
    // Between the handrails and the kerb.
    const heights = Array.from({ length: 134 }, (_, i) =>
      over(walkway, WALK(i + 1, 5.4))!
    );

    expect(heights[0]).toBeCloseTo(DECK, 1);
    expect(heights.at(-1)).toBeCloseTo(STREET, 0);

    for (const [i, h] of heights.slice(1).entries()) {
      expect(h - heights[i]).toBeGreaterThan(-0.01);
      expect(h - heights[i]).toBeLessThan(0.1);
    }
  });

  it("has the breakwater no higher than the lidar", () => {
    const rocks = stand(
      freybergShore.find(({ id }) => id === "freybergBreakwater")!
    );

    const { max } = new Box3().setFromObject(rocks);
    // Its crest's at 0.95 m, and the odd rock sticks up from that.
    expect(max.y / VERTICAL_SCALE).toBeGreaterThan(0.95);
    expect(max.y / VERTICAL_SCALE).toBeLessThan(1.9);
  });

  it("floats the tug clear of the wharf, the breakwater and the rocks", () => {
    const others = [
      ...walkway,
      ...freybergShore.filter(({ id }) => id !== "tugboatGangways").map(stand),
    ];

    const position = tugboat.create().solid.getAttribute("position");

    const [e, n] = [
      tugboat.site[0] - WATERFRONT_ORIGIN[0],
      tugboat.site[1] - WATERFRONT_ORIGIN[1],
    ];

    for (let i = 0; i < position.count; i += 7) {
      const found = over(others, [e + position.getX(i), n - position.getZ(i)]);

      if (found !== undefined) expect(found).toBeLessThan(-0.5);
    }
  });

  it("leads both gangways from the shore onto the tug", () => {
    const gangways = stand(
      freybergShore.find(({ id }) => id === "tugboatGangways")!
    );

    const all = [gangways, stand(tugboat)];

    for (const [from, to] of [
      [
        [835, -516.2],
        [841.6, -529.6],
      ],
      [
        [846, -511.7],
        [852, -523.4],
      ],
    ] satisfies [Plan, Plan][])
      for (let t = 0; t <= 1; t += 0.05) {
        const h = over(all, [
          from[0] + (to[0] - from[0]) * t,
          from[1] + (to[1] - from[1]) * t,
        ])!;

        expect(h).toBeGreaterThan(1.4);
      }
  });

  it("keeps the ground out from under the headland's steps", () => {
    const index = new TileIndex(
      JSON.parse(readFileSync("public/terrain/manifest.json", "utf8"))
    );

    const { samples, manifest } = index;
    const { apron, tileCells, encoding } = manifest;
    const [x0, z0] = nztmToWorld(manifest, ...WATERFRONT_ORIGIN);
    const half = manifest.rootSize / 2;
    const size = index.tileSize(index.maxLevel);
    const step = size / tileCells;
    const steps = stand(freybergHeadland);

    for (const [u, v] of [
      [14, 5],
      [8, 1.8],
      [14.4, -4],
      [15.6, -28],
    ]) {
      const [e, n] = HEADLAND(u, v);

      const tile = index.get(
        index.maxLevel,
        Math.floor((x0 + e + half) / size),
        Math.floor((z0 - n + half) / size)
      )!;

      const [west, north] = index.tileOrigin(tile.level, tile.x, tile.y);
      const heights = new Uint8Array(samples * samples * 2);
      const dry = (encoding.offset + 3) * encoding.scale;

      for (let i = 0; i < heights.length; i += 2) {
        heights[i] = dry >> 8;
        heights[i + 1] = dry & 255;
      }

      prepareGround(index, tile, heights);

      const ground =
        sampleHeight(
          heights,
          samples,
          (x0 + e - west) / step + apron,
          (z0 - n - north) / step + apron
        ) /
          encoding.scale -
        encoding.offset;

      expect(over([steps], [e, n])).toBeGreaterThan(0.5);
      expect(ground).toBeLessThan(-1);
    }
  });

  it("gives every parked car a bay to itself, clear of the walkway", () => {
    for (const [i, { at }] of BAYS.entries()) {
      for (const other of BAYS.slice(i + 1))
        expect(
          Math.hypot(at[0] - other.at[0], at[1] - other.at[1])
        ).toBeGreaterThan(2.4);
      expect(over(walkway, at)).toBeUndefined();
    }

    expect(WALK_ENDS.boards).toBeLessThan(WALK_ENDS.street);
  });
});
