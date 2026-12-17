import { Box3, Frustum, OrthographicCamera, Vector3 } from "three/webgpu";
import { expect, it } from "vitest";
import { clearRoads } from "../../src/components/scene/trees/manifest";
import {
  drawPatches,
  patchCapacity,
  patchTrees,
} from "../../src/components/scene/trees/patches";
import { treeCasters } from "../../src/components/scene/trees/views";
import { viewFrustum } from "../../src/components/scene/world/coverage";

const tile = {
  key: "32/32",
  x: 32,
  y: 32,
  minX: 0,
  minZ: 0,
  size: 1024,
  count: 4096,
  minGround: 0,
  maxGround: 255,
  maxHeight: 24,
};

const encoding = {
  ground: { offset: 8, scale: 4 },
  heightStep: 0.25,
  radiusStep: 0.1,
  kindBits: 4,
};

// Interleave the sixteen cells. Include the last encodable coordinate
// and the species bits so a height bound cannot silently include them.
function records(start: number, count: number) {
  const data = new Uint16Array(count * 4);

  for (let i = 0; i < count; i++) {
    const id = i + start;
    data[i * 4] = id === 4095 ? 65535 : (id % 4) * 16384 + 8192;
    data[i * 4 + 1] = ((id >> 2) % 4) * 16384 + 8192;
    data[i * 4 + 2] = (id % 16) * 4096 + 32 + Math.floor(id / 16);
    data[i * 4 + 3] = (48 << 8) | 30;
  }

  return data;
}

function frustum(left: number, right: number) {
  const camera = new OrthographicCamera(left, right, 500, -500, 1, 3000);
  camera.position.z = 1500;
  camera.updateMatrixWorld();

  return viewFrustum()(camera);
}

const full = frustum(-200, 1200);

function view(camera: Frustum = full, near: Frustum = full) {
  return {
    camera,
    near,
    eye: new Vector3(550, 55, 1300),
    sun: new Vector3(-1, 0.1, 0),
    horizon: null,
  };
}

it("keeps sparse prefixes as one run and stably groups larger bands after exclusions", () => {
  expect(patchTrees(tile, encoding, records(0, 512), 2)).toBeUndefined();
  expect(patchCapacity(512, 2)).toBe(1);

  const first = records(0, 1536);
  const early = clearRoads(first, 0, [7, 394, 1553]);
  const later = clearRoads(records(1536, 2560), 1536, [7, 394, 1553]);
  const all = patchTrees(tile, encoding, later, 4, early)!;
  const original = clearRoads(records(0, 4096), 0, [7, 394, 1553]);
  const once = patchTrees(tile, encoding, original, 4)!;
  const { order, cells } = all.patches;
  expect(cells).toHaveLength(patchCapacity(tile.count, 4));
  expect(all.data).toEqual(once.data);
  expect(order).toEqual(once.patches.order);
  expect(order.length).toBe(4093);
  expect(new Set(order).size).toBe(order.length);

  for (const { first, end, box } of cells) {
    expect(box.max.y).toBeLessThan(200);

    for (let i = first; i < end; i++) {
      const n = order[i];

      if (i > first && n <= order[i - 1]) throw new Error("rank reversed");

      for (let k = 0; k < 4; k++) {
        if (all.data[i * 4 + k] !== original[n * 4 + k])
          throw new Error("moved a tree");
      }
    }
  }

  expect(cells.at(-1)!.box.max.x).toBeGreaterThan(1024);
});

it.each([2, 4] as const)(
  "reconstructs the two prefixes at arbitrary cuts with %i cells per side",
  (side) => {
    const { patches } = patchTrees(tile, encoding, records(0, 4096), side)!;

    for (const [camera, near] of [
      [0, 17],
      [117, 0],
      [1234, 321],
      [4096, 4096],
    ]) {
      const selected: number[] = [];
      const casters: number[] = [];

      const visible = drawPatches(
        patches,
        view(),
        camera,
        near,
        (_, start, n, m) => {
          selected.push(...patches.order.subarray(start, start + n));
          casters.push(...patches.order.subarray(start, start + m));
        }
      );

      expect(visible).toBe(camera);
      expect(selected.sort((a, b) => a - b)).toEqual(
        Array.from({ length: camera }, (_, i) => i)
      );
      expect(casters.sort((a, b) => a - b)).toEqual(
        Array.from({ length: near }, (_, i) => i)
      );
    }
  }
);

it("culls each view independently and keeps an offscreen patch casting across a ridge", () => {
  const { patches } = patchTrees(tile, encoding, records(0, 4096), 4)!;
  const bounds = patches.cells.map((p) => p.box.clone());
  const scene = view(frustum(310, 470), frustum(0, 225));
  const selected = new Set<number>();
  const casters = new Set<number>();

  const visible = drawPatches(patches, scene, 4096, 4096, (index, _, n, m) => {
    if (n) selected.add(index);

    if (m) casters.add(index);
  });

  expect(visible).toBe(1024);
  expect([...selected]).toEqual([1, 5, 9, 13]);
  expect([...casters]).toEqual([0, 4, 8, 12]);
  const previous = patches.shadowMask;
  const tracker = treeCasters();
  tracker.add(tile, 4, previous);
  expect(tracker.changed()).toBe(true);
  scene.sun.x = 1;
  const horizon = { hidesBox: (box: Box3) => box.min.z > 500 };
  expect(
    drawPatches(patches, { ...scene, horizon }, 4096, 4096, () => {})
  ).toBe(512);
  expect(patches.shadowMask).toBe(0);
  tracker.add(tile, 4, 1 << 5);
  expect(tracker.changed()).toBe(true);
  expect(patches.cells.map((p) => p.box)).toEqual(bounds);
});

it("never uses a camera horizon to drop a light-space caster", () => {
  const { patches } = patchTrees(tile, encoding, records(0, 1024), 4)!;
  const scene = { ...view(), horizon: { hidesBox: () => true } };
  const camera = drawPatches(patches, scene, 1024, 1024, () => {});
  expect(camera).toBe(0);
  expect(patches.shadowMask).toBe(65535);
});
