import {
  Box3,
  type BufferAttribute,
  type BufferGeometry,
  Matrix4,
  Vector3,
} from "three/webgpu";
import { INDEX } from "../../src/components/scene/assets/packed";
import type {
  Detail,
  DetailManifest,
  DetailPage,
} from "../../src/components/scene/details/types";
import { createHash } from "node:crypto";
import { MeshoptEncoder } from "meshoptimizer";
import { encodeRoadAttribute } from "../traffic/roadPack";
import { encodePack } from "./pack";

/**
 * Ground that's been laid is most of what there is, in tiles all over the city:
 * it's packed as the roads are, and its triangles in whatever order's smallest.
 */
function encodeLaid(name: string, attr: BufferAttribute) {
  const { array, count, itemSize } = attr;

  const [{ buffer, byteOffset, byteLength }, stride] = [
    array,
    array.BYTES_PER_ELEMENT * itemSize,
  ];

  const bytes = new Uint8Array(buffer, byteOffset, byteLength);

  if (name === INDEX)
    return {
      codec: "triangles",
      data: MeshoptEncoder.encodeIndexBuffer(bytes, count, stride),
    };

  if (name === "color")
    return {
      codec: "vertex",
      data: MeshoptEncoder.encodeVertexBuffer(bytes, count, stride),
    };

  return encodeRoadAttribute(name, attr);
}

/** Assign a complete feature to one cell. Index its real extent so a
 * crossing or pier is still requested from the opposite side of a seam. */
export function detailTiles(
  { origin, rootSize }: Pick<DetailManifest, "origin" | "rootSize">,
  level: number
) {
  const size = rootSize / 2 ** level;
  const cell = (x: number) => Math.floor((x + rootSize / 2) / size);

  const pages = new Map<
    string,
    {
      shapes: Record<string, BufferGeometry>;
      fine: Record<string, BufferGeometry>;
      items: Detail[];
      bounds: Box3;
      fineBounds: Box3;
    }
  >();

  const manifest: DetailManifest = {
    origin,
    rootSize,
    pages: [],
    clearings: [],
    beacons: { data: [], timing: [], scales: [] },
  };

  function add(
    shape: BufferGeometry,
    item: Detail,
    reduced?: BufferGeometry,
    far?: BufferGeometry,
    planting?: BufferGeometry
  ) {
    if (!shape.boundingBox) shape.computeBoundingBox();
    const extent = shape.boundingBox!.clone();

    for (const variant of [reduced, far]) {
      if (!variant) continue;

      if (!variant.boundingBox) variant.computeBoundingBox();
      extent.union(variant.boundingBox!);
    }

    shape.boundingBox = extent;

    const transform = new Matrix4()
      .makeRotationY(item.yaw ?? 0)
      .setPosition(...item.position);

    const bounds = extent.clone().applyMatrix4(transform);
    const centre = bounds.getCenter(new Vector3());

    // One bad number in a shape would put all of it in a tile that never loads.
    if (!Number.isFinite(centre.length()))
      throw Error("Missing or bad coordinates in " + item.id);

    const key = level + "/" + cell(centre.x) + "/" + cell(centre.z);

    let page = pages.get(key);

    if (!page) {
      page = {
        shapes: {},
        fine: {},
        items: [],
        bounds: new Box3(),
        fineBounds: new Box3(),
      };
      pages.set(key, page);
    }

    if (page.shapes[item.id]) throw Error("Duplicate detail " + item.id);
    page.bounds.union(bounds);
    page.items.push(item);

    if (!!far !== !!item.farFrom)
      throw Error("Missing silhouette for " + item.id);

    if (far) {
      far.boundingBox = shape.boundingBox!.clone();
      page.shapes[item.id + "-far"] = far;
    }

    if (!!reduced !== !!item.fineBelow)
      throw Error("Missing LOD for " + item.id);
    page.shapes[item.id] = reduced ?? shape;

    if (reduced) {
      page.fineBounds.union(bounds);
      reduced.boundingBox = shape.boundingBox!.clone();
      page.fine[item.id] = shape;

      if (planting) page.fine[item.id + "-plants"] = planting;
    }
  }

  function encode() {
    const files = new Map<string, Buffer>();
    const entries: DetailPage[] = [];

    for (const [key, { shapes, fine, items, bounds, fineBounds }] of pages) {
      const flat = new Set(
        items.flatMap(({ id, finish }) => (finish.type === "laid" ? [id] : []))
      );

      const encode: Parameters<typeof encodePack>[2] = (name, attr, id) =>
        flat.has(id) ? encodeLaid(name, attr) : undefined;

      const bytes = encodePack(shapes, items, encode);

      const hash = (data: Buffer) =>
        createHash("sha256").update(data).digest("hex").slice(0, 16);

      files.set(key + ".bin", bytes);
      const limit = Math.max(...items.map((i) => i.fineBelow ?? 0));
      let refinement: DetailPage["refinement"];

      if (limit) {
        const extra = encodePack(fine, null, encode);
        files.set(key + ".fine.bin", extra);
        refinement = {
          revision: hash(extra),
          limit,
          bounds: [fineBounds.min.toArray(), fineBounds.max.toArray()],
        };
      }

      entries.push({
        key,
        bounds: [bounds.min.toArray(), bounds.max.toArray()],
        limit: Math.max(...items.map((i) => i.limit)),
        revision: hash(bytes),
        refinement,
      });
    }

    files.set(
      "manifest.json",
      Buffer.from(JSON.stringify({ ...manifest, pages: entries }))
    );

    return files;
  }

  return { add, encode, manifest };
}
