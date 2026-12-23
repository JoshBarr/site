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
const TREES: BakedAtlas = {
  ...bake,
  url: `${TREES_URL}/impostors.ktx2?v=${bake.file.slice(0, 12)}`,
};

/**
 * An impostor atlas baked ahead (scripts/assets/ktx2.ts): UASTC, transcoded
 * here to BC7 or ASTC (ETC2 or plain RGBA without either), using a quarter of
 * the uncompressed bytes on BC7 and ASTC devices.
 */
export async function loadBakedAtlas(
  renderer: WebGPURenderer,
  { url, width, height, levels } = TREES
) {
  const loader = new KTX2Loader()
    .setTranscoderPath(TRANSCODER)
    .detectSupport(renderer);

  try {
    const map: CompressedTexture = await loader.loadAsync(url);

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
    loader.dispose();
  }
}
