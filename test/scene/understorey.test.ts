import {
  Color,
  InstancedMesh,
  Matrix4,
  Mesh,
  Quaternion,
  Texture,
  Vector3,
} from "three/webgpu";
import { describe, expect, it, vi } from "vitest";
import {
  frameBaker,
  FRAMES,
  TREE_ATLAS,
} from "../../src/components/scene/trees/impostor";
import {
  kinds,
  packShrubs,
  PooledPlants,
  shrubBatches,
} from "../../src/components/scene/trees/shrubBatch";
import { resolvePlant } from "../../scripts/cities/wellington/understorey";
import { plantChunk } from "../../src/components/scene/trees/plantTile";
import { SHRUBS_DESKTOP } from "../../src/components/scene/trees/Shrubs";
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
      crisp: true,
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

  it("lights the side of a leaf that's seen, for a mesh that does", () => {
    const toward = (facing: number[], bothSides: boolean) => {
      const data = new Uint8Array(FRAMES ** 2 * 4);

      // Frame (0, 0) is seen from -x.
      frameBaker(data, {
        ...TREE_ATLAS,
        frameSize: 1,
        samples: 1,
        columns: 1,
        rows: 1,
        albedoScale: 1,
        bothSides,
      })(
        {
          at: new Float32Array([0, 0, -2, 0, 0, 2, 0, 3, 0]),
          paint: new Float32Array(9).fill(0.5),
          facing: new Float32Array([facing, facing, facing].flat()),
          index: new Uint32Array([0, 1, 2]),
          skin: new Float32Array(),
          solid: 0,
        },
        0.5,
        0
      );

      return data[1] / 127.5 - 1;
    };

    // Its back is to us, so its other side's what we see.
    expect(toward([0.8, -0.6, 0], true)).toBeCloseTo(-0.8, 1);
    expect(toward([0.8, -0.6, 0], false)).toBeCloseTo(0.8, 1);
    expect(toward([-0.8, 0.6, 0], true)).toBeCloseTo(-0.8, 1);
    // Facing us and down: as near as a frame can hold is level.
    expect(toward([-0.8, -0.6, 0], true)).toBeCloseTo(-1, 1);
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

  it("stands every clump upright, and up to the eye as it nears", () => {
    const sheet = new Texture();
    const dropped = vi.fn();
    sheet.addEventListener("dispose", dropped);

    const pool = new PooledPlants(true, shrubBatches(new Texture(), sheet));

    for (const kind of clumps.keys()) {
      const clump = {
        x: 0,
        y: 5,
        z: 0,
        width: 1.5,
        height: 1.2,
        turn: 0.8,
        tone: 0.9,
        reach: 900,
      };

      const row = [10, 50, 200, 210].map((x) => ({ ...clump, x }));
      pool.draw(
        packShrubs(shrubs.length + kind, row),
        row.length,
        new Vector3(0, 5, 0),
        0.001,
        true
      );
      pool.end();

      const [close, middle, card, shadow] =
        pool.object.children[shrubs.length + kind].children;

      if (
        !(
          close instanceof InstancedMesh &&
          middle instanceof InstancedMesh &&
          card instanceof Mesh &&
          shadow instanceof Mesh
        )
      )
        throw Error("missing passes");

      // Each is drawn once: whole, thinned out, then as pictures.
      expect([
        close.count,
        middle.count,
        card.geometry.instanceCount,
        shadow.geometry.instanceCount,
      ]).toEqual([1, 1, 2, 2]);

      const triangles = ({ geometry }: Mesh) =>
        (geometry.index ?? geometry.getAttribute("position")).count / 3;

      expect(triangles(middle)).toBeLessThan(triangles(close) / 2);
      expect(triangles(card)).toBe(2);

      // Turned and sized as the pose says, and never tipped or skewed.
      for (const [mesh, x] of [
        [close, 10],
        [middle, 50],
      ] as const) {
        const matrix = new Matrix4();
        const colour = new Color();
        mesh.getMatrixAt(0, matrix);
        mesh.getColorAt(0, colour);

        const posed = new Matrix4().compose(
          new Vector3(x, 5, 0),
          new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.8),
          new Vector3(1.5, 1.2, 1.5)
        );

        for (const [i, v] of posed.elements.entries())
          expect(matrix.elements[i]).toBeCloseTo(v, 5);
        expect(colour.r).toBeCloseTo(0.9, 5);
      }
    }

    pool.dispose();
    // The kinds all share it, and the next pool may want it too.
    expect(dropped).not.toHaveBeenCalled();
  });

  it("keeps each clump's thinner model within the shape of the whole", () => {
    for (const species of clumps) {
      const [whole, thin] = [species.geometry(), species.mid!()].map((g) => {
        g.computeBoundingBox();

        return g.boundingBox!;
      });

      // So nothing much sticks out or shrinks where one takes over.
      for (const axis of ["x", "y", "z"] as const) {
        const size = whole.max[axis] - whole.min[axis];
        expect(thin.max[axis] - thin.min[axis]).toBeGreaterThan(size * 0.8);
        expect(thin.max[axis] - thin.min[axis]).toBeLessThan(size * 1.25);
      }
    }
  });

  it("grows taller on a bank, where its cell is a step up the hill", () => {
    const planted = new Uint8Array(2 * 256 * 256);
    planted.fill((TREE_FERNS << 2) | 3, 256 * 256);

    const heights = (slope: number) => {
      const { patches } = plantChunk(planted.buffer, 0, 0, SHRUBS_DESKTOP, {
        heightAt: (x: number) => 50 + x * slope,
      });

      return patches[0].shapes.filter((_, i) => i % 4 === 0).toSorted();
    };

    const [flat, bank, cliff] = [0, 0.8, 9].map(heights);
    expect(bank.every((h, i) => h > flat[i] * 1.3)).toBe(true);
    // A cliff's clumps stop growing before they're trees.
    expect(cliff.every((h, i) => h < flat[i] * 2)).toBe(true);
  });
});
