import { brotliDecompressSync } from "node:zlib";
import { MeshoptEncoder } from "meshoptimizer";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import {
  BufferAttribute,
  BufferGeometry,
  Float32BufferAttribute,
  Frustum,
  MeshBasicNodeMaterial,
  Vector3,
} from "three/webgpu";
import { expect, it, vi } from "vitest";
import { encodePack } from "../../scripts/models/pack";
import { encodeRoadAttribute } from "../../scripts/traffic/roadPack";
import { readPack } from "../../src/components/scene/assets/modelPack";
import { GeometryPool } from "../../src/components/scene/geometryPool";
import { HighwayTiles } from "../../src/components/scene/traffic/highwayTiles";
import { decodeRoadAttribute } from "../../src/components/scene/traffic/roadPack";
import { Asphalt } from "../../src/components/scene/traffic/surface";

function pavement() {
  const shape = new BufferGeometry();
  shape.setAttribute(
    "position",
    new Float32BufferAttribute(
      [-14.1, 2.0115, -13, -14.1, 2.0115, 14, 15, 2.0115, -13, 15, 2.0115, 14],
      3
    )
  );
  shape.setAttribute(
    "mark",
    new Float32BufferAttribute(
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16],
      4
    )
  );
  shape.setIndex([0, 1, 2, 1, 3, 2, 0, 1, 3]);
  shape.setDrawRange(0, 6);
  shape.computeVertexNormals();

  return shape;
}

it("keeps street draw ranges, tyre contact and off-grid bridge positions through compression", async () => {
  await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
  const road = pavement();
  const pier = pavement();
  pier.getAttribute("position").setX(0, Math.PI);
  pier.setIndex(new BufferAttribute(Uint32Array.from(pier.index!.array), 1));
  pier.computeVertexNormals();

  const packed = encodePack(
    { road, pier },
    Asphalt.index(road),
    encodeRoadAttribute
  );

  const bytes = new Uint8Array(brotliDecompressSync(packed)).buffer;

  const pack = readPack<ReturnType<typeof Asphalt.index>>(
    bytes,
    decodeRoadAttribute
  );

  for (const [id, original] of Object.entries({ road, pier })) {
    const decoded = pack.geometry(id);
    expect(decoded.index!.array).toEqual(original.index!.array);

    for (const name of ["mark", "position"])
      expect(decoded.getAttribute(name).array).toEqual(
        original.getAttribute(name).array
      );
    const normals = original.getAttribute("normal").array;
    decoded
      .getAttribute("normal")
      .array.forEach((v, i) =>
        expect(Math.abs(v - normals[i])).toBeLessThan(0.00025)
      );
  }

  const surface = new Asphalt();
  const mesh = pack.geometry("road");
  surface.add(mesh, pack.metadata);

  for (const [x, z] of [
    [-13, -12],
    [13, 13],
    [0, 0],
  ])
    expect(surface.height(x, z, 0)).toBeCloseTo(2.0115);
  mesh.dispose();
  expect(surface.height(-13, -12, 0)).toBe(0);
});

it("streams highway pages on approach, including shadow-only decks, and evicts them on departure", async () => {
  const material = new MeshBasicNodeMaterial();

  const pool = new GeometryPool(
    material,
    { position: 3 },
    [{ layer: 0 }, { layer: 1, castShadow: true }],
    false,
    "roads"
  );

  const tiles = new HighwayTiles(
    pool,
    [
      {
        key: "near",
        bounds: [
          [-15, 0, -15],
          [15, 4, 15],
        ],
        ground: true,
        decks: false,
      },
      {
        key: "shadow",
        bounds: [
          [4000, 0, 0],
          [4020, 4, 20],
        ],
        ground: false,
        decks: true,
      },
      {
        key: "distant",
        bounds: [
          [16000, 0, 0],
          [16020, 4, 20],
        ],
        ground: true,
        decks: false,
      },
    ],
    "/example/"
  );

  const view = new Frustum(),
    shadow = new Frustum(),
    eye = new Vector3();

  vi.spyOn(view, "intersectsBox").mockImplementation((box) => box.min.x < 2000);
  vi.spyOn(shadow, "intersectsBox").mockReturnValue(true);
  const deck = pavement().translate(4000, 0, 0);
  const data = encodePack({ ground: pavement(), decks: deck }, null);

  const get = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(
      async () => new Response(new Uint8Array(brotliDecompressSync(data)))
    );

  try {
    await vi.waitFor(() => {
      tiles.update(eye, view, shadow, null);
      expect(pool.object.children).toHaveLength(2);
    });
    expect(get.mock.calls.map(([url]) => url)).toEqual([
      "/example/near.bin",
      "/example/shadow.bin",
    ]);
    tiles.update(eye.set(-30000, 0, 0), view, shadow, null);
    expect(pool.object.children).toHaveLength(0);
    tiles.update(eye.set(0, 0, 0), view, shadow, null);
    const signal = get.mock.calls[2][1]!.signal!;
    expect(signal.aborted).toBe(false);
    tiles.dispose();
    expect(signal.aborted).toBe(true);
  } finally {
    get.mockRestore();
    tiles.dispose();
    pool.dispose();
    material.dispose();
  }
});

it("moves the bridge barrier off the asphalt without changing wheel contact", async () => {
  const { buildStreets } =
    await import("../../src/components/scene/traffic/streets");

  const surface = new Asphalt();

  const road = {
    deck: true,
    paint: true,
    rows: [
      0, 0, 0, -45, 3000, 3000, 3000, 0, 1, 50, 0, 0, -45, 2900, 2900, 2900, 50,
      1,
    ],
  };

  const sample = (pilotWalks: boolean) => {
    const { geometry } = buildStreets({
      roads: [{ ...road, pilotWalks }],
      tracks: [],
      corners: [],
    });

    geometry.computeBoundingBox();
    surface.add(geometry);
    const y = surface.height(2.5, 0, 34);
    const top = geometry.boundingBox!.max.y;
    geometry.dispose();

    return { y, top };
  };

  const original = sample(false);
  const fitted = sample(true);
  expect(original.top - fitted.top).toBeCloseTo(0.8);
  expect(fitted.y).toBeCloseTo(29.5 * 1.15 + 0.19);
  expect(fitted.y).toBe(original.y);
});
