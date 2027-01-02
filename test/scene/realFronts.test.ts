import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { panels } from "../../scripts/buildings/fronts/bays.mjs";
import { drawFronts, tally } from "../../scripts/buildings/fronts/draw.mjs";
import { dress, readWalls } from "../../scripts/buildings/fronts/dress.mjs";
import { blankFar, nameOf } from "../../scripts/buildings/fronts/large.mjs";
import {
  pack,
  readFronts,
  unpack,
} from "../../scripts/buildings/fronts/place.mjs";
import { unpack as unpackTile } from "../../scripts/buildings/fronts/tile.mjs";
import {
  blockOf,
  blocksOn,
  coversIn,
  cutsIn,
  leaveMistaken,
  leaveOut,
  leavePartsOut,
  modelled,
  trianglesOf,
} from "../../scripts/buildings/modelled.mjs";
import {
  compactShell,
  compactWindows,
  prepareBuildingTile,
} from "../../scripts/buildings/prepare";
import { decodeTile } from "../../src/components/scene/buildings/decode";
import type { BuildingsManifest } from "../../src/components/scene/buildings/manifest";
import {
  CLADDING,
  WINDOWLESS_SEED,
} from "../../src/components/scene/buildings/seed";
import {
  decodeWindows,
  faceLookup,
} from "../../src/components/scene/buildings/windowLayout";
import { VERTICAL_SCALE } from "../../src/components/scene/terrain/scale";

const TILE = "67/76";

/** Has Ākau Tangi Sport Centre, and large buildings that nobody's read. */
const SPORTS = "69/70";

/** A tile of the survey, ready to publish but for its real fronts. */
async function surveyed(name: string, level = 7) {
  const survey: BuildingsManifest = JSON.parse(
    await readFile("public/buildings/manifest.json", "utf8")
  );

  const { tiles } = survey.levels.find((l) => l.level === level)!;

  const [, , minX, minZ, maxX, maxZ] = tiles.find(
    ([x, y]) => `${x}/${y}` === name
  )!;

  const file = await readFile(`public/buildings/${level}/${name}.bin`);

  return {
    frame: { minX, minZ, maxX, maxZ, encoding: survey.encoding },
    windows: await readFile(`public/buildings/${level}/${name}.win`).catch(
      () => undefined
    ),
    shell: await compactShell(
      await prepareBuildingTile(new Uint8Array(file).buffer, survey.encoding)
    ),
  };
}

type Frame = Awaited<ReturnType<typeof surveyed>>["frame"];

/** The same with its fronts drawn, from what was read or as if nothing was. */
async function fronted(name: string, read: boolean) {
  const { frame, shell: survey, windows } = await surveyed(name);
  const readings = read ? (await readFronts()).get(name)! : [];
  const drawn = await drawFronts(survey, windows, readings, frame);

  if (!drawn) throw Error("Nothing was drawn on " + name);

  const layout = await decodeWindows(
    new Uint8Array(await compactWindows(drawn.windows!, 7)).buffer,
    7
  );

  return { ...drawn, frame, survey, readings, layout };
}

describe("the openings read off the photos", () => {
  it("come back from their files as they went in, to the centimetre", () => {
    const wall = {
      tile: "64/64",
      a: [265.23, -339.42],
      b: [276, -343.23],
      low: 78.58,
      high: 91.5,
      items: [
        { kind: "w", left: 1.69, right: 2.99, sill: 89.28, head: 91.01 },
        {
          kind: "v",
          left: 3,
          right: 6.25,
          sill: 78.6,
          head: 80.9,
          posts: 2,
        },
      ],
    };

    const walls = [
      wall,
      { ...wall, tile: "64/65", low: -1.2, items: [] },
      { ...wall, tile: "64/65", items: [{ ...wall.items[1], posts: 0 }] },
    ];

    expect(unpack(pack(walls))).toEqual(walls);
  });
});

describe("a tile with its real fronts", () => {
  it("has each opening on a wall that's there, and no corner moved", async () => {
    const { frame, shell, layout } = await fronted(TILE, true);
    const published = await compactShell(shell, true);

    const [before, after] = await Promise.all(
      [shell, published].map(async (tile) => decodeTile(tile, frame))
    );

    expect(after.data!.position).toEqual(before.data!.position);
    expect(after.data!.index).toEqual(before.data!.index);

    // A real tile's worth of openings, each on a wall of two triangles.
    const { walls, boxes } = layout;
    expect(boxes.length / 4).toBeGreaterThan(100);

    const { index, position } = after.data!;
    const find = faceLookup(index, position.length / 3);

    for (let i = 0; i < walls.length; i += 6) {
      if (!walls[i + 4]) continue;
      const [a, b, c, d] = walls.subarray(i, i + 4);
      expect(find(a, b, c, d)).toHaveLength(2);
    }

    for (let i = 0; i < boxes.length; i += 4) {
      expect(boxes[i + 1]).toBeGreaterThan(boxes[i]);
      expect(boxes[i + 3] & 8191).toBeGreaterThan(boxes[i + 2] & 8191);
    }
  });
});

describe("a wall with another on top of it", () => {
  // Reading Cinemas' street front: two storeys on one line, 0.4 m apart.
  const [a, b] = [
    [1062.05, 815.36],
    [1074.88, 821.19],
  ];

  /** How much of a tile's walls stand on that line, m². */
  function standing(
    shell: ArrayBuffer,
    { minX, minZ, maxX, maxZ, encoding: { rel, ground } }: Frame
  ) {
    const { words, index } = unpackTile(shell);
    let area = 0;

    for (let i = 0; i < index.length; i += 3) {
      const [p, q, r] = index.slice(i, i + 3).map((v) => {
        const [x, z, y, , base] = words.slice(6 * v, 6 * v + 5);

        return {
          x: minX + (x / 65535) * (maxX - minX),
          y:
            (((base & 8191) / 65535) * ground.range + ground.min) *
              VERTICAL_SCALE +
            (y / 65535) * rel.range,
          z: minZ + (z / 65535) * (maxZ - minZ),
        };
      });

      const onLine = [p, q, r].every(
        ({ x, z }) =>
          Math.min(
            Math.hypot(x - a[0], z - a[1]),
            Math.hypot(x - b[0], z - b[1])
          ) < 0.1
      );

      if (!onLine) continue;

      const [u, v] = [q, r].map(({ x, z, y }) => [
        (x - p.x) * (b[0] - a[0]) + (z - p.z) * (b[1] - a[1]),
        y - p.y,
      ]);

      area +=
        Math.abs(u[0] * v[1] - u[1] * v[0]) /
        2 /
        Math.hypot(b[0] - a[0], b[1] - a[1]);
    }

    return area;
  }

  it("keeps both when what was read is drawn on them", async () => {
    const { shell, survey, frame } = await fronted("66/65", true);

    // 14 m wide, and 8 m and 9.8 m tall.
    const before = standing(survey, frame);
    expect(before).toBeGreaterThan(250);
    expect(standing(shell, frame)).toBeCloseTo(before, 0);
  });
});

describe("a wall that isn't four-cornered", () => {
  it("has the windows read on it, on a measured building", async () => {
    // Wellington Museum, whose nearest corners are boards along its eaves.
    const { frame, shell, windows } = await surveyed("65/63");
    const read = (await readFronts()).get("65/63")!;
    const odd = read.filter((wall: { odd?: true }) => wall.odd);
    const items = odd.flatMap((wall: { items: unknown[] }) => wall.items);
    const drawn = () => tally.windows + tally.panes + tally.doors;
    const before = drawn();
    const { windows: laid } = (await drawFronts(shell, windows, odd, frame))!;

    expect(items.length).toBeGreaterThan(70);
    const hung = drawn() - before;
    expect(hung).toBeGreaterThan(0.9 * items.length);

    // They're on panels, and the scene's told which walls those are, or close
    // up it'd set their glass back behind the wall.
    const { walls } = await decodeWindows(new Uint8Array(laid!).buffer, 0);
    let onPanels = 0;

    for (let i = 0; i < walls.length; i += 6)
      if (walls[i + 5]) onPanels += walls[i + 4];
    expect(onPanels).toBeGreaterThan(0.9 * hung);
    expect(onPanels).toBeLessThanOrEqual(hung);
  });

  it("has a pane cut short where it crosses a slope, but not a window", () => {
    const gable = { inside: (u: number, y: number) => y < 6 - u };
    const opening = { left: 1, right: 2.5, sill: 1, head: 5 };

    const on = (kind: string) =>
      panels(gable, [{ kind, ...opening }]).flatMap(({ items }) => items);

    expect(on("p")).toEqual([{ kind: "p", ...opening, head: 3 }]);
    expect(on("w")).toEqual([]);
  });
});

describe("a tile's large buildings", () => {
  /** By name, whether each has any vertex the shader would put windows on. */
  const windowed = (shell: ArrayBuffer) => {
    const { words, material } = unpackTile(shell);
    const found = new Map<number, boolean>();

    for (let v = 0; v < material.length; v++) {
      const rows = material[v] & 255;
      const name = nameOf(words, v) & ~WINDOWLESS_SEED;
      const lit = !(words[6 * v + 5] & WINDOWLESS_SEED);
      found.set(name, (found.get(name) ?? false) || (lit && rows > 0));
    }

    return found;
  };

  it("have no made-up windows, and its houses keep theirs", async () => {
    const { survey, shell, blank, layout } = await fronted(SPORTS, false);
    const [before, after] = [survey, shell].map(windowed);

    const names = [...blank.keys()].map((name) => name & ~WINDOWLESS_SEED);
    expect(names.length).toBeGreaterThan(3);

    for (const name of names) expect(after.get(name)).toBe(false);

    for (const [name, had] of before)
      if (!names.includes(name)) expect(after.get(name)).toBe(had);

    // Nor has a wall of theirs any opening of its own.
    const { words } = unpackTile(shell);
    const { walls } = layout;

    for (let i = 0; i < walls.length; i += 6) {
      if (!walls[i + 4]) continue;
      const name = nameOf(words, walls[i]) & ~WINDOWLESS_SEED;
      expect(names).not.toContain(name);
    }
  });

  it("are as blank from far off", async () => {
    const { blank } = await fronted(SPORTS, false);
    const near = new Map([...blank].map(([name, own]) => [name, [own]]));
    const { shell, frame } = await surveyed("34/35", 6);
    const tile = unpackTile(shell);

    const names = () =>
      new Set<number>(
        tile.material.map((_: number, v: number) => nameOf(tile.words, v))
      );

    const shared = [...names()].filter(
      (name) => near.has(name) && !(name & WINDOWLESS_SEED)
    );

    expect(shared.length).toBeGreaterThan(0);
    expect(blankFar(tile, near, frame)).toBe(true);

    for (const name of shared) expect(names()).not.toContain(name);
  });

  it("have holes for the glass that was read off their photos", async () => {
    const { readings, blank, glass, shell, frame } = await fronted(
      SPORTS,
      true
    );

    const unread = await fronted(SPORTS, false);
    expect(blank.size).toBeLessThan(unread.blank.size);
    expect(unread.glass).toEqual([]);

    const panes = readings
      .flatMap(({ items }) => items)
      .filter(({ kind }) => kind === "p").length;

    expect(panes).toBeGreaterThan(50);
    const cut = glass.flatMap((own) => own.panes);
    expect(cut.length).toBeGreaterThan(panes / 2);

    // Nothing's left standing in the middle of one.
    const survey: BuildingsManifest = JSON.parse(
      await readFile("public/buildings/manifest.json", "utf8")
    );

    const { data } = await decodeTile(await compactShell(shell), {
      ...frame,
      encoding: survey.encoding,
    });

    const { position, index } = data!;

    const corner = (i: number) =>
      [0, 1, 2].map((k) => position[3 * index[i] + k]);

    for (const { at, right, panes: own } of glass) {
      const [l, r, low, high] = own[0];
      const u = (l + r) / 2;
      const y = (low + high) / 2;
      const [x, z] = [at[0] + right[0] * u, at[1] + right[1] * u];

      for (let i = 0; i < index.length; i += 3) {
        const flat = [i, i + 1, i + 2].map((v) => {
          const [cx, cy, cz] = corner(v);
          const [dx, dz] = [cx - x, cz - z];

          return {
            u: dx * right[0] + dz * right[1],
            d: dx * right[1] - dz * right[0],
            y: cy - y,
          };
        });

        // Only what's in the plane of the wall.
        if (flat.some(({ d }) => Math.abs(d) > 0.02)) continue;

        const sides = flat.map((p, k) => {
          const q = flat[(k + 1) % 3];

          return Math.sign(p.u * q.y - p.y * q.u);
        });

        expect(Math.abs(sides[0] + sides[1] + sides[2])).toBeLessThan(3);
      }
    }
  }, 20_000);

  it("have their glass where the models bake was told", async () => {
    const { glass } = await fronted(SPORTS, true);
    const file = await readFile("scripts/buildings/fronts/glass.json", "utf8");
    expect(JSON.parse(file)["7/" + SPORTS]).toEqual(glass);
  });
});

/** The survey's origin, NZTM. */
async function originOf() {
  const { origin }: BuildingsManifest & { origin: [number, number] } =
    JSON.parse(await readFile("public/buildings/manifest.json", "utf8"));

  return origin;
}

/** How much wall there is in a tile, seen square on, m2. */
function wallsOf(
  { words, index }: { words: number[]; index: number[] },
  { minX, minZ, maxX, maxZ, encoding: { rel } }: Frame
) {
  let sum = 0;

  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = index
      .slice(i, i + 3)
      .map((v) => [
        (words[6 * v] / 65535) * (maxX - minX),
        (words[6 * v + 1] / 65535) * (maxZ - minZ),
        (words[6 * v + 2] / 65535) * rel.range,
      ]);

    const [p, q] = [b, c].map((d) => d.map((n, k) => n - a[k]));

    sum += Math.hypot(p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2]) / 2;
  }

  return sum;
}

describe("a building the scene has a model of", () => {
  // Where each stands at each level it's on.
  it.each([
    ["Tākina", 7, "66/65"],
    ["Tākina", 6, "33/32"],
    ["Waitohi", 7, "70/50"],
    ["Waitohi", 6, "35/25"],
  ])("leaves %s out at level %i, and nothing else", async (_, level, name) => {
    const { shell, frame } = await surveyed(name, level);

    const { rings } = await modelled(await originOf());
    const tile = unpackTile(shell);
    const before = tile.index.length;
    expect(leaveOut(tile, rings, frame)).toBe(true);
    const share = tile.index.length / before;
    expect(share).toBeLessThan(1);
    expect(share).toBeGreaterThan(0.97);
    expect(leaveOut(tile, rings, frame)).toBe(false);
  });

  // The Town Hall's scaffolding, from the year it was surveyed, and the
  // council's own City to Sea Bridge, which is 3% of the finer tile.
  it.each([
    [7, "65/64"],
    [6, "32/32"],
  ])("leaves out what's gone since, at level %i", async (level, name) => {
    const { shell, frame } = await surveyed(name, level);
    const { parts } = await modelled(await originOf());
    const tile = unpackTile(shell);
    const before = tile.index.length;
    expect(leavePartsOut(tile, parts, frame)).toBe(true);
    const share = tile.index.length / before;
    expect(share).toBeLessThan(1);
    // Most of it is Civic Square's terrace, steps and pyramid: one block of the
    // council's, and modelled by hand now.
    expect(share).toBeGreaterThan(0.87);
    expect(leavePartsOut(tile, parts, frame)).toBe(false);
  });

  // The Meridian building, which the council has straight down to the sea under
  // its upper floors.
  it.each([
    [7, "65/63"],
    [6, "32/31"],
  ])("cuts away the walls under it, at level %i", async (level, name) => {
    const { shell, frame } = await surveyed(name, level);
    const { parts } = await modelled(await originOf());
    const under = parts.filter(({ cut }) => cut);
    const tile = unpackTile(shell);
    const before = { ...tile, index: [...tile.index] };
    const count = tile.words.length / 6;
    const cuts = cutsIn(parts, frame)!;
    // They're cut, not left out.
    expect(leavePartsOut(tile, under, frame)).toBe(false);
    expect(cuts.from(tile)).toBe(true);
    expect(tile.words).toHaveLength(tile.material.length * 6);
    expect(tile.words.slice(0, 6 * count)).toEqual(
      before.words.slice(0, 6 * count)
    );
    // All there was of its roofs, and some of its walls.
    const [old, now] = [before, tile].map((own) => trianglesOf(own, frame));
    const roof = (own: typeof now) => own.roof.reduce((a, b) => a + b, 0);
    expect(roof(now) / roof(old)).toBeCloseTo(1, 4);
    // What's left there is a corner's rounding, no more.
    const left = wallsOf(tile, frame);
    expect(wallsOf(before, frame) - left).toBeGreaterThan(300);
    cuts.from(tile);
    expect(left - wallsOf(tile, frame)).toBeLessThan(1);
  });

  it("cuts a wall where it's told, and its glass and windows there", () => {
    const encoding = {
      rel: { min: 0, range: 65.535 },
      ground: { min: 0, range: 0 },
    };

    const frame = { minX: 0, minZ: 0, maxX: 65.535, maxZ: 65.535, encoding };

    const ring = [
      [10, 5],
      [20, 5],
      [20, 15],
      [10, 15],
    ];

    const wall = { ring, high: 5, dark: false, cut: true };
    expect(cutsIn([{ ...wall, cut: false }], frame)).toBeUndefined();

    // A wall 30 m long and 10 m high, which the cut goes through the middle of.
    const corners = [
      [0, 0],
      [30, 0],
      [30, 10],
      [0, 10],
    ];

    const tile = {
      words: corners.flatMap(([x, y]) => [
        x * 1000,
        10000,
        y * 1000,
        y * 100,
        0,
        7,
      ]),
      index: [0, 1, 2, 0, 2, 3],
      material: [3, 3, 3, 3],
    };

    for (const way of [ring, ring.toReversed()]) {
      const own = {
        words: [...tile.words],
        index: [...tile.index],
        material: [...tile.material],
      };

      const cuts = cutsIn([{ ...wall, ring: way }], frame)!;
      expect(cuts.from(own)).toBe(true);
      let area = 0;

      for (let i = 0; i < own.index.length; i += 3) {
        const [a, b, c] = own.index.slice(i, i + 3).map((v) => {
          const [x, , y, drop] = own.words.slice(6 * v, 6 * v + 4);
          // What goes evenly up it still does.
          expect(Math.abs(drop - y / 10)).toBeLessThan(1);

          return [x / 1000, y / 1000];
        });

        const size =
          ((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;

        // All still face the way they did.
        expect(size).toBeGreaterThan(0);
        area += size;
        const [x, y] = [0, 1].map((k) => (a[k] + b[k] + c[k]) / 3);
        expect(x > 10 && x < 20 && y < 5).toBe(false);
      }

      expect(area).toBeCloseTo(250, 1);

      const at = (l: number, r: number, low: number, high: number) =>
        cuts.hides([0, 10], [30, 10], { l, r, low, high });

      expect(at(12, 14, 1, 3)).toBe(true);
      expect(at(12, 14, 6, 8)).toBe(false);
      expect(at(2, 4, 1, 3)).toBe(false);

      const glass = { at: [0, 10], right: [1, 0] };

      expect(
        cuts.left([
          {
            ...glass,
            panes: [
              [12, 14, 1, 3],
              [22, 24, 1, 3],
            ],
          },
          { ...glass, panes: [[15, 16, 1, 3]] },
        ])
      ).toEqual([{ ...glass, panes: [[22, 24, 1, 3]] }]);
    }
  });

  // A tennis court's fence in Ngaio, close by a house.
  it("leaves out what was never a building, and all of it", async () => {
    const { shell, frame } = await surveyed("64/56");
    const { mistaken } = await modelled(await originOf());
    const tile = unpackTile(shell);
    const before = trianglesOf(tile, frame);
    expect(leaveMistaken(tile, mistaken, frame)).toBe(true);
    const after = trianglesOf(tile, frame);

    const left = new Map(
      after.names.map((name, i): [number, number] => [name, after.all[i]])
    );

    const cut = before.names.flatMap((name, i) =>
      left.get(name) === before.all[i] ? [] : [left.get(name) ?? 0]
    );

    expect(cut).toEqual([0]);
    expect(leaveMistaken(tile, mistaken, frame)).toBe(false);
  });

  // Coarser tiles hardly have any umbrellas, only their lights.
  it("leaves out umbrellas and the lights in them", async () => {
    const { shell, frame } = await surveyed("62/62");
    const { parts } = await modelled(await originOf());
    const umbrellas = parts.filter(({ dark }) => dark);
    const tile = unpackTile(shell);
    const [before, lights] = [tile.index.length, tile.h[6]];
    expect(leavePartsOut(tile, umbrellas, frame)).toBe(true);
    const share = tile.index.length / before;
    expect(share).toBeLessThan(1);
    expect(share).toBeGreaterThan(0.95);
    expect(tile.h[6]).toBeLessThan(lights);
    expect(tile.h[6]).toBeGreaterThan(lights * 0.9);
    expect(leavePartsOut(tile, umbrellas, frame)).toBe(false);

    // Parts that aren't dark leave the lights alone.
    const lit = unpackTile(shell);
    const plain = umbrellas.map((part) => ({ ...part, dark: false }));
    expect(leavePartsOut(lit, plain, frame)).toBe(true);
    expect(lit.h[6]).toBe(lights);
  });

  it("draws no windows behind a modelled wall", async () => {
    const { frame, shell, windows } = await surveyed("74/70");
    const covered = coversIn(frame, await originOf());
    const before = tally.covered;
    const readings = (await readFronts()).get("74/70")!;
    await drawFronts(shell, windows, readings, frame, covered);
    expect(tally.covered - before).toBeGreaterThan(5);

    // A tile with no models in it is left alone.
    const elsewhere = await surveyed(TILE);
    expect(coversIn(elsewhere.frame, await originOf())).toBeUndefined();
  });
});

describe("a building whose walls were graded off photos", () => {
  // Saint Gerard's Monastery, which is brick, and the survey has no say in it.
  it.each([
    [7, "67/65"],
    [6, "33/32"],
  ])("has them, and no other does, at level %i", async (level, name) => {
    const { shell, frame } = await surveyed(name, level);

    const sites = JSON.parse(
      await readFile("scripts/buildings/fronts/public.json", "utf8")
    );

    const site = sites.findIndex(
      (s: { name: string }) => s.name === "Saint Gerard's Monastery"
    );

    const [east, north] = await originOf();

    const ring = sites[site].ring.map(([e, n]: [number, number]) => [
      e - east,
      north - n,
    ]);

    const walls = await readWalls([east, north]);
    const tile = unpackTile(shell);
    const own = blocksOn(tile, [ring], frame);
    const before = { words: [...tile.words], material: [...tile.material] };
    expect(own.size).toBeGreaterThan(0);

    const mine = walls.filter(
      (w: { ring: number[][] }) => w.ring[0].join() === ring[0].join()
    );

    expect(mine).toHaveLength(1);
    expect(dress(tile, mine, frame)).toBe(true);

    // Its chance, its roof's tone and whether it's lit stay as they were.
    const wrong = before.material.filter((material, v) => {
      const at = 6 * v;
      const seed = before.words[at + 5];
      const graded = own.has(blockOf(nameOf(before.words, v)));
      const kind = (material & ~768) | (CLADDING.brick << 8);
      const tone = (seed & ~(31 << 5)) | ((mine[0]?.tone ?? 0) << 5);

      return (
        tile.material[v] !== (graded ? kind : material) ||
        tile.words[at + 5] !== (graded ? tone : seed)
      );
    });

    expect(wrong).toHaveLength(0);

    const others = (words: number[]) => words.filter((_, i) => i % 6 !== 5);
    expect(others(tile.words)).toEqual(others(before.words));

    // Nothing's near a tile with none in it.
    expect(dress(tile, [], frame)).toBe(false);
  });
});
