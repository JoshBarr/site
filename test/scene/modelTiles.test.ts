import { readFileSync } from "node:fs";
import { brotliDecompressSync } from "node:zlib";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Box3, Frustum, Mesh, PerspectiveCamera, Vector3 } from "three/webgpu";
import { meshesIn } from "../../src/components/scene/assets/packed";
import {
  FINEST,
  type ModelPart,
  type ModelsManifest,
  PANES,
  ROOMS,
  SHELL,
  willDo,
} from "../../src/components/scene/buildings/models";
import {
  type ModelTile,
  ModelTiles,
  type ModelViews,
  type Shown,
  WHOLE_BELOW,
} from "../../src/components/scene/buildings/modelTiles";
import type { ModelData } from "../../src/components/scene/buildings/decode";
import { viewFrustum } from "../../src/components/scene/world/coverage";

const ROOT = "public/scenery/buildings/";

const manifest: ModelsManifest = JSON.parse(
  readFileSync(ROOT + "manifest.json", "utf8")
);

function load(file: string): ModelData {
  const bytes = new Uint8Array(brotliDecompressSync(readFileSync(ROOT + file)));
  const { meshes, metadata } = meshesIn<ModelPart[]>(bytes.buffer);

  return { meshes, parts: metadata };
}

const levelOf = (key: string) => Number(key.split("/", 1)[0]);

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

describe("the published tiles of hand-made buildings", () => {
  const tiles = Object.entries(manifest.tiles);

  /** Each part's triangles are of its own corners, and those are in its box. */
  function check(
    { meshes, parts }: ModelData,
    name: string,
    countOf: (part: ModelPart) => [number, number] | undefined
  ) {
    const mesh = meshes[name];
    let [first, corner] = [0, 0];

    for (const part of parts) {
      const [indices, corners] = countOf(part) ?? [0, 0];
      const [low, high] = part.bounds;

      for (let i = first; i < first + indices; i += 97) {
        const c = mesh.index[i];

        if (c < corner || c >= corner + corners)
          throw Error("Shared corner in " + name);

        for (let axis = 0; axis < 3; axis++) {
          const v = mesh.attributes.position[3 * c + axis];

          if (v < low[axis] - 0.02 || v > high[axis] + 0.02)
            throw Error(`Outside its bounds in ${name}: ${v}`);
        }
      }

      first += indices;
      corner += corners;
    }

    expect([first, corner]).toEqual([
      mesh?.index.length ?? 0,
      mesh?.corners ?? 0,
    ]);

    return first / 3;
  }

  it("have every building once in each mesh, and no more", () => {
    const totals: Record<string, number> = {};
    const buildings: Record<string, number> = {};

    for (const [key, entry] of tiles) {
      const level = levelOf(key);
      const base = load(key + ".bin");
      buildings[level] = (buildings[level] ?? 0) + base.parts.length;

      const add = (name: string, count: number) =>
        (totals[`${level} ${name}`] =
          (totals[`${level} ${name}`] ?? 0) + count);

      add(
        SHELL,
        check(base, SHELL, ({ shell }) => shell)
      );
      add(
        PANES,
        check(base, PANES, ({ panes }) => panes)
      );
      expect(!!entry.closeUp).toBe(base.parts.some(({ whole }) => whole));

      if (!entry.closeUp) continue;
      const { meshes } = load(key + ".close.bin");
      const near = { meshes, parts: base.parts };

      for (const name of [SHELL, ROOMS, PANES] as const)
        add(
          "whole " + name,
          check(near, name, ({ whole }) => whole?.[name])
        );
    }

    // The same buildings at each level: the last leaves out the umbrellas.
    expect(buildings[6]).toBeGreaterThan(900);
    expect(buildings[5]).toBeGreaterThan(550);
    // They're all in view from the hills, so the last level is what counts.
    expect(totals["7 shell"]).toBeLessThan(0.6 * totals["7 whole shell"]);
    expect(totals["6 shell"]).toBeLessThan(0.5 * totals["7 shell"]);
    expect(totals["5 shell"]).toBeLessThan(0.8 * totals["6 shell"]);
    // Panes in line are one, and there's little to leave out after that.
    expect(totals["6 panes"]).toBeLessThan(totals["7 panes"]);
    // Rooms are only for close up.
    expect(totals["7 whole rooms"]).toBeGreaterThan(300_000);
  });
});

/** An object's draws this frame, in the order they're made. */
function draws({ geometry, visible }: Mesh) {
  if (!visible) return [];
  const { indirect, indirectOffset } = geometry;
  const args = indirect!.array;

  return [indirectOffset].flat().map((at) => ({
    count: args[at / 4],
    first: args[at / 4 + 2],
    corner: args[at / 4 + 3],
  }));
}

describe("model tiles", () => {
  // The finest tile with the most buildings that have rooms.
  const [key] = Object.entries(manifest.tiles)
    .filter(([key, { closeUp }]) => levelOf(key) === 7 && closeUp)
    .map(([key]) => [key, load(key + ".bin")] as const)
    .reduce((a, b) => {
      const roomy = ({ parts }: ModelData) =>
        parts.filter(({ whole }) => whole?.rooms[0]).length;

      return roomy(b[1]) > roomy(a[1]) ? b : a;
    });

  const { parts } = load(key + ".bin");
  const place = new Vector3(1000, 0, -2000);

  const boxes = parts.map(
    ({ bounds: [low, high] }) =>
      new Box3(new Vector3(...low).add(place), new Vector3(...high).add(place))
  );

  // One with rooms to see into, and room to stand off from it.
  const one = parts.findIndex(({ open, whole }) => open && whole?.rooms[0]);
  const all: Shown = { main: true, near: true, mid: true, mirror: true };
  const everywhere = new Frustum();

  for (const plane of everywhere.planes) plane.constant = Infinity;

  const views: ModelViews = {
    main: everywhere,
    near: everywhere,
    mid: everywhere,
    mirror: everywhere,
  };

  afterEach(() => vi.restoreAllMocks());

  const [, tileX, tileY] = key.split("/").map(Number);
  const aboveKey = `${FINEST - 1}/${tileX >> 1}/${tileY >> 1}`;
  const size = manifest.rootSize / 2 ** FINEST;

  function setUp({ multiDraw = true, mirrored = true } = {}) {
    const changed = vi.fn();
    const tiles = new ModelTiles({ multiDraw, mirrored, changed });
    const fetch = vi.fn(async () => load(key + ".close.bin").meshes);

    /** The tile it's a quarter of, once there's any. */
    let above: ModelTile | undefined;

    const tile = tiles.add(load(key + ".bin"), {
      level: FINEST,
      x: place.x,
      z: place.z,
      above: () => above,
      fetch,
    });

    /** Loads that, but doesn't show it. */
    const addAbove = () => {
      above = tiles.add(load(aboveKey + ".bin"), {
        level: FINEST - 1,
        x: place.x - (tileX % 2) * size,
        z: place.z - (tileY % 2) * size,
      });

      return above;
    };

    /** What's drawn by material and layer: how many draws, and triangles. */
    const drawn = () => {
      const counts: Record<string, [draws: number, triangles: number]> = {};

      for (const pool of tiles.object.children)
        for (const mesh of pool.children) {
          if (!(mesh instanceof Mesh) || !mesh.visible) continue;

          if (!pool.name) continue;
          const { geometry } = mesh;

          const list = geometry.indirect ? draws(mesh) : geometry.groups;
          const { transparent } = [mesh.material].flat()[0];

          const name =
            pool.name.split(" ")[1] +
            (transparent ? " clear " : " ") +
            Math.log2(mesh.layers.mask);

          const [n, t] = counts[name] ?? [0, 0];
          counts[name] = [
            n + list.length,
            t + sum(list.map(({ count }) => count)) / 3,
          ];
        }

      return counts;
    };

    /** A frame seen from `eye`, a pixel's angle being `angle`. */
    const frame = (eye: Vector3, angle: number, shown = all, own = views) => {
      tiles.show(tile, shown);
      tiles.update(eye, angle, own);

      return drawn();
    };

    return { tiles, tile, changed, fetch, frame, addAbove };
  }

  const shellOf = (list: ModelPart[]) =>
    sum(list.map(({ shell }) => shell[0])) / 3;

  it("aren't drawn till they're all in, then as one draw", () => {
    const { tiles, tile, frame } = setUp();
    const far = new Vector3(place.x, 1500, place.z);
    expect(frame(far, 0.001)).toEqual({});
    let sent = 0;

    for (let n; (n = tiles.fill(tile, 100_000));) sent += n;
    expect(sent).toBeGreaterThan(100_000);
    tiles.place(tile);

    const drawn = frame(far, 0.001);
    const standing = parts.filter(({ limit }) => limit > 2);
    expect(drawn["buildings 0"][1]).toBe(shellOf(standing));
    // Next to each other in the mesh, but for umbrellas gone from between.
    expect(drawn["buildings 0"][0]).toBeLessThan(standing.length / 3);
    // Solid panes, in every view the same.
    expect(drawn["panes clear 0"]).toBeUndefined();
    const { "buildings 0": main, "panes 0": panes, ...others } = drawn;
    expect(Object.keys(others)).toHaveLength(6);

    for (const [name, count] of Object.entries(others))
      expect(count).toEqual(name.startsWith("panes") ? panes : main);

    // Not shown again, it's gone.
    tiles.update(far, 0.001, views);
    expect(frame(far, 0.001, { ...all, main: false })["buildings 0"]).toBe(
      undefined
    );
    tiles.dispose();
  });

  it("are drawn plainer from afar, by the tile above once that's in", () => {
    const { tiles, tile, frame, addAbove } = setUp();
    tiles.place(tile);
    const [eye, angle] = [new Vector3(place.x, 1500, place.z), 0.001];
    const own = frame(eye, angle);
    const above = addAbove();
    expect(frame(eye, angle)).toEqual(own);
    tiles.place(above);

    // The same buildings, each as the tile above has it.
    const list = load(aboveKey + ".bin").parts;

    const plain = parts
      .filter(({ limit }) => limit > 2)
      .map((part) => {
        // Glass walls of the city's own are only in the finest tiles.
        if (part.above === undefined) return part;
        const same = list[part.above];

        const width = (axis: number) => (from: ModelPart) =>
          from.bounds[1][axis] - from.bounds[0][axis];

        for (const axis of [0, 1, 2])
          expect(width(axis)(same)).toBeCloseTo(width(axis)(part), 1);

        return same;
      });

    expect(plain.filter((part) => list.includes(part)).length).toBeGreaterThan(
      plain.length / 2
    );

    const drawn = frame(eye, angle);
    expect(drawn["buildings 0"][1]).toBe(shellOf(plain));
    expect(shellOf(plain)).toBeLessThan(0.6 * own["buildings 0"][1]);
    expect(drawn["panes 0"][1]).toBe(
      sum(plain.map(({ panes }) => panes[0])) / 3
    );
    // They're together there too.
    expect(drawn["buildings 0"][0]).toBeLessThan(plain.length / 3);

    // From nearer, or with that gone, they're as they were.
    const near = 0.0005;
    expect(near * 1700).toBeLessThan(willDo(FINEST - 1));
    expect(frame(eye, near)["buildings 0"][1]).toBe(shellOf(parts));
    tiles.remove(above);
    expect(frame(eye, angle)).toEqual(own);
    tiles.dispose();
  });

  it("let you see into their rooms from close to, once those are in", async () => {
    const { tiles, tile, changed, fetch, frame } = setUp();
    tiles.place(tile);
    const angle = 0.001;
    const eye = boxes[one].getCenter(new Vector3());
    eye.z = boxes[one].max.z + 5;

    // Nothing's missing till then.
    const before = frame(eye, angle);
    expect(fetch).toHaveBeenCalledOnce();
    expect(tiles.pending).toBe(1);
    expect(before["buildings 0"][1]).toBe(shellOf(parts));
    expect(before["panes clear 0"]).toBeUndefined();
    await vi.waitFor(() => expect(tiles.pending).toBe(0));

    frame(eye, angle);
    // Nothing's draining the queue, so they've gone straight in.
    expect(changed).toHaveBeenCalled();
    const drawn = frame(eye, angle);
    expect(fetch).toHaveBeenCalledOnce();
    expect(drawn["buildings 0"][1]).toBeGreaterThan(before["buildings 0"][1]);
    expect(drawn["panes clear 0"][1]).toBeGreaterThan(0);

    // The sun shines in too, but the sea and the far map see closed panes.
    const rooms = (view: number) =>
      drawn["buildings 0"][1] - (drawn["buildings " + view]?.[1] ?? 0);

    expect(drawn["panes 0"]?.[1] ?? 0).toBeLessThan(before["panes 0"][1]);

    const layers = Object.keys(before)
      .filter((name) => name.startsWith("buildings"))
      .map((name) => Number(name.split(" ")[1]));

    expect(layers.filter((view) => rooms(view) === 0)).toHaveLength(2);
    expect(layers.filter((view) => rooms(view) > 0)).toHaveLength(2);

    // From far enough off they're let go of, and the panes are solid again.
    const far = new Vector3(eye.x, (WHOLE_BELOW * 3) / angle + 500, eye.z);
    const last = frame(far, angle);
    expect(last["panes clear 0"]).toBeUndefined();
    expect(frame(eye, angle)).toEqual(before);
    expect(fetch).toHaveBeenCalledTimes(2);
    tiles.dispose();
  });

  it("carry on with solid panes if the file for up close can't be had", async () => {
    const warned = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { tiles, tile, fetch, frame } = setUp();
    fetch.mockRejectedValue(Error("404"));
    tiles.place(tile);
    const eye = boxes[one].getCenter(new Vector3());
    const before = frame(eye, 0.001);
    await vi.waitFor(() => expect(warned).toHaveBeenCalledOnce());
    expect(frame(eye, 0.001)).toEqual(before);
    expect(fetch).toHaveBeenCalledOnce();
    expect(tiles.pending).toBe(0);
    tiles.dispose();
  });

  it("leave out what's out of each view", () => {
    const { tiles, tile, frame } = setUp({ mirrored: false });
    tiles.place(tile);
    const camera = new PerspectiveCamera(5, 1, 0.1, 1e4);
    const middle = boxes[one].getCenter(new Vector3());
    camera.position.copy(middle).add(new Vector3(0, 900, 1));
    camera.lookAt(middle);
    camera.updateMatrixWorld();
    const main = viewFrustum()(camera);

    const drawn = frame(camera.position, 0.001, all, {
      ...views,
      main,
      mid: null,
    });

    const seen = parts.filter((_, i) => main.intersectsBox(boxes[i]));
    expect(seen.length).toBeLessThan(parts.length);
    expect(drawn["buildings 0"][1]).toBe(shellOf(seen));
    // Only it and the near map: there's no mirror.
    expect(
      Object.keys(drawn).filter((name) => name.startsWith("buildings"))
    ).toHaveLength(2);
    tiles.dispose();
  });

  it("draw the same without indirect draws", async () => {
    const [with_, without] = [true, false].map((multiDraw) =>
      setUp({ multiDraw })
    );

    const eye = boxes[one].getCenter(new Vector3());

    const [a, b] = await Promise.all(
      [with_, without].map(async ({ tiles, tile, frame }) => {
        tiles.place(tile);
        frame(eye, 0.001);
        await vi.waitFor(() => expect(tiles.pending).toBe(0));
        frame(eye, 0.001);

        return frame(eye, 0.001);
      })
    );

    expect(a["panes clear 0"][1]).toBeGreaterThan(0);
    expect(b).toEqual(a);

    without.tiles.remove(without.tile);
    expect(without.frame(eye, 0.001)).toEqual({});
    with_.tiles.dispose();
    without.tiles.dispose();
  });

  it("forget what was on its way for a tile that's gone", async () => {
    const { tiles, tile, frame } = setUp();
    tiles.place(tile);
    frame(boxes[one].min, 0.001);
    tiles.remove(tile);
    await vi.waitFor(() => expect(tiles.pending).toBe(0));
    expect(tile.closeUp).toBe("none");
    expect(frame(boxes[one].min, 0.001)).toEqual({});
    tiles.dispose();
  });
});
