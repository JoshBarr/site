import { readFileSync } from "node:fs";
import { createCanvas, type SKRSContext2D } from "@napi-rs/canvas";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import type { Point } from "../../../../src/components/scene/assets/modelPack";
import type { TileIndex } from "../../../../src/components/scene/terrain/manifest";
import { type Bounds, drape, groundUnder } from "../drape";
import { chance } from "../monuments/shore";
import { beachCarPark, freybergBoards } from "./freybergPaving";

// The waterfront's concrete, brick and asphalt from the railway station to
// Odlins Plaza, and at Freyberg Beach, painted on sheets that lie on the ground (../drape.ts). What's
// left clear is the terrain's own: lawns, beds and the island.
//
// Each area in paving.json was traced off the council's aerial photo of 2025,
// in metres east and north of the waterfront's origin, and drawn in the order
// it's listed. Its tone is by eye from the photo. scripts/terrain/build_turf.py
// reads them as well, so no grass grows through. Slabs are about as big as the
// photo has them, and which are darker than the rest is made up.

interface Area {
  name: string;
  tone: string;
  ring: Plan[];
  /** Laid in squares: how big, m, and turned how far from east, degrees. */
  slabs?: [size: number, turn: number];
  /** Joints or drains straight across: how far apart, m, and which way. */
  bands?: [gap: number, turn: number];
}

interface Sheet {
  id: string;
  name: string;
  bounds: Bounds;
  /** Pixels a metre. */
  fine: number;
  areas: Area[];
  extra?: (ctx: SKRSContext2D) => void;
}

const areas: Record<"south" | "north" | "freyberg", Area[]> = JSON.parse(
  readFileSync("scripts/cities/wellington/waterfront/paving.json", "utf8")
);

/** These have a finer sheet of their own: it's the tiles that need it. */
const ODLINS = ["Odlins Plaza", "the triangle by the wharf"];

const SHEETS: Sheet[] = [
  {
    id: "waterfront-north",
    name: "northern waterfront's paving",
    bounds: { west: -124, east: 236, north: -692, south: 60 },
    fine: 2.5,
    areas: areas.north,
    extra: carPark,
  },
  {
    id: "waterfront-south",
    name: "waterfront's paving",
    bounds: { west: -112, east: 104, north: 40, south: 484 },
    fine: 3,
    areas: areas.south.filter((area) => !ODLINS.includes(area.name)),
    extra: lane,
  },
  {
    id: "waterfront-odlins",
    name: "Odlins Plaza's paving",
    bounds: { west: -24, east: 68, north: 396, south: 480 },
    fine: 9,
    areas: areas.south.filter((area) => ODLINS.includes(area.name)),
    extra: plaza,
  },
  {
    id: "freyberg-car-park",
    name: "Freyberg Beach's car park",
    bounds: { west: 804, east: 904, north: 512, south: 608 },
    fine: 10,
    areas: areas.freyberg,
    extra: beachCarPark,
  },
];

const RADIANS = Math.PI / 180;

/** The way Odlins Plaza is set out: along the building's front, then across. */
const PLAZA_TURN = -23.6;

/** Its dark tiles among the posts, and whether there's a pale cap on each. */
const TILES: [e: number, n: number, cap?: boolean][] = [
  [26.4, -418.2, true],
  [31.8, -416.3],
  [35.8, -418],
  [39.2, -419.4],
  [42.9, -421.3],
  [46.5, -422.8, true],
  [50.4, -424.5],
  [24.7, -421.8],
  [28.4, -423.5],
  [33.7, -421.5],
  [37.5, -423],
  [41.3, -424.8],
  [45, -426.3],
  [23.2, -425.7],
  [26.8, -427.3],
  [32.2, -425.2, true],
  [35.8, -427],
  [39.5, -428.6, true],
  [43.3, -430.2],
  [48.7, -428.1],
  [30.7, -429],
  [34.2, -430.6, true],
  [38, -432.2],
  [46.9, -431.8, true],
  [41.6, -433.9, true],
  [45.3, -435.5],
];

const grey = (tone: number) => {
  const own = Math.round(Math.min(Math.max(tone, 0), 255));

  return `rgb(${own},${own},${own})`;
};

/** An area's outline, or a line, on a canvas that's in metres east and south. */
function trace(ctx: SKRSContext2D, ring: readonly Plan[]) {
  ctx.beginPath();

  for (const [e, n] of ring) ctx.lineTo(e, -n);
}

function pave(ctx: SKRSContext2D, area: Area, any: () => number) {
  const { ring, tone, slabs, bands } = area;
  const base = parseInt(tone.slice(1, 3), 16);
  trace(ctx, ring);
  ctx.closePath();
  ctx.fillStyle = tone;
  ctx.fill();
  ctx.save();
  ctx.clip();

  const [e, n] = ring[0];
  const reach = Math.max(...ring.map(([x, y]) => Math.hypot(x - e, y - n)));
  ctx.translate(e, -n);

  if (!slabs) {
    // Asphalt's never one grey: it's been dug up, and patched.
    const patches = Math.round((reach * reach) / 500);

    for (let i = 0; i < patches; i++) {
      ctx.save();
      ctx.translate((any() * 2 - 1) * reach, (any() * 2 - 1) * reach);
      ctx.rotate(any() * 3);
      ctx.fillStyle = grey(base + (any() - 0.6) * 14);
      ctx.fillRect(0, 0, 2 + 9 * any() ** 2, 1.5 + 16 * any() ** 2);
      ctx.restore();
    }
  }

  const [size, turn] = slabs ?? bands ?? [0, 0];
  // The canvas goes south, so it's the other way round.
  ctx.rotate(-turn * RADIANS);
  const count = size ? Math.ceil(reach / size) : 0;

  if (slabs)
    for (let i = -count; i < count; i++)
      for (let j = -count; j < count; j++) {
        const odd = any();
        // Most are much the same, and a few are replacements.
        const own = (any() - 0.5) * 5 - (odd < 0.1 ? 7 : 0);
        ctx.fillStyle = grey(base + own);
        ctx.fillRect(i * size, j * size, size, size);
      }

  ctx.strokeStyle = grey(base + (slabs ? 17 : -18));
  ctx.lineWidth = slabs ? 0.09 : 0.22;
  ctx.beginPath();

  for (let i = -count; i <= count; i++) {
    ctx.moveTo(i * size, -reach);
    ctx.lineTo(i * size, reach);

    if (!slabs) continue;
    ctx.moveTo(-reach, i * size);
    ctx.lineTo(reach, i * size);
  }

  if (count) ctx.stroke();
  ctx.restore();
}

function line(ctx: SKRSContext2D, path: Plan[], tone: string, width: number) {
  trace(ctx, path);
  ctx.strokeStyle = tone;
  ctx.lineWidth = width;
  ctx.stroke();
}

/** Odlins Plaza's tiles, and what else is laid in the paving down there. */
function plaza(ctx: SKRSContext2D) {
  // The kerb along the Odlins Building's front, and its drain.
  line(
    ctx,
    [
      [3.6, -426.4],
      [34.5, -453.6],
      [61.4, -478.6],
    ],
    "#989898",
    0.8
  );
  line(
    ctx,
    [
      [3.2, -427],
      [34.1, -454.2],
      [61, -479.2],
    ],
    "#4a4a4a",
    0.25
  );

  for (const [e, n, cap] of TILES) {
    ctx.save();
    ctx.translate(e, -n);
    ctx.rotate(-PLAZA_TURN * RADIANS);
    ctx.fillStyle = "#4b4b4b";
    ctx.fillRect(-0.98, -0.98, 1.96, 1.96);
    // They're gratings, or cobbles: lighter lines across.
    ctx.strokeStyle = "#5a5a5a";
    ctx.lineWidth = 0.1;

    for (let k = -3; k <= 3; k++) {
      ctx.beginPath();
      ctx.moveTo(-0.98, k * 0.27);
      ctx.lineTo(0.98, k * 0.27);
      ctx.stroke();
    }

    if (cap) {
      ctx.fillStyle = "#cfcfcf";
      ctx.fillRect(-0.2, -0.2, 0.4, 0.4);
    }

    ctx.restore();
  }
}

/** What's laid in the asphalt round the Boatshed. */
function lane(ctx: SKRSContext2D) {
  // Pale strips across the way through behind it.
  for (let i = 0; i < 9; i++) {
    const [e, n] = [29.5 + i * 2.7, -366.5 + i * 3.5];
    line(
      ctx,
      [
        [e - 3.6, n - 3],
        [e + 3.6, n + 3],
      ],
      "#a2a2a2",
      0.4
    );
  }

  // And the star by the wharewaka, of white and grey stones.
  const [e, n] = [44.6, -362.7];

  for (const [reach, tone] of [
    [4.5, "#d2d2d2"],
    [3.3, "#8a8a8a"],
    [2.9, "#d2d2d2"],
    [1.7, "#8a8a8a"],
    [1.3, "#d2d2d2"],
  ] as const) {
    ctx.beginPath();

    for (let k = 0; k < 4; k++) {
      const at = (turn: number, r: number): Plan => [
        e + Math.cos(turn) * r,
        -n + Math.sin(turn) * r,
      ];

      const turn = (k * Math.PI) / 2;

      if (!k) ctx.moveTo(...at(0, reach));
      ctx.quadraticCurveTo(
        ...at(turn + Math.PI / 4, reach * 0.3),
        ...at(turn + Math.PI / 2, reach)
      );
    }

    ctx.closePath();
    ctx.fillStyle = tone;
    ctx.fill();
  }

  // The crossing in front of the arena's car park.
  ctx.save();
  trace(ctx, [
    [-78, -41.5],
    [-68, -41.5],
    [-66, -49],
    [-73, -56],
  ]);
  ctx.clip();

  for (let i = 0; i < 16; i++)
    line(
      ctx,
      [
        [-80, -41.8 - i],
        [-64, -41.8 - i],
      ],
      "#b8b8b8",
      0.5
    );
  ctx.restore();
}

/** Rows of bays, as the photo has them: along a line, either side or one. */
function carPark(ctx: SKRSContext2D) {
  const rows: [from: Plan, to: Plan, sides: number[]][] = [
    // Behind Shed 21.
    [[85, 482], [119, 523], [1]],
    [
      [87, 466],
      [116, 501],
      [-1, 1],
    ],
    [
      [62, 459],
      [84, 462],
      [-1, 1],
    ],
    [[108, 457], [117, 502], [-1]],
    // By the arena, off Jervois Quay.
    [[-104, 14], [-101, -8], [1]],
  ];

  ctx.strokeStyle = "#b4b4b4";
  ctx.lineWidth = 0.4;

  for (const [[a, b], [c, d], sides] of rows) {
    const long = Math.hypot(c - a, d - b);
    const [x, y] = [(c - a) / long, (d - b) / long];

    for (const side of sides)
      for (let k = 0; k * 2.5 <= long; k++) {
        const [e, n] = [a + x * k * 2.5, b + y * k * 2.5];
        trace(ctx, [
          [e, n],
          [e - y * side * 5, n + x * side * 5],
        ]);
        ctx.stroke();
      }
  }
}

function draw({ bounds, areas, extra }: Sheet, scale: number) {
  const { west, east, north, south } = bounds;
  const canvas = createCanvas((east - west) * scale, (south - north) * scale);
  const ctx = canvas.getContext("2d");
  ctx.scale(scale, scale);
  ctx.translate(-west, -north);
  const any = chance(17);

  for (const area of areas) pave(ctx, area, any);
  extra?.(ctx);

  return canvas;
}

/** Each sheet, its picture and where that's to be saved. */
export const waterfrontPaving = (index: TileIndex, origin: Point) =>
  Promise.all([
    ...SHEETS.map(async (sheet) => {
      const ground = await groundUnder(index, origin, sheet.bounds);
      const mask = draw(sheet, 0.5);
      const { width, height } = mask;

      const { data } = mask.getContext("2d").getImageData(0, 0, width, height);

      return {
        id: sheet.id,
        name: sheet.name,
        map: sheet.id + ".png",
        surface: drape(ground, sheet.bounds, data),
        image: await draw(sheet, sheet.fine).encode("png"),
      };
    }),
    freybergBoards(),
  ]);
