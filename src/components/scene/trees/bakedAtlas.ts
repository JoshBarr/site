import type { CompressedTexture, WebGPURenderer } from "three/webgpu";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { atlasFromBake } from "./octMaterial";
import bake from "./impostorBake.json";
import { TREES_URL } from "./manifest";

/**
 * Where three's Basis transcoder is served from: public/basis, copied from
 * three/examples/jsm/libs/basis (test/scene/impostorBake.test.ts keeps the
 * copy the same as the three installed).
 */
const TRANSCODER = "/basis/";

interface BakedAtlas {
  url: string;
  width: number;
  height: number;
  levels: number;
}

/** The trees' own, as scripts/trees/bake_atlas.ts baked it. */
export function loadTreeAtlas(renderer: WebGPURenderer, small = false) {
  const { name, file, ...size } = small ? bake.small : bake.large;

  return loadBakedAtlas(renderer, {
    ...size,
    url: `${TREES_URL}/${name}?v=${file.slice(0, 12)}`,
  });
}

// Overlapping tree and bush bakes can use the same transcoder and workers.
// Support is device-specific. Release the pool after the last load settles.
const active = new WeakMap<
  WebGPURenderer,
  { loader: KTX2Loader; pending: number }
>();

/** Basis Universal. The renderer chooses a GPU format it supports. */
export async function loadBakedAtlas(
  renderer: WebGPURenderer,
  { url, width, height, levels }: BakedAtlas
) {
  let group = active.get(renderer);

  if (!group) {
    const loader = new KTX2Loader()
      .setTranscoderPath(TRANSCODER)
      .detectSupport(renderer);

    group = { loader, pending: 0 };
    active.set(renderer, group);
  }

  group.pending++;

  try {
    const map: CompressedTexture = await group.loader.loadAsync(url);

    if (
      map.image.width !== width ||
      map.image.height !== height ||
      map.mipmaps?.length !== levels
    ) {
      map.dispose();
      throw new Error(`${url} isn't the size it was baked at`);
    }

    return atlasFromBake(map);
  } finally {
    if (--group.pending === 0) {
      active.delete(renderer);
      group.loader.dispose();
    }
  }
}
