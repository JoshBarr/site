import {
  prepareBuildingTile,
  compactShell,
  compactWindows,
} from "../../scripts/buildings/prepare";
import { readFile } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw/http";
import { server } from "../msw";
import { PooledBuildings } from "../../src/components/scene/buildings/pool";
import {
  MeshBasicNodeMaterial,
  BufferAttribute,
  MeshBasicMaterial,
  Ray,
  Vector3,
} from "three/webgpu";
import {
  findGables,
  gableFace,
  protectJoins,
  keepFootprints,
} from "../../scripts/buildings/eaves.mjs";
import {
  decodeWindows,
  WindowPage,
} from "../../src/components/scene/buildings/windowDetail";
import { chimneyFaces } from "../../scripts/buildings/roof_simplification.mjs";
import {
  ABOVE_GROUND,
  answer,
  type BuildingData,
  decodeTile,
} from "../../src/components/scene/buildings/decode";
import { openings } from "../../src/components/scene/buildings/windowSpill";
import { roomMap } from "../../src/components/scene/buildings/roomMap";
import { WindowAtlas } from "../../src/components/scene/buildings/windowAtlas";
import {
  type Layout,
  mapWalls,
  packWindows,
} from "../../src/components/scene/buildings/windowLayout";
import type { BuildingsManifest } from "../../src/components/scene/buildings/manifest";

describe("pitched roof boundaries", () => {
  it("closes a dormer above its chord and keeps the attic pane under both slopes", () => {
    const p = [0, 0, 4, 3, 0, 6, 6, 0, 4];

    const outline = [
      { a: 0, b: 1 },
      { a: 1, b: 2 },
      { a: 2, b: 0 },
    ];

    expect(findGables(p, outline)).toEqual([
      { left: outline[0], right: outline[1], chord: outline[2] },
    ]);
    expect(findGables(p, outline.slice(0, 2))[0].chord).toBeUndefined();

    const triangles: number[] = [],
      tags = new Map<number, number>();

    expect(gableFace(p, triangles, tags, 0, 1, 2, true)).toBe(true);

    let area = 0,
      glass = 0;

    for (let i = 0; i < triangles.length; i += 3) {
      const [a, b, c] = triangles.slice(i, i + 3).map((v) => 3 * v);

      const twice =
        (p[b] - p[a]) * (p[c + 2] - p[a + 2]) -
        (p[c] - p[a]) * (p[b + 2] - p[a + 2]);

      expect(twice).toBeGreaterThan(0);
      area += twice / 2;
    }

    for (const [i, tag] of tags)
      if (tag >>> 16 === 2) {
        glass++;
        expect(p[3 * i + 2]).toBeLessThan(6 - (Math.abs(p[3 * i] - 3) * 2) / 3);
        expect(p[3 * i + 2]).toBeGreaterThan(4);
      }

    expect(glass).toBe(4);
    expect(area).toBeCloseTo(6);
  });

  it("keeps a lower wing attached across distinct boundary loops", () => {
    const p = [
      0, 0, 6, 4, 0, 6, 4, 4, 6, 0, 4, 6, 4, 1, 3, 6, 1, 3, 6, 3, 3, 4, 3, 3,
    ];

    const offsets = new Map<number, number[]>();

    const edges = Array.from({ length: 8 }, (_, a) => {
      offsets.set(a, [
        a % 4 === 0 || a % 4 === 3 ? 0.25 : -0.25,
        a % 4 < 2 ? 0.25 : -0.25,
      ]);

      return { a, b: a % 4 === 3 ? a - 3 : a + 1 };
    });

    keepFootprints(p, edges, offsets);
    expect(offsets.size).toBe(0);
    offsets.set(0, [0.2, 0.2]);
    offsets.set(1, [-0.2, 0.2]);
    keepFootprints(p, edges.slice(0, 4), offsets);
    expect(offsets.size).toBe(2);
  });

  it("does not pinch a narrow return inside out", () => {
    const offsets = new Map([
      [0, [0.22, 0]],
      [1, [-0.22, 0]],
    ]);

    protectJoins(
      [0, 0, 4, 0.32, 0, 4],
      [{ a: 0, b: 1, eave: 0.22 }],
      offsets,
      [],
      () => true
    );
    expect(offsets.size).toBe(0);
  });
});

it("packs four distinct, repeatable rooms in a single small cubemap", () => {
  const cube = roomMap();
  const again = roomMap();
  expect(cube.images).toHaveLength(6);

  for (const [i, face] of cube.images.entries()) {
    const { data, width, height } = face.image;
    expect(width).toBe(height);
    expect(width).toBeLessThanOrEqual(64);
    expect(data).toEqual(again.images[i].image.data);
  }

  // The back wall faces a viewer looking straight through the glass.
  const back = cube.images[4].image.data;

  if (!(back instanceof Uint8Array)) throw Error("Expected byte room maps");

  const rooms = [0, 1, 2, 3].map((channel) =>
    back.filter((_, i) => i % 4 === channel)
  );

  for (const [i, room] of rooms.entries()) {
    expect(new Set(room).size).toBeGreaterThan(2);

    for (const other of rooms.slice(i + 1)) expect(room).not.toEqual(other);
  }

  cube.dispose();
  again.dispose();
});

it("leaves a back-facing wall flush when the eye passes inside", () => {
  const material = new MeshBasicMaterial();

  const source = {
    p: [0, 3, 0, 4, 3, 0, 0, 0, 0, 4, 0, 0],
    e: new Uint16Array(16).fill(16000),
    attribute: new BufferAttribute(new Uint16Array([0, 3, 1, 0, 2, 3]), 1),
    start: 0,
    count: 6,
  };

  const layout = {
    walls: new Uint16Array([0, 1, 2, 3, 1, 0]),
    boxes: new Uint16Array([16384, 49151, 8192 + 90, 230]),
    starts: new Uint32Array([0]),
  };

  const page = new WindowPage(source, layout, material);
  page.update(new Vector3(2, 1.6, 3), 22);

  const points = () =>
    page.mesh.geometry.attributes.position.array.slice(
      0,
      page.mesh.geometry.drawRange.count * 3
    );

  expect(points().some((v, i) => i % 3 === 2 && v < -0.13)).toBe(true);
  page.update(new Vector3(2, 1.6, -3), 22);
  expect(points().every((v, i) => i % 3 !== 2 || v === 0)).toBe(true);
  page.dispose();
  material.dispose();
});

it("indexes a large wall by cell, keeping the original IDs across cell edges", () => {
  const position = new Float32Array([0, 7, 0, 9, 6, 0, 0, 0, 0, 9, 0, 0]);

  const boxes = new Uint16Array([
    1000, 7000, 8300, 220, 8000, 12000, 8300, 220, 13000, 18000, 8300, 220,
    20000, 26000, 8392, 400, 50000, 58000, 8500, 500,
  ]);

  const pack = () =>
    packWindows(
      {
        walls: new Uint16Array([0, 1, 2, 3, 5, 0]),
        starts: new Uint32Array([0]),
        boxes,
      },
      position
    );

  const { texels } = pack();
  expect(texels[0]).toBe((3 << 8) | 5);
  const cells = new Uint32Array(texels.buffer, 6 * 8);
  // The fourth opening crosses both a column and a storey boundary.
  expect(Array.from(cells.slice(0, 6))).toEqual([0x04030201, 4, 0, 4, 4, 5]);

  // All five in one cell must fall back to the complete list.
  boxes.set([1000, 5000, 8430, 270], 16);
  const fallback = pack().texels;
  expect(fallback[0]).toBe(5);
  expect(fallback.slice(4, 24)).toEqual(boxes);
});

it("uses the baked door and off-centre window in the shader, recess and spill", () => {
  const height = (v: number) =>
    Math.round(((v - ABOVE_GROUND.min) / ABOVE_GROUND.range) * 65535);

  const data = {
    position: new Float32Array([0, 4, 0, 6, 3, 0, 0, 0, 0, 6, 0, 0]),
    extra: new Uint16Array(
      [4, 3, 0, 0].flatMap((y) => [height(y), 1027, height(y), 2049])
    ),
    index: new Uint16Array([0, 3, 1, 0, 2, 3]),
  };

  const layout = {
    walls: new Uint16Array([0, 1, 2, 3, 2, 0]),
    boxes: new Uint16Array([
      4000,
      15000,
      10,
      220,
      26000,
      44000,
      2 * 8192 + 90,
      8192 + 260,
    ]),
    starts: new Uint32Array([0]),
  };

  const atlas = new WindowAtlas(1);
  // The same layout can land at a different address on a return visit.
  const other = add(atlas, structuredClone(data), layout)!;
  const tile = add(atlas, data, layout)!;
  const [a] = tile.layout.walls;
  const address = data.extra[a * 4 + 2] >> 3;
  expect(address).toBe(3);
  const texels = new Uint16Array(atlas.map.image.data!.buffer);
  expect(texels.slice(4 * address, 4 * address + 4)).toEqual(
    new Uint16Array([2, 400, 300, 0])
  );
  expect(texels.slice(4 * address + 4, 4 * address + 12)).toEqual(layout.boxes);
  const material = new MeshBasicMaterial();

  const page = new WindowPage(
    {
      p: data.position,
      e: data.extra,
      attribute: new BufferAttribute(data.index, 1),
      start: 0,
      count: 6,
    },
    tile.layout,
    material
  );

  const far = data.index.slice();
  const spill = openings(data, page);
  expect(spill).toHaveLength(8);
  expect(spill[0]).toBeCloseTo((35000 / 65535) * 6);
  expect(page.update(new Vector3(3, 1.6, 40), 22)).toBe(false);
  expect(page.update(new Vector3(3, 1.6, 10), 22)).toBe(true);
  const g = page.mesh.geometry;
  const words = g.attributes.extra.array;
  const ids: number[] = [];

  for (let i = 0; i < g.drawRange.count; i++) {
    if ((words[4 * i + 3] & 255) === 244) ids.push(words[4 * i + 2] >> 3);
  }

  expect(ids).toEqual(Array(6).fill(texels[4 * address + 3] + 1));
  expect(openings(data, page)).toEqual(spill);
  page.update(new Vector3(3, 1.6, 40), 22);
  expect(data.index).toEqual(far);
  page.dispose();
  material.dispose();
  tile.release();
  other.release();
  atlas.map.dispose();
});

/** A tile's windows into the atlas, as its worker and then the page do. */
function add(atlas: WindowAtlas, data: BuildingData, layout: Layout) {
  const packed = packWindows(layout, data.position);

  return atlas.add(data, { ...layout, walls: mapWalls(data, layout), packed });
}

async function nearTile(x: number, y: number) {
  const root = "public/buildings";

  const manifest: BuildingsManifest = JSON.parse(
    await readFile(root + "/manifest.json", "utf8")
  );

  const row = manifest.levels
    .find((l) => l.level === 7)!
    .tiles.find((r) => r[0] === x && r[1] === y)!;

  const [, , minX, minZ, maxX, maxZ] = row;

  const bytes = async (ext: string) =>
    new Uint8Array(await readFile(root + "/7/" + x + "/" + y + "." + ext))
      .buffer;

  const frame = {
    minX,
    minZ,
    maxX,
    maxZ,
    encoding: manifest.encoding,
  };

  const shell = await prepareBuildingTile(await bytes("bin"), frame.encoding);
  const { data } = await decodeTile(shell, frame);

  return {
    data: data!,
    hash: row[13],
    windows: await bytes("win"),
    shell,
    frame,
  };
}

describe("street windows on the installed Kelburn tile", () => {
  it("reconstructs the same world coordinates from packed WebGPU tiles", async () => {
    const material = new MeshBasicNodeMaterial();
    const pool = new PooledBuildings(material, true);
    const { shell, frame } = await nearTile(63, 64);

    const { data, local } = await decodeTile(await compactShell(shell), {
      ...frame,
      pooled: true,
    });

    const { minX, minZ, maxX, maxZ, encoding } = frame;
    expect(local!.byteLength).toBe((data!.position.length / 3) * 8);

    for (const shift of [0, 500]) {
      const range = pool.add({
        ...data!,
        position: local!,
        frame: [minX + shift, minZ, maxX - minX, maxZ - minZ],
      });

      const world = pool.worldPositions(range, encoding);
      let drift = 0;
      world.forEach((value, i) => {
        drift = Math.max(
          drift,
          Math.abs(value - data!.position[i] - (i % 3 === 0 ? shift : 0))
        );
      });
      expect(drift).toBeLessThan(0.001);
    }

    pool.dispose();
    material.dispose();
  });
  it("keeps matching corners, styles and heights in the published compact streams", async () => {
    const { shell, frame, windows, hash, data } = await nearTile(63, 64);
    const decoded = await decodeTile(await compactShell(shell), frame);

    // Which of the trim goes last is by its size (trimLast.ts), and rounding
    // can take a board either side of that.
    const triangles = (index: ArrayLike<number>) =>
      Array.from({ length: index.length / 3 }, (_, i) =>
        [0, 1, 2].map((k) => index[3 * i + k]).join()
      ).sort();

    expect(triangles(decoded.data!.index!)).toEqual(triangles(data.index!));
    let error = 0;
    decoded.data!.position.forEach((v, i) => {
      error = Math.max(error, Math.abs(v - data.position[i]));
    });
    expect(error).toBeLessThan(0.021);

    // No formerly distinct corners of a triangle may end up coincident.
    const same = (p: Float32Array, a: number, b: number) =>
      p[a] === p[b] && p[a + 1] === p[b + 1] && p[a + 2] === p[b + 2];

    const { index, position } = decoded.data!;

    for (let i = 0; i < index.length; i++) {
      const a = index[i] * 3,
        b = index[i % 3 === 2 ? i - 2 : i + 1] * 3;

      if (same(position, a, b)) expect(same(data.position, a, b)).toBe(true);
    }

    const original = await decodeWindows(windows, hash);
    const packed = await compactWindows(Buffer.from(windows), 12345);
    const layout = await decodeWindows(new Uint8Array(packed).buffer, 12345);
    expect(layout.walls).toEqual(original.walls);
    expect(layout.starts).toEqual(original.starts);
    let drift = 0;
    layout.boxes.forEach((v, i) => {
      if (i % 4 >= 2) expect(v).toBe(original.boxes[i]);
      else drift = Math.max(drift, Math.abs(v - original.boxes[i]));
    });
    expect(drift).toBeLessThanOrEqual(128);
  });
  it("transfers the matching layout with the shell and tolerates a stale file", async () => {
    const { hash, windows, shell, frame } = await nearTile(63, 64);
    const url = "https://tiles.test/7/63/64";
    server.use(
      http.get(url + ".bin", () => HttpResponse.arrayBuffer(shell.slice(0))),
      http.get(url + ".win", () => HttpResponse.arrayBuffer(windows.slice(0)))
    );

    const load = (hash: number) =>
      answer({
        id: 7,
        url: url + ".bin",
        tile: { ...frame, windows: { url: url + ".win", hash } },
      });

    const { message, transfer } = await load(hash);

    if ("error" in message) throw Error(message.error);
    const layout = message.windows!;

    for (const array of [
      layout.walls,
      layout.boxes,
      layout.starts,
      layout.packed.offsets,
      layout.packed.texels,
    ])
      expect(transfer).toContain(array.buffer);

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      const { message } = await load(hash + 1);

      if ("error" in message) throw Error(message.error);
      expect(message.data).toBeTruthy();
      expect(message.windows).toBeUndefined();
      expect(warn).toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it("keeps one centred attic window at the peak of WCC 15400977", async () => {
    const {
      data: { position: p, extra: e },
    } = await nearTile(63, 64);

    const pane: number[] = [];

    for (let i = 0; i < p.length / 3; i++) {
      if (
        Math.abs(p[i * 3] + 389.84) > 1 ||
        Math.abs(p[i * 3 + 2] - 336.71) > 0.2
      )
        continue;
      expect(p[i * 3 + 1]).toBeGreaterThan(146);

      if ((e[i * 4 + 3] & 255) === 254) pane.push(p[i * 3]);
    }

    expect(pane).toHaveLength(4);
    expect(Math.max(...pane) - Math.min(...pane)).toBeCloseTo(1.18, 1);
  });
  it("uses the same openings at both ranges and restores pooled indices on retreat or disposal", async () => {
    const {
      data: { position: p, extra: e, index },
      hash,
      windows,
    } = await nearTile(63, 64);

    await expect(decodeWindows(windows, hash + 1)).rejects.toThrow(
      "mismatched"
    );
    const layout = await decodeWindows(windows, hash);
    const pooled = new Uint32Array(index.length + 12).fill(98765);
    pooled.set(index, 6);
    const original = pooled.slice();

    const source = {
      p,
      e,
      attribute: new BufferAttribute(pooled, 1),
      start: 6,
      count: index.length,
    };

    const material = new MeshBasicMaterial();
    const eye = new Vector3(-454, 153, 332);

    const ids = (page: WindowPage) => {
      const g = page.mesh.geometry;
      const tags = new Set<number>();
      const ids = new Set<number>();

      for (let i = 0; i < g.drawRange.count; i++) {
        const extra = g.attributes.extra.array;
        const code = extra[i * 4 + 3] & 255;
        tags.add(code);

        if (code === 244 || (code > 208 && code < 224))
          ids.add(extra[i * 4 + 2] >>> 3);
      }

      return { ids, tags };
    };

    const flat = new WindowPage(source, layout, material);
    flat.update(eye, 22, Infinity, false);
    const baseline = ids(flat);
    expect(baseline.ids.size).toBeGreaterThan(20);
    expect(baseline.tags.has(244)).toBe(false);
    flat.dispose();
    const page = new WindowPage(source, layout, material);
    page.update(eye, 22, 0);
    expect(page.update(eye, 22)).toBe(true);
    const detail = ids(page);
    expect(detail.ids).toEqual(baseline.ids);

    for (const tag of [244, 245, 246, 247])
      expect(detail.tags.has(tag)).toBe(true);
    expect(
      page.mesh.geometry.attributes.position.array.every(Number.isFinite)
    ).toBe(true);
    expect(pooled.some((v, i) => v !== original[i])).toBe(true);
    expect(pooled[5]).toBe(98765);
    expect(pooled.at(-6)).toBe(98765);
    const centres: number[][] = [];
    page.lighting((...values) => centres.push(values));
    expect(centres.length).toBeGreaterThan(0);
    expect(centres.flat().every(Number.isFinite)).toBe(true);
    page.update(new Vector3(500, 500, 500), 22);
    expect(page.mesh.visible).toBe(false);
    expect(pooled.every((v, i) => v === original[i])).toBe(true);
    page.update(eye, 22);
    page.dispose();
    expect(pooled.every((v, i) => v === original[i])).toBe(true);
    material.dispose();
  });
});

// Rays through the largest audited openings, in the decoded scene frame.
// A back face or a wall farther inside the building cannot pass.
it.each([
  {
    id: 9568323,
    tile: [74, 40],
    from: [5194.37, 42.37, -12222.41],
    to: [5184.63, 39.85, -12212.67],
  },
  {
    id: 6422533,
    tile: [69, 55],
    from: [2726.93, 186.82, -4183.74],
    to: [2736.67, 184.3, -4193.48],
  },
  {
    id: 21364783,
    tile: [73, 37],
    from: [4794.03, 117.34, -13618.72],
    to: [4794.03, 103.34, -13618.72],
  },
  {
    id: 30605399,
    tile: [62, 63],
    from: [-825.83, 200.49, -293.65],
    to: [-825.83, 186.49, -293.65],
  },
])(
  "retains the original front surface at the gap on WCC $id",
  async ({ tile, from, to }) => {
    const {
      data: { index, position },
    } = await nearTile(tile[0], tile[1]);

    const eye = new Vector3().fromArray(from);
    const target = new Vector3().fromArray(to);
    const ray = new Ray(eye, target.clone().sub(eye).normalize());

    const a = new Vector3(),
      b = new Vector3(),
      c = new Vector3(),
      hit = new Vector3();

    let distance = Infinity;

    for (let i = 0; i < index.length; i += 3) {
      a.fromArray(position, index[i] * 3);
      b.fromArray(position, index[i + 1] * 3);
      c.fromArray(position, index[i + 2] * 3);

      if (ray.intersectTriangle(a, b, c, true, hit))
        distance = Math.min(distance, hit.distanceTo(target));
    }

    expect(distance).toBeLessThan(0.1);
  }
);

// WCC 13828193. Collapsing the hip onto the dormer turned a slope almost
// vertical. From the street these rays saw through to the trees behind it.
// A wall or an inverted face at the same point must not pass this check.
it("keeps the pitched roof beside the Newtown dormer facing the street", async () => {
  const {
    data: { index, position },
  } = await nearTile(66, 69);

  const eye = new Vector3(1470.01, 49.44, 2930.77);

  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3(),
    hit = new Vector3();

  for (const [x, y, z] of [
    [1479.41, 51.306, 2948.351],
    [1478.798, 50.886, 2947.991],
    [1478.506, 50.685, 2947.82],
    [1477.87, 50.481, 2947.723],
    [1477.774, 50.297, 2947.527],
    [1477.851, 50.119, 2947.298],
  ]) {
    const target = new Vector3(x, y, z);
    const ray = new Ray(eye, target.clone().sub(eye).normalize());
    let distance = Infinity;

    for (let i = 0; i < index.length; i += 3) {
      a.fromArray(position, index[i] * 3);
      b.fromArray(position, index[i + 1] * 3);
      c.fromArray(position, index[i + 2] * 3);

      if (!ray.intersectTriangle(a, b, c, true, hit)) continue;
      const normal = b.sub(a).cross(c.sub(a)).normalize();

      if (normal.y > 0.5 && normal.y < 0.95)
        distance = Math.min(distance, hit.distanceTo(target));
    }

    expect(distance).toBeLessThan(0.15);
  }
});

it("retains the small chimney above the same roof", async () => {
  const {
    data: { index, position },
  } = await nearTile(66, 69);

  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3(),
    hit = new Vector3();

  const ray = new Ray(new Vector3(1484.93, 60, 2949.7), new Vector3(0, -1, 0));
  let top = -Infinity;

  for (let i = 0; i < index.length; i += 3) {
    a.fromArray(position, index[i] * 3);
    b.fromArray(position, index[i + 1] * 3);
    c.fromArray(position, index[i + 2] * 3);

    if (ray.intersectTriangle(a, b, c, true, hit)) top = Math.max(top, hit.y);
  }

  expect(top).toBeCloseTo(52.93, 1);
});

it("requires closed source faces above a small clockwise roof opening", () => {
  const positions = [
    0, 0, 4, 0, 1, 4, 1, 1, 4, 1, 0, 4, 0, 0, 5, 0, 1, 5, 1, 1, 5, 1, 0, 5,
  ];

  const outline = [0, 1, 2, 3].map((a) => ({
    a,
    b: (a + 1) % 4,
    hidden: false,
  }));

  const remap = new Map(outline.map(({ a }) => [a, a]));
  const sides = outline.flatMap(({ a, b }) => [b, a, a + 4, b, a + 4, b + 4]);
  const cap = [4, 7, 6, 4, 6, 5];

  const recover = (source: number[]) =>
    chimneyFaces({ positions, source }, outline, remap, 1.5);

  expect(recover(sides)).toEqual([]);
  expect(recover([...sides.slice(3), ...cap])).toEqual([]);
  expect(outline.some((e) => e.hidden)).toBe(false);
  expect(recover([...sides, ...cap])).toEqual([...sides, ...cap]);
  expect(outline.every((e) => e.hidden)).toBe(true);
});
