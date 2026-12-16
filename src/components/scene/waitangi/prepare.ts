import { BufferAttribute, BufferGeometry } from "three/webgpu";
import { sampleHeight } from "../terrain/sampleHeight";
import { VERTICAL_SCALE } from "../terrain/scale";

import { planting } from "./gardens";
import { createRecreation } from "./recreation";
import { paintPaving, parkSurface } from "./surface";

export interface ParkInput {
  planted: boolean;
  // The two adjacent fine tiles, with origins relative to the park.
  tiles: { x: number; z: number; heights: Uint8Array }[];
  size: number;
  cells: number;
  apron: number;
  encoding: { scale: number; offset: number };
}

/** Same spline and apron as TileCache.heightAt, even at the tile boundary. */
export function parkGround({ tiles, cells, size, apron, encoding }: ParkInput) {
  const samples = cells + 1 + 2 * apron;

  return (x: number, z: number) => {
    const tile = x < tiles[1].x ? tiles[0] : tiles[1];
    const u = ((x - tile.x) / size) * cells + apron;
    const v = ((z - tile.z) / size) * cells + apron;
    const h = sampleHeight(tile.heights, samples, u, v);

    return (h / encoding.scale - encoding.offset) * VERTICAL_SCALE;
  };
}

// The park meshes have only float attributes and an optional triangle index.
// Keep the typed arrays intact across the worker boundary.
function pack(mesh: BufferGeometry) {
  const attributes = Object.entries(mesh.attributes).map(([name, a]) => ({
    name,
    array: a.array,
    size: a.itemSize,
  }));

  return { attributes, index: mesh.index?.array };
}

export function unpack(mesh: ReturnType<typeof pack>) {
  const geometry = new BufferGeometry();

  for (const { name, array, size } of mesh.attributes)
    geometry.setAttribute(name, new BufferAttribute(array, size));

  if (mesh.index) geometry.setIndex(new BufferAttribute(mesh.index, 1));

  return geometry;
}

export async function preparePark(input: ParkInput) {
  const ground = parkGround(input);
  const sites = input.planted ? planting() : [];
  const surface = paintPaving(sites);
  const recreation = createRecreation(ground);
  const canvas = surface?.canvas;

  const image =
    canvas && "transferToImageBitmap" in canvas
      ? await createImageBitmap(canvas, { imageOrientation: "flipY" })
      : canvas;

  return {
    image,
    paving: surface && pack(parkSurface(ground, surface.pixels)),
    recreation: pack(recreation),
    equipment: recreation.equipment,
    sites,
  };
}

export type PreparedPark = Awaited<ReturnType<typeof preparePark>>;
