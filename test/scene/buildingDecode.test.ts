import { decodeSurvey as decodeTile } from "../../scripts/buildings/prepare";
import { facade } from "../../scripts/cities/wellington/facade";
import { prepareBuildingTile } from "../../scripts/buildings/prepare";
import { nearestTo } from "../../src/components/scene/buildings/peaks";
import { readFile } from "node:fs/promises";
import { brotliDecompressSync } from "node:zlib";
import {
  STYLE,
  FORM,
  houseCode,
  INFERRED,
  surveyCode,
} from "../../scripts/cities/wellington/character";
import {
  CAP_ROWS,
  CLADDING,
  LATER_ROWS,
  TRIM_ROWS,
  TOWER_ROWS,
  SEED_RANDOM,
  STOREY,
} from "../../src/components/scene/buildings/seed";
import { MeshoptEncoder } from "meshoptimizer";
import { http, HttpResponse } from "msw/http";
import { describe, expect, it } from "vitest";
import {
  ABOVE_GROUND,
  answer,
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

describe("survey and estimated façades", () => {
  it("preserves the longer glass fade only on tiles with measured tower panels", async () => {
    const manifest: BuildingsManifest = JSON.parse(
      await readFile("public/buildings/manifest.json", "utf8")
    );

    for (const [x, y, towers] of [
      [65, 64, true],
      [70, 70, false],
    ] as const) {
      const level = manifest.levels.find((l) => l.level === 7)!;

      const [, , minX, minZ, maxX, maxZ] = level.tiles.find(
        (t) => t[0] === x && t[1] === y
      )!;

      const { data } = await decodeTile(
        await bytes(`public/buildings/7/${x}/${y}.bin`),
        {
          minX,
          minZ,
          maxX,
          maxZ,
          encoding: manifest.encoding,
        }
      );

      const nearest = nearestTo({ x: minX, y: 0, z: minZ }, data!.peaks!, {
        minX,
        minZ,
        maxX,
        maxZ,
      });

      expect(Number.isFinite(nearest.any)).toBe(true);
      expect(Number.isFinite(nearest.towers)).toBe(towers);
    }
  });

  it("groups surveyed styles separately from the material guess", () => {
    const villa = surveyCode("Victorian Georgian/Regency Villa", 1);
    const bay = surveyCode("Edwardian Bay Villa", 2);
    const bungalow = surveyCode("Inter-war Californian Bungalow", 1);
    expect((facade(42, 8, villa) >> 11) & 3).toBe(STYLE.villa);
    expect((facade(42, 8, bay) >> 11) & 3).toBe(STYLE.bay);
    expect((facade(42, 8, bungalow) >> 11) & 3).toBe(STYLE.bungalow);
    expect(facade(42, 8, villa) >> 13).toBe(7);
    expect(facade(42, 5, villa) >> 13).toBe(0);
    expect(facade(42, 8, 0) >> 13).toBe(0);
    expect(facade(42, 8, villa) & 255).toBe(1);
    expect(facade(42, 8, bay) & 255).toBe(2);
    expect(facade(42, 4, bay) & 255).toBe(1);
    expect(surveyCode("Unrecognised", 2)).toBe(0);
    expect((facade(42, 8, villa) >> 8) & 7).toBe(CLADDING.boards | 4);
  });

  it("separates the five residential silhouettes, without overriding surveyed brick", () => {
    const early = houseCode(156, 10, 5.5, 32, 2, 32, 0.12);
    expect(early & 7).toBe(STYLE.bay);

    const examples = [
      [FORM.state, houseCode(106, 9, 5, 23, 2, 10, 0.4), 1],
      [FORM.split, houseCode(234, 13, 7, 15, 1.5, 20, 0.5), 2],
      [FORM.stucco, houseCode(168, 11, 6.3, 4, 0.7, 19, 0.22), 2],
      [FORM.terrace, houseCode(85, 5, 9.6, 18, 1, 14, 0.1), 3],
    ];

    for (const [family, code, floors] of examples) {
      expect(code & INFERRED).toBe(INFERRED);
      const word = facade(1, 10, code);
      expect(word & 255).toBe(LATER_ROWS + floors);
      expect(((word >> 11) & 3) + 4).toBe(family);
    }

    expect((facade(1, 7, examples[2][1]) >> 8) & 3).toBe(CLADDING.plaster);
    expect(
      (facade(1, 7, surveyCode("Inter-war Neo-Georgian", 1)) >> 8) & 3
    ).toBe(CLADDING.brick);
    expect(houseCode(590, 17, 6, 12, 2, 12, 0.6)).toBe(0);
    expect(houseCode(80, 6, 2.5, 16, 0.5, 3, 0.2)).toBe(0);
  });

  it("favours boards on small houses independently of the aerial grey", () => {
    let boards = 0;

    for (let seed = 0; seed < SEED_RANDOM; seed++) {
      const house = facade(seed, 7, 0);
      expect(facade(seed + 7 * SEED_RANDOM, 7, 0)).toBe(house);

      if (((house >> 8) & 3) === CLADDING.boards) boards++;
      expect((facade(seed, 25, 0) >> 8) & 3).not.toBe(CLADDING.boards);
    }

    expect(boards / SEED_RANDOM).toBeGreaterThan(0.75);
    expect(boards / SEED_RANDOM).toBeLessThan(0.85);
    expect((facade(32768, 6, 0) >> 8) & 3).toBe(CLADDING.panels);
  });
});

describe("a building tile decoded", () => {
  it("keeps the full storey count on simplified houses, even when dark", async () => {
    await MeshoptEncoder.ready;

    // Same house in two LODs. Seed 1 is dark, so the original height
    // must be read before discarding its light. A sprite-only neighbour
    // with the same ground and seed must not add any storeys.
    const lights = new Uint16Array(16);
    lights.set([10, 20, 30, 4, 1, 50, 8, 1]);
    lights.set([40, 80, 30, 6, 1, 60, 12, 0], 8);

    const index = new Uint16Array([0, 1, 2]);
    const range = { min: 0, range: 65535 };

    for (const [roof, survey] of [
      [6, 0],
      [8, 0],
      [6, surveyCode("Edwardian Bay Villa", 1)],
      [8, surveyCode("Edwardian Bay Villa", 1)],
    ]) {
      lights[7] = 1 | (survey << 1);
      const vertices = new Uint16Array(18);
      vertices.set([0, 0, 0, 0, 30, 1]);
      vertices.set([1, 0, 0, 0, 30, 1], 6);
      vertices.set([1, 0, roof, 0, 30, 1], 12);

      const streams = [
        MeshoptEncoder.encodeVertexBuffer(
          new Uint8Array(vertices.buffer),
          3,
          12
        ),
        MeshoptEncoder.encodeIndexBuffer(new Uint8Array(index.buffer), 3, 2),
        MeshoptEncoder.encodeVertexBuffer(new Uint8Array(lights.buffer), 2, 16),
      ];

      const padded = streams.map((s) => Math.ceil(s.length / 4) * 4);
      const file = new ArrayBuffer(32 + padded[0] + padded[1] + padded[2]);
      new Uint32Array(file, 0, 8).set([
        0x33444c42,
        3,
        3,
        2,
        streams[0].length,
        streams[1].length,
        2,
        streams[2].length,
      ]);
      let offset = 32;

      for (const [i, stream] of streams.entries()) {
        new Uint8Array(file, offset).set(stream);
        offset += padded[i];
      }

      const decoded = await decodeTile(file, {
        minX: 0,
        minZ: 0,
        maxX: 10,
        maxZ: 10,
        encoding: { ground: range, rel: range },
      });

      expect(decoded.buildingCount).toBe(1);
      expect(decoded.lights).toBeNull();
      const { extra } = decoded.data!;

      for (let i = 3; i < extra.length; i += EXTRA_SIZE) {
        expect(extra[i]).toBe(facade(1, 8, survey));
        expect(extra[i] & 255).toBe(survey ? 1 : 2);
      }
    }
  });

  it("drops dark light sprites but keeps lamps and the packed roof tone", async () => {
    await MeshoptEncoder.ready;

    // The occupancy hash leaves seed 1 dark and seed 2 lit.
    const lamp = 32768 + 1;
    const lit = 1024 + 2;

    const records = new Uint16Array(4 * 8);
    records.set([10, 20, 30, 40, 1024 + 1, 50, 60, 1]);
    records.set([11, 21, 31, 41, lamp, 51, 61, 0], 8);
    records.set([12, 22, 32, 42, 2, 0, 62, 1], 16);
    records.set(
      [
        13,
        23,
        33,
        43,
        lit,
        53,
        63,
        1 | (surveyCode("Edwardian Bay Villa", 2) << 1),
      ],
      24
    );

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
    let belowRoof = 0;
    let trim = 0;

    for (let v = 0; v < vertices; v++) {
      const height =
        ABOVE_GROUND.min +
        (extra[v * EXTRA_SIZE + 2] * ABOVE_GROUND.range) / 65535;

      const rows = extra[v * EXTRA_SIZE + 3] & 255;

      // Mapped windows and doors use the height word for UV and id.
      if (rows >= TOWER_ROWS && rows < TOWER_ROWS + 4) {
        expect(extra[v * EXTRA_SIZE]).toBeLessThan(2048);
        expect(extra[v * EXTRA_SIZE + 2]).toBeLessThan(2048);
        expect(extra[v * EXTRA_SIZE + 1]).toBeLessThan(1024);
      } else if (rows >= LATER_ROWS && rows < LATER_ROWS + 16) {
        expect(rows - LATER_ROWS).toBeGreaterThan(0);
        expect(rows - LATER_ROWS).toBeLessThanOrEqual(3);
      } else if (rows === TRIM_ROWS || rows === CAP_ROWS) {
        trim++;
      } else if (rows < 254) {
        expect(rows).toBeLessThanOrEqual(
          Math.ceil(frame.encoding.rel.range / STOREY)
        );

        if (height < rows * STOREY) belowRoof++;
      }

      expect(position[v * 3]).toBeGreaterThanOrEqual(frame.minX - 0.01);
      expect(position[v * 3]).toBeLessThanOrEqual(frame.maxX + 0.01);
      expect(position[v * 3 + 2]).toBeGreaterThanOrEqual(frame.minZ - 0.01);
      expect(position[v * 3 + 2]).toBeLessThanOrEqual(frame.maxZ + 0.01);
    }

    expect(belowRoof).toBeGreaterThan(0);
    expect(trim).toBeGreaterThan(0);
    expect(belowRoof).toBeLessThan(vertices);
  });

  it("is the worker's answer, its arrays handed over", async () => {
    const { path, frame, lights } = await largest();
    const file = await prepareBuildingTile(await bytes(path), frame.encoding);

    server.use(
      http.get("https://tiles.test/7/tile.bin", () =>
        HttpResponse.arrayBuffer(file.slice(0))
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
    expect(transfer).toContain(message.data!.peaks!.buffer);
    expect(transfer).toContain(message.data!.blocks!.buffer);
    expect(transfer).toHaveLength(lights > 0 ? 7 : 5);

    if (message.lights) {
      expect(transfer).toContain(message.lights.position.buffer);
      expect(transfer).toContain(message.lights.info.buffer);
    }
  });

  it("has the tile's models with it, or by themselves, and what's up close", async () => {
    const { path, frame } = await largest();
    const file = await prepareBuildingTile(await bytes(path), frame.encoding);
    const root = "public/scenery/buildings/7/65/65";

    const packs = await Promise.all(
      [".bin", ".close.bin"].map(
        async (name) =>
          new Uint8Array(brotliDecompressSync(await readFile(root + name)))
            .buffer
      )
    );

    const at = "https://tiles.test/7/";

    server.use(
      http.get(at + "tile.bin", () => HttpResponse.arrayBuffer(file.slice(0))),
      http.get(at + "models.bin", () =>
        HttpResponse.arrayBuffer(packs[0].slice(0))
      ),
      http.get(at + "close.bin", () =>
        HttpResponse.arrayBuffer(packs[1].slice(0))
      ),
      http.get(at + "none.bin", () => new HttpResponse(null, { status: 404 }))
    );

    const ask = async (request: Parameters<typeof answer>[0]) => {
      const { message, transfer } = await answer(request);

      if ("error" in message) throw Error(message.error);

      return { ...message, transfer };
    };

    const tile = { ...frame, models: at + "models.bin" };
    const both = await ask({ id: 1, url: at + "tile.bin", tile });
    expect(both.data).not.toBeNull();
    expect(both.models!.parts.length).toBeGreaterThan(5);
    const { index, corners } = both.models!.meshes.shell;
    expect(index.length).toBeGreaterThan(0);
    expect(corners).toBeGreaterThan(0);
    // Its meshes are all in the one buffer, handed over once.
    expect(both.transfer.filter((b) => b === index.buffer)).toHaveLength(1);

    const alone = await ask({ id: 2, tile });
    expect(alone.data).toBeNull();
    expect(alone.models!.parts).toEqual(both.models!.parts);

    const close = await ask({ id: 3, closeUp: at + "close.bin" });
    expect(Object.keys(close.models!.meshes).sort()).toEqual([
      "panes",
      "rooms",
      "shell",
    ]);
    expect(close.transfer).toHaveLength(1);

    // It has gaps where they go, so it's no good without them.
    const { message } = await answer({
      id: 4,
      url: at + "tile.bin",
      tile: { ...frame, models: at + "none.bin" },
    });

    expect(message).toMatchObject({ id: 4, error: expect.any(String) });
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
    ).toEqual({
      message: { id: 3, error: "Error: https://tiles.test/7/missing.bin 404" },
      transfer: [],
    });
  });
});
