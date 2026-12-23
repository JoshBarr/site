import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { Frustum, Mesh, Vector3 } from "three/webgpu";
import { expect, it, vi } from "vitest";
import { pixelAngle } from "../../src/components/scene/landmarks/common";
import {
  expandEdges,
  type EdgeRequest,
} from "../../src/components/scene/traffic/streetEdges";
import {
  decodeEdges,
  decodeStreet,
  Wellington,
  type WellingtonIndex,
} from "../../src/components/scene/traffic/wellington";
import {
  shelterMaterials,
  shelterPage,
} from "../../src/components/scene/traffic/busShelters";
import { clearStreetObstructions } from "../../src/components/scene/buildings/roadClearance";
import { Asphalt } from "../../src/components/scene/traffic/surface";
import { controlGeometry } from "../../src/components/scene/traffic/controls";

const root = "public/roads/wellington";

function unpack(path: string) {
  const raw = gunzipSync(readFileSync(root + "/" + path + ".bin"));

  return new Uint8Array(raw).buffer;
}

it("retains regional streets and their traffic outside the council survey", () => {
  const original = JSON.parse(
    readFileSync("public/roads/streets/manifest.json", "utf8")
  );

  const current = JSON.parse(readFileSync(root + "/manifest.json", "utf8"));
  const changed = new Set(current.wellington.streets);
  const all = new Set(current.tiles.map(([x, z]: number[]) => x + "_" + z));

  for (const [x, z] of original.tiles) expect(all.has(x + "_" + z)).toBe(true);
  expect(changed.has("1_2")).toBe(true);
  // Lower Hutt and Porirua city centres.
  expect(changed.has("10_-10")).toBe(false);
  expect(changed.has("7_-17")).toBe(false);
  expect(current.merges).toEqual(original.merges);
});

it("keeps Owen Street wheel contact on the graded asphalt and releases its index", () => {
  const { data, geo } = decodeStreet(unpack("streets/1_2"), "1_2");

  const source = JSON.parse(
    readFileSync("public/roads/streets/1_2.json", "utf8")
  );

  expect(data.tracks).toEqual(source.tracks);
  const surface = new Asphalt();
  surface.add(geo);
  const h = surface.height(1330.4, 2872.5, 0);
  expect(h).toBeGreaterThan(30);
  expect(h).toBeLessThan(34);
  geo.dispose();
  expect(surface.height(1330.4, 2872.5, 0)).toBe(0);
});

it("joins both Northland side streets across the full width of the footpath", () => {
  const { data, geo } = decodeStreet(unpack("streets/-1_-1"), "-1_-1");
  const asphalt = new Asphalt();
  asphalt.add(geo);

  // From each intersection centre along the original regional approach.
  // Both lanes must share the main road's surface through the give-way line.
  for (const [id, x, z, dx, dz] of [
    [64044202, -267.5, -794.7, 0.46, 0.89],
    [64044201, -237.1, -825.2, 0.52, 0.85],
  ]) {
    expect(data.roads.some((road) => road.id === id)).toBe(false);

    // A line fitted across the flare pulls the painted triangle onto
    // the footpath. Its full width belongs in one 3.5 m lane.
    const lines = data.controls!.filter(
      ([u, v, , , , kind]) =>
        kind === 0 && Math.hypot(u / 10 - x, v / 10 - z) < 12
    );

    expect(lines).toHaveLength(1);
    expect(lines[0][4]).toBeLessThan(4);

    const page = Math.floor(x / 256);
    const edges = unpack(`edges/${page}_-4`);
    const paths = new Asphalt();

    const meshes = [true, false].map((close) =>
      decodeEdges(edges, page, -4, close)
    );

    for (const mesh of meshes) paths.add(mesh);

    for (const across of [-2.5, 0, 2.5]) {
      let last = 0;

      for (let d = 0; d <= 10; d += 0.5) {
        const u = x + dx * d - dz * across;
        const v = z + dz * d + dx * across;
        const y = asphalt.height(u, v, 0);
        expect(y).toBeGreaterThan(200);

        if (d) expect(Math.abs(y - last)).toBeLessThan(0.2);
        last = y;
        expect(paths.height(u, v, 0)).toBe(0);
      }
    }

    for (const mesh of meshes) mesh.dispose();
  }

  geo.dispose();
});

it("keeps the Denbigh Way limit line above the crown of the junction", () => {
  const { data, geo } = decodeStreet(unpack("streets/-1_-2"), "-1_-2");
  const asphalt = new Asphalt();
  asphalt.add(geo);

  const sign = data.controls!.find(
    ([x, z]) => Math.hypot(x / 10 + 160, z / 10 + 2014) < 5
  )!;

  const paint = controlGeometry([sign], asphalt);
  const line = paint.getAttribute("position");

  for (const i of [0, 4]) {
    const x = (line.getX(i) + line.getX(i + 1)) / 2;
    const z = (line.getZ(i) + line.getZ(i + 1)) / 2;
    const y = (line.getY(i) + line.getY(i + 1)) / 2;
    expect(y).toBeGreaterThan(asphalt.height(x, z, 0));
  }

  paint.dispose();
  geo.dispose();
});

it("keeps both footpath LODs near the associated asphalt page", () => {
  const buffer = unpack("edges/5_11");
  const [, segments, paint, all] = new Uint32Array(buffer, 0, 4);
  const geo = decodeEdges(buffer, 5, 11);
  expect(all).toBeGreaterThan(paint);
  expect(geo.index!.count).toBe(6 * (7 * segments + all));
  const far = decodeEdges(buffer, 5, 11, false);
  expect(far.index!.count).toBe(6 * (3 * segments + paint));
  far.dispose();
  geo.computeBoundingBox();
  const box = geo.boundingBox!;
  expect(box.min.x).toBeGreaterThan(5 * 256 - 20);
  expect(box.max.z).toBeLessThan(12 * 256 + 20);
  expect(box.max.y).toBeLessThan(300);
  expect(box.min.y).toBeGreaterThan(-10);
  geo.dispose();
  expect(() => decodeEdges(buffer.slice(0, -2), 5, 11)).toThrow();
});

it("matches the area-weighted lighting normals on both footpath meshes", () => {
  const data = unpack("edges/5_11");

  for (const close of [false, true]) {
    const geo = decodeEdges(data, 5, 11, close);
    const normal = geo.getAttribute("normal").array.slice();
    geo.computeVertexNormals();
    const expected = geo.getAttribute("normal").array;
    expect(normal.every((n, i) => n === expected[i])).toBe(true);
    geo.dispose();
  }
});

it("bounds worker jobs and discards obsolete footpaths after a turn", async () => {
  const requests: EdgeRequest[] = [];
  const terminate = vi.fn();
  let complete: () => void;

  class TestWorker {
    onmessage!: (event: { data: ReturnType<typeof expandEdges> }) => void;
    terminate = terminate;
    postMessage(args: EdgeRequest) {
      requests.push(args);
      complete = () => this.onmessage({ data: expandEdges(...args) });
    }
  }

  vi.stubGlobal("Worker", TestWorker);

  const fetchPage = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(
      async () => new Response(readFileSync(root + "/edges/5_11.bin"))
    );

  const city = new Wellington({ streets: [], edges: [[5, 11, 10, 55]] });
  const eye = new Vector3(1330, 35, 2872);
  const view = new Frustum();
  const angle = pixelAngle.value;

  try {
    pixelAngle.value = 0.001;
    await vi.waitFor(() => {
      city.update(eye, view);
      expect(requests).toHaveLength(1);
    });
    expect(requests[0][3]).toBe(true);
    city.update(eye, view);
    expect(requests).toHaveLength(1);
    complete!();
    city.update(eye.setX(1720), view);
    expect(city.group.children).toHaveLength(0);
    expect(requests[1][3]).toBe(false);
    complete!();
    city.update(eye, view);
    const mesh = city.group.children[0];

    if (!(mesh instanceof Mesh)) throw Error("Missing distant mesh");
    const geo = mesh.geometry;
    city.update(eye.setX(1330), view);
    expect(mesh.geometry).toBe(geo);
    expect(requests).toHaveLength(3);
    city.update(eye.setX(2300), view);
    complete!();
    city.update(eye, view);
    expect(city.group.children).toHaveLength(0);
    expect(fetchPage).toHaveBeenCalledOnce();
  } finally {
    city.dispose();
    fetchPage.mockRestore();
    pixelAngle.value = angle;
    vi.unstubAllGlobals();
  }

  expect(terminate).toHaveBeenCalledOnce();
});

it("streams one edge page, switches detail in place and evicts it on departure", async () => {
  const city = new Wellington({
    streets: [],
    edges: [[5, 11, 10, 55]],
    shelters: [[1, 1330, 33, 2872, 0, 3, 1.4, "glass"]],
  });

  const eye = new Vector3(1330, 35, 2872);
  const view = new Frustum();
  const angle = pixelAngle.value;

  const fetchPage = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(
      async () => new Response(readFileSync(root + "/edges/5_11.bin"))
    );

  try {
    pixelAngle.value = 0.001;
    city.update(eye, view);
    await vi.waitFor(() => {
      city.update(eye, view);
      expect(city.group.children).toHaveLength(1);
    });
    city.update(eye, view);
    const mesh = city.group.children[0];

    if (!(mesh instanceof Mesh)) throw Error("Expected a loaded footpath mesh");
    const geo = mesh.geometry;
    const count = geo.index!.count;
    const shelter = mesh.children[0].children[0];

    if (!(shelter instanceof Mesh)) throw Error("Missing shelter");
    const releaseShelter = vi.fn();
    shelter.geometry.addEventListener("dispose", releaseShelter);
    const release = vi.fn();
    geo.addEventListener("dispose", release);
    expect(mesh.visible).toBe(true);
    expect(geo.drawRange).toEqual({ start: 0, count });
    city.update(eye.setX(1720), view);
    expect(release).toHaveBeenCalledOnce();
    expect(releaseShelter).toHaveBeenCalledOnce();
    expect(mesh.children).toHaveLength(1);
    expect(mesh.children[0].children).toHaveLength(2);
    expect(mesh.geometry.index!.count).toBeLessThan(count);
    const releaseFar = vi.fn();
    mesh.geometry.addEventListener("dispose", releaseFar);
    city.update(eye.setX(2020), view);
    expect(mesh.visible).toBe(false);
    expect(releaseFar).not.toHaveBeenCalled();
    city.update(eye.setX(2100), view);
    expect(releaseFar).toHaveBeenCalledOnce();
    expect(city.group.children).toHaveLength(0);
    city.update(eye.setX(1400), view);
    expect(city.group.children).toHaveLength(1);
    city.update(eye.setX(2300), view);
    expect(city.group.children).toHaveLength(0);
    expect(fetchPage).toHaveBeenCalledOnce();
  } finally {
    fetchPage.mockRestore();
    pixelAngle.value = angle;
    city.dispose();
  }
});

it("clears the surveyed Brooklyn carriageway only for the matching tile and location", () => {
  const data = {
    position: new Float32Array([
      -912, 230, 2879, -890, 230, 2860, -912, 230, 2879,
    ]),
    extra: new Uint16Array([0, 13994, 0, 0, 0, 13994, 0, 0, 0, 1111, 0, 0]),
    index: new Uint16Array([0, 0, 0, 1, 1, 1, 2, 2, 2]),
  };

  clearStreetObstructions("7/62/69", data, false);
  clearStreetObstructions("7/62/68", data, true);
  expect(data.index.length).toBe(9);
  clearStreetObstructions("7/62/69", data, true);
  expect(Array.from(data.index)).toEqual([1, 1, 1, 2, 2, 2]);
});

it("keeps Broadway's zebra on the same asphalt through the footpath transition", () => {
  const surface = new Asphalt();
  const { geo } = decodeStreet(unpack("streets/4_4"), "4_4");
  surface.add(geo);
  const page = unpack("edges/16_17");
  const near = decodeEdges(page, 16, 17);
  const far = decodeEdges(page, 16, 17, false);

  const crossing = (mesh: typeof near) => {
    const points: number[][] = [];
    const p = mesh.getAttribute("position");
    const tone = mesh.getAttribute("finish");

    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);

      if (
        Math.abs(tone.getX(i) - 0.62) > 0.001 ||
        Math.abs(x - 4172) > 3 ||
        Math.abs(z - 4444) > 12
      )
        continue;
      const gap = y - surface.height(x, z, 5.7);
      expect(gap).toBeGreaterThan(0);
      expect(gap).toBeLessThan(0.05);
      points.push([x, y, z]);
    }

    return points;
  };

  try {
    const points = crossing(near);
    expect(points.length).toBeGreaterThan(32);
    expect(crossing(far)).toEqual(points);
  } finally {
    geo.dispose();
    near.dispose();
    far.dispose();
  }
});

it("assigns each surveyed bus shelter to one published footpath page", () => {
  const city: WellingtonIndex = JSON.parse(
    readFileSync(root + "/manifest.json", "utf8")
  ).wellington;

  const rows = city.shelters!;
  const pages = new Set(city.edges.map(([x, z]) => x + "_" + z));
  expect(rows.length).toBeGreaterThan(400);
  expect(new Set(rows.map((row) => row[0])).size).toBe(rows.length);

  for (const [, x, y, z, yaw, w, d, , footing] of rows) {
    expect(pages.has(Math.floor(x / 256) + "_" + Math.floor(z / 256))).toBe(
      true
    );
    expect([x, y, z, yaw, w, d].every(Number.isFinite)).toBe(true);
    expect(w).toBeGreaterThanOrEqual(d);
    expect(d).toBeGreaterThan(0.5);
    expect(footing).toBeGreaterThan(0);
    expect(footing).toBeLessThanOrEqual(1.65);
  }

  // Courtenay Place's standalone shed is replaced, while the adjacent
  // canopies attached to the larger building stay in the building mesh.
  expect(rows.find(([id]) => id === 91)?.[7]).toBe("glass");
  expect(rows.some(([id]) => id === 90 || id === 92)).toBe(false);
});

it("batches greyscale shelters and retains reflective glass at both distances", () => {
  const materials = shelterMaterials();
  expect(materials.glass.emissiveNode).toBeTruthy();
  expect(materials.glass.transparent).toBe(true);

  const city: WellingtonIndex = JSON.parse(
    readFileSync(root + "/manifest.json", "utf8")
  ).wellington;

  const samples = [
    ...new Map(city.shelters!.map((row) => [row[7], row])).values(),
  ];

  const counts = [true, false].map((near) => {
    const page = shelterPage(samples, near, materials);
    expect(page.group.children).toHaveLength(2);
    let count = 0;

    for (const mesh of page.group.children) {
      if (!(mesh instanceof Mesh)) throw Error("Expected mesh");
      const { position, color } = mesh.geometry.attributes;
      expect(position.array.every(Number.isFinite)).toBe(true);
      expect(
        color.array.every(
          (v: number, i: number) => v === color.array[i - (i % 3)]
        )
      ).toBe(true);
      count += position.count;
    }

    page.dispose();

    return count;
  });

  expect(counts[0]).toBeGreaterThan(counts[1]);
  materials.frame.dispose();
  materials.glass.dispose();
});
