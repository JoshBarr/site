import type { WebGPURenderer } from "three/webgpu";
import { float, mix, smoothstep, vec2, vec4 } from "three/tsl";
import { loadBakedAtlas } from "../trees/bakedAtlas";
import { type AtlasNode, createAtlas, setAtlas } from "../trees/octMaterial";
import { nztmToWorld, type TerrainManifest } from "./manifest";
import bake from "./yardsBake.json";

// The city's ground off the streets: its paving's tone, its lawns and its beds,
// to half a metre in the centre (scripts/terrain/build_yards.py) and 5 m from
// Tawa to the south coast (build_suburb_yards.py). The land cover map has it all
// as town, at 23 m. The two are side by side in one picture: the terrain's
// shader has all the textures it can.

const DETAILS = process.env.NEXT_PUBLIC_DETAILS_URL ?? "/details";

/** The centre's map gives way to the other over this much of its edge, m. */
const EDGE = 24;

export interface Yards {
  /** Tone, lawn, cover and how green its grass is (R, G, B, A). Covers
   * nothing until it's loaded. */
  map: AtlasNode;
  /** The maps' north west corners, world x/z. */
  centre: [number, number];
  suburbs: [number, number];
  /** Once it's loaded, or never will be. */
  ready: Promise<void>;
  settle(): void;
}

export function createYards(manifest: TerrainManifest): Yards {
  let settle = () => {};

  const ready = new Promise<void>((resolve) => {
    settle = resolve;
  });

  return {
    ready,
    settle,
    map: createAtlas(),
    centre: nztmToWorld(manifest, bake.centre.west, bake.centre.north),
    suburbs: nztmToWorld(manifest, bake.suburbs.west, bake.suburbs.north),
  };
}

export async function loadYards(
  yards: Yards,
  renderer: WebGPURenderer,
  small: boolean,
  live: () => boolean
) {
  const { name, file, ...size } = small ? bake.small : bake.large;
  const url = `${DETAILS}/${name}?v=${file}`;

  try {
    const map = await loadBakedAtlas(renderer, { ...size, url });

    if (live()) setAtlas(yards.map, map);
    else map.dispose();
  } finally {
    yards.settle();
  }
}

/**
 * A watered city lawn beside open country's grass: darker than the paving
 * round it, as it is in the aerial photos. Seven of the city's parks are 0.65
 * to 0.7 as light as the streets by them there: an albedo of 0.06.
 */
const WATERED = 0.41;

/** What the grass's tone is multiplied by, for how `watered` it is. */
export const wateredTone = (watered) => mix(1, WATERED, watered);

/** One of the picture's maps at world x/z, and how far inside it that is, m. */
function read(
  map: AtlasNode,
  corner: [number, number],
  { left, wide, high, ...size }: typeof bake.centre,
  world
) {
  const across = vec2(size.across, size.down);
  const from = world.sub(vec2(...corner));
  // Never into the other map.
  const at = from.div(across).clamp(0, 1);
  const inset = from.min(across.sub(from));
  const seen: any = map.sample(at.mul(vec2(wide, high)).add(vec2(left, 0)));

  return { seen, edge: inset.x.min(inset.y) };
}

/**
 * The ground at world x/z: `tone` its albedo, `hard` how far it's paved (or
 * dug), and `lawn` how far it's grass. Neither where the map doesn't say, and
 * `watered` is how far any grass there is greener than open country's.
 *
 * Both maps are read everywhere: reading only the one that's needed saved
 * nothing that could be measured (M1, 2027-01-01).
 */
export function yardAt({ map, centre, suburbs }: Yards, world) {
  const city = read(map, centre, bake.centre, world);
  const round = read(map, suburbs, bake.suburbs, world);
  const beyond = smoothstep(0, bake.suburbs.cell * 2, round.edge);

  const seen: any = mix(
    round.seen.mul(vec4(1, 1, beyond, beyond)),
    city.seen,
    smoothstep(0, EDGE, city.edge)
  );

  return {
    tone: float(seen.r.mul(bake.palest)),
    hard: float(seen.b.mul(seen.g.oneMinus())),
    lawn: float(seen.b.mul(seen.g)),
    watered: float(seen.a),
  };
}
