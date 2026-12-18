import { readFile } from "node:fs/promises";
import { MeshoptEncoder } from "meshoptimizer";
import { http, HttpResponse } from "msw/http";
import { describe, expect, it } from "vitest";
import {
  answer,
  decodeTile,
  EXTRA_SIZE,
  type TileFrame,
} from "../../src/components/scene/buildings/decode";
import type { BuildingsManifest } from "../../src/components/scene/buildings/manifest";
import { VERTICAL_SCALE } from "../../src/components/scene/terrain/scale";
import { server } from "../msw";

// A building tile's file into world-space vertices, as the worker does it.

/** The finest level's tile with the most triangles, and where it is. */
async function largest() {
  const manifest: BuildingsManifest = JSON.parse(
    await readFile("public/buildings/manifest.json", "utf8")
  );

  const finest = manifest.levels.reduce((a, b) => (b.level > a.level ? b : a));
  const entry = finest.tiles.reduce((a, b) => (b[9] > a[9] ? b : a));
  const [x, y, minX, minZ, maxX, maxZ, , , , triangles, , lights] = entry;

  const frame: TileFrame = {
    minX,
    minZ,
    maxX,
    maxZ,
    encoding: manifest.encoding,
  };

  return {
    path: `public/buildings/${finest.level}/${x}/${y}.bin`,
    frame,
    triangles,
    lights,
  };
}

/** A file's bytes, in a buffer of their own. */
async function bytes(path: string) {
  return new Uint8Array(await readFile(path)).buffer;
}

describe("a building tile decoded", () => {
  it("drops dark light sprites but keeps lamps and the packed roof tone", async () => {
    await MeshoptEncoder.ready;

    // The occupancy hash leaves seed 1 dark and seed 2 lit.
    const lamp = 32768 + 1;
    const lit = 1024 + 2;

    const records = new Uint16Array(4 * 8);
    records.set([10, 20, 30, 40, 1024 + 1, 50, 60, 1]);
    records.set([11, 21, 31, 41, lamp, 51, 61, 0], 8);
    records.set([12, 22, 32, 42, 2, 0, 62, 1], 16);
    records.set([13, 23, 33, 43, lit, 53, 63, 1], 24);

    const stream = MeshoptEncoder.encodeVertexBuffer(
      new Uint8Array(records.buffer),
      4,
      16
    );

    const file = new ArrayBuffer(32 + stream.length);

    const header = new Uint32Array(file, 0, 8);
    header[0] = 0x33444c42;
    header[6] = 4;
    header[7] = stream.length;
    new Uint8Array(file, 32).set(stream);
    const range = { min: 0, range: 65535 };

    const { lights } = await decodeTile(file, {
      minX: 100,
      minZ: 200,
      maxX: 65635,
      maxZ: 65735,
      encoding: { ground: range, rel: range },
    });

    expect(lights!.position.byteLength + lights!.info.byteLength).toBe(40);
    expect(lights!.position).toEqual(
      new Float32Array([
        111,
        31 * VERTICAL_SCALE + 41,
        221,
        113,
        33 * VERTICAL_SCALE + 43,
        223,
      ])
    );
    expect(lights!.info).toEqual(
      new Uint16Array([lamp, 51, 61, 0, lit, 53, 63, 1])
    );
  });

  it("has its triangles' vertices in the world, inside the tile", async () => {
    const { path, frame, triangles } = await largest();
    const { data } = await decodeTile(await bytes(path), frame);

    expect(data).not.toBeNull();
    const { position, extra, index } = data!;
    const vertices = position.length / 3;

    expect(index).toHaveLength(triangles * 3);
    expect(extra).toHaveLength(vertices * EXTRA_SIZE);
    expect(Math.max(...index.subarray(0, 3000))).toBeLessThan(vertices);

    for (let v = 0; v < vertices; v++) {
      expect(position[v * 3]).toBeGreaterThanOrEqual(frame.minX - 0.01);
      expect(position[v * 3]).toBeLessThanOrEqual(frame.maxX + 0.01);
      expect(position[v * 3 + 2]).toBeGreaterThanOrEqual(frame.minZ - 0.01);
      expect(position[v * 3 + 2]).toBeLessThanOrEqual(frame.maxZ + 0.01);
    }
  });

  it("is the worker's answer, its arrays handed over", async () => {
    const { path, frame, lights } = await largest();
    const file = await bytes(path);

    server.use(
      http.get("https://tiles.test/7/tile.bin", () =>
        HttpResponse.arrayBuffer(file)
      )
    );

    const { message, transfer } = await answer({
      id: 7,
      url: "https://tiles.test/7/tile.bin",
      tile: frame,
      trace: true,
    });

    if ("error" in message) throw new Error(message.error);

    expect(message.id).toBe(7);
    const header = new Uint32Array(file, 0, 8);
    expect(message.times?.scratch).toBe(
      file.byteLength + header[1] * 12 + header[6] * 16
    );
    expect(message.data).not.toBeNull();
    expect(message.buildingCount).toBeGreaterThan(0);
    expect(message.buildingCount).toBeLessThan(
      message.data!.position.length / 3
    );
    expect(transfer).toContain(message.data!.position.buffer);
    expect(transfer).toContain(message.data!.index.buffer);
    expect(transfer).toHaveLength(lights > 0 ? 5 : 3);

    if (message.lights) {
      expect(transfer).toContain(message.lights.position.buffer);
      expect(transfer).toContain(message.lights.info.buffer);
    }
  });

  it("answers with the error where the tile can't be had", async () => {
    const { frame } = await largest();

    server.use(
      http.get(
        "https://tiles.test/7/missing.bin",
        () => new HttpResponse(null, { status: 404 })
      )
    );

    expect(
      await answer({
        id: 3,
        url: "https://tiles.test/7/missing.bin",
        tile: frame,
      })
    ).toEqual({ message: { id: 3, error: "Error: 404" }, transfer: [] });
  });
});
