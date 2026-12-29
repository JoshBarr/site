import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { brotliDecompressSync } from "node:zlib";
import {
  mergeGeometries,
  mergeVertices,
} from "three/addons/utils/BufferGeometryUtils.js";
import { BufferAttribute, type BufferGeometry } from "three/webgpu";
import { readPack } from "../../src/components/scene/assets/modelPack";
import type {
  Detail,
  DetailManifest,
} from "../../src/components/scene/details/types";
import { reduced } from "./lod";
import { plainer } from "./plainer";

// How the buildings, monuments and umbrellas modelled by hand come down with
// distance: two simpler meshes that take over from the whole one, which is in a
// file of its own and only fetched close to.

/** Where each takes over, m a pixel, and how narrow the faces it leaves out. */
const NEAR = { from: 0.3, width: 0.1 };
const FAR = { from: 1.5, width: 0.3 };

/** How far glass can move as panes in line are made into one, m. */
const FLAT = 0.02;

/** A simpler mesh is only kept if it has less of the last one's faces than this. */
const WORTH = 0.9;

const RECIPE = ["plainer", "steps", "lod"].map(
  (name) => "scripts/models/" + name + ".ts"
);

/**
 * Its corners once each, on a 1 mm grid and with its normals to a third of a
 * degree, which halves what there is to download.
 */
function tidied(shape: BufferGeometry) {
  for (const [name, steps] of [
    ["position", 1024],
    ["normal", 256],
    ["pane", 1024],
  ] as const) {
    const values = shape.getAttribute(name);

    if (!values) continue;
    const { array } = values;

    for (let i = 0; i < array.length; i++)
      array[i] = Math.round(array[i] * steps) / steps;
  }

  return mergeVertices(shape, 1e-4);
}

/**
 * What's solid, in 20 bytes a corner instead of 48. It's all grey, so its
 * colour and its glow are a number each, together in `tone`.
 */
function slim(shape: BufferGeometry) {
  const { count } = shape.getAttribute("position");
  const normal = shape.getAttribute("normal");
  const colour = shape.getAttribute("color");
  const glow = shape.getAttribute("glow");
  const facing = new BufferAttribute(new Int8Array(4 * count), 4, true);
  const tone = new BufferAttribute(new Uint16Array(2 * count), 2, true);

  for (let i = 0; i < count; i++) {
    facing.setXYZ(i, normal.getX(i), normal.getY(i), normal.getZ(i));
    tone.setXY(i, colour.getX(i), glow.getX(i));
  }

  shape.setAttribute("normal", facing);
  shape.setAttribute("tone", tone);
  shape.deleteAttribute("color");
  shape.deleteAttribute("glow");

  return shape;
}

const joined = (shapes: BufferGeometry[]) => tidied(mergeGeometries(shapes));

interface Steps {
  near?: BufferGeometry;
  far?: BufferGeometry;
}

/** `simpler`, if it's enough simpler than `last` to be worth having too. */
const worth = (simpler: BufferGeometry, last: BufferGeometry) =>
  simpler.index!.count < WORTH * last.index!.count ? simpler : undefined;

/** The simpler meshes that are published, by what each was made from. */
async function published(root: string) {
  const known = new Map<string, Steps>();
  const file = await readFile(root + "/manifest.json", "utf8").catch(() => "");

  if (!file) return known;
  const { pages }: DetailManifest = JSON.parse(file);

  await Promise.all(
    pages.map(async ({ key }) => {
      const packed = await readFile(root + "/" + key + ".bin").catch(
        () => null
      );

      if (!packed) return;

      const { metadata, geometry } = readPack<Detail[]>(
        new Uint8Array(brotliDecompressSync(packed)).buffer
      );

      for (const { id, source, fineBelow, farFrom } of metadata)
        if (source)
          known.set(source, {
            near: fineBelow ? geometry(id) : undefined,
            far: farFrom ? geometry(id + "-far") : undefined,
          });
    })
  );

  return known;
}

/**
 * Makes the meshes of a detail from the shapes that are in it. The simpler
 * ones take a quarter of a second a building, so they're only made again if
 * the building's changed since `root` was published.
 */
export async function stepper(root: string) {
  const known = await published(root);
  const recipe = createHash("sha256");

  for (const path of RECIPE) recipe.update(await readFile(path));

  function sourceOf(whole: BufferGeometry, far: boolean) {
    const hash = recipe.copy().update(String(far));

    for (const [name, { array }] of Object.entries(whole.attributes))
      hash
        .update(name)
        .update(
          new Uint8Array(array.buffer, array.byteOffset, array.byteLength)
        );

    return hash.digest("hex").slice(0, 16);
  }

  return (
    shapes: BufferGeometry[],
    item: Omit<Detail, "fineBelow" | "farFrom" | "finish" | "source">,
    type: "civic" | "glazing"
  ) => {
    const whole = joined(shapes);
    const glass = type === "glazing";

    // Panes in line made into one is nearly all there is to save in glass.
    const far = !glass && item.limit > FAR.from;
    const source = sourceOf(whole, far);

    const make = (): Steps => {
      if (glass) return { near: worth(reduced(whole, FLAT), whole) };
      const parts = shapes.map((shape) => plainer(shape, NEAR.width));
      const near = worth(slim(joined(parts)), whole);

      if (!far) return { near };
      const plain = parts.map((shape) => plainer(shape, FAR.width));

      return { near, far: worth(slim(joined(plain)), near ?? whole) };
    };

    const { near, far: last } = known.get(source) ?? make();

    const detail: Detail = {
      ...item,
      source,
      finish: { type },
      fineBelow: near && NEAR.from,
      farFrom: last && FAR.from,
    };

    return {
      detail,
      whole: glass ? whole : slim(whole),
      near,
      far: last,
    };
  };
}
