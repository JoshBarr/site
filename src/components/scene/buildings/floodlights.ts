import {
  DataTexture,
  NearestFilter,
  RGBAFormat,
  UnsignedByteType,
} from "three/webgpu";
import { max, texture, vec2 } from "three/tsl";
import type { Node } from "three/webgpu";
import type { LandmarkMap, BuildingTile } from "./manifest";
import { FLOOD_MAX, REACH_MAX, CROWN_MAX } from "./landmarkEncoding";

export function createFloodlights({
  x0,
  z0,
  width,
  height,
  texel,
  tiles,
  runs,
}: LandmarkMap) {
  const data = new Uint8Array(width * height * 4);
  const pixels = new Uint32Array(data.buffer);

  for (let i = 0; i < runs.length; i += 3)
    pixels.fill(runs[i + 2], runs[i], runs[i + 1]);

  const map = new DataTexture(
    data,
    width,
    height,
    RGBAFormat,
    UnsignedByteType
  );

  map.magFilter = NearestFilter;
  map.minFilter = NearestFilter;
  map.generateMipmaps = false;
  map.needsUpdate = true;

  const lookup = (position: Node<"vec3">) => {
    const lit = texture(
      map,
      vec2(
        position.x.sub(x0).div(width * texel),
        position.z.sub(z0).div(height * texel)
      )
    ).toVar();

    return {
      flood: lit.r.mul(FLOOD_MAX),
      reach: max(lit.g.mul(REACH_MAX), 1),
      windows: lit.b,
      crown: lit.a.mul(CROWN_MAX),
    };
  };

  const within = (tile: BuildingTile) => !!tiles[tile.key];

  return { lookup, within, map };
}
