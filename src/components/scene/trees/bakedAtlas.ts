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

/**
 * The impostors' atlas as scripts/trees/bake_atlas.ts baked it: UASTC,
 * transcoded here to BC7 or ASTC (ETC2 or plain RGBA without either), a
 * quarter of the bytes of the atlas drawn in a worker, and no drawing.
 */
export async function loadBakedAtlas(renderer: WebGPURenderer) {
  const loader = new KTX2Loader()
    .setTranscoderPath(TRANSCODER)
    .detectSupport(renderer);

  try {
    const map: CompressedTexture = await loader.loadAsync(
      `${TREES_URL}/impostors.ktx2?v=${bake.file.slice(0, 12)}`
    );

    if (
      map.image.width !== bake.width ||
      map.image.height !== bake.height ||
      map.mipmaps?.length !== bake.levels
    ) {
      map.dispose();
      throw new Error("the baked atlas isn't the size it was baked at");
    }

    return atlasFromBake(map);
  } finally {
    loader.dispose();
  }
}
