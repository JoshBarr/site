import { readFileSync } from "node:fs";
import { gunzipSync, brotliDecompressSync } from "node:zlib";
import {
  BufferGeometry,
  Float32BufferAttribute,
  Frustum,
  Mesh,
  Vector3,
} from "three/webgpu";
import { expect, it, vi } from "vitest";
import { pixelAngle } from "../../src/components/scene/landmarks/common";
import {
  decodeEdges,
  decodeStreet,
  prepareShelters,
} from "../../scripts/traffic/surveyGeometry";
import {
  StreetSurvey,
  type StreetSurveyIndex,
} from "../../src/components/scene/traffic/survey";
import {
  shelterMaterials,
  shelterPage,
} from "../../src/components/scene/traffic/busShelters";
import {
  blocked,
  clearStreetObstructions,
} from "../../scripts/cities/wellington/roadClearance";
import { Asphalt } from "../../src/components/scene/traffic/surface";
import { buildStreets } from "../../src/components/scene/traffic/streets";
import { readLamps } from "../../src/components/scene/traffic/StreetLights";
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
  const changed = new Set(current.survey.streets);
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

  // The cars keep to their times, but move over for the council's kerbs.
  const timed = (tracks: typeof data.tracks) =>
    tracks.map((t) => ({ ...t, points: [t.points[3], t.points.at(-2)] }));

  expect(timed(data.tracks)).toEqual(timed(source.tracks));
  expect(data.tracks).not.toEqual(source.tracks);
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

it("joins both ends of Kelburn Viaduct without grading Glenmore Street up to it", () => {
  const { data, geo } = decodeStreet(unpack("streets/-1_0"), "-1_0");
  const surface = new Asphalt();
  surface.add(geo);
  const below = surface.height(-775.6, 114.2, 0);
  expect(below).toBeGreaterThan(120);
  expect(below).toBeLessThan(124);

  // Before adding the elevated deck, the only asphalt under the span
  // should be Glenmore Street, about 30–42 m from the west abutment.
  for (const across of [-2.6, 0, 2.6]) {
    for (let d = 8; d <= 65; d++) {
      const x = -809 + 0.964 * d + 0.265 * across;
      const z = 123.1 - 0.265 * d + 0.964 * across;
      const y = surface.height(x, z, 0);

      if (d < 28 || d > 43) expect(y).toBe(0);

      if (d >= 32 && d <= 40) expect(y).toBeCloseTo(below, 0);
    }
  }

  // The side street and Glenmore St both have council surfaces. Neither
  // should also carry the original regional strip through the junction.
  for (const id of [1151083371, 1351682688]) {
    expect(data.roads.some((road) => road.id === id)).toBe(false);
  }

  expect(data.roads.find((road) => road.id === 176335987)?.pilotWalks).toBe(
    true
  );
  const { geometry } = buildStreets(data);
  surface.add(geometry);
  expect(surface.height(-775.6, 114.2, below)).toBeCloseTo(below);
  expect(surface.height(-775.6, 114.2, 142)).toBeGreaterThan(below + 20);

  // The give-way line belongs in the narrow lane beyond the parapet.
  const giveWay = data.controls!.filter(
    ([x, z, , , , kind]) =>
      kind === 0 && Math.hypot(x / 10 + 735, z / 10 - 110) < 6
  );

  expect(giveWay).toHaveLength(1);
  expect(giveWay[0][4]).toBeLessThan(2.6);
  const paint = controlGeometry(giveWay, surface);
  const line = paint.getAttribute("position");

  for (let i = 0; i < 4; i++) {
    expect(surface.height(line.getX(i), line.getZ(i), 0)).toBeGreaterThan(143);
  }

  paint.dispose();

  // Sample each lane through both abutments and down the side street.
  // A fallback below the deck makes any gap fail the height check.
  for (const [x, z, dx, dz, length] of [
    [-809, 123.1, 0.964, -0.265, 75],
    [-734.5, 103, 0, 1, 7],
    [-735, 111, -0.32, 0.95, 14],
  ]) {
    for (const lane of [-1.5, 1.5]) {
      let last = 0;

      for (let d = -2; d <= length; d += 0.25) {
        const y = surface.height(
          x + dx * d - dz * lane,
          z + dz * d + dx * lane,
          140
        );

        expect(y, JSON.stringify({ x, lane, d })).toBeGreaterThan(143);

        if (last) expect(Math.abs(y - last)).toBeLessThan(0.15);
        last = y;
      }
    }
  }

  geometry.dispose();
  geo.dispose();
});

it("stands the four Kelburn Viaduct lamps on the footpaths facing the lanes", () => {
  const { data, geo } = decodeStreet(unpack("streets/-1_0"), "-1_0");
  const paths = new Asphalt();
  const { vertices, near } = data.pilot!;
  const deck = new BufferGeometry();
  deck.setAttribute(
    "position",
    new Float32BufferAttribute(
      vertices.filter((_, i) => i % 6 < 3).map((v) => v / 1000),
      3
    )
  );
  deck.setIndex(near);
  paths.add(deck);
  const bytes = readFileSync(root + "/lamps.bin");
  const { cells } = readLamps(new Uint8Array(bytes).buffer);
  let poles = 0;

  for (const { poses } of cells.values()) {
    for (const { elements: m } of poses) {
      const [x, y, z] = m.slice(12, 15);
      const along = (x + 809) * 0.964 - (z - 123.1) * 0.265;
      const across = (x + 809) * 0.265 + (z - 123.1) * 0.964;

      if (along < 0 || along > 72 || Math.abs(across) > 6) continue;
      poles++;
      expect(y).toBeGreaterThan(144);
      expect(Math.abs(y - paths.height(x, z, 0))).toBeLessThan(0.07);
      expect((m[0] * 0.265 + m[2] * 0.964) * Math.sign(across)).toBeLessThan(
        -0.99
      );
    }
  }

  expect(poles).toBe(4);
  deck.dispose();
  geo.dispose();
});

it("uses the elevated survey once at Hawkestone and retains Westchester's piers", () => {
  for (const [tile, way, x, z, y] of [
    ["0_-2", 48951537, 617.9, -1216.3, 32.7],
    ["3_-10", 239677434, 3902.8, -9233.2, 90],
  ] as const) {
    const { data, geo } = decodeStreet(unpack("streets/" + tile), tile);
    const road = data.roads.find((r) => r.id === way)!;
    expect(road.surveyDeck).toBe(true);
    const seal = new Asphalt();
    seal.add(geo);
    expect(seal.height(x, z, 0)).toBeCloseTo(y, 0);

    const { geometry, nearCount } = buildStreets({
      roads: [road],
      corners: [],
      tracks: [],
    });

    if (way === 239677434) {
      expect(nearCount).toBeGreaterThan(0);
      const piers = new Asphalt();
      piers.add(geometry);
      expect(piers.height(x, z, 0)).toBe(0);
    } else {
      expect(nearCount).toBe(0);
    }

    geometry.dispose();
    geo.dispose();
  }
});

it("keeps the Clifton motorway ramp connected beyond the end of the survey", () => {
  const { data, geo } = decodeStreet(unpack("streets/0_-1"), "0_-1");
  const surface = new Asphalt();
  surface.add(geo);
  expect(surface.height(461.5, -140.1, 0)).toBe(0);
  const { geometry } = buildStreets(data);
  surface.add(geometry);

  for (const [x, z] of [
    [457.6, -132],
    [455, -148.2],
  ]) {
    for (let i = 0; i <= 20; i++) {
      const h = surface.height(
        x + ((463.4 - x) * i) / 20,
        z + ((-144.1 - z) * i) / 20,
        0
      );

      expect(h).toBeGreaterThan(48);
      expect(h).toBeLessThan(50);
    }
  }

  geometry.dispose();
  geo.dispose();
});

it("preserves Boulcott Street and Kumutoto Lane below the two Terrace bridges", () => {
  for (const [tile, x, z, gapX, gapZ] of [
    ["0_0", 506.2, 13.4, 504.8, 17.2],
    ["0_-1", 476.8, -51.2, 459.5, -60.7],
  ] as const) {
    const { data, geo } = decodeStreet(unpack("streets/" + tile), tile);
    const surface = new Asphalt();
    surface.add(geo);
    const below = surface.height(x, z, 0);
    expect(below).toBeGreaterThan(40);
    expect(surface.height(gapX, gapZ, 0)).toBe(0);
    const { geometry } = buildStreets(data);
    surface.add(geometry);
    expect(surface.height(x, z, below)).toBeCloseTo(below);
    expect(surface.height(x, z, below + 6)).toBeGreaterThan(below + 4);
    expect(surface.height(gapX, gapZ, 0)).toBeGreaterThan(46);
    geometry.dispose();
    geo.dispose();
  }
});

it("mounts the Kenepuru lamps along the curved west barrier facing traffic", () => {
  const bytes = readFileSync(root + "/lamps.bin");
  const { cells } = readLamps(new Uint8Array(bytes).buffer);
  const poses = [...cells.values()].flatMap((cell) => cell.poses);

  for (const [x, z, h] of [
    [6468.4, -14955, 45],
    [6473, -14919.1, 48.8],
    [6483.7, -14885.1, 52.2],
  ]) {
    const nearby = poses.filter(
      ({ elements: m }) => Math.hypot(m[12] - x, m[14] - z) < 3
    );

    expect(nearby).toHaveLength(1);
    expect(nearby[0].elements[13]).toBeCloseTo(h, 0);
    expect(nearby[0].elements[0]).toBeGreaterThan(0.9);
  }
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

it("cancels a departed page and ignores a late profile", async () => {
  let complete: () => void;

  const request = vi.spyOn(globalThis, "fetch").mockImplementation(
    () =>
      new Promise<Response>((resolve) => {
        complete = () => resolve(new Response(unpack("edges/5_11")));
      })
  );

  const city = new StreetSurvey("/other-city", {
    streets: [],
    edges: [[5, 11, 10, 55]],
  });

  const eye = new Vector3(1330, 35, 2872),
    view = new Frustum();

  try {
    city.update(eye, view);
    city.update(eye.setX(1720), view);
    expect(request).toHaveBeenCalledOnce();
    expect(request.mock.calls[0][0]).toBe(
      "/other-city/prepared/edges/5_11.bin"
    );
    city.update(eye.setX(2300), view);
    expect(request.mock.calls[0][1]?.signal?.aborted).toBe(true);
    complete!();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(city.group.children).toHaveLength(0);
  } finally {
    city.dispose();
    request.mockRestore();
  }
});

it("switches profile ranges without downloading or rebuilding the page", async () => {
  const shelters: NonNullable<StreetSurveyIndex["shelters"]> = [
    [1, 1330, 33, 2872, 0, 3, 1.4, "glass"],
  ];

  const city = new StreetSurvey("/other-city", {
    streets: [],
    edges: [[5, 11, 10, 55]],
    shelters,
  });

  const eye = new Vector3(1330, 35, 2872),
    view = new Frustum(),
    angle = pixelAngle.value;

  const fetchPage = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(
      async (url) =>
        new Response(
          String(url).includes("/shelters/")
            ? new Uint8Array(brotliDecompressSync(prepareShelters(shelters)))
            : unpack("edges/5_11")
        )
    );

  try {
    pixelAngle.value = 0.001;
    await vi.waitFor(() => {
      city.update(eye, view);
      expect(city.group.children[0]?.visible).toBe(true);
    });
    const mesh = city.group.children[0];

    if (!(mesh instanceof Mesh)) throw Error("Missing street mesh");
    const geometry = mesh.geometry;
    expect(geometry.drawRange).toEqual({ start: 0, count: 42 });
    expect(geometry.instanceCount).toBe(
      new Uint32Array(unpack("edges/5_11"), 0, 4)[1]
    );
    const shelter = mesh.getObjectByName("WCC bus shelters")!.children[0];

    if (!(shelter instanceof Mesh)) throw Error("Missing shelter");

    const release = vi.fn(),
      releaseShelter = vi.fn();

    geometry.addEventListener("dispose", release);
    shelter.geometry.addEventListener("dispose", releaseShelter);
    city.update(eye.setX(1720), view);
    expect(releaseShelter).toHaveBeenCalledOnce();
    expect(mesh.geometry).toBe(geometry);
    expect(geometry.drawRange).toEqual({ start: 42, count: 18 });
    expect(mesh.getObjectByName("WCC bus shelters")!.children).toHaveLength(2);
    city.update(eye.setX(1330), view);
    expect(geometry.drawRange).toEqual({ start: 0, count: 42 });
    expect(fetchPage).toHaveBeenCalledTimes(2);
    expect(release).not.toHaveBeenCalled();
    city.update(eye.setX(2300), view);
    expect(release).toHaveBeenCalledOnce();
    expect(city.group.children).toHaveLength(0);
  } finally {
    city.dispose();
    fetchPage.mockRestore();
    pixelAngle.value = angle;
  }
});

it("clears the surveyed Brooklyn carriageway only for the matching tile and location", () => {
  // To the nearest metre, so a new bake can put its middle in the next one.
  const [seed, x, z] = blocked["7/62/69"].find(
    ([, u, v]) => Math.hypot(u + 912, v - 2879) < 2
  )!;

  const data = {
    position: new Float32Array([x, 230, z, x + 22, 230, z - 19, x, 230, z]),
    extra: new Uint16Array([0, seed, 0, 0, 0, seed, 0, 0, 0, 1111, 0, 0]),
    index: new Uint16Array([0, 0, 0, 1, 1, 1, 2, 2, 2]),
  };

  clearStreetObstructions("7/62/68", data);
  expect(data.index.length).toBe(9);
  clearStreetObstructions("7/62/69", data);
  expect(Array.from(data.index)).toEqual([1, 1, 1, 2, 2, 2]);
});

it("hides a bus shelter's own model but not the house that shares its number", () => {
  const [seed, x, z, reach] = blocked["7/73/47"].find(
    ([, u, v, r]) => r && Math.hypot(u - 4667.6, v + 8628.5) < 1
  )!;

  const data = {
    position: new Float32Array(
      [
        [x, z],
        [x + reach / 2, z],
        [x, z + reach / 2],
        [x + reach + 3, z],
      ].flatMap(([u, v]) => [u, 180, v])
    ),
    extra: new Uint16Array([0, 1, 2, 3].flatMap(() => [0, seed, 0, 0])),
    // The second is a wall that starts beside the shelter and runs past it.
    index: new Uint16Array([0, 1, 2, 0, 1, 3]),
  };

  clearStreetObstructions("7/73/47", data);
  expect(Array.from(data.index)).toEqual([0, 1, 3]);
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
  const city: StreetSurveyIndex = JSON.parse(
    readFileSync(root + "/manifest.json", "utf8")
  ).survey;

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

  // Courtenay Place's: one a block of its own, and one each side of it that
  // the council has in a verandah's, cut from there by courtenay24.ts.
  for (const id of [90, 91, 92])
    expect(rows.find((row) => row[0] === id)?.[7]).toBe("glass");
});

it("stands bus shelters where the council's model and the photos have them", () => {
  const rows: NonNullable<StreetSurveyIndex["shelters"]> = JSON.parse(
    readFileSync(root + "/manifest.json", "utf8")
  ).survey.shelters;

  const at = (id: number) => rows.find((row) => row[0] === id)!;

  const off = (id: number, east: number, north: number) =>
    Math.hypot(at(id)[1] - east, at(id)[3] + north);

  // Beside a front path the register has it across, and in a bus bay 11 m on.
  expect(off(313, 4667.61, 8628.51)).toBeLessThan(0.5);
  expect(off(591, 736.9, -851.6)).toBeLessThan(0.5);
  // Two the register has as one, 6 m apart.
  expect(off(-9023, at(9023)[1], -at(9023)[3])).toBeGreaterThan(5);

  for (const [i, a] of rows.entries())
    for (const b of rows.slice(i + 1))
      expect(Math.hypot(a[1] - b[1], a[3] - b[3])).toBeGreaterThan(
        (a[6] + b[6]) / 2
      );
});

it("batches greyscale shelters and retains reflective glass at both distances", () => {
  const materials = shelterMaterials();
  expect(materials.glass.emissiveNode).toBeTruthy();
  expect(materials.glass.transparent).toBe(true);

  const city: StreetSurveyIndex = JSON.parse(
    readFileSync(root + "/manifest.json", "utf8")
  ).survey;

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
