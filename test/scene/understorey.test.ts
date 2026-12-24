import { gunzipSync } from "node:zlib";
import { InstancedMesh, Matrix4, Mesh, Texture, Vector3 } from "three/webgpu";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  frameBaker,
  FRAMES,
  TREE_ATLAS,
} from "../../src/components/scene/trees/impostor";
import {
  kinds,
  packShrubs,
  PooledShrubs,
} from "../../src/components/scene/trees/shrubBatch";
import { resolvePlant } from "../../scripts/cities/wellington/understorey";
import { undergrowth } from "../../src/components/scene/trees/understorey";
import { shrubs } from "../../src/components/scene/vegetation/shrubs";
import {
  TREE_FERNS,
  undergrowth as clumps,
} from "../../src/components/scene/vegetation/undergrowth";

/** Every cell of a 64-cell square of one kind of bush. */
const patch = (cell: number) =>
  Array.from({ length: 64 * 64 }, (_, i) =>
    undergrowth(
      resolvePlant(cell, 5_000 + (i % 64), 9_000 + Math.floor(i / 64)),
      5_000 + (i % 64),
      9_000 + Math.floor(i / 64)
    )
  );

describe("the bush floor", () => {
  it("keeps a single leaf's light and the whole texel's coverage", () => {
    // Frame (0, 0) looks along x. Two contrasting leaves each cover one
    // of its four samples, leaving the top half of the texel clear.
    const data = new Uint8Array(FRAMES ** 2 * 4);

    const bake = frameBaker(data, {
      ...TREE_ATLAS,
      frameSize: 1,
      samples: 2,
      columns: 1,
      rows: 1,
      albedoScale: 1,
      depths: true,
    });

    const leaf = (z: number) => [0, 0, z - 0.2, 0, 0, z + 0.2, 0, 0.5, z];
    bake(
      {
        at: new Float32Array([...leaf(-0.25), ...leaf(0.25)]),
        paint: new Float32Array(18).fill(0.25, 0, 9).fill(0.75, 9),
        facing: new Float32Array(
          Array(3)
            .fill([1, 0, 0])
            .concat(Array(3).fill([-1, 0, 0]))
            .flat()
        ),
        index: new Uint32Array([0, 1, 2, 3, 4, 5]),
        skin: new Float32Array(),
        solid: 0,
      },
      0.5,
      0
    );
    expect([...data.subarray(0, 4)]).toEqual([32, 128, 64, 128]);
  });

  it("puts nothing where there's no bush", () => {
    expect(undergrowth(0, 10, 20)).toBeNull();
  });

  it("fills every cell of bush, the same way each time", () => {
    for (let bush = 0; bush < 4; bush++)
      for (let level = 1; level < 4; level++) {
        const cell = (bush << 2) | level;
        const plants = patch(cell);
        expect(patch(cell)).toEqual(plants);

        const odd = plants.filter(
          (p) =>
            !p ||
            Math.min(p.x, p.z) < 0 ||
            Math.max(p.x, p.z) >= 1 ||
            // Half a cell's diagonal: it has to reach its neighbours.
            p.radius < 2.83 ||
            p.height < 0.5 ||
            p.height > 5 ||
            p.shaded !== (level === 1) ||
            kinds[p.kind] !== clumps[p.kind - shrubs.length]
        );

        expect(odd).toEqual([]);
      }
  });

  it("grows tree ferns through native bush, and few in kānuka", () => {
    const ferns = (cell: number) =>
      patch(cell).filter((p) => p!.kind === shrubs.length + TREE_FERNS).length /
      64 ** 2;

    expect(ferns(3)).toBeGreaterThan(0.2);
    expect(ferns((1 << 2) | 3)).toBeLessThan(0.15);
  });

  it("lies along the slope in the mesh and the card alike", () => {
    const sheet = new Texture();
    const dropped = vi.fn();
    sheet.addEventListener("dispose", dropped);

    const pool = new PooledShrubs(
      true,
      gunzipSync(readFileSync("public/trees/shrubs/atlas.bin")),
      sheet
    );

    const kind = shrubs.length;

    const clump = {
      x: 0,
      y: 5,
      z: 0,
      width: 1.5,
      height: 1,
      turn: 0.8,
      tone: 1,
      lean: [0.5, -0.25] as const,
      reach: 900,
    };

    pool.draw(
      packShrubs(kind, [clump, { ...clump, x: 200 }]),
      2,
      new Vector3(),
      0.001,
      true
    );
    pool.end();
    const [mesh, card, shadow] = pool.object.children[kind].children;

    if (
      !(
        mesh instanceof InstancedMesh &&
        card instanceof Mesh &&
        shadow instanceof Mesh
      )
    )
      throw Error("missing passes");
    expect([mesh.count, card.geometry.instanceCount]).toEqual([1, 1]);
    // One raised centre for the camera, a plain quad for the shadow.
    const corners = card.geometry.getAttribute("corner");
    expect(corners.count).toBe(5);
    expect([corners.getX(4), corners.getY(4)]).toEqual([0, 0]);
    expect(card.geometry.index?.count).toBe(12);
    expect(shadow.geometry.index?.count).toBe(6);
    expect(card.material.depthNode).toBeNull();
    const matrix = new Matrix4();
    mesh.getMatrixAt(0, matrix);

    // Any point rises with the slope under it, and a stem stays upright.
    for (const [x, y, z] of [
      [2, 0, 0],
      [0, 0, 3],
      [-1, 2, 1],
    ]) {
      const p = new Vector3(x, y, z).applyMatrix4(matrix);
      expect(p.y).toBeCloseTo(5 + y + p.x * 0.5 - p.z * 0.25, 5);
    }

    const lean = card.geometry.getAttribute("lean");
    expect([lean.getX(0), lean.getY(0)]).toEqual([0.5, -0.25]);
    expect(shadow.geometry.getAttribute("lean")).toBe(lean);
    pool.dispose();
    // Four kinds share it, and the next pool may want it too.
    expect(dropped).not.toHaveBeenCalled();
  });
});
