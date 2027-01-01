import { createCanvas, type SKRSContext2D } from "@napi-rs/canvas";
import { BufferGeometry, Float32BufferAttribute } from "three/webgpu";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { VERTICAL_SCALE } from "../../../../src/components/scene/terrain/scale";
import { chance } from "../monuments/shore";
import {
  BAY_LINES,
  DECK,
  POOL,
  type Turned,
  WALK,
  WALK_ENDS,
  walkSides,
} from "./freyberg";

// What's painted on Freyberg Beach's car park, and its walkway's boards, for
// paving.ts. The lines and the islands are off LINZ's aerial photo of 2025. The
// boards are about as wide as they are there, and their greys are made up.

const PAINT = "#b2b2b2";

/** A canvas goes east and south, in metres. */
function path(ctx: SKRSContext2D, line: readonly Plan[]) {
  ctx.beginPath();

  for (const [e, n] of line) ctx.lineTo(e, -n);
}

function stroke(
  ctx: SKRSContext2D,
  line: readonly Plan[],
  tone: string,
  wide: number
) {
  path(ctx, line);
  ctx.strokeStyle = tone;
  ctx.lineWidth = wide;
  ctx.stroke();
}

/** Nobody's to park here: an outline, and lines slanting across it. */
function hatch(
  ctx: SKRSContext2D,
  at: Turned,
  [u0, u1]: readonly [number, number],
  [v0, v1]: readonly [number, number],
  tone: string
) {
  const ring = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1), at(u0, v0)];
  stroke(ctx, ring, tone, 0.12);
  ctx.save();
  path(ctx, ring);
  ctx.clip();

  for (let u = u0 - (v1 - v0); u < u1; u += 0.95)
    stroke(ctx, [at(u, v0), at(u + v1 - v0, v1)], tone, 0.12);
  ctx.restore();
}

/** A kerb round a bed with a tree in it. */
function island(ctx: SKRSContext2D, ring: Plan[]) {
  path(ctx, ring);
  ctx.closePath();
  ctx.fillStyle = "#4a4a4a";
  ctx.fill();
  ctx.strokeStyle = "#a2a2a2";
  ctx.lineWidth = 0.18;
  ctx.stroke();
}

/** Part of a circle, from one angle to another, degrees. */
const round = (
  [u, v]: Plan,
  radius: number,
  [from, to]: readonly [number, number]
) =>
  Array.from({ length: 17 }, (_, i) => {
    const angle = ((from + ((to - from) * i) / 16) * Math.PI) / 180;

    return POOL(u + Math.cos(angle) * radius, v + Math.sin(angle) * radius);
  });

export function beachCarPark(ctx: SKRSContext2D) {
  for (const line of BAY_LINES) stroke(ctx, line, PAINT, 0.12);

  // By the tug's gangways, by the door to the pool, and the bay by the kiosk.
  hatch(ctx, POOL, [25.2, 28.1], [11.1, 16], "#a4a4a4");
  hatch(ctx, POOL, [13, 15.6], [11.1, 16], "#8c8c8c");
  hatch(ctx, POOL, [6.9, 11.4], [-29.6, -25.6], "#a4a4a4");
  path(ctx, [
    POOL(33.2, -31.6),
    POOL(36.2, -33.2),
    POOL(36.2, -29.8),
    POOL(33.2, -28.2),
  ]);
  ctx.fillStyle = "#808080";
  ctx.fill();

  // The round ends of the rows down the middle, painted, and their beds.
  for (const [at, own] of [
    [
      [22.4, 1.4],
      [0, 180],
    ],
    [
      [21.8, -38],
      [180, 360],
    ],
  ] as const)
    stroke(ctx, round([...at], 4.9, own), PAINT, 0.12);

  island(ctx, round([21.6, 2.4], 1.5, [0, 360]));
  island(ctx, round([21.4, -11.9], 1.4, [0, 360]));
  island(ctx, round([21.6, -41.1], 1.5, [0, 360]));
  // The one by the way out, under the big pohutukawa.
  island(ctx, [
    POOL(22.2, -49.3),
    POOL(23.6, -49.1),
    POOL(25, -50.6),
    POOL(25.8, -53),
    POOL(26, -61),
    POOL(18, -61),
    POOL(18, -55.4),
    POOL(22.2, -55),
  ]);

  // Which way to go, out at the street.
  for (let i = 0; i < 6; i++)
    stroke(
      ctx,
      [
        POOL(26.2 + i * 0.5, -44 - i * 1.3),
        POOL(28 + i * 0.12, -44.6 - i * 1.4),
      ],
      PAINT,
      0.12
    );

  // The gutter along the shore's kerb.
  stroke(ctx, [POOL(-21.6, 16.2), POOL(38.4, 16.2)], "#5a5a5a", 0.3);
}

/** How wide a board is, m. */
const BOARD = 0.21;

/** The boards' picture: metres across the walkway and along it. */
const STRIP = { across: 8, along: 112, fine: 24 };

/** Where the bearers are, three boards are laid end to end across it. */
const JOINTS = [0, 2.5, 4.6, 8];

/**
 * Boards across the walkway, all the way out. Their picture runs along it, so
 * that they're square to its pixels, and lies on top of the walkway's model.
 */
export async function freybergBoards() {
  const { across, along, fine } = STRIP;
  const canvas = createCanvas(across * fine, along * fine);
  const ctx = canvas.getContext("2d");
  ctx.scale(fine, fine);
  ctx.fillStyle = "#565656";
  ctx.fillRect(0, 0, across, along);
  const any = chance(61);

  for (let u = 0; u < along; u += BOARD) {
    // Weathered in patches, and some newer.
    const worn = 6 * Math.sin(u * 0.31) + 5 * Math.sin(u * 0.083 + 1);

    for (let k = 1; k < JOINTS.length; k++) {
      const odd = any();

      const tone = Math.round(
        0x88 + worn + (any() - 0.5) * 22 - (odd < 0.05 ? 22 : 0)
      );

      ctx.fillStyle = `rgb(${tone},${tone},${tone})`;
      ctx.fillRect(
        JOINTS[k - 1] + 0.015,
        u + 0.012,
        JOINTS[k] - JOINTS[k - 1] - 0.03,
        BOARD - 0.024
      );
    }
  }

  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const stops = [0, 20, 30, 45, 56, 80, WALK_ENDS.boards];

  for (const [i, u] of stops.entries()) {
    for (const v of walkSides(u)) {
      const [e, n] = WALK(u, v);
      position.push(e, DECK * VERTICAL_SCALE + 0.045, -n);
      uv.push(v / across, 1 - u / along);
    }

    if (i) index.push(2 * i - 2, 2 * i, 2 * i - 1, 2 * i - 1, 2 * i, 2 * i + 1);
  }

  const surface = new BufferGeometry();
  surface.setAttribute("position", new Float32BufferAttribute(position, 3));
  surface.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  surface.setIndex(index);
  surface.computeVertexNormals();

  return {
    id: "freyberg-boards",
    name: "Freyberg Beach's boards",
    map: "freyberg-boards.png",
    surface,
    image: await canvas.encode("png"),
  };
}
