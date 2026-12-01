import { readFile } from "node:fs/promises";
import { http, HttpResponse } from "msw/http";
import { describe, expect, it } from "vitest";
import {
  answer,
  decodeTile,
  EXTRA_SIZE,
  type TileFrame,
} from "../../src/components/scene/buildings/decode";
import type { BuildingsManifest } from "../../src/components/scene/buildings/manifest";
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
    });

    if ("error" in message) throw new Error(message.error);

    expect(message.id).toBe(7);
    expect(message.data).not.toBeNull();
    expect(transfer).toContain(message.data!.position.buffer);
    expect(transfer).toContain(message.data!.index.buffer);
    expect(transfer).toHaveLength(lights > 0 ? 4 : 3);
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
