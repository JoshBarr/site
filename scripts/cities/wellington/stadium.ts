import {
  BufferGeometry,
  Float32BufferAttribute,
  ShapeUtils,
  Vector2,
} from "three/webgpu";
import { VERTICAL_SCALE } from "../../../src/components/scene/terrain/scale";
import {
  nztmToWorld,
  type TileIndex,
} from "../../../src/components/scene/terrain/manifest";
import { VENUE_SITES } from "./venues";
import { encodePack } from "../../models/pack";

/** The pitch is drawn this far over the ground, m, clear of it. */
const PITCH_LIFT = 0.5;

/** Banks of lights around the roof's edge. */
const BANKS = 36;

/** The roof's inner edge, as a share of the way out from the centre. */
const ROOF_EDGE = 0.72;

/** And how far below the roof's top they hang, m. */
const BANK_DROP = 3;

/** Evenly spaced points `count` around the closed ring `ring`. */
function around(ring: number[][], count: number) {
  const lengths = ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length];

    return Math.hypot(b[0] - a[0], b[1] - a[1]);
  });

  const total = lengths.reduce((a, b) => a + b, 0);
  const points: number[][] = [];
  let edge = 0;
  let walked = 0;

  for (let k = 0; k < count; k++) {
    const at = (k / count) * total;

    while (walked + lengths[edge] < at) walked += lengths[edge++];

    const t = (at - walked) / (lengths[edge] || 1);
    const a = ring[edge];
    const b = ring[(edge + 1) % ring.length];
    points.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }

  return points;
}

export function prepareStadium({ manifest }: TileIndex) {
  const { centre, ground, height, ring, pitch } = VENUE_SITES.stadium;

  if (!ring || !pitch) throw Error("Missing stadium outlines");

  const world = ([e, n]: number[]) => nztmToWorld(manifest, e, n);
  const base = ground * VERTICAL_SCALE;

  // The pitch: its outline filled, flat, just over the ground.
  const outline = pitch.map(world);

  const triangles = ShapeUtils.triangulateShape(
    outline.map(([x, z]) => new Vector2(x, z)),
    []
  );

  const geometry = new BufferGeometry();

  geometry.setAttribute(
    "position",
    new Float32BufferAttribute(
      outline.flatMap(([x, z]) => [x, base + PITCH_LIFT, z]),
      3
    )
  );
  geometry.setIndex(triangles.flat());

  // The banks: round the stands, drawn in toward the middle to the roof's
  // inner edge.
  const [cx, cz] = world(centre);
  const top = base + height - BANK_DROP;

  const banks = around(ring.map(world), BANKS).flatMap(([x, z]) => [
    cx + (x - cx) * ROOF_EDGE,
    top,
    cz + (z - cz) * ROOF_EDGE,
  ]);

  return encodePack(
    { pitch: geometry },
    { key: "stadium", centre: [cx, cz], banks }
  );
}
