import type { WebGPURenderer } from "three/webgpu";
import { float, mix, smoothstep, vec2 } from "three/tsl";
import { loadBakedAtlas } from "../trees/bakedAtlas";
import { type AtlasNode, createAtlas, setAtlas } from "../trees/octMaterial";
import { nztmToWorld, type TerrainManifest } from "./manifest";
import bake from "./yardsBake.json";

// The central city's ground off the streets: its paving's tone, its lawns and
// its beds, to half a metre (scripts/terrain/build_yards.py). The land cover
// map has it all as town, at 23 m.

const DETAILS = process.env.NEXT_PUBLIC_DETAILS_URL ?? "/details";

/** The map fades out over this much of its edge, m. */
const EDGE = 24;

export interface Yards {
  /** Tone, lawn and cover (R, G, B). Covers nothing until it's loaded. */
  map: AtlasNode;
  /** Its north west corner, world x/z. */
  corner: [number, number];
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
    corner: nztmToWorld(manifest, bake.west, bake.north),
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
 * round it, as it is in the aerial photos.
 */
const WATERED = 0.55;

/** Parks past the map go from that to open country's over this far, m. */
const OUTSKIRTS = 1500;

/** What the grass's tone is multiplied by, for how near town it is. */
export const wateredTone = (near) => mix(1, WATERED, near);

/**
 * The ground at world x/z: `tone` its albedo, `hard` how far it's paved (or
 * dug), and `lawn` how far it's grass. Neither where the map doesn't say. Any
 * other grass is `watered` too, and less of it the further out it is.
 */
export function yardAt({ map, corner }: Yards, world) {
  const from = world.sub(vec2(...corner));
  const across = vec2(bake.across, bake.down);
  const seen: any = map.sample(from.div(across));
  const inset = from.min(across.sub(from));
  const edge = inset.x.min(inset.y);
  const cover = seen.b.mul(smoothstep(0, EDGE, edge));

  return {
    tone: float(seen.r.mul(bake.palest)),
    hard: float(cover.mul(seen.g.oneMinus())),
    lawn: float(cover.mul(seen.g)),
    watered: float(smoothstep(-OUTSKIRTS, 0, edge)),
  };
}
